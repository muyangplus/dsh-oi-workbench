/**
 * Agent 环境管理：把系统接入各个 AI 编程 agent。
 *
 * 一个环境由两部分组成：agent 会扫描的技能目录里的 `algohone` 技能，以及 agent 的
 * MCP 配置里指向本系统的一条服务记录。OpenCode 另有一个显示在终端界面里的面板插件。
 * DeepSeek Harness 使用自己的插件命令，见 `harness.ts`。
 * 命令行与管理面板共用本模块。
 *
 * 写入原则：只更新或删除自己写入的内容；来源不明的同名目录或同名服务默认不动；无法安全
 * 解析的配置文件不修改，而是给出需要手工加入的片段。
 *
 * @module @muyangplus/algohone/api/environments
 */
import { spawnSync } from 'node:child_process'
import {
  cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AgentEntry, AgentId, EnvironmentPart, EnvironmentScope } from './contract.js'
import { isLegacyArgument, isLegacyLink, LEGACY_HOMES, LEGACY_MARKER, LEGACY_NAME, legacyPath, setting } from './legacy.js'

/** 包根目录，从 `lib/api/environments.js` 推出。 */
export const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/[\\/]$/, '')

export const PACKAGE_NAME = '@muyangplus/algohone'
const SKILL_NAME = 'algohone'
const SERVER_NAME = 'algohone'
const SKILL_SOURCE = join(PACKAGE_ROOT, 'skills', SKILL_NAME)
const CLAUDE_PANEL_SOURCE = join(PACKAGE_ROOT, 'panels', 'claude')
const OPENCODE_PANEL_SOURCE = join(PACKAGE_ROOT, 'lib', 'opencode', 'tui.tsx')

/** 写在安装副本里的标记文件：只有带标记的目录才允许被更新或卸载。 */
const MARKER = '.aho-install.json'

/** Codex 的 TOML 配置里由本系统维护的区段边界。 */
const tomlBegin = (name: string): string => `# >>> ${name}`
const tomlEnd = (name: string): string => `# <<< ${name}`
/** Codex 默认 60 秒就放弃工具调用，验题最长需要 30 分钟。 */
const CODEX_TOOL_TIMEOUT_SEC = 31 * 60

/** 系统副本包含的内容；MCP 服务与独立面板都从这里运行。 */
const APP_CONTENT = ['lib', 'skills', 'panels', 'lines.json', 'package.json', 'LICENSE', 'NOTICE.md']

/**
 * 默认的系统数据目录。改名前的目录只要还在就继续使用，已有的数据与 MCP 配置不需要搬动；
 * 技能文本按同一条规则告诉 agent 去哪里找用户内容。
 */
export function defaultHomeDir(userDir: string = homedir()): string {
  return LEGACY_HOMES.map((name) => join(userDir, name)).find((path) => existsSync(path)) ?? join(userDir, '.algohone')
}

/** Claude Code 的插件标识（`插件@市场`）是否属于本系统。 */
const isOwnPlugin = (id: string): boolean => [SKILL_NAME, LEGACY_NAME].some((name) => id.startsWith(`${name}@`))

/** 启动参数是否指向本系统写入过的位置：改名前的任何形式、npm 包，或默认数据目录里的副本。 */
function isOwnLaunch({ args }: Launch): boolean {
  return args.some((arg) => isLegacyArgument(arg) || arg.replaceAll('\\', '/').includes(PACKAGE_NAME) || /[\\/]\.algohone[\\/]/.test(arg))
}

/** 可以直接展示给用户的失败；其余异常视为程序错误。 */
export class EnvironmentError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EnvironmentError'
  }
}

type McpFormat = 'mcpServers' | 'copilot' | 'opencode' | 'codex-toml' | 'claude-cli'

interface AgentSpec {
  readonly label: string
  readonly skills: string
  readonly mcp: Readonly<Record<EnvironmentScope, { readonly file: string; readonly format: McpFormat }>>
  /** 面板插件的目录；agent 没有可用的面板接口，或某个范围不支持时省略。 */
  readonly panel?: Readonly<Partial<Record<EnvironmentScope, string>>>
}

/** 多数 agent 共同扫描的目录；共用一份副本，避免同名技能重复出现。 */
const SHARED_SKILLS = '.agents/skills'

