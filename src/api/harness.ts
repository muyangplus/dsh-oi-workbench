/**
 * DeepSeek Harness 的接入：本系统是它的插件，由 `dsh plugin` 命令安装到某个 profile 中。
 *
 * 其他 agent 的接入是写入技能目录与 MCP 配置，见 `environments.ts`。这里不直接改 DeepSeek Harness 的文件，
 * 只读取安装状态，安装与移除都交给 `dsh` 命令。
 *
 * @module @muyangplus/algohone/api/harness
 */
import { existsSync, readdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import type { EnvironmentPart, HarnessEntry } from './contract.js'
import { compareVersions, EnvironmentError, isObject, PACKAGE_NAME, PACKAGE_ROOT, packageVersion, parseObject, readText } from './environments.js'
import { LEGACY_PACKAGES } from './legacy.js'
import { failure, npmEnv, run } from './update-source.js'

export const HARNESS_ID = 'dsh'
export const HARNESS_LABEL = 'DeepSeek Harness'

/** 启动时的版本：插件在 DeepSeek Harness 中卸载自己后，磁盘上已经读不到版本，仍要能重新接入。 */
const RUNNING_VERSION = packageVersion()
const currentVersion = (): string => packageVersion() || RUNNING_VERSION

const TIMEOUT_MS = 10 * 60_000
/** 没有安装过时使用的 profile：网页版，其次是桌面版。 */
const DEFAULT_PROFILES = ['web', 'desktop'] as const

/** 一个 profile 中安装的本插件。 */
interface Installed {
  readonly name: string
  /** `package.json` 中登记的来源：版本范围、`github:` 或 `link:` 等。 */
  readonly spec: string
  readonly version: string | undefined
}

/** npm 的版本范围不含冒号与斜线，其余写法来自 GitHub、网址或本机目录。 */
const isRegistrySpec = (spec: string): boolean => !/[:/]/.test(spec)

/** 与 DeepSeek Harness 相同的数据目录：环境变量 `DSH_HOME`，默认 `~/.dsh`。 */
function harnessHome(): string {
  const configured = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return resolve(configured.replace(/^~(?=$|[\\/])/, () => homedir()))
}

/** 作为 DeepSeek Harness 插件安装时所在的 profile。 */
export function currentProfile(): { readonly name: string; readonly fromRegistry: boolean } | undefined {
  const match = /^(.*[\\/]profiles[\\/]([\w.-]+))[\\/]node_modules[\\/]/.exec(PACKAGE_ROOT)
  if (match === null) return undefined
  const manifest = parseObject(readText(join(match[1]!, 'package.json')))
  if (!isObject(manifest?.dsh)) return undefined
  const dependencies = isObject(manifest.dependencies) ? manifest.dependencies : {}
  const spec = dependencies[PACKAGE_NAME]
  return { name: match[2]!, fromRegistry: typeof spec === 'string' && isRegistrySpec(spec) }
}

/** 正在运行本程序的 `dsh` 脚本；不是由 `dsh` 命令启动时为 `undefined`。 */
export function runningLauncher(): string | undefined {
  const launcher = process.argv[1]
  return launcher !== undefined && existsSync(launcher) && /[\\/]@deepseek-ai[\\/]dsh[\\/]/.test(realpathSync(launcher)) ? launcher : undefined
}

function hasCommand(): boolean {
  const names = process.platform === 'win32' ? ['dsh.cmd', 'dsh.exe'] : ['dsh']
  return (process.env.PATH ?? '').split(delimiter).some((dir) => dir !== '' && names.some((name) => existsSync(join(dir, name))))
}

/** 查询、安装与移除 DeepSeek Harness 中的本插件。 */
export class HarnessPlugin {
  private readonly profiles = join(harnessHome(), 'profiles')

  /** 接入状态；只读本地文件。 */
  entry(): HarnessEntry {
    const profile = this.profile()
    return {
      agent: HARNESS_ID, label: HARNESS_LABEL, scope: 'user', profile,
      plugin: this.status(profile), command: manual(this.addArgs(profile)),
    }
  }

  /**
   * 安装或更新插件。
   * @param flags 附加给 pnpm 的参数，用于指定源与代理。
   * @returns 逐条可读的结果。
   */
  async install(flags: readonly string[] = [], options: { readonly dryRun?: boolean } = {}): Promise<string[]> {
    const profile = this.profile()
    const legacy = this.installed(profile, LEGACY_PACKAGES)
    const lines = [`插件 → ${this.path(profile)}`, ...legacy.map(({ name }) => `移除旧名的插件：${name}`)]
    if (options.dryRun === true) return lines
    await this.call(this.addArgs(profile), flags)
    // 新的装好后才移除旧名的，中途失败时原来的仍然可用。
    if (legacy.length > 0) await this.call(pluginArgs(profile, 'remove', ...legacy.map(({ name }) => name)))
    return lines
  }

  /**
   * 移除插件，包括旧名的。
   * @returns 逐条可读的结果。
   */
  async uninstall(options: { readonly dryRun?: boolean } = {}): Promise<string[]> {
    const profile = this.profile()
    const names = this.installed(profile).map(({ name }) => name)
    if (names.length === 0) return ['没有需要卸载的内容']
    if (options.dryRun !== true) await this.call(pluginArgs(profile, 'remove', ...names))
    return [`移除插件：${names.join('、')}（profile ${profile}）`]
  }

  /** 要处理的 profile：正在运行的、已经装有本插件的，最后是默认的。 */
  private profile(): string {
    const current = currentProfile()
    if (current !== undefined) return current.name
    let names: string[] = []
    try {
      names = readdirSync(this.profiles).sort()
    } catch {
      // 还没有运行过 DeepSeek Harness。
    }
    const known = [...DEFAULT_PROFILES.filter((name) => names.includes(name)), ...names.filter((name) => !(DEFAULT_PROFILES as readonly string[]).includes(name))]
    return known.find((name) => this.installed(name).length > 0) ?? DEFAULT_PROFILES.find((name) => names.includes(name)) ?? DEFAULT_PROFILES[0]
  }

  private path(profile: string, name = PACKAGE_NAME): string {
    return join(this.profiles, profile, 'node_modules', ...name.split('/'))
  }

  /** profile 中登记的本插件，包括旧名的。 */
  private installed(profile: string, names: readonly string[] = [PACKAGE_NAME, ...LEGACY_PACKAGES]): Installed[] {
    let dependencies: unknown
    try {
      dependencies = parseObject(readText(join(this.profiles, profile, 'package.json')))?.dependencies
    } catch {
      // 一个 profile 读不了，不应让整个面板无法打开。
    }
    if (!isObject(dependencies)) return []
    return names.flatMap((name) => {
      const spec = dependencies[name]
      if (typeof spec !== 'string') return []
      const version = parseObject(readText(join(this.path(profile, name), 'package.json')))?.version
      return [{ name, spec, version: typeof version === 'string' ? version : undefined }]
    })
  }

  private status(profile: string): EnvironmentPart {
    const found = this.installed(profile)
    const [first] = found
    if (first === undefined) return { state: 'absent', path: this.path(profile) }
    // 链接到本机目录的由开发者自己管理。
    const older = !first.spec.startsWith('link:') && compareVersions(first.version ?? '', currentVersion()) < 0
    return {
      state: older || found.some(({ name }) => name !== PACKAGE_NAME) ? 'outdated' : 'current',
      path: this.path(profile, first.name),
      ...(first.version === undefined ? {} : { version: first.version }),
    }
  }

  /** 从 GitHub 等位置安装的沿用原来的来源，其余安装与当前程序相同的版本。 */
  private addArgs(profile: string): string[] {
    const spec = this.installed(profile, [PACKAGE_NAME])[0]?.spec
    return pluginArgs(profile, 'add', spec === undefined || isRegistrySpec(spec) ? `${PACKAGE_NAME}@${currentVersion()}` : spec)
  }

  private async call(args: readonly string[], flags: readonly string[] = []): Promise<void> {
    const launcher = runningLauncher()
    if (launcher === undefined && !hasCommand()) {
      throw new EnvironmentError(`没有找到 dsh 命令，请在可以运行 DeepSeek Harness 的终端里执行：${manual(args)}`)
    }
    const [command, first] = launcher === undefined ? ['dsh', []] : [process.execPath, [launcher]]
    const result = await run(command, [...first, ...args, ...flags], { cwd: homedir(), timeout: TIMEOUT_MS, env: npmEnv() })
    if (!result.ok) throw new EnvironmentError(`dsh 命令执行失败：${failure(result)}。可以手工运行：${manual(args)}`)
  }
}

function pluginArgs(profile: string, ...args: readonly string[]): string[] {
  return ['plugin', '--profile', profile, ...args]
}

function manual(args: readonly string[]): string {
  return `dsh ${args.join(' ')}`
}
