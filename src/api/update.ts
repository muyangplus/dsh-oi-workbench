/**
 * 检查并安装工作台自身的新版本。
 *
 * 版本信息与安装包的来源见 `update-source.ts`，镜像清单与测速见 `lines.ts`。更新分三步：依次询问各条线路，
 * 从最快的线路下载并校验安装包，再从本机安装这一份。前两步失败时会换下一条线路，不改动已安装的内容。
 *
 * 能自动更新的是由本系统写入的内容（用户级接入）、npm 全局安装与 DeepSeek Harness 插件。
 * Claude Code 与 Gemini CLI 的插件由它们自己管理，这里只给出命令。
 *
 * @module @muyangplus/algohone/api/update
 */
import { accessSync, constants, existsSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { homedir, networkInterfaces } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import type { ReleaseNote, UpdateSettings, UpdateState } from './contract.js'
import { currentProfile, runningLauncher } from './harness.js'
import { LEGACY_NAME, setting } from './legacy.js'
import { isAlive, Running } from './running.js'
import type { Lines } from './lines.js'
import { bestLines, environmentProxy, fetchBytes, isMirrorCode, LINES, measureAll, orderWays, readLines } from './lines.js'
import {
  AGENT_IDS, compareVersions, defaultHomeDir, EnvironmentError, EnvironmentManager, isObject, PACKAGE_NAME, PACKAGE_ROOT, packageVersion, parseObject,
  readText, writeAtomic,
} from './environments.js'
import { failure, matches, isUpdateSource, normalizeMirror, mirrorsOf, normalizeProxy, npmEnv, originsOf, packageUrl, run, SourceClient, upgradeRoute, withLocalRegistry } from './update-source.js'
import type { Origin, Release, Route, RunResult } from './update-source.js'

const DEFAULT_SETTINGS: UpdateSettings = { check: true, auto: true, channel: 'stable', source: 'auto', mirror: 'auto', proxy: '' }
/** 设置文件的格式。没有这一项的文件由 0.7.0 或更早的版本写入，那时 npm 的镜像也算作来源。 */
const SETTINGS_FORMAT = 2

const HOUR_MS = 3_600_000
/** 两次自动检查的间隔；失败后更早重试。 */
const CHECK_INTERVAL_MS = 24 * HOUR_MS
const RETRY_INTERVAL_MS = 4 * HOUR_MS
/** 用户选择稍后更新后，隔多久再次询问。 */
const LATER_MS = 24 * HOUR_MS

const INSTALL_TIMEOUT_MS = 10 * 60_000
/**
 * 从本机的临时源安装时使用。请求不能交给代理；也不查询可选的同伴依赖与安全审计，
 * 它们要访问用户自己的源，那个源不可用时会等上几分钟。本包没有其他依赖。
 */
const LOCAL_FLAGS = ['--prefer-online', '--no-update-notifier', '--legacy-peer-deps', '--no-audit', '--no-fund', '--noproxy=127.0.0.1']
/** 超过这个时间的锁视为上次异常退出留下的。 */
const LOCK_STALE_MS = 15 * 60_000
const LOCK_RENEW_MS = 60_000

/** 程序内置的线路清单；发布前用 `tools/update_lines.mjs` 换成最新的。 */
const BUILT_IN_LINES = join(PACKAGE_ROOT, 'lines.json')
const LINES_INTERVAL_MS = 6 * HOUR_MS
const LINES_TIMEOUT_MS = 3_000
const LINES_LIMIT = 64 * 1024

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
  /** 用户选择稍后处理的提示，与再次提示的时间。 */
  readonly later?: { readonly subject: string; readonly until: number }
}

/** 保存的线路清单原文。 */
interface SavedLines {
  readonly at?: string
  readonly etag?: string
  readonly text?: string
}

/** 上次测速的结果。`rest` 是下载失败的线路与恢复使用的时间。 */
interface SavedSpeeds {
  readonly at: number
  readonly network: string
  readonly speeds: Readonly<Record<string, number>>
  readonly rest?: Readonly<Record<string, number>>
}

