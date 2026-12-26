/**
 * 更新来源：查询最新版本，下载安装包，并确认它就是 npm 上发布的那一份。
 *
 * 来源是安装包发布的地方，有 npm 与 GitHub 两个，内容相同；镜像是从哪里下载，每个来源各有一组，由线路清单给出，见 `lines.ts`。
 * npm 及其镜像直接提供版本信息与安装包。GitHub 从本项目的 Release 下载两个附件：
 * `algohone-update.tgz`（版本、npm 的签名与各版本日志）和安装包本身。
 *
 * 镜像不可信，所以 GitHub 源的安装包必须通过 npm 官方签名的校验，公钥内置在本文件中，
 * 不向镜像索取。签名覆盖包名、版本与安装包的摘要：镜像可以不提供新版本，但不能篡改内容。
 * 下载都交给 npm 执行，代理、证书与超时沿用它的配置。
 *
 * @module @muyangplus/algohone/api/update-source
 */
import { spawn } from 'node:child_process'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import type { ReleaseNote, UpdateSettings } from './contract.js'
import type { Lines } from './lines.js'
import { chooseWays, isMirrorCode, waysOf } from './lines.js'
import { compareVersions, EnvironmentError, isObject, PACKAGE_NAME, parseObject } from './environments.js'

/** 两个来源的原地址。 */
export const UPSTREAM = { npm: 'https://registry.npmjs.org/', github: 'https://github.com/muyangplus/algohone/releases/' }
/** Release 中说明最新版本的附件，由 `tools/release_assets.mjs` 生成。改名前的版本找的是 `update.tgz`，它们不认新包名的签名，所以不能同名。 */
export const UPDATE_ASSET = 'algohone-update.tgz'

/** npm 官方源的签名公钥，来自 registry.npmjs.org/-/npm/v1/keys。 */
export const NPM_KEYS: { readonly keyid: string; readonly key: string }[] = [{
  keyid: 'SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U',
  key: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEY6Ya7W++7aUPzvMTrezH6Ycx3c+HOKYCcNGybJZSCJq/fd7Qa8uuAKtdIkUQtQiEKERhAmE5lMMJhP8OkDOa2g==',
}]

const QUERY_TIMEOUT_MS = 60_000
/** 还有其他来源可以换时，不在没有响应的来源上久等。 */
const PROBE_TIMEOUT_MS = 25_000
const PROBE_FLAGS = ['--fetch-retries=0', '--fetch-timeout=15000']
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000
/** 解压后的上限，防止异常的压缩包占满内存。 */
const UNPACKED_LIMIT = 256 * 1024 * 1024

const STABLE = /^\d+\.\d+\.\d+$/
/** 测试版由发布流程编号，例如 `0.6.0-beta.20261222132327`。 */
const BETA = /^\d+\.\d+\.\d+-beta\.\d+$/
/** 测试版的 Release 只有一个，标签固定，每次发布时整个替换。 */
const BETA_TAG = 'beta'

/**
 * 一条可以尝试的线路。`id` 与线路清单一致，例如 `npm`、`github/gh-proxy.com`；`trusted` 表示用户自己指定的 npm 源。
 * GitHub 线路的 `releases` 是替代 {@link UPSTREAM} 中 Release 地址的部分。
 */
export type Origin =
  | { readonly kind: 'npm'; readonly id: string; readonly label: string; readonly registry?: string; readonly trusted?: boolean }
  | { readonly kind: 'github'; readonly id: string; readonly label: string; readonly releases: string }

/** 一次查询的结果。 */
export interface Release {
  readonly version: string
  /** 安装包的 sha512 摘要，下载后据此核对。 */
  readonly integrity: string
  /** 摘要是否有 npm 官方的签名，或与官方源一致。 */
  readonly verified: boolean
}

