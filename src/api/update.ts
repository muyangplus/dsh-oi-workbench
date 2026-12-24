/**
 * 检查并安装工作台自身的新版本。
 *
 * 版本信息与安装包的来源见 `update-source.ts`。更新分三步：依次询问各个来源，下载并校验安装包，
 * 再从本机安装这一份。前两步失败时会换下一个来源，不改动已安装的内容。
 *
 * 能自动更新的是由本系统写入的内容（用户级接入）、npm 全局安装与 DeepSeek Harness 插件。
 * Claude Code 与 Gemini CLI 的插件由它们自己管理，这里只给出命令。
 *
 * @module @muyangplus/algohone/api/update
 */
import { accessSync, constants, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import type { ReleaseNote, UpdateSettings, UpdateState } from './contract.js'
import { LEGACY_NAME, setting } from './legacy.js'
import {
  AGENT_IDS, compareVersions, defaultHomeDir, EnvironmentError, EnvironmentManager, isObject, PACKAGE_NAME, PACKAGE_ROOT, packageVersion, parseObject,
  readText, writeAtomic,
} from './environments.js'
import { failure, matches, normalizeMirror, normalizeProxy, normalizeSource, npmEnv, originsOf, run, SourceClient, withLocalRegistry } from './update-source.js'
import type { Origin, Release, RunResult } from './update-source.js'

const DEFAULT_SETTINGS: UpdateSettings = { check: true, auto: true, channel: 'stable', source: 'auto', mirror: 'auto', proxy: '' }

const HOUR_MS = 3_600_000
/** 两次自动检查的间隔；失败后更早重试。 */
const CHECK_INTERVAL_MS = 24 * HOUR_MS
const RETRY_INTERVAL_MS = 4 * HOUR_MS

const INSTALL_TIMEOUT_MS = 10 * 60_000
/**
 * 从本机的临时源安装时使用。请求不能交给代理；也不查询可选的同伴依赖与安全审计，
 * 它们要访问用户自己的源，那个源不可用时会等上几分钟。本包没有其他依赖。
 */
const LOCAL_FLAGS = ['--prefer-online', '--no-update-notifier', '--legacy-peer-deps', '--no-audit', '--no-fund', '--noproxy=127.0.0.1']
/** 超过这个时间的锁视为上次异常退出留下的。 */
const LOCK_STALE_MS = 15 * 60_000
const LOCK_RENEW_MS = 60_000

/** 进程启动时的版本；程序文件被更新后，磁盘上的版本会与它不同。 */
const RUNNING_VERSION = packageVersion()

const VERSION = /^\d+\.\d+\.\d+(?:-beta\.\d+)?$/

/** 保存在系统数据目录的检查与更新结果，供各个进程共用。 */
interface Saved {
  readonly checkedAt?: string
  readonly latest?: string
  readonly integrity?: string
  readonly verified?: boolean
  readonly via?: string
  readonly notes?: readonly ReleaseNote[]
  readonly error?: string
  readonly last?: UpdateState['last']
}

/** 一处已安装的内容；`install` 缺省表示只能由用户自己更新。 */
interface Target {
  readonly version: string
  readonly command: string
  readonly install?: (version: string, registryFlag: string) => Promise<void>
}

export interface UpdaterOptions {
  /** 系统数据目录，默认与 {@link EnvironmentManager} 相同。 */
  readonly homeDir?: string
}

/** 检查更新、安装更新与更新设置。 */
export class Updater {
  private readonly homeDir: string
  private readonly manager: EnvironmentManager
  private readonly settingsFile: string
  private readonly savedFile: string
  private readonly lockDir: string
  private readonly downloadDir: string
  private active: 'check' | 'install' | undefined

  constructor(options: UpdaterOptions = {}) {
    this.homeDir = resolve(options.homeDir ?? setting('AHO_HOME') ?? defaultHomeDir())
    this.manager = new EnvironmentManager({ projectDir: homedir(), homeDir: this.homeDir })
    this.settingsFile = join(this.homeDir, 'update.json')
    this.savedFile = join(this.homeDir, 'cache', 'update.json')
    this.lockDir = join(this.homeDir, 'cache', 'update.lock')
    this.downloadDir = join(this.homeDir, 'cache', 'update')
  }

  /** 当前设置；文件缺失、损坏或个别字段无效时使用默认值。 */
  settings(): UpdateSettings {
    const stored = this.read(this.settingsFile)
    const valid = (normalize: (input: string) => string, value: unknown, fallback: string): string => {
      if (typeof value !== 'string') return fallback
      try {
        return normalize(value)
      } catch {
        return fallback
      }
    }
    return {
      check: typeof stored.check === 'boolean' ? stored.check : DEFAULT_SETTINGS.check,
      auto: typeof stored.auto === 'boolean' ? stored.auto : DEFAULT_SETTINGS.auto,
      channel: stored.channel === 'beta' ? 'beta' : 'stable',
      source: valid(normalizeSource, stored.source, DEFAULT_SETTINGS.source),
      mirror: valid(normalizeMirror, stored.mirror, DEFAULT_SETTINGS.mirror),
      proxy: valid(normalizeProxy, stored.proxy, DEFAULT_SETTINGS.proxy),
    }
  }

  /** 修改设置。更换通道、来源、镜像或代理后，之前的检查结果作废。 */
  configure(change: { readonly [Key in keyof UpdateSettings]?: UpdateSettings[Key] | undefined }): UpdateSettings {
    const before = this.settings()
    const next: UpdateSettings = {
      check: change.check ?? before.check,
      auto: change.auto ?? before.auto,
      channel: change.channel ?? before.channel,
      source: change.source === undefined ? before.source : normalizeSource(change.source),
      mirror: change.mirror === undefined ? before.mirror : normalizeMirror(change.mirror),
      proxy: change.proxy === undefined ? before.proxy : normalizeProxy(change.proxy),
    }
    writeAtomic(this.settingsFile, `${JSON.stringify(next, null, 2)}\n`)
    if (next.channel !== before.channel || next.source !== before.source || next.mirror !== before.mirror || next.proxy !== before.proxy) {
      const { last } = this.saved()
      this.save(last === undefined ? {} : { last })
    }
    return next
  }

  /** 面板与命令行展示的完整状态；只读本地文件，不联网。 */
  state(): UpdateState {
    const { checkedAt, latest, verified, via, notes = [], error, last } = this.saved()
    const targets = latest === undefined ? [] : this.outdated(latest)
    const installed = packageVersion()
    return {
      settings: this.settings(),
      running: RUNNING_VERSION,
      restart: installed !== RUNNING_VERSION,
      ...(this.active === undefined ? {} : { active: this.active }),
      ...(checkedAt === undefined ? {} : { checkedAt }),
      ...(latest === undefined ? {} : { latest }),
      ...(via === undefined ? {} : { via }),
      ...(verified === undefined ? {} : { verified }),
      ...(error === undefined ? {} : { error }),
      ...(last === undefined ? {} : { last }),
      available: targets.length > 0,
      installable: targets.some((target) => target.install !== undefined),
      manual: targets.filter((target) => target.install === undefined).map((target) => target.command),
      notes: targets.length > 0 ? notes : [],
    }
  }

  /** 查询所选通道的最新版本与更新日志。失败时记录原因并抛出 {@link EnvironmentError}。 */
  async check(): Promise<UpdateState> {
    await this.exclusive('check', () => this.query())
    return this.state()
  }

  /** 安装最近一次检查到的版本；没有检查过时先检查。 */
  async install(): Promise<UpdateState> {
    await this.exclusive('install', async () => {
      if (this.release() === undefined) await this.query()
      await this.installLatest()
    })
    return this.state()
  }

  /** 用最近一次检查到的版本更新一个项目的接入。 */
  async installProject(projectDir: string): Promise<void> {
    const release = this.release()
    if (release === undefined) return
    try {
      await withLocalRegistry(release.version, await this.download(release), (flag) => this.installManaged(release.version, flag, ['--project', resolve(projectDir)]))
    } catch (error) {
      throw new EnvironmentError(`更新项目接入失败：${messageOf(error)}`)
    }
  }

  /**
   * 在后台定期检查，并按设置自动安装。失败只记录在状态里，不影响正在进行的工作。
   * @returns 停止函数。
   */
  start(): () => void {
    if (setting('AHO_NO_UPDATE') || process.env.CI || isCheckout()) return () => undefined
    const tick = (): void => { this.automatic().catch(() => undefined) }
    // 让出启动阶段；定时器不阻止进程退出。
    const first = setTimeout(tick, 1_000).unref()
    const timer = setInterval(tick, HOUR_MS).unref()
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }

  private async automatic(): Promise<void> {
    const { check, auto } = this.settings()
    if (!check || this.active !== undefined) return
    const { checkedAt, error } = this.saved()
    const age = Date.now() - Date.parse(checkedAt ?? '')
    // 时间缺失或在将来（改过系统时钟）时也重新检查。
    const due = !(age >= 0 && age < (error === undefined ? CHECK_INTERVAL_MS : RETRY_INTERVAL_MS))
    if (!due && error !== undefined) return
    if (due) await this.check()
    if (auto && this.state().installable) await this.install()
  }

  private async query(): Promise<void> {
    const origins = originsOf(this.settings())
    const found = await this.firstOf(origins, (origin) => this.client().latest(origin, origins.length > 1, (version) => this.oldest(version)))
    if (!found.ok) this.fail(`检查更新失败：${found.reason}`)
    const { value: { version, ...release }, label } = found
    const { last } = this.saved()
    this.save({ checkedAt: new Date().toISOString(), latest: version, ...release, via: label, ...(last === undefined ? {} : { last }) })
  }

  /** 依次尝试各个来源，直到有一个成功；全部失败时逐个说明原因。 */
  private async firstOf<T>(
    origins: readonly Origin[], task: (origin: Origin) => Promise<T>,
  ): Promise<{ readonly ok: true; readonly value: T; readonly label: string } | { readonly ok: false; readonly reason: string }> {
    const reasons: string[] = []
    for (const origin of origins) {
      try {
        return { ok: true, value: await task(origin), label: origin.label }
      } catch (error) {
        reasons.push(origins.length === 1 ? messageOf(error) : `${origin.label}：${messageOf(error)}`)
      }
    }
    return { ok: false, reason: reasons.join('；') }
  }

  /** 最近一次查到的版本；保存的内容不完整时为 `undefined`，需要重新查询。 */
  private release(): Release | undefined {
    const { latest, integrity, verified = false } = this.saved()
    return latest === undefined || integrity === undefined ? undefined : { version: latest, integrity, verified }
  }

  /** 取得校验过的安装包。先用上次成功的来源；已下载的文件每次使用前都重新核对。 */
  private async download(release: Release): Promise<Buffer> {
    const file = join(this.downloadDir, `${release.version}.tgz`)
    if (existsSync(file)) {
      const data = readFileSync(file)
      if (matches(data, release.integrity)) return data
    }
    const { via } = this.saved()
    const origins = originsOf(this.settings()).sort((left, right) => Number(right.label === via) - Number(left.label === via))
    const found = await this.firstOf(origins, (origin) => this.client().download(origin, release))
    if (!found.ok) throw new Error(`下载失败：${found.reason}`)
    rmSync(this.downloadDir, { recursive: true, force: true, maxRetries: 3 })
    mkdirSync(this.downloadDir, { recursive: true })
    writeFileSync(file, found.value)
    return found.value
  }

  private client(): SourceClient {
    mkdirSync(this.downloadDir, { recursive: true })
    return new SourceClient(this.downloadDir, this.settings())
  }

  private async installLatest(): Promise<void> {
    const release = this.release()
    if (release === undefined) return
    const { version } = release
    const targets = this.outdated(version).filter((target) => target.install !== undefined)
    if (targets.length === 0) return
    const from = this.oldest(version, targets)!
    try {
      await withLocalRegistry(version, await this.download(release), async (flag) => {
        for (const target of targets) {
          try {
            await target.install!(version, flag)
          } catch (error) {
            throw new Error(`${messageOf(error)}。可以手工运行：${target.command}`)
          }
        }
      })
    } catch (error) {
      this.fail(`更新到 v${version} 失败：${messageOf(error)}`)
    }
    const { error: _cleared, notes = [], ...saved } = this.saved()
    this.save({ ...saved, notes, last: { from, to: version, at: new Date().toISOString(), notes } })
  }

  private oldest(latest: string, targets = this.outdated(latest)): string | undefined {
    return targets.map((target) => target.version).sort(compareVersions)[0]
  }

  /** 版本低于 `latest` 的已安装内容。 */
  private outdated(latest: string): Target[] {
    const npx = `npx ${PACKAGE_NAME}@${latest}`
    const targets: Target[] = this.manager.managedVersions().map((version) => ({ version, command: `${npx} update`, install: (next, flag) => this.installManaged(next, flag) }))
    for (const agent of AGENT_IDS) {
      const { native } = this.manager.entry(agent, 'user')
      if (native !== undefined) targets.push({ version: native, command: agent === 'claude' ? claudeUpdate(this.manager.claudePluginId()) : `gemini extensions update ${this.manager.geminiExtension()}` })
    }
    const own = this.ownTarget(latest)
    if (own !== undefined) targets.push(own)
    const seen = new Set<string>()
    return targets.filter((target) => {
      if (compareVersions(target.version, latest) >= 0 || seen.has(target.command)) return false
      seen.add(target.command)
      return true
    })
  }

  /** 正在运行的这一份程序；已经由其他条目覆盖或不该改动时返回 `undefined`。 */
  private ownTarget(latest: string): Target | undefined {
    if (isCheckout() || this.manager.isAppCopy()) return undefined
    const version = packageVersion()
    const profile = dshProfile()
    if (profile !== undefined) {
      const command = `dsh plugin --profile ${profile.name} add ${PACKAGE_NAME}@${latest}`
      const launcher = process.argv[1]
      // 只有从 npm 安装、并且由 dsh 命令启动时，才能用同一个 dsh 安装新版本。
      const known = profile.fromRegistry && launcher !== undefined && existsSync(launcher) && /[\\/]@deepseek-ai[\\/]dsh[\\/]/.test(realpathSync(launcher))
      return { version, command, ...(known ? { install: (next: string, flag: string) => this.installDsh(launcher, profile.name, next, flag) } : {}) }
    }
    if (PACKAGE_ROOT.split(sep).includes('_npx')) return { version, command: `npx ${PACKAGE_NAME}@${latest} panel` }
    if (/[\\/](?:\.claude|\.gemini)[\\/]/.test(PACKAGE_ROOT)) return undefined
    const command = `npm install -g ${PACKAGE_NAME}@${latest}`
    return { version, command, ...(isGlobalInstall() ? { install: (next: string, flag: string) => this.installGlobal(next, flag) } : {}) }
  }

  /** 让新版本自己更新接入内容：技能、程序副本与 MCP 配置。 */
  private async installManaged(version: string, flag: string, args: readonly string[] = []): Promise<void> {
    await this.must(run('npm', ['exec', '--yes', `--package=${PACKAGE_NAME}@${version}`, flag, ...LOCAL_FLAGS, '--', 'algohone', 'update', '--local', ...args], {
      cwd: this.homeDir, timeout: INSTALL_TIMEOUT_MS, env: { ...npmEnv(), AHO_HOME: this.homeDir },
    }))
  }

  private async installGlobal(version: string, flag: string): Promise<void> {
    await this.must(run('npm', ['install', '-g', `${PACKAGE_NAME}@${version}`, flag, ...LOCAL_FLAGS], { cwd: this.homeDir, timeout: INSTALL_TIMEOUT_MS, env: npmEnv() }))
  }

  private async installDsh(launcher: string, profile: string, version: string, flag: string): Promise<void> {
    const { proxy } = this.settings()
    const [origin] = originsOf(this.settings())
    const registry = origin?.kind === 'npm' ? origin.registry : undefined
    const direct = [process.env.no_proxy ?? process.env.NO_PROXY, '127.0.0.1'].filter(Boolean).join(',')
    // dsh 把其余参数交给 pnpm。安装时 pnpm 可能还要核对同一 profile 的其他插件，所以仍带上源与代理。
    await this.must(run(process.execPath, [
      launcher, 'plugin', '--profile', profile, 'add', `${PACKAGE_NAME}@${version}`, flag.replace(/^--/, '--config.'), `--config.noproxy=${direct}`,
      ...(registry === undefined ? [] : [`--registry=${registry}`]),
      ...(proxy === '' ? [] : [`--config.https-proxy=${proxy}`, `--config.http-proxy=${proxy}`]),
    ], { cwd: this.homeDir, timeout: INSTALL_TIMEOUT_MS, env: { ...process.env, NO_PROXY: direct, no_proxy: direct } }))
  }

  private async must(result: Promise<RunResult>): Promise<void> {
    const finished = await result
    if (!finished.ok) throw new Error(failure(finished))
  }

  private fail(message: string): never {
    this.save({ ...this.saved(), checkedAt: new Date().toISOString(), error: message })
    throw new EnvironmentError(message)
  }

  /** 同一时间只有一个进程检查或安装：多个 agent 会各自启动一个 MCP 服务。 */
  private async exclusive(kind: 'check' | 'install', task: () => Promise<void>): Promise<void> {
    if (this.active !== undefined) throw new EnvironmentError('正在检查或安装更新，请稍候')
    mkdirSync(dirname(this.lockDir), { recursive: true })
    if (!this.lock()) throw new EnvironmentError('另一个程序正在检查或安装更新，请稍候')
    this.active = kind
    // 网络慢时一次安装可能超过锁的有效时间，持有期间定时续期，免得被其他进程当作失效。
    const renew = setInterval(() => {
      const now = new Date()
      try {
        utimesSync(this.lockDir, now, now)
      } catch {
        // 续期失败时锁会按时失效。
      }
    }, LOCK_RENEW_MS).unref()
    try {
      await task()
    } finally {
      clearInterval(renew)
      this.active = undefined
      rmSync(this.lockDir, { recursive: true, force: true })
    }
  }

  private lock(): boolean {
    const take = (): boolean => {
      try {
        mkdirSync(this.lockDir)
        writeFileSync(join(this.lockDir, 'pid'), String(process.pid))
        return true
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
        throw error
      }
    }
    if (take()) return true
    const age = Date.now() - (statSync(this.lockDir, { throwIfNoEntry: false })?.mtimeMs ?? 0)
    if (age < LOCK_STALE_MS && isAlive(Number(readText(join(this.lockDir, 'pid')) ?? NaN))) return false
    rmSync(this.lockDir, { recursive: true, force: true })
    return take()
  }

  private saved(): Saved {
    const value = this.read(this.savedFile)
    return VERSION.test(String(value.latest ?? '0.0.0')) ? value as Saved : {}
  }

  private save(value: Saved): void {
    writeAtomic(this.savedFile, `${JSON.stringify(value, null, 2)}\n`)
  }

  private read(file: string): Record<string, unknown> {
    try {
      return parseObject(readText(file)) ?? {}
    } catch {
      return {}
    }
  }
}

/** 锁的主人是否仍在运行；还没写入进程号时按仍在运行处理。 */
function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return true
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 更新 Claude Code 插件的命令。旧名的插件不能直接更新：更新市场后，Claude Code 会按其中的 `renames` 换成新名。 */
function claudeUpdate(id: string): string {
  return id.startsWith(`${LEGACY_NAME}@`) ? `claude plugin marketplace update ${id.slice(LEGACY_NAME.length + 1)}` : `claude plugin update ${id}`
}

/** 是否从 git 检出目录运行；开发者自己管理这份代码。插件与扩展目录也可能是检出，但有各自的更新方式。 */
function isCheckout(): boolean {
  return existsSync(join(PACKAGE_ROOT, '.git')) && !/[\\/](?:\.claude|\.gemini)[\\/]/.test(PACKAGE_ROOT)
}

/** 作为 DeepSeek Harness 插件安装时所在的 profile。 */
function dshProfile(): { readonly name: string; readonly fromRegistry: boolean } | undefined {
  const match = /^(.*[\\/]profiles[\\/]([\w.-]+))[\\/]node_modules[\\/]/.exec(PACKAGE_ROOT)
  if (match === null) return undefined
  const manifest = parseObject(readText(join(match[1]!, 'package.json')))
  if (!isObject(manifest?.dsh)) return undefined
  const dependencies = isObject(manifest.dependencies) ? manifest.dependencies : {}
  const spec = dependencies[PACKAGE_NAME]
  return { name: match[2]!, fromRegistry: typeof spec === 'string' && !/[:/]/.test(spec) }
}

/** 是否为当前用户可以改写的 npm 全局安装。 */
function isGlobalInstall(): boolean {
  const modules = dirname(dirname(PACKAGE_ROOT))
  // 全局目录没有自己的 package.json；Windows 上是 npm 目录，其他系统上是 lib 目录。
  if (!/[\\/](?:lib|npm)[\\/]node_modules$/.test(modules) || existsSync(join(dirname(modules), 'package.json'))) return false
  try {
    accessSync(modules, constants.W_OK)
    return true
  } catch {
    return false
  }
}

/** 更新状态的一句话说明。 */
export function updateSummary(state: UpdateState): string {
  if (state.restart) return `已更新到 v${packageVersion()}，重新启动后生效（正在运行 v${state.running}）`
  if (state.available) {
    const manual = state.manual.length === 0 ? '' : `；需要手工更新的部分请运行：${state.manual.join('；')}`
    return `有新版本 v${state.latest}${manual}`
  }
  return state.latest === undefined ? '还没有检查过更新' : `已是最新版本（最新发布 v${state.latest}）`
}