/** 一处已安装的内容；`install` 缺省表示只能由用户自己更新。 */
interface Target {
  readonly version: string
  readonly command: string
  /** 就是正在运行的这一份程序。 */
  readonly own?: boolean
  readonly install?: (version: string, registryFlag: string) => Promise<void>
}

export interface UpdaterOptions {
  /** 系统数据目录，默认与 {@link EnvironmentManager} 相同。 */
  readonly homeDir?: string
}

/** 检查更新、安装更新与更新设置。 */
export class Updater {
  private readonly homeDir: string
  private readonly running: Running
  private readonly manager: EnvironmentManager
  private readonly settingsFile: string
  private readonly savedFile: string
  private readonly linesFile: string
  private readonly speedsFile: string
  private readonly lockDir: string
  private readonly downloadDir: string
  private active: 'check' | 'install' | undefined

  constructor(options: UpdaterOptions = {}) {
    this.homeDir = resolve(options.homeDir ?? setting('AHO_HOME') ?? defaultHomeDir())
    this.running = new Running(this.homeDir)
    this.manager = new EnvironmentManager({ projectDir: homedir(), homeDir: this.homeDir })
    this.settingsFile = join(this.homeDir, 'update.json')
    this.savedFile = join(this.homeDir, 'cache', 'update.json')
    this.linesFile = join(this.homeDir, 'cache', 'lines.json')
    this.speedsFile = join(this.homeDir, 'cache', 'line-speeds.json')
    this.lockDir = join(this.homeDir, 'cache', 'update.lock')
    this.downloadDir = join(this.homeDir, 'cache', 'update')
  }

  /** 当前设置；文件缺失、损坏或个别字段无效时使用默认值。 */
  settings(): UpdateSettings {
    const stored = this.read(this.settingsFile)
    const valid = <T>(read: () => T, fallback: T): T => {
      try {
        return read()
      } catch {
        return fallback
      }
    }
    const text = (value: unknown): string => typeof value === 'string' ? value : ''
    const route = (): Route => {
      const { source } = stored
      if (stored.format !== SETTINGS_FORMAT) return valid(() => upgradeRoute(text(source), text(stored.mirror)), { source: source === 'github' ? source : 'auto', mirror: 'auto' })
      return isUpdateSource(source) ? { source, mirror: valid(() => normalizeMirror(source, text(stored.mirror)), 'auto') } : { source: 'auto', mirror: 'auto' }
    }
    return {
      check: typeof stored.check === 'boolean' ? stored.check : DEFAULT_SETTINGS.check,
      auto: typeof stored.auto === 'boolean' ? stored.auto : DEFAULT_SETTINGS.auto,
      channel: stored.channel === 'beta' ? 'beta' : 'stable',
      ...route(),
      proxy: valid(() => normalizeProxy(text(stored.proxy)), DEFAULT_SETTINGS.proxy),
    }
  }

  /** 修改设置。只更换来源时，镜像恢复为自动。更换通道、来源、镜像或代理后，之前的检查结果作废。 */
  configure(change: { readonly [Key in keyof UpdateSettings]?: UpdateSettings[Key] | undefined }): UpdateSettings {
    const before = this.settings()
    const source = change.source ?? before.source
    const next: UpdateSettings = {
      check: change.check ?? before.check,
      auto: change.auto ?? before.auto,
      channel: change.channel ?? before.channel,
      source,
      mirror: normalizeMirror(source, change.mirror ?? (source === before.source ? before.mirror : 'auto')),
      proxy: change.proxy === undefined ? before.proxy : normalizeProxy(change.proxy),
    }
    if (change.mirror !== undefined && source !== 'auto' && isMirrorCode(next.mirror) && !['auto', 'direct', 'npm-config'].includes(next.mirror)) {
      const names = mirrorsOf(this.lines(), source).map(({ id }) => id)
      if (!names.includes(next.mirror)) throw new EnvironmentError(`镜像清单中没有 ${next.mirror}，可选 ${['auto', 'direct', ...(source === 'npm' ? ['npm-config'] : []), ...names].join(' / ')}，或以 https:// 开头的地址`)
    }
    writeAtomic(this.settingsFile, `${JSON.stringify({ format: SETTINGS_FORMAT, ...next }, null, 2)}\n`)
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
    const lines = this.lines()
    return {
      settings: this.settings(),
      mirrors: { npm: mirrorsOf(lines, 'npm'), github: mirrorsOf(lines, 'github') },
      running: RUNNING_VERSION,
      // 替换程序文件的一瞬间读不到版本。
      restart: installed !== '' && installed !== RUNNING_VERSION,
      ...(this.active === undefined ? {} : { active: this.active }),
      ...(checkedAt === undefined ? {} : { checkedAt }),
      ...(latest === undefined ? {} : { latest }),
      ...(via === undefined ? {} : { via }),
      ...(verified === undefined ? {} : { verified }),
      ...(error === undefined ? {} : { error }),
      ...(last === undefined ? {} : { last }),
      available: targets.length > 0,
      installable: targets.some((target) => target.install !== undefined),
      replaces: targets.some((target) => target.install !== undefined && (target.own === true || this.manager.isAppCopy())),
      manual: targets.filter((target) => target.install === undefined).map((target) => target.command),
      notes: targets.length > 0 ? notes : [],
    }
  }