/** 各 agent 的技能目录与 MCP 配置位置，相对用户主目录或项目根目录。 */
const AGENTS: Readonly<Record<AgentId, AgentSpec>> = {
  claude: {
    label: 'Claude Code',
    skills: '.claude/skills',
    // 含 .claude-plugin/ 的目录会作为插件加载。它不带技能，不会与上面的技能重名。
    panel: { user: '.claude/skills/algohone-panel' },
    mcp: {
      // 用户级配置与 Claude Code 的运行状态同在一个文件里，由它自己的命令修改才安全。
      user: { file: '.claude.json', format: 'claude-cli' },
      project: { file: '.mcp.json', format: 'mcpServers' },
    },
  },
  codex: {
    label: 'OpenAI Codex',
    skills: SHARED_SKILLS,
    mcp: {
      user: { file: '.codex/config.toml', format: 'codex-toml' },
      project: { file: '.codex/config.toml', format: 'codex-toml' },
    },
  },
  cursor: {
    label: 'Cursor',
    skills: SHARED_SKILLS,
    mcp: {
      user: { file: '.cursor/mcp.json', format: 'mcpServers' },
      project: { file: '.cursor/mcp.json', format: 'mcpServers' },
    },
  },
  gemini: {
    label: 'Gemini CLI',
    skills: SHARED_SKILLS,
    mcp: {
      user: { file: '.gemini/settings.json', format: 'mcpServers' },
      project: { file: '.gemini/settings.json', format: 'mcpServers' },
    },
  },
  copilot: {
    label: 'GitHub Copilot',
    skills: SHARED_SKILLS,
    mcp: {
      user: { file: '.copilot/mcp-config.json', format: 'copilot' },
      project: { file: '.mcp.json', format: 'mcpServers' },
    },
  },
  opencode: {
    label: 'OpenCode',
    skills: SHARED_SKILLS,
    mcp: {
      user: { file: '.config/opencode/opencode.json', format: 'opencode' },
      project: { file: 'opencode.json', format: 'opencode' },
    },
    // OpenCode 2 自动加载这里的插件目录；1.x 只认单个文件，会忽略它。
    panel: { user: '.config/opencode/plugins/algohone', project: '.opencode/plugins/algohone' },
  },
}

export const AGENT_IDS = Object.keys(AGENTS) as readonly AgentId[]

/** agent 的显示名。 */
export function agentLabel(id: AgentId): string {
  return AGENTS[id].label
}

export interface EnvironmentManagerOptions {
  /** 项目级安装的根目录。 */
  readonly projectDir: string
  /** 用户主目录；仅测试需要覆盖。 */
  readonly userDir?: string
  /** 系统数据目录，默认见 {@link defaultHomeDir}（环境变量 `AHO_HOME` 优先）。 */
  readonly homeDir?: string
}

export interface InstallOptions {
  /** 只安装技能，不写 MCP 配置。 */
  readonly skillOnly?: boolean
  /** 覆盖来源不明的同名目录或服务。 */
  readonly force?: boolean
  /** 用链接指向当前包，并让 MCP 直接运行当前包，适合开发。 */
  readonly link?: boolean
  readonly dryRun?: boolean
}

interface Launch {
  readonly command: string
  readonly args: readonly string[]
}

type JsonObject = Record<string, unknown>

export function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function readText(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) return undefined
    throw error
  }
}

export function parseObject(text: string | undefined): JsonObject | undefined {
  if (text === undefined || text.trim() === '') return {}
  try {
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''))
    return isObject(value) ? value : undefined
  } catch {
    return undefined
  }
}

/** 经同级临时文件替换；保留原文件权限，并写穿符号链接而不是替换它。 */
export function writeAtomic(file: string, text: string): void {
  const target = existsSync(file) ? realpathSync(file) : file
  mkdirSync(dirname(target), { recursive: true })
  const mode = existsSync(target) ? statSync(target).mode : undefined
  const staging = `${target}.aho-${process.pid}.tmp`
  try {
    writeFileSync(staging, text, mode === undefined ? {} : { mode })
    renameSync(staging, target)
  } finally {
    rmSync(staging, { force: true })
  }
}

/** 当前包的版本号。 */
export function packageVersion(): string {
  const manifest = parseObject(readText(join(PACKAGE_ROOT, 'package.json')))
  return typeof manifest?.version === 'string' ? manifest.version : ''
}

/** 按 SemVer 比较两个版本号；无法解析的版本视为最旧，以便被更新。 */
export function compareVersions(left: string, right: string): number {
  const parse = (value: string): { readonly core: readonly number[]; readonly pre: readonly string[] } => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?/.exec(value)
    return match === null ? { core: [-1], pre: [] } : { core: match.slice(1, 4).map(Number), pre: match[4]?.split('.') ?? [] }
  }
  const [a, b] = [parse(left), parse(right)]
  for (let index = 0; index < 3; index += 1) {
    const order = (a.core[index] ?? 0) - (b.core[index] ?? 0)
    if (order !== 0) return order
  }
  // 预发布版早于同号的正式版。
  if (a.pre.length === 0 || b.pre.length === 0) return b.pre.length - a.pre.length
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index += 1) {
    const [x, y] = [a.pre[index], b.pre[index]]
    if (x === y) continue
    if (x === undefined) return -1
    if (y === undefined) return 1
    const [m, n] = [/^\d+$/.test(x), /^\d+$/.test(y)]
    if (m && n) return Number(x) - Number(y)
    if (m !== n) return m ? -1 : 1
    return x < y ? -1 : 1
  }
  return 0
}

/** 本机运行产物不随技能分发：Python 缓存与参考题的可再生数据。 */
function isDistributable(source: string): boolean {
  if (['__pycache__', '.aho'].includes(basename(source)) || /\.py[cod]$/.test(source)) return false
  const inPackage = source.slice(PACKAGE_ROOT.length)
  return !/[\\/]reference[\\/][^\\/]+[\\/][^\\/]+[\\/]data$/.test(inPackage)
}