/** 校验地址：https；本机地址允许 http。 */
function normalizeUrl(input: string, what: string, names: readonly string[]): string {
  const url = URL.canParse(input) ? new URL(input) : undefined
  const local = url !== undefined && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (url === undefined || !(url.protocol === 'https:' || (local && url.protocol === 'http:'))) {
    throw new EnvironmentError(`${what}应为 ${names.join(' / ')}，或以 https:// 开头的地址`)
  }
  if (url.username !== '' || url.password !== '') throw new EnvironmentError(`${what}不能包含账号或密码`)
  // 地址会经过 Windows 的命令行解释器，只接受不需要转义的字符。
  if (url.search !== '' || url.hash !== '' || !/^[\w./@~-]*$/.test(url.pathname)) throw new EnvironmentError(`${what}的地址包含不支持的字符`)
  return `${url.origin}${url.pathname.replace(/\/*$/, '/')}`
}

/** 更新来源：`auto` 在各来源之间自动选择。 */
export const UPDATE_SOURCES = ['auto', 'npm', 'github'] as const
export type UpdateSource = typeof UPDATE_SOURCES[number]

/** 来源与它的镜像。镜像属于所选的来源；来源为 `auto` 时镜像也只能是 `auto`。 */
export type Route = Pick<UpdateSettings, 'source' | 'mirror'>

export function isUpdateSource(value: unknown): value is UpdateSource {
  return (UPDATE_SOURCES as readonly unknown[]).includes(value)
}

/** 0.7.0 及更早的版本里 npmmirror 的名称，现在用它在清单中的代号。 */
const NPMMIRROR = 'registry.npmmirror.com'

/** 校验镜像：`auto`、`direct`、镜像代号或镜像地址，来源为 npm 时还有 `npm-config`。代号是否存在由线路清单决定。 */
export function normalizeMirror(source: UpdateSource, input: string): string {
  const value = input.trim()
  if (value === 'auto') return value
  if (source === 'auto') throw new EnvironmentError('来源为 auto 时镜像也自动选择。要指定镜像，请先把来源设为 npm 或 github')
  if (source === 'npm' && value === 'npmmirror') return NPMMIRROR
  if (value === 'npm-config' ? source === 'npm' : isMirrorCode(value)) return value
  return normalizeUrl(value, source === 'npm' ? 'npm 镜像' : 'GitHub 镜像', ['auto', 'direct', ...(source === 'npm' ? ['npm-config'] : []), '镜像代号'])
}

/**
 * 解析命令行给出的来源。0.7.0 及更早的版本把 npm 的各个镜像也当作来源，这些写法仍然接受，
 * 换成来源 npm 与对应的镜像。
 */
export function parseSource(input: string): { readonly source: UpdateSource; readonly mirror?: string } {
  const value = input.trim()
  if (isUpdateSource(value)) return { source: value }
  if (value !== 'npmmirror' && value !== 'npm-config' && !value.includes('://')) throw new EnvironmentError(`更新来源应为 ${UPDATE_SOURCES.join(' / ')}`)
  return { source: 'npm', mirror: normalizeMirror('npm', value) }
}

/** 把 0.7.0 及更早的版本保存的设置换成来源与镜像，保持原来的下载地址不变。 */
export function upgradeRoute(source: string, mirror: string): Route {
  if (source === 'npm') return { source, mirror: 'direct' }
  // 以前内置的这个镜像不一定在线路清单里，改存它的地址。
  if (source === 'github') return { source, mirror: mirror === 'github.ednovas.xyz' ? `https://${mirror}/` : normalizeMirror(source, mirror) }
  // 来源不是 GitHub 时，旧设置里的镜像没有生效过。
  return { mirror: 'auto', ...parseSource(source) }
}