  /** 查询所选通道的最新版本与更新日志。失败时记录原因并抛出 {@link EnvironmentError}。 */
  async check(): Promise<UpdateState> {
    await this.exclusive('check', () => this.query())
    return this.state()
  }

  /**
   * 是否该由面板主动询问用户：自动更新发现了新版本，或者新版本已经装好、只差重启。
   * 用户选择稍后处理后，一段时间内不再询问。
   */
  shouldAsk(state: UpdateState): boolean {
    const { check, auto } = state.settings
    if (!state.restart && !(check && auto && state.installable)) return false
    const { later } = this.saved()
    return later?.subject !== subjectOf(state) || later.until < Date.now()
  }

  /** 用户选择稍后处理当前的提示。 */
  postpone(): void {
    this.save({ ...this.saved(), later: { subject: subjectOf(this.state()), until: Date.now() + LATER_MS } })
  }

  /** 安装最近一次检查到的版本；没有检查过时先检查。有任务正在运行时拒绝，避免任务中途换成新版本的脚本。 */
  async install(): Promise<UpdateState> {
    const tasks = this.running.tasks()
    if (tasks.length > 0) throw new EnvironmentError(`正在进行：${tasks.join('、')}。完成后才能更新`)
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
   * 有面板打开时不自动安装，由面板询问用户；有任务运行时留到下一次。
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
    if (auto && this.state().installable && !this.running.hasPanel() && this.running.tasks().length === 0) await this.install()
  }

  private async query(): Promise<void> {
    const ordered = await this.fastest(await this.origins(), this.saved().latest ?? RUNNING_VERSION)
    // 直连的版本信息最新：能用的直连先查，镜像可能还没有同步。连不上的直连不排在前面，免得每次都等到超时。
    const speeds = this.speeds()?.speeds ?? {}
    const first = ({ id }: Origin): boolean => !id.includes('/') && (speeds[id] ?? 0) > 0
    const origins = [...ordered.filter(first), ...ordered.filter((origin) => !first(origin))]
    const found = await this.firstOf(origins, (origin) => this.client().latest(origin, origins.length > 1, (version) => this.oldest(version)))
    if (!found.ok) this.fail(`检查更新失败：${found.reason}`)
    const { value: { version, ...release }, label } = found
    const { last, later } = this.saved()
    this.save({ checkedAt: new Date().toISOString(), latest: version, ...release, via: label, ...(last === undefined ? {} : { last }), ...(later === undefined ? {} : { later }) })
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
    const origins = await this.fastest(await this.origins(), release.version)
    const found = await this.firstOf(origins, async (origin) => {
      try {
        return await this.client().download(origin, release)
      } catch (error) {
        this.rest(origin)
        throw error
      }
    })
    if (!found.ok) throw new Error(`下载失败：${found.reason}`)
    rmSync(this.downloadDir, { recursive: true, force: true, maxRetries: 3 })
    mkdirSync(this.downloadDir, { recursive: true })
    writeFileSync(file, found.value)
    return found.value
  }