/** 安装的内容是否比当前包旧。自动更新后，仍在运行的旧程序会遇到比自己新的内容，不能把它换回去。 */
function isOlder(version: string | undefined): boolean {
  return version === undefined || compareVersions(version, packageVersion()) < 0
}

/** 先完整写好同级临时目录再替换，中途失败不会破坏已有安装。 */
function replaceDirectory(path: string, fill: (staging: string) => void): void {
  mkdirSync(dirname(path), { recursive: true })
  const staging = join(dirname(path), `.${basename(path)}.tmp-${process.pid}`)
  const previous = join(dirname(path), `.${basename(path)}.old-${process.pid}`)
  try {
    mkdirSync(staging)
    fill(staging)
    writeFileSync(join(staging, MARKER), `${JSON.stringify({ package: PACKAGE_NAME, version: packageVersion() })}\n`)
    // 先改名再删除：正在使用旧内容的进程几乎不会遇到目录缺失，改名失败时旧内容仍在。
    if (lstatSync(path, { throwIfNoEntry: false }) !== undefined) renameSync(path, previous)
    try {
      renameSync(staging, path)
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, path)
      throw error
    }
  } finally {
    rmSync(staging, { recursive: true, force: true })
    rmSync(previous, { recursive: true, force: true })
  }
}

/** 判断旧名的 MCP 服务是否由本系统写入；用户自己的同名服务不能动。 */
type Owns = (launch: Launch | undefined) => boolean

/** 一个 agent 的配置文件里关于本系统的那条记录。改名前的记录按需要更新处理，写入与移除时一并去掉。 */
interface McpConfig {
  /** `stale` 表示启动命令正确，但缺少后来增加的设置；`renamed` 表示还有旧名的记录。两者都需要重写。 */
  read(): { readonly launch?: Launch; readonly unreadable?: boolean; readonly stale?: boolean; readonly renamed?: boolean; readonly present: boolean }
  write(launch: Launch): void
  remove(): void
}

function launchOf(value: unknown): Launch | undefined {
  if (!isObject(value)) return undefined
  const parts = Array.isArray(value.command) ? value.command : [value.command, ...(Array.isArray(value.args) ? value.args : [])]
  if (!parts.every((part): part is string => typeof part === 'string') || parts.length === 0) return undefined
  return { command: parts[0]!, args: parts.slice(1) }
}