/** 校验代理地址；空字符串表示沿用 npm 配置与系统环境变量。 */
export function normalizeProxy(input: string): string {
  const value = input.trim()
  if (value === '') return ''
  const url = URL.canParse(value) ? new URL(value) : undefined
  if (url === undefined || !['http:', 'https:', 'socks5:'].includes(url.protocol) || !/^[\w.:[\]-]+$/.test(url.host)) {
    throw new EnvironmentError('代理地址应以 http://、https:// 或 socks5:// 开头，例如 http://127.0.0.1:7890')
  }
  if (url.username !== '' || url.password !== '') throw new EnvironmentError('代理地址不能包含账号或密码，请改用环境变量 HTTPS_PROXY，并把这里留空')
  return `${url.protocol}//${url.host}`
}

/** 某个来源可以选择的镜像。 */
export function mirrorsOf(lines: Lines, source: keyof typeof UPSTREAM): { readonly id: string; readonly name: string }[] {
  return waysOf(lines, { [source]: UPSTREAM[source] }).slice(1).map(({ id, name }) => ({ id: id.slice(source.length + 1), name }))
}

/**
 * 按设置列出可以使用的线路，直连在前。自动选择时，用户 npm 配置里的源放在最后，供只能使用内部源的网络使用。
 * 指定了一条线路时只使用它；它已经不在清单里时报错，不自行更换。
 */
export function originsOf({ source, mirror }: Route, lines: Lines): Origin[] {
  const configured: Origin = { kind: 'npm', id: 'npm-config', label: 'npm 配置的源', trusted: true }
  if (mirror === 'npm-config') return [configured]
  if (mirror.includes('://')) {
    return [source === 'npm'
      ? { kind: 'npm', id: 'custom', label: mirror, registry: mirror, trusted: true }
      : { kind: 'github', id: 'custom', label: `GitHub 镜像 ${mirror}`, releases: `${mirror}${UPSTREAM.github}` }]
  }
  const ways = chooseWays(waysOf(lines, UPSTREAM), source, mirror)
  if (ways.length === 0) throw new EnvironmentError(`所选的镜像 ${mirror} 已不在镜像清单中，请在更新设置中把镜像改为自动`)
  const origins = ways.map(({ id, name, url }): Origin => {
    const direct = !id.includes('/')
    return id.split('/')[0] === 'npm'
      ? { kind: 'npm', id, label: direct ? 'npm 官方源' : `npm 镜像 ${name}`, registry: url }
      : { kind: 'github', id, label: direct ? 'GitHub' : `GitHub 镜像 ${name}`, releases: url }
  })
  // 直连的版本信息最新，npm 的查询又比 GitHub 轻，所以先直连，同等时先用 npm。
  const rank = ({ id, kind }: Origin): number => (id.includes('/') ? 2 : 0) + (kind === 'npm' ? 0 : 1)
  const sorted = origins.sort((left, right) => rank(left) - rank(right))
  return mirror === 'auto' && source !== 'github' ? [...sorted, configured] : sorted
}

/** 一个版本的安装包在 Release 中的位置。 */
const releasePackage = (version: string): string => `download/${BETA.test(version) ? BETA_TAG : `v${version}`}/algohone-${version}.tgz`

/** 安装包在一条线路上的地址，用于测速；由 npm 配置决定的源没有固定地址。 */
export function packageUrl(origin: Origin, version: string): string | undefined {
  if (origin.kind === 'github') return `${origin.releases}${releasePackage(version)}`
  return origin.registry === undefined ? undefined : `${origin.registry}${PACKAGE_NAME}/-/${PACKAGE_NAME.slice(scope.length + 1)}-${version}.tgz`
}

export interface RunResult {
  readonly ok: boolean
  readonly stdout: string
  readonly stderr: string
}