  /** 按设置可以使用的线路。需要用到清单中的镜像时，先更新线路清单。 */
  private async origins(): Promise<Origin[]> {
    const settings = this.settings()
    const { mirror } = settings
    const fixed = mirror === 'direct' || mirror === 'npm-config' || mirror.includes('://')
    return originsOf(settings, fixed ? this.lines() : await this.refreshLines())
  }

  /** 本机现有的线路清单，不联网。 */
  private lines(): Lines {
    const { at, text } = this.read(this.linesFile) as SavedLines
    const builtIn = readText(BUILT_IN_LINES)
    return isRecent(Date.parse(at ?? ''), LINES_INTERVAL_MS) ? bestLines(text, [builtIn]) : bestLines(undefined, [text, builtIn])
  }

  /** 从官网更新线路清单，6 小时内取过就不再取。取不到时使用上次保存的或内置的。 */
  private async refreshLines(): Promise<Lines> {
    const saved = this.read(this.linesFile) as SavedLines
    if (isRecent(Date.parse(saved.at ?? ''), LINES_INTERVAL_MS)) return this.lines()
    try {
      const { status, etag, body } = await fetchBytes(LINES.url, {
        headers: saved.etag === undefined || saved.text === undefined ? {} : { 'if-none-match': saved.etag },
        limit: LINES_LIMIT + 1, timeout: LINES_TIMEOUT_MS, proxyFor: await this.proxyFor(),
      })
      const text = status === 304 ? saved.text : status === 200 ? body.toString('utf8') : undefined
      if (text !== undefined) {
        readLines(text)
        const tag = etag ?? (status === 304 ? saved.etag : undefined)
        writeAtomic(this.linesFile, `${JSON.stringify({ at: new Date().toISOString(), ...(tag === undefined ? {} : { etag: tag }), text })}\n`)
      }
    } catch {
      // 清单只影响从哪里下载，取不到时用已有的。
    }
    return this.lines()
  }

  /** 把最快的线路排在前面。测速结果在换网络、下载失败或过期之前一直沿用。 */
  private async fastest(origins: readonly Origin[], version: string): Promise<Origin[]> {
    const { probe } = this.lines()
    const targets = origins.flatMap((origin) => {
      const url = packageUrl(origin, version)
      return url === undefined ? [] : [{ ...origin, url }]
    })
    if (targets.length < 2) return [...origins]
    const network = this.network()
    const now = Date.now()
    let saved = this.speeds()
    const rested = Object.fromEntries(Object.entries(saved?.rest ?? {}).filter(([, until]) => until > now))
    if (saved === undefined || saved.network !== network || !isRecent(saved.at, probe.ttl_hours * HOUR_MS) || targets.some(({ id }) => saved?.speeds[id] === undefined && rested[id] === undefined)) {
      const measured = await measureAll(targets.filter(({ id }) => rested[id] === undefined), probe, await this.proxyFor())
      saved = { at: now, network, speeds: measured, rest: rested }
      // 全都没有测通时，可能只是断网，或者用来测速的版本不在线上，不保留结果，下次重新测。
      if (Object.values(measured).some((speed) => speed > 0)) writeAtomic(this.speedsFile, `${JSON.stringify(saved)}\n`)
    }
    const speeds = Object.fromEntries(Object.entries(saved.speeds).filter(([id]) => rested[id] === undefined))
    const ordered = orderWays(targets, speeds).map(({ id }) => id)
    // 没有固定地址的线路不能测速，放在最后。
    return [...ordered.map((id) => origins.find((origin) => origin.id === id)!), ...origins.filter((origin) => packageUrl(origin, version) === undefined)]
  }

  /** 下载失败的线路暂停使用一段时间，并在下次重新测速。 */
  private rest(origin: Origin): void {
    const saved = this.speeds()
    if (saved === undefined) return
    writeAtomic(this.speedsFile, `${JSON.stringify({ ...saved, at: 0, rest: { ...saved.rest, [origin.id]: Date.now() + this.lines().probe.rest_minutes * 60_000 } })}\n`)
  }

  private speeds(): SavedSpeeds | undefined {
    const value = this.read(this.speedsFile)
    return typeof value.at === 'number' && typeof value.network === 'string' && isObject(value.speeds) ? value as unknown as SavedSpeeds : undefined
  }