function jsonConfig(file: string, format: 'mcpServers' | 'copilot' | 'opencode', owns: Owns): McpConfig {
  const key = format === 'opencode' ? 'mcp' : 'mcpServers'
  const entryOf = ({ command, args }: Launch): JsonObject => {
    if (format === 'opencode') return { type: 'local', command: [command, ...args], enabled: true }
    if (format === 'copilot') return { type: 'local', command, args, tools: ['*'] }
    return { command, args }
  }
  const load = (): { document: JsonObject; servers: JsonObject; indent: string } => {
    const text = readText(file)
    const document = parseObject(text)
    const servers = document?.[key] ?? {}
    if (document === undefined || !isObject(servers)) throw new EnvironmentError(`无法解析 ${file}`)
    return { document, servers, indent: /^([ \t]+)"/m.exec(text ?? '')?.[1] ?? '  ' }
  }
  // 新名已被用户自己的服务占用时不改名，否则会覆盖它。
  const renamed = (servers: JsonObject): boolean => Object.hasOwn(servers, LEGACY_NAME) && owns(launchOf(servers[LEGACY_NAME]))
    && (!Object.hasOwn(servers, SERVER_NAME) || owns(launchOf(servers[SERVER_NAME])))
  /** 去掉旧名的记录。 */
  const current = (servers: JsonObject): JsonObject => {
    if (!renamed(servers)) return servers
    const { [LEGACY_NAME]: _legacy, ...rest } = servers
    return rest
  }
  return {
    read() {
      let servers: JsonObject
      try {
        servers = load().servers
      } catch (error) {
        if (error instanceof EnvironmentError) return { present: false, unreadable: true }
        throw error
      }
      const legacy = renamed(servers)
      if (!legacy && !Object.hasOwn(servers, SERVER_NAME)) return { present: false }
      const launch = launchOf(servers[SERVER_NAME] ?? servers[LEGACY_NAME])
      return { present: true, renamed: legacy, ...(launch === undefined ? {} : { launch }) }
    },
    write(launch) {
      const { document, servers, indent } = load()
      const next = { ...document, [key]: { ...current(servers), [SERVER_NAME]: entryOf(launch) } }
      writeAtomic(file, `${JSON.stringify(next, null, indent)}\n`)
    },
    remove() {
      const { document, servers, indent } = load()
      const { [SERVER_NAME]: _removed, ...rest } = current(servers)
      const next: JsonObject = { ...document, [key]: rest }
      if (Object.keys(rest).length === 0) delete next[key]
      writeAtomic(file, `${JSON.stringify(next, null, indent)}\n`)
    },
  }
}

function codexConfig(file: string): McpConfig {
  const sectionOf = (name: string): RegExp => new RegExp(`\\n*${tomlBegin(name)}\\n[\\s\\S]*?${tomlEnd(name)}\\n?`)
  const [section, legacy] = [sectionOf(SERVER_NAME), sectionOf(LEGACY_NAME)]
  const load = (): string => (readText(file) ?? '').replace(/\r\n/g, '\n')
  return {
    read() {
      const text = load()
      const renamed = legacy.test(text)
      const owned = (section.exec(text) ?? legacy.exec(text))?.[0]
      if (owned === undefined) return { present: /^\s*\[\s*mcp_servers\s*\.\s*["']?algohone["']?\s*[\].]/m.test(text) }
      // 区段由 write() 生成，两个值都是 JSON 与 TOML 共有的写法。
      const command = /^command = (.+)$/m.exec(owned)?.[1]
      const args = /^args = (.+)$/m.exec(owned)?.[1]
      // 0.5.0 写入的区段没有这一项。
      const stale = !/^tool_timeout_sec = /m.test(owned)
      try {
        return { present: true, stale, renamed, launch: { command: JSON.parse(command ?? '') as string, args: JSON.parse(args ?? '') as string[] } }
      } catch {
        return { present: true, renamed, launch: { command: '', args: [PACKAGE_NAME] } }
      }
    },
    write({ command, args }) {
      const rest = load().replace(legacy, '\n').replace(section, '\n').trimEnd()
      const block = [tomlBegin(SERVER_NAME), `[mcp_servers.${SERVER_NAME}]`, `command = ${JSON.stringify(command)}`, `args = ${JSON.stringify(args)}`, `tool_timeout_sec = ${CODEX_TOOL_TIMEOUT_SEC}`, tomlEnd(SERVER_NAME), ''].join('\n')
      writeAtomic(file, rest === '' ? block : `${rest}\n\n${block}`)
    },
    remove() {
      const rest = load().replace(legacy, '\n').replace(section, '\n').trim()
      writeAtomic(file, rest === '' ? '' : `${rest}\n`)
    },
  }
}

/** Windows 上 `claude` 是 .cmd 脚本，只能经 shell 启动，参数需要自行加引号。 */
function runClaude(args: readonly string[]): { readonly ok: boolean; readonly missing: boolean; readonly output: string } {
  const windows = process.platform === 'win32'
  const result = spawnSync('claude', windows ? args.map((arg) => `"${arg}"`) : [...args], { encoding: 'utf8', timeout: 30_000, shell: windows })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
  const missing = (result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT' || (windows && result.status === 1 && /not recognized|不是内部或外部命令/.test(output))
  return { ok: result.status === 0, missing, output: output || (result.error?.message ?? '') }
}

function claudeConfig(file: string, owns: Owns): McpConfig {
  const call = (args: readonly string[]): void => {
    const result = runClaude(args)
    if (result.ok) return
    const manual = `claude ${args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)).join(' ')}`
    throw new EnvironmentError(result.missing
      ? `没有找到 claude 命令，请在可以运行 Claude Code 的终端里执行：${manual}`
      : `claude 命令执行失败：${result.output}`)
  }
  const has = (name: string): boolean => {
    const servers = parseObject(readText(file))?.mcpServers
    return isObject(servers) && Object.hasOwn(servers, name)
  }
  return {
    read: jsonConfig(file, 'mcpServers', owns).read,
    write({ command, args }) {
      const { renamed } = this.read()
      if (has(SERVER_NAME)) call(['mcp', 'remove', '--scope', 'user', SERVER_NAME])
      call(['mcp', 'add', '--scope', 'user', SERVER_NAME, '--', command, ...args])
      // 旧名的服务仍然可用，新的登记成功后才移除。
      if (renamed === true) call(['mcp', 'remove', '--scope', 'user', LEGACY_NAME])
    },
    remove() {
      const { renamed } = this.read()
      if (has(SERVER_NAME)) call(['mcp', 'remove', '--scope', 'user', SERVER_NAME])
      if (renamed === true) call(['mcp', 'remove', '--scope', 'user', LEGACY_NAME])
    },
  }
}

/** 一个 agent 在一个范围内的各处落点。 */
interface Target {
  readonly agent: AgentId
  readonly scope: EnvironmentScope
  readonly skillPath: string
  readonly mcpPath: string
  readonly panelPath?: string
  readonly config: McpConfig
}

/** 查询并修改各 agent 环境的接入状态。 */
export class EnvironmentManager {
  private readonly projectDir: string
  private readonly userDir: string
  private readonly appDir: string

  constructor(options: EnvironmentManagerOptions) {
    this.projectDir = resolve(options.projectDir)
    this.userDir = resolve(options.userDir ?? homedir())
    this.appDir = join(resolve(options.homeDir ?? setting('AHO_HOME') ?? defaultHomeDir(this.userDir)), 'app')
  }

  /** 两个范围内全部 agent 的接入状态；项目就是用户主目录时只返回用户级。 */
  list(): AgentEntry[] {
    const scopes: readonly EnvironmentScope[] = this.projectDir === this.userDir ? ['user'] : ['user', 'project']
    return scopes.flatMap((scope) => AGENT_IDS.map((agent) => this.entry(agent, scope)))
  }

  /** 单个环境的接入状态。 */
  entry(agent: AgentId, scope: EnvironmentScope): AgentEntry {
    const target = this.target(agent, scope)
    const native = scope === 'user' ? this.nativeVersion(agent) : undefined
    return {
      agent,
      label: AGENTS[agent].label,
      scope,
      skill: this.skillStatus(target),
      mcp: this.mcpStatus(target),
      ...(target.panelPath === undefined ? {} : { panel: this.panelStatus(target.panelPath) }),
      ...(native === undefined ? {} : { native }),
    }
  }

  /**
   * 安装或更新若干环境。全部前置检查通过后才开始写入。
   * @returns 逐条可读的结果。
   */
  install(agents: readonly AgentId[], scope: EnvironmentScope, options: InstallOptions = {}): string[] {
    const targets = agents.map((agent) => this.target(agent, scope))
    const problems = new Set<string>()
    for (const target of targets) {
      const label = AGENTS[target.agent].label
      const native = scope === 'user' ? this.nativeVersion(target.agent) : undefined
      if (native !== undefined && options.force !== true) problems.add(`${label} 已通过自带的插件或扩展机制安装 v${native}，重复安装会出现两份同名技能`)
      if (this.skillStatus(target).state === 'foreign' && options.force !== true) problems.add(`${target.skillPath} 已存在且来源不明`)
      if (options.skillOnly === true) continue
      if (target.panelPath !== undefined && this.panelStatus(target.panelPath).state === 'foreign' && options.force !== true) problems.add(`${target.panelPath} 已存在且来源不明`)
      const status = this.mcpStatus(target)
      if (status.state === 'foreign') {
        // TOML 不允许重复的表，而用户自己写的表无法安全删除，因此 --force 也不能覆盖。
        if (target.mcpPath.endsWith('.toml')) problems.add(`${target.mcpPath} 里已有同名的 MCP 服务且来源不明，请先手工删除 [mcp_servers.${SERVER_NAME}]`)
        else if (options.force !== true) problems.add(`${target.mcpPath} 里已有同名的 MCP 服务且来源不明`)
      }
      if (status.state === 'unreadable') {
        const { command, args } = this.launch(scope, options.link === true)
        problems.add(`${target.mcpPath} 无法读取或不是标准 JSON（可能含注释），请手工加入 MCP 服务 ${SERVER_NAME}，命令为 ${[command, ...args].join(' ')}，或加 --skill-only 只装技能`)
      }
    }
    if (problems.size > 0) throw new EnvironmentError(`未做任何改动：\n${[...problems].map((line) => `  ${line}`).join('\n')}`)

    const lines: string[] = []
    const done = new Set<string>()
    /** 多个 agent 共用同一落点时只执行一次。 */
    const once = (path: string, line: string, effect: () => void): void => {
      if (done.has(path)) return
      done.add(path)
      if (options.dryRun !== true) effect()
      lines.push(line)
    }
    const users = (path: string): string => targets
      .filter((target) => target.skillPath === path || target.mcpPath === path)
      .map((target) => AGENTS[target.agent].label).join(' / ')
    const linked = options.link === true
    /** 已有内容比当前程序新时保留它，`--force` 除外。 */
    const newer = (path: string): string | undefined => {
      const version = linked || options.force === true ? undefined : this.markerVersion(path)
      return version !== undefined && compareVersions(version, packageVersion()) > 0 ? `，保留较新的 v${version}` : undefined
    }
    if (options.skillOnly !== true && scope === 'user' && !linked) {
      const kept = newer(this.appDir)
      once(this.appDir, `系统 → ${this.appDir}${kept ?? ''}`, () => { if (kept === undefined) this.installApp() })
    }
    for (const target of targets) {
      const kept = newer(target.skillPath)
      once(target.skillPath, `技能（${users(target.skillPath)}）→ ${target.skillPath}${kept ?? ''}`, () => { if (kept === undefined) this.writeSkill(target.skillPath, linked) })
      if (options.skillOnly === true) continue
      once(target.mcpPath, `MCP（${users(target.mcpPath)}）→ ${target.mcpPath}`, () => { target.config.write(this.launch(scope, linked)) })
      const { panelPath } = target
      if (panelPath === undefined) continue
      const keptPanel = newer(panelPath)
      once(panelPath, `面板（${AGENTS[target.agent].label}）→ ${panelPath}${keptPanel ?? ''}`, () => { if (keptPanel === undefined) this.writePanel(target.agent, panelPath, this.launch(scope, linked)) })
    }
    return lines
  }

  /** 把已接入但版本落后的环境更新到当前版本。 */
  update(scope: EnvironmentScope): string[] {
    const lines: string[] = []
    const done = new Set<string>()
    const app = scope === 'user' ? this.markerVersion(this.appDir) : undefined
    if (app !== undefined && isOlder(app)) {
      this.installApp()
      lines.push(`系统 → ${this.appDir}`)
    }
    for (const agent of AGENT_IDS) {
      const target = this.target(agent, scope)
      if (!done.has(target.skillPath) && this.skillStatus(target).state === 'outdated') {
        this.writeSkill(target.skillPath, isLegacyLink(legacyPath(target.skillPath)))
        lines.push(`技能 → ${target.skillPath}`)
      }
      if (!done.has(target.mcpPath) && this.mcpStatus(target).state === 'outdated') {
        // 用 --link 接入的只是换名，仍指向当前安装位置。
        const linked = this.isLinked(target)
        if (scope === 'user' && !linked && app === undefined && !lines.some((line) => line.startsWith('系统'))) this.installApp()
        try {
          target.config.write(this.launch(scope, linked))
          lines.push(`MCP → ${target.mcpPath}`)
        } catch (error) {
          // 后台更新时可能找不到 claude 命令。旧名的服务启动的已经是新程序，留到下次再改名。
          if (!(error instanceof EnvironmentError) || target.config.read().renamed !== true) throw error
          lines.push(`MCP（${AGENTS[agent].label}）暂时保留旧名：${error.message}`)
        }
      }
      if (target.panelPath !== undefined && this.panelNeedsUpdate(target, target.panelPath)) {
        // 与 MCP 服务用同一份程序：用 --link 接入时没有系统副本。
        this.writePanel(target.agent, target.panelPath, target.config.read().launch ?? this.launch(scope, false))
        lines.push(`面板 → ${target.panelPath}`)
      }
      done.add(target.skillPath).add(target.mcpPath)
    }
    return lines
  }

  /**
   * 卸载若干环境。多个 agent 共用的落点，只要还有未被选中的 agent 在用就保留。
   * @returns 逐条可读的结果。
   */
  uninstall(agents: readonly AgentId[], scope: EnvironmentScope, options: { readonly dryRun?: boolean } = {}): string[] {
    const selected = agents.map((agent) => this.target(agent, scope))
    const others = AGENT_IDS.filter((agent) => !agents.includes(agent)).map((agent) => this.target(agent, scope))
    const touched = new Set(selected.flatMap((target) => [target.skillPath, target.mcpPath]))
    const isOurs = (part: EnvironmentPart): boolean => part.state === 'current' || part.state === 'outdated'
    // 先算完再删，避免删除过程影响“是否仍在使用”的判断。
    const keptBy = (path: string): string[] => others
      .filter((other) => other.skillPath === path
        ? !touched.has(other.mcpPath) && isOurs(this.mcpStatus(other))
        : other.mcpPath === path && !touched.has(other.skillPath) && isOurs(this.skillStatus(other)))
      .map((other) => AGENTS[other.agent].label)
    const plan = new Map<string, { line: string; effect?: () => void }>()
    const consider = (kind: string, path: string, part: EnvironmentPart, effect: () => void): void => {
      if (plan.has(path) || part.state === 'absent') return
      if (part.state === 'foreign') plan.set(path, { line: `跳过${kind}：${path} 的内容来源不明` })
      else if (part.state === 'unreadable') plan.set(path, { line: `跳过${kind}：无法解析 ${path}，请手工检查` })
      else {
        const users = keptBy(path)
        if (users.length > 0) plan.set(path, { line: `保留${kind}：${users.join(' / ')} 仍在使用 ${path}` })
        else plan.set(path, { line: `移除${kind}：${path}`, effect })
      }
    }
    for (const target of selected) {
      consider('技能', target.skillPath, this.skillStatus(target), () => { this.removeLegacy(target.skillPath); rmSync(target.skillPath, { recursive: true, force: true }) })
      consider(' MCP ', target.mcpPath, this.mcpStatus(target), () => { target.config.remove() })
      const { panelPath } = target
      if (panelPath !== undefined) consider('面板', panelPath, this.panelStatus(panelPath), () => { this.removeLegacy(panelPath); rmSync(panelPath, { recursive: true, force: true }) })
    }
    if (options.dryRun !== true) {
      for (const { effect } of plan.values()) effect?.()
      if (scope === 'user') this.removeUnusedApp()
    }
    return plan.size === 0 ? ['没有需要卸载的内容'] : [...plan.values()].map(({ line }) => line)
  }

  /** 用户级接入中由本系统写入的各份内容的版本；链接到其他位置的不算。 */
  managedVersions(): string[] {
    const skills = AGENT_IDS.map((agent) => this.target(agent, 'user').skillPath)
    const paths = new Set([this.appDir, ...skills, ...skills.map(legacyPath)])
    return [...paths].flatMap((path) => {
      if (lstatSync(path, { throwIfNoEntry: false })?.isDirectory() !== true) return []
      return this.markerVersion(path) ?? []
    })
  }

  /** 当前程序是否就是用户级接入使用的系统副本。 */
  isAppCopy(): boolean {
    return existsSync(this.appDir) && realpathSync(this.appDir) === realpathSync(PACKAGE_ROOT)
  }

  /** Claude Code 插件的完整名字，含它来自的市场。 */
  claudePluginId(): string {
    const plugins = parseObject(readText(join(this.userDir, '.claude', 'plugins', 'installed_plugins.json')))?.plugins
    return (isObject(plugins) ? Object.keys(plugins).find(isOwnPlugin) : undefined) ?? SKILL_NAME
  }

  /** Gemini CLI 扩展的名字；还没有更新过的扩展用旧名。 */
  geminiExtension(): string {
    return existsSync(join(this.userDir, '.gemini', 'extensions', LEGACY_NAME)) ? LEGACY_NAME : SKILL_NAME
  }

  private target(agent: AgentId, scope: EnvironmentScope): Target {
    const base = scope === 'user' ? this.userDir : this.projectDir
    const spec = AGENTS[agent]
    const { file, format } = spec.mcp[scope]
    const panel = spec.panel?.[scope]
    let mcpPath = join(base, ...file.split('/'))
    // OpenCode 同时支持 .json 与 .jsonc，沿用用户已有的那一个。
    if (format === 'opencode' && !existsSync(mcpPath) && existsSync(`${mcpPath}c`)) mcpPath += 'c'
    const copies = [this.appDir, PACKAGE_ROOT].map((root) => join(root, 'lib', 'cli.js'))
    const owns: Owns = (launch) => launch !== undefined && (isOwnLaunch(launch) || copies.includes(launch.args[0] ?? ''))
    const config = format === 'codex-toml' ? codexConfig(mcpPath) : format === 'claude-cli' ? claudeConfig(mcpPath, owns) : jsonConfig(mcpPath, format, owns)
    return {
      agent, scope, skillPath: join(base, ...spec.skills.split('/'), SKILL_NAME), mcpPath, config,
      ...(panel === undefined ? {} : { panelPath: join(base, ...panel.split('/')) }),
    }
  }

  /**
   * 启动 MCP 服务的命令。用户级指向本机的系统副本，离线可用；项目级配置会随仓库
   * 共享，不能含本机路径，因此用固定版本的 npx。
   */
  private launch(scope: EnvironmentScope, link: boolean): Launch {
    if (link) return { command: 'node', args: [join(PACKAGE_ROOT, 'lib', 'cli.js'), 'mcp'] }
    if (scope === 'user') return { command: 'node', args: [join(this.appDir, 'lib', 'cli.js'), 'mcp'] }
    return { command: 'npx', args: ['-y', `${PACKAGE_NAME}@${packageVersion()}`, 'mcp'] }
  }

  /** MCP 服务是否直接运行当前安装位置的程序。 */
  private isLinked({ scope, config }: Target): boolean {
    const { launch } = config.read()
    return launch !== undefined && JSON.stringify(launch) === JSON.stringify(this.launch(scope, true))
  }

  /** 由旧版本写入、还没有换成新名的内容。 */
  private legacyVersion(path: string): string | undefined {
    const legacy = legacyPath(path)
    return this.markerVersion(legacy) ?? (isLegacyLink(legacy) ? packageVersion() : undefined)
  }

  /** 新名的内容写好后，移除旧名的那一份，避免 agent 看到两份同名功能。 */
  private removeLegacy(path: string): void {
    if (this.legacyVersion(path) !== undefined) rmSync(legacyPath(path), { recursive: true, force: true })
  }

  private markerVersion(path: string): string | undefined {
    const marker = parseObject(readText(join(path, MARKER)) ?? readText(join(path, LEGACY_MARKER)))
    return typeof marker?.version === 'string' ? marker.version : undefined
  }

  private skillStatus({ skillPath: path }: Target): EnvironmentPart {
    const stat = lstatSync(path, { throwIfNoEntry: false })
    const legacy = this.legacyVersion(path)
    if (stat === undefined) return legacy === undefined ? { state: 'absent', path } : { state: 'outdated', path, version: legacy }
    if (stat.isSymbolicLink()) {
      const ours = existsSync(path) && realpathSync(path) === realpathSync(SKILL_SOURCE)
      return ours ? { state: 'current', path, version: packageVersion() } : { state: 'foreign', path }
    }
    const version = this.markerVersion(path)
    if (version === undefined) return { state: 'foreign', path }
    return { state: isOlder(version) || legacy !== undefined ? 'outdated' : 'current', path, version }
  }

  private panelStatus(path: string): EnvironmentPart {
    if (lstatSync(path, { throwIfNoEntry: false }) === undefined) {
      const legacy = this.legacyVersion(path)
      return legacy === undefined ? { state: 'absent', path } : { state: 'outdated', path, version: legacy }
    }
    const version = this.markerVersion(path)
    if (version === undefined) return { state: 'foreign', path }
    return { state: isOlder(version) ? 'outdated' : 'current', path, version }
  }

  /** 面板落后，或 MCP 服务是还没有面板的旧版本接入的。 */
  private panelNeedsUpdate(target: Target, path: string): boolean {
    const { state } = this.panelStatus(path)
    return state === 'outdated' || (state === 'absent' && ['current', 'outdated'].includes(this.mcpStatus(target).state))
  }

  private mcpStatus({ mcpPath: path, scope, config }: Target): EnvironmentPart {
    let current: ReturnType<McpConfig['read']>
    try {
      current = config.read()
    } catch {
      // 一个 agent 的配置读不了（例如没有权限），不应让整个面板无法打开。
      return { state: 'unreadable', path }
    }
    const { present, launch, unreadable, stale, renamed } = current
    if (unreadable === true) return { state: 'unreadable', path }
    if (!present) return { state: 'absent', path }
    if (launch === undefined) return { state: 'foreign', path }
    const same = (other: Launch): boolean => JSON.stringify([other.command, other.args]) === JSON.stringify([launch.command, launch.args])
    if (renamed === true) return { state: 'outdated', path }
    if (same(this.launch(scope, true))) return { state: 'current', path, version: packageVersion() }
    if (same(this.launch(scope, false))) {
      if (stale === true) return { state: 'outdated', path }
      if (scope === 'project') return { state: 'current', path, version: packageVersion() }
      const version = this.markerVersion(this.appDir)
      return { state: isOlder(version) ? 'outdated' : 'current', path, ...(version === undefined ? {} : { version }) }
    }
    const pinned = scope === 'project' ? launch.args.find((arg) => arg.startsWith(`${PACKAGE_NAME}@`))?.slice(PACKAGE_NAME.length + 1) : undefined
    if (pinned !== undefined && !isOlder(pinned)) return { state: 'current', path, version: pinned }
    return { state: isOwnLaunch(launch) ? 'outdated' : 'foreign', path }
  }

  /** agent 自带的插件或扩展机制已安装的版本。 */
  private nativeVersion(agent: AgentId): string | undefined {
    if (agent === 'claude') {
      const plugins = parseObject(readText(join(this.userDir, '.claude', 'plugins', 'installed_plugins.json')))?.plugins
      if (!isObject(plugins)) return undefined
      const id = Object.keys(plugins).find(isOwnPlugin)
      const installs = id === undefined ? undefined : plugins[id]
      const first: unknown = Array.isArray(installs) ? installs[0] : undefined
      return isObject(first) ? String(first.version ?? '?') : undefined
    }
    if (agent === 'gemini') {
      const text = readText(join(this.userDir, '.gemini', 'extensions', this.geminiExtension(), 'gemini-extension.json'))
      return text === undefined ? undefined : String(parseObject(text)?.version ?? '?')
    }
    return undefined
  }

  private writeSkill(path: string, link: boolean): void {
    if (!link) {
      replaceDirectory(path, (staging) => { cpSync(SKILL_SOURCE, staging, { recursive: true, filter: isDistributable }) })
      this.removeLegacy(path)
      return
    }
    mkdirSync(dirname(path), { recursive: true })
    rmSync(path, { recursive: true, force: true })
    // Windows 普通用户无权建目录符号链接，junction 不需要额外权限。
    symlinkSync(SKILL_SOURCE, path, process.platform === 'win32' ? 'junction' : 'dir')
    this.removeLegacy(path)
  }

  /** 面板插件只负责显示，数据与操作都通过安装时记下的命令交给 `algohone`。 */
  private writePanel(agent: AgentId, path: string, launch: Launch): void {
    this.fillPanel(agent, path, launch)
    this.removeLegacy(path)
  }

  private fillPanel(agent: AgentId, path: string, { command, args }: Launch): void {
    if (agent === 'claude') {
      replaceDirectory(path, (staging) => {
        cpSync(CLAUDE_PANEL_SOURCE, staging, { recursive: true })
        const manifest = join(staging, '.claude-plugin', 'plugin.json')
        writeFileSync(manifest, `${JSON.stringify({ ...parseObject(readText(manifest)), version: packageVersion() }, null, 2)}\n`)
        writeFileSync(join(staging, 'hooks', 'cli.js'), `export const AHO = ${JSON.stringify([command, ...args.slice(0, -1)])}\n`)
      })
      return
    }
    const manifest = {
      name: 'algohone-panel', version: packageVersion(), private: true, type: 'module',
      exports: { './tui': './tui.tsx' },
      aho: [command, ...args.slice(0, -1)],
    }
    replaceDirectory(path, (staging) => {
      cpSync(OPENCODE_PANEL_SOURCE, join(staging, 'tui.tsx'))
      writeFileSync(join(staging, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    })
  }

  /** 没有任何用户级环境再指向系统副本时把它一并移除；用户数据在同级其他目录，不受影响。 */
  private removeUnusedApp(): void {
    if (this.markerVersion(this.appDir) === undefined || this.isAppCopy()) return
    const inUse = AGENT_IDS.some((agent) => ['current', 'outdated'].includes(this.mcpStatus(this.target(agent, 'user')).state))
    if (!inUse) rmSync(this.appDir, { recursive: true, force: true })
  }

  private installApp(): void {
    // 从系统副本自身运行时它就是最新的，不能边运行边替换。
    if (this.isAppCopy()) return
    replaceDirectory(this.appDir, (staging) => {
      for (const name of APP_CONTENT) {
        const source = join(PACKAGE_ROOT, name)
        if (existsSync(source)) cpSync(source, join(staging, name), { recursive: true, filter: isDistributable })
      }
    })
  }
}