/** 运行一个命令并收集输出。Windows 上 npm 是 .cmd 脚本，只能经 shell 启动，参数需要自行加引号。 */
export function run(command: string, args: readonly string[], options: { readonly cwd: string; readonly timeout: number; readonly env?: NodeJS.ProcessEnv }): Promise<RunResult> {
  const shell = process.platform === 'win32' && (command === 'npm' || command === 'dsh')
  return new Promise((done) => {
    const child = spawn(command, shell ? args.map((arg) => `"${arg}"`) : [...args], {
      cwd: options.cwd, env: options.env ?? process.env, timeout: options.timeout, shell, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => { stdout += chunk })
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => { stderr += chunk })
    child.on('error', (error) => done({ ok: false, stdout, stderr: error.message }))
    child.on('close', (code, signal) => done({ ok: code === 0, stdout, stderr: signal === null ? stderr : `${stderr}\nETIMEDOUT` }))
  })
}

/** 常见的网络错误；npm 的原文是英文，并且常常不直接说明原因。 */
const REASONS: readonly (readonly [RegExp, string])[] = [
  [/ENOENT.*npm|npm: (?:command )?not found/, '找不到 npm 命令，请先安装 Node.js'],
  [/ENOTFOUND|EAI_AGAIN/, '域名解析失败，请检查网络'],
  [/ETIMEDOUT|ESOCKETTIMEDOUT|ERR_SOCKET_TIMEOUT|network timeout/i, '连接超时'],
  [/ECONNREFUSED|EHOSTUNREACH|ENETUNREACH/, '无法连接服务器，请检查网络与代理'],
  [/ECONNRESET|EPIPE|socket hang up|ERR_STREAM_PREMATURE_CLOSE/i, '连接中断'],
  [/CERT_|SELF_SIGNED|UNABLE_TO_(?:GET|VERIFY)|certificate/i, '证书校验失败'],
  [/\bE40[13]\b|\b40[13] [A-Z]/, '服务器拒绝访问（401/403）'],
  [/ERR_PNPM_NO_MATCHING_VERSION|\bETARGET\b/, '源里没有这个版本，镜像可能还没有同步'],
  [/\bE404\b|\b404 Not Found/, '没有找到所需的文件（404）'],
  [/\bE429\b|\b429 [A-Z]/, '请求过于频繁，被服务器限制（429）'],
  [/\bE(5\d\d)\b/, '服务器出错（$1）'],
  [/EINTEGRITY/, '下载的内容与摘要不符'],
  [/ENOSPC/, '磁盘空间不足'],
  [/EACCES|EPERM/, '没有写入权限'],
]