  /** 当前网络的特征：本机地址与代理设置。 */
  private network(): string {
    const addresses = Object.values(networkInterfaces()).flat().filter((item) => item !== undefined && !item.internal && item.family === 'IPv4').map((item) => item!.address)
    return [...addresses.sort(), this.settings().proxy].join(' ')
  }

  /** 与 npm 一致的代理：更新设置、环境变量，最后是 npm 配置。 */
  private async proxyFor(): Promise<(url: URL) => string | undefined> {
    const { proxy } = this.settings()
    if (proxy !== '') return () => proxy
    if (Object.entries(process.env).some(([name, value]) => /^(?:https?|all)_proxy$/i.test(name) && value)) return environmentProxy
    mkdirSync(this.downloadDir, { recursive: true })
    const { ok, stdout } = await run('npm', ['config', 'get', 'https-proxy'], { cwd: this.downloadDir, timeout: 15_000, env: npmEnv() })
    const configured = stdout.trim()
    return ok && /^(?:https?|socks5h?):\/\//.test(configured) && URL.canParse(configured) ? () => configured : () => undefined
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
    const profile = currentProfile()
    if (profile !== undefined) {
      const command = `dsh plugin --profile ${profile.name} add ${PACKAGE_NAME}@${latest}`
      const launcher = runningLauncher()
      // 只有从 npm 安装、并且由 dsh 命令启动时，才能用同一个 dsh 安装新版本。
      return { version, command, own: true, ...(profile.fromRegistry && launcher !== undefined ? { install: (next: string, flag: string) => this.installDsh(launcher, profile.name, next, flag) } : {}) }
    }
    if (PACKAGE_ROOT.split(sep).includes('_npx')) return { version, command: `npx ${PACKAGE_NAME}@${latest} panel` }
    if (/[\\/](?:\.claude|\.gemini)[\\/]/.test(PACKAGE_ROOT)) return undefined
    const command = `npm install -g ${PACKAGE_NAME}@${latest}`
    return { version, command, own: true, ...(isGlobalInstall() ? { install: (next: string, flag: string) => this.installGlobal(next, flag) } : {}) }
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
    const direct = [process.env.no_proxy ?? process.env.NO_PROXY, '127.0.0.1'].filter(Boolean).join(',')
    // dsh 把其余参数交给 pnpm。安装时 pnpm 可能还要核对同一 profile 的其他插件，所以仍带上源与代理。
    await this.must(run(process.execPath, [
      launcher, 'plugin', '--profile', profile, 'add', `${PACKAGE_NAME}@${version}`, flag.replace(/^--/, '--config.'), `--config.noproxy=${direct}`,
      ...this.harnessFlags(),
    ], { cwd: this.homeDir, timeout: INSTALL_TIMEOUT_MS, env: { ...process.env, NO_PROXY: direct, no_proxy: direct } }))
  }

  /** `dsh plugin` 使用的源与代理，与更新设置一致。 */
  harnessFlags(): string[] {
    const settings = this.settings()
    const { proxy } = settings
    // 自动选择时沿用用户自己的 npm 配置。
    const [origin] = settings.source === 'npm' && settings.mirror !== 'auto' ? originsOf(settings, this.lines()) : []
    const registry = origin?.kind === 'npm' ? origin.registry : undefined
    return [
      ...(registry === undefined ? [] : [`--registry=${registry}`]),
      ...(proxy === '' ? [] : [`--config.https-proxy=${proxy}`, `--config.http-proxy=${proxy}`]),
    ]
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
    const pid = Number(readText(join(this.lockDir, 'pid')) ?? NaN)
    // 还没写入进程号时按仍在运行处理。
    if (age < LOCK_STALE_MS && (!Number.isInteger(pid) || pid <= 0 || isAlive(pid))) return false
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

/** 时间在过去，并且没有超过 `age`。 */
function isRecent(at: number, age: number): boolean {
  const passed = Date.now() - at
  return passed >= 0 && passed < age
}

/** 一次提示对应的事情；换了版本或进入下一步后算作新的提示。 */
function subjectOf(state: UpdateState): string {
  return state.restart ? `restart ${packageVersion()}` : `install ${state.latest}`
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