/** 从命令输出里取出一行可读的原因。 */
export function failure(result: RunResult): string {
  const text = `${result.stderr}\n${result.stdout}`
  for (const [pattern, reason] of REASONS) {
    const match = pattern.exec(text)
    if (match !== null) return reason.replace('$1', match[1] ?? '')
  }
  const lines = text.split(/\r?\n/).map((line) => line.replace(/^npm (?:error|ERR!)\s*/, '').trim())
  const useful = lines.filter((line) => line !== '' && !/^(?:npm |code |errno |syscall |A complete log|\{|\}|")/.test(line))
  return (useful[0] ?? '没有输出').slice(0, 300)
}

/** 从 npm 或 npx 脚本启动时，npm 会把当时的包名与命令留在环境变量里，不能带进新的 npm。 */
export function npmEnv(): NodeJS.ProcessEnv {
  const { npm_config_package: _package, npm_config_call: _call, ...env } = process.env
  return env
}

/**
 * 核对 npm 官方的签名。
 * @returns 有内置公钥对应的有效签名时为 `true`；没有这样的签名时为 `false`。
 * @throws 签名存在但与内容不符。
 */
export function checkSignature(version: string, integrity: string, signatures: unknown): boolean {
  const message = Buffer.from(`${PACKAGE_NAME}@${version}:${integrity}`)
  let known = false
  for (const item of Array.isArray(signatures) ? signatures as unknown[] : []) {
    if (!isObject(item) || typeof item.sig !== 'string') continue
    const trusted = NPM_KEYS.find(({ keyid }) => keyid === item.keyid)
    if (trusted === undefined) continue
    known = true
    const key = createPublicKey({ key: Buffer.from(trusted.key, 'base64'), format: 'der', type: 'spki' })
    if (verify('sha256', message, key, Buffer.from(item.sig, 'base64'))) return true
  }
  if (known) throw new Error('npm 签名校验失败，内容可能被篡改')
  return false
}

/** 读取 npm 安装包里的 `package.json`。 */
export function packedManifest(data: Buffer): Record<string, unknown> {
  const tar = gunzipSync(data, { maxOutputLength: UNPACKED_LIMIT })
  const field = (start: number, length: number): string => tar.toString('utf8', start, start + length).replace(/\0.*$/s, '')
  for (let offset = 0; offset + 512 <= tar.length && tar[offset] !== 0;) {
    const size = Number.parseInt(field(offset + 124, 12).trim() || '0', 8)
    if (!Number.isSafeInteger(size) || size < 0) break
    if (field(offset, 100) === 'package/package.json') {
      const manifest = parseObject(tar.toString('utf8', offset + 512, offset + 512 + size))
      if (manifest !== undefined) return manifest
      break
    }
    offset += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error('安装包的格式不正确')
}

/** 只保留格式正确的日志，新版本在前。`npm view --json` 只有一个字段时直接返回字符串。 */
function parseNotes(value: unknown): ReleaseNote[] {
  return (Array.isArray(value) ? value as unknown[] : [value]).flatMap((item): ReleaseNote[] => {
    if (typeof item === 'string') return [{ version: item, text: '' }]
    if (!isObject(item) || typeof item.version !== 'string') return []
    const text = item.releaseNotes ?? item.text
    return [{ version: item.version, text: typeof text === 'string' ? text : '' }]
  }).sort((left, right) => compareVersions(right.version, left.version))
}

/** 两份发布信息中版本较新的一份。 */
function newer<T extends { readonly release: Release }>(stable: T, beta: T | undefined): T {
  return beta !== undefined && compareVersions(beta.release.version, stable.release.version) > 0 ? beta : stable
}

/** 使用某一组设置访问来源。 */
export class SourceClient {
  /**
   * @param dir - 下载目录，也是命令的工作目录。
   * @param settings - 更新设置。
   */
  constructor(private readonly dir: string, private readonly settings: UpdateSettings) {}

  /**
   * 查询最新版本。测试通道同时查询正式版与测试版，取较新的一个，所以测试版转正后会自动换成正式版。
   * @param origin - 要查询的来源。
   * @param probe - 失败后还有其他来源时为 `true`，缩短等待。
   * @param since - 返回日志的起点；`undefined` 表示不需要日志。
   */
  async latest(origin: Origin, probe: boolean, since: (version: string) => string | undefined): Promise<Release & { readonly notes: readonly ReleaseNote[] }> {
    const timeout = probe ? PROBE_TIMEOUT_MS : QUERY_TIMEOUT_MS
    const flags = probe ? PROBE_FLAGS : []
    if (origin.kind === 'github') {
      const read = async (path: string, format: RegExp): Promise<{ readonly release: Release; readonly notes: unknown }> => {
        const manifest = packedManifest(await this.pack(`${origin.releases}${path}/${UPDATE_ASSET}`, flags, timeout))
        return { release: await this.release(manifest.release, true, format), notes: manifest.notes }
      }
      const stable = await read('latest/download', STABLE)
      // 可能从来没有发布过测试版，查不到时只用正式版。
      const beta = this.settings.channel === 'beta' ? await read(`download/${BETA_TAG}`, BETA).catch(() => undefined) : undefined
      const manifest = newer(stable, beta)
      const { release } = manifest
      const from = since(release.version)
      const notes = from === undefined ? [] : parseNotes(manifest.notes)
        .filter(({ version }) => compareVersions(version, from) > 0 && compareVersions(version, release.version) <= 0)
      return { ...release, notes }
    }
    const view = (spec: string, ...fields: string[]): Promise<unknown> => this.view(spec, fields, [...this.registryFlags(origin), ...flags], timeout)
    const found = await view('latest', 'version', 'dist', 'dist-tags')
    // 清单里的镜像必须有官方签名或与官方源一致；官方源与用户自己指定的源不强求。
    const strict = origin.trusted !== true && origin.id !== 'npm'
    const stable = await this.release(found, strict, STABLE)
    const tags = isObject(found) ? found['dist-tags'] : undefined
    const tag = this.settings.channel === 'beta' && isObject(tags) ? tags.beta : undefined
    const beta = typeof tag === 'string' && BETA.test(tag) && compareVersions(tag, stable.version) > 0
      ? await this.release(await view(tag, 'version', 'dist'), strict, BETA)
      : undefined
    const release = beta ?? stable
    const oldest = since(release.version)
    if (oldest === undefined) return { ...release, notes: [] }
    // 日志只用于展示，取不到不影响更新。版本范围不包含测试版，测试版的日志单独读取。
    const notesOf = (spec: string): Promise<ReleaseNote[]> => view(spec, 'version', 'releaseNotes').then(parseNotes, () => [])
    const from = /^\d+\.\d+\.\d+/.exec(oldest)?.[0]
    const range = from === undefined ? stable.version : `${from === oldest ? '>' : '>='}${from} <=${stable.version}`
    const notes = compareVersions(oldest, stable.version) < 0 ? await notesOf(range) : []
    return { ...release, notes: beta === undefined ? notes : [...await notesOf(beta.version), ...notes] }
  }

  /** 下载一个版本的安装包，并核对摘要。 */
  async download(origin: Origin, { version, integrity }: Release): Promise<Buffer> {
    const [spec, flags] = origin.kind === 'npm'
      ? [`${PACKAGE_NAME}@${version}`, this.registryFlags(origin)] as const
      : [`${origin.releases}${releasePackage(version)}`, []] as const
    const data = await this.pack(spec, flags, DOWNLOAD_TIMEOUT_MS)
    if (!matches(data, integrity)) throw new Error('下载的安装包与 npm 上发布的不一致，已丢弃')
    return data
  }

  /** 整理并校验来源给出的版本信息。`strict` 时没有可信依据就拒绝。 */
  private async release(value: unknown, strict: boolean, format: RegExp): Promise<Release> {
    const { version, dist } = isObject(value) ? value : {}
    if (typeof version !== 'string' || !format.test(version)) throw new Error('来源没有返回版本号')
    const integrity = isObject(dist) ? dist.integrity : undefined
    if (!isObject(dist) || typeof integrity !== 'string' || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(integrity)) throw new Error('来源没有返回安装包的摘要')
    if (checkSignature(version, integrity, dist.signatures)) return { version, integrity, verified: true }
    if (!strict) return { version, integrity, verified: false }
    // 镜像没有转发签名，或 npm 更换签名公钥后旧版本程序认不出新的签名时，直接向官方源核对，不经过镜像。
    const official = await this.view(version, ['dist.integrity'], [...this.registryFlags({ registry: UPSTREAM.npm }), ...PROBE_FLAGS], PROBE_TIMEOUT_MS).catch(() => undefined)
    if (official !== integrity) throw new Error('无法确认安装包来自 npm 官方发布，已拒绝。镜像没有提供官方签名，也连不上 npm 官方源核对时，请把下载来源改为自动或 GitHub')
    return { version, integrity, verified: true }
  }

  private async view(spec: string, fields: readonly string[], flags: readonly string[], timeout: number): Promise<unknown> {
    const result = await run('npm', ['view', `${PACKAGE_NAME}@${spec}`, ...fields, '--json', '--prefer-online', ...flags, ...this.networkFlags()], { cwd: this.dir, timeout, env: npmEnv() })
    if (!result.ok) throw new Error(failure(result))
    try {
      const value: unknown = result.stdout.trim() === '' ? undefined : JSON.parse(result.stdout)
      // npm 12 起总是返回数组，之前只有一个结果时直接返回它。
      return Array.isArray(value) && value.length === 1 ? value[0] : value
    } catch {
      throw new Error('来源返回的内容无法识别')
    }
  }

  /** 用 `npm pack` 下载一个安装包；它不解压，也不运行包里的脚本。 */
  private async pack(spec: string, flags: readonly string[], timeout: number): Promise<Buffer> {
    mkdirSync(this.dir, { recursive: true })
    const dir = mkdtempSync(join(this.dir, 'download-'))
    try {
      // npm 会多次读取同一个网址。给它一个用完即删的缓存，只下载一次，也不会把错误的内容留到下次。
      // npm 12 默认不下载网址形式的安装包，这里只对这一次放行；下载的内容由调用方核对签名与摘要。
      const cache = spec.startsWith('http') ? [`--cache=${join(dir, 'cache')}`, '--prefer-offline', '--allow-remote=all'] : ['--prefer-online']
      const result = await run('npm', ['pack', spec, `--pack-destination=${dir}`, '--ignore-scripts', ...cache, ...flags, ...this.networkFlags()], { cwd: this.dir, timeout, env: npmEnv() })
      if (!result.ok) throw new Error(failure(result))
      const file = readdirSync(dir).find((name) => name.endsWith('.tgz'))
      if (file === undefined) throw new Error('来源没有返回安装包')
      return readFileSync(join(dir, file))
    } finally {
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
    }
  }

  private registryFlags({ registry }: { readonly registry?: string }): string[] {
    // 用户可能为本包的作用域单独配置过源，两个都要指定。
    return registry === undefined ? [] : [`--registry=${registry}`, `--${scope}:registry=${registry}`]
  }

  private networkFlags(): string[] {
    const { proxy } = this.settings
    return ['--no-update-notifier', ...(proxy === '' ? [] : [`--https-proxy=${proxy}`, `--proxy=${proxy}`])]
  }
}

const scope = PACKAGE_NAME.slice(0, PACKAGE_NAME.indexOf('/'))

/** 安装包是否与摘要一致。 */
export function matches(data: Buffer, integrity: string): boolean {
  return `sha512-${createHash('sha512').update(data).digest('base64')}` === integrity
}

/**
 * 在本机临时提供一个只含这一个安装包的 npm 源，供 npm 与 pnpm 安装。
 *
 * 这样装进去的就是已经校验过的那一份，而安装记录仍是普通的版本号，与直接从 npm 安装没有区别。
 * 其他包不受影响，仍走用户自己的源。
 */
export async function withLocalRegistry<T>(version: string, data: Buffer, task: (flag: string) => Promise<T>): Promise<T> {
  const manifest = packedManifest(data)
  const path = `/${PACKAGE_NAME}`
  // 与 npm 源的标准地址一致，pnpm 才不会把本机地址写进锁文件。
  const tarball = `${path}/-/${PACKAGE_NAME.slice(scope.length + 1)}-${version}.tgz`
  const server = createServer((request, response) => {
    const url = decodeURIComponent((request.url ?? '').replace(/\?.*$/, ''))
    if (url === tarball) {
      response.end(data)
    } else if (url === path) {
      const dist = { integrity: `sha512-${createHash('sha512').update(data).digest('base64')}`, tarball: `${base}${tarball}` }
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ name: PACKAGE_NAME, 'dist-tags': { latest: version }, versions: { [version]: { ...manifest, _id: `${PACKAGE_NAME}@${version}`, dist } } }))
    } else {
      response.writeHead(404).end('{}')
    }
  })
  await new Promise<void>((done, reject) => { server.once('error', reject).listen(0, '127.0.0.1', done) })
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  try {
    return await task(`--${scope}:registry=${base}/`)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
