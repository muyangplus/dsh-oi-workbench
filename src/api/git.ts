/**
 * 用 git 保存题目的版本。只做四件事：查看改动、保存、退回、推送到已配置好的远程仓库。
 * 分支、合并与冲突交给 agent 或 git 自己处理，这里遇到时停下并说明。
 *
 * 登录沿用本机 git 的配置，不读取也不保存账号和令牌。
 *
 * @module @muyangplus/algohone/api/git
 */
import { execFile } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import type { GitChange, GitDiff, GitProblem, GitPushPlan, GitState, GitVersion, GitVisibility } from './contract.js'
import { listNames } from './progress.js'

/** 无法完成的操作；消息直接显示给用户。 */
export class GitError extends Error {}

/** `--pathspec-from-file` 从这个版本开始提供。 */
const MINIMUM = [2, 26] as const

/** GitHub 拒收更大的文件，一旦进入历史就很难去掉。 */
const MAX_FILE_BYTES = 100 * 1024 * 1024

const MAX_DIFF_CHARS = 200_000
const MAX_LISTED_FILES = 200
const MAX_NAMED_FILES = 12
const MAX_VERSIONS = 100
const LOCAL_TIMEOUT_MS = 60_000
const NETWORK_TIMEOUT_MS = 10 * 60_000
const VISIBILITY_TIMEOUT_MS = 20_000

/** 可以重新生成的内容，没有版本记录时不保存。 */
const GENERATED = /(?:^|\/)(?:data-backup|\.aho|__pycache__)\/|\.(?:exe|o|obj|py[cod])$/i

/** `data/` 中除此之外的文件都算测试数据；checker 等源码与配置是题目的一部分，照常保存。 */
const DATA_SOURCE = /(?:^|\/)\.[^/]*$|\.(?:c|cc|cpp|cxx|h|hpp|py|java|ya?ml|json|md)$/i

/** 新仓库的 `.gitignore`。测试数据由面板按题决定是否保存，写在这里可以避免 agent 顺手提交。 */
const IGNORE = `# 可以重新生成的内容
data/
data-backup/
.aho/
__pycache__/
*.exe
*.o
`

/** 换行符属于数据的一部分，不能让 git 转换。 */
const ATTRIBUTES = `*.in  -text
*.out -text
*.ans -text
`

interface RunOptions {
  readonly cwd: string
  readonly input?: string
  readonly env?: NodeJS.ProcessEnv
  readonly timeoutMs?: number
}

interface GitResult {
  readonly ok: boolean
  readonly stdout: string
  readonly stderr: string
}

/** 去掉地址里的账号与令牌。 */
function hideCredentials(text: string): string {
  return text.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^/\s@]+@/gi, '$1')
}

/** 执行 git。不等待输入：需要密码时直接失败，而不是挂起。 */
function git(args: readonly string[], options: RunOptions): Promise<GitResult> {
  const env: NodeJS.ProcessEnv = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1', ...options.env }
  // 从 git 钩子里启动时会带上这些变量，指向别的仓库。
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_PREFIX']) delete env[name]
  return new Promise((done) => {
    const child = execFile('git', ['--no-optional-locks', '-c', 'core.quotePath=false', ...args], {
      cwd: options.cwd, env, timeout: options.timeoutMs ?? LOCAL_TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, encoding: 'utf8', windowsHide: true,
    }, (error, stdout, stderr) => {
      const timedOut = error !== null && error.killed === true
      const reason = timedOut ? '操作超时' : stderr.trim() || error?.message || ''
      done({ ok: error === null, stdout, stderr: hideCredentials(reason) })
    })
    child.stdin?.on('error', () => undefined)
    child.stdin?.end(options.input ?? '')
  })
}

const lines = (text: string): string[] => text.split('\0').filter((item) => item !== '')
const pathList = (files: readonly string[]): string => files.map((file) => `${file}\0`).join('')
const FROM_STDIN = ['--pathspec-from-file=-', '--pathspec-file-nul'] as const

/** 题目有没有生成器，规则与 `make_data.py` 相同。 */
async function hasGenerator(dir: string): Promise<boolean> {
  if (listNames(join(dir, 'generator')).some((name) => /^gen.*\.(?:py|cpp)$/.test(name) && !name.startsWith('gen_small.'))) return true
  try {
    return Boolean((JSON.parse(await readFile(join(dir, 'spec.json'), 'utf8')) as { generator?: unknown }).generator)
  } catch {
    return false
  }
}

/** `data/` 中的全部文件，相对题目目录。 */
function dataFiles(dir: string, folder = 'data'): string[] {
  let entries
  try {
    entries = readdirSync(join(dir, folder), { withFileTypes: true })
  } catch {
    return []
  }
  return entries.flatMap((entry) => (entry.isDirectory() ? dataFiles(dir, `${folder}/${entry.name}`) : [`${folder}/${entry.name}`]))
}

/** 把路径按所属题目分组；题目不会互相嵌套。一次分好，避免每道题都把整个仓库的文件看一遍。 */
function groupByPrefix<T>(items: Iterable<T>, pathOf: (item: T) => string, prefixes: readonly string[]): ReadonlyMap<string, readonly T[]> {
  const groups = new Map<string, T[]>(prefixes.map((prefix) => [prefix, []]))
  for (const item of items) {
    const path = pathOf(item)
    for (let end = path.indexOf('/'); end >= 0; end = path.indexOf('/', end + 1)) {
      const group = groups.get(path.slice(0, end + 1))
      if (group === undefined) continue
      group.push(item)
      break
    }
  }
  return groups
}

/** 同一进程内的写操作依次执行，避免争用 git 的锁。 */
let queue: Promise<unknown> = Promise.resolve()
function exclusive<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run)
  queue = result.catch(() => undefined)
  return result
}

interface Repository {
  /** 仓库根目录。 */
  readonly top: string
  /** 工作台根目录相对仓库根目录的前缀，非空时以 `/` 结尾。 */
  readonly prefix: string
}

export class ProblemHistory {
  constructor(private readonly rootDir: string) {}

  /**
   * 工作台的仓库与各题的改动。
   * @param problems - 题目相对工作台根目录的路径。
   */
  async state(problems: readonly string[]): Promise<GitState> {
    const unavailable = await this.unavailable()
    if (unavailable !== undefined) return { status: 'unavailable', reason: unavailable, problems: [] }
    const repo = await this.find(this.rootDir)
    if (repo === undefined) return { status: 'none', problems: [] }
    const scope = repo.prefix === '' ? '.' : repo.prefix
    const [changes, tracked, branch, blocked, remote] = await Promise.all([
      this.changes(repo, scope), this.tracked(repo, scope), this.branch(repo), this.blocked(repo), this.remote(repo),
    ])
    const prefixes = problems.map((name) => `${repo.prefix}${name}/`)
    const [changesOf, trackedOf] = [groupByPrefix(changes, ({ path }) => path, prefixes), groupByPrefix(tracked, (path) => path, prefixes)]
    const entries = await Promise.all(problems.map(async (name, index): Promise<GitProblem> => {
      const prefix = prefixes[index]!
      const own = new Set(trackedOf.get(prefix))
      const files = this.select(prefix, changesOf.get(prefix)!, own)
      const data = dataFiles(join(this.rootDir, name))
      const { leftOut, ignored } = this.unsavedData(repo, prefix, changesOf.get(prefix)!, own, files)
      return {
        name,
        saved: own.size > 0,
        changed: files.length,
        files: files.slice(0, MAX_LISTED_FILES).map((file) => ({ ...file, path: file.path.slice(prefix.length) })),
        data: leftOut.length > 0 ? 'unsaved' : data.length > 0 ? 'saved' : 'none',
        ignored: ignored.length,
        ignoredFiles: ignored.slice(0, MAX_NAMED_FILES).map((path) => path.slice(prefix.length)),
        generator: await hasGenerator(join(this.rootDir, name)),
      }
    }))
    return {
      status: 'ready',
      top: repo.top,
      ...(branch === undefined ? {} : { branch }),
      ...(blocked === undefined ? {} : { blocked }),
      ...(remote === undefined ? {} : { remote, outgoing: await this.outgoing(repo, remote) }),
      problems: entries,
    }
  }

  /** 把工作台根目录变成 git 仓库。 */
  init(): Promise<string> {
    return exclusive(async () => {
      const unavailable = await this.unavailable()
      if (unavailable !== undefined) throw new GitError(unavailable)
      if (await this.find(this.rootDir) !== undefined) throw new GitError('工作台目录已经在 git 仓库中')
      await this.requireIdentity(this.rootDir)
      const configured = (await git(['config', '--get', 'init.defaultBranch'], { cwd: this.rootDir })).stdout.trim()
      await this.must([...(configured === '' ? ['-c', 'init.defaultBranch=main'] : []), 'init'], this.rootDir, '无法创建 git 仓库')
      const created: string[] = []
      for (const [name, text] of [['.gitignore', IGNORE], ['.gitattributes', ATTRIBUTES]] as const) {
        if (existsSync(join(this.rootDir, name))) continue
        await writeFile(join(this.rootDir, name), text, 'utf8')
        created.push(name)
      }
      if (created.length > 0) await this.commit(await realpath(this.rootDir), created, '开始记录版本')
      return '已创建 git 仓库，现在可以保存题目的版本'
    })
  }

  /**
   * 保存一道或多道题的当前内容。
   * @param dirs - 题目目录的真实路径。
   * @param options.data - 连同测试数据保存。
   * @param options.ignored - 用户看过并同意提交的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
   * @param options.all - 保存全部题目：不归这个仓库管理的跳过并说明，不影响其余题目。
   */
  save(dirs: readonly string[], options: { readonly message?: string; readonly data?: boolean; readonly ignored?: number; readonly all?: boolean } = {}): Promise<string> {
    return exclusive(async () => {
      const skipped: string[] = []
      const { repo, prefixes } = await this.locate(dirs, options.all === true ? skipped : undefined)
      await this.requireWritable(repo)
      const saved = await this.saveFiles(repo, prefixes, options.message, options.data === true, options.ignored)
      const note = skipped.length === 0 ? '' : `。没有保存${skipped.join('、')}：不属于工作台的仓库，请在 agent 里管理它的版本`
      if (saved === undefined) throw new GitError(`没有需要保存的改动${note}`)
      return `${saved}${note}`
    })
  }

  /** 改动过这道题的版本，从新到旧。 */
  async versions(dir: string): Promise<readonly GitVersion[]> {
    const { repo, prefixes: [prefix] } = await this.locate([dir])
    if (!await this.hasCommits(repo)) return []
    const format = '--format=%H%x00%h%x00%an%x00%aI%x00%s'
    const log = await this.must(['log', '--no-color', '--no-show-signature', format, '-n', String(MAX_VERSIONS), '--', prefix!], repo.top, '无法读取历史版本')
    return log.split('\n').filter((line) => line !== '').map((line) => {
      const [id, short, author, at, message] = line.split('\0') as [string, string, string, string, string]
      return { id, short, author, at, message }
    })
  }

  /** 一个版本改了什么；不给版本时为尚未保存的改动。 */
  async diff(dir: string, version?: string): Promise<GitDiff> {
    const { repo, prefixes: [prefix] } = await this.locate([dir])
    const options = ['--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--stat=100', '--patch', `--relative=${prefix}`]
    let text = ''
    if (version !== undefined) {
      const id = await this.requireVersion(repo, version)
      text = await this.must(['show', '--no-show-signature', '--first-parent', '-m', '--format=', ...options, id, '--', prefix!], repo.top, '无法读取这个版本')
    } else {
      const created = this.select(prefix!, await this.changes(repo, prefix!), await this.tracked(repo, prefix!))
        .filter((file) => file.state === 'new')
      if (created.length > 0) text = `新文件：\n${created.slice(0, MAX_LISTED_FILES).map((file) => `  ${file.path.slice(prefix!.length)}`).join('\n')}\n\n`
      if (await this.hasCommits(repo)) text += await this.must(['diff', ...options, 'HEAD', '--', prefix!], repo.top, '无法比较改动')
    }
    return { text: text.slice(0, MAX_DIFF_CHARS).trim(), truncated: text.length > MAX_DIFF_CHARS }
  }

  /** 把一道题退回到旧版本。先保存当前内容，因此退回本身也能撤销。 */
  restore(dir: string, version: string): Promise<string> {
    return exclusive(async () => {
      const { repo, prefixes: [prefix] } = await this.locate([dir])
      await this.requireWritable(repo)
      const id = await this.requireVersion(repo, version)
      const target = lines(await this.must(['ls-tree', '-r', '-z', '--name-only', id, '--', prefix!], repo.top, '无法读取这个版本'))
      if (!target.includes(`${prefix}spec.json`)) throw new GitError('这个版本中还没有这道题，或者题目已被删除')
      const wanted = new Set(target)

      const before = await this.tracked(repo, prefix!)
      const pending = new Set(this.select(prefix!, await this.changes(repo, prefix!), before).map((file) => file.path))
      const unprotected = target.filter((file) => !before.has(file) && !pending.has(file) && existsSync(join(repo.top, file)))
      if (unprotected.length > 0) {
        const names = unprotected.slice(0, 5).map((file) => file.slice(prefix!.length)).join('、')
        throw new GitError(`退回会覆盖没有保存过的文件：${names}${unprotected.length > 5 ? ` 等 ${unprotected.length} 个` : ''}。请先把它们移走，或勾选「包含测试数据」保存一次`)
      }

      const backup = await this.saveFiles(repo, [prefix!], '退回前自动保存', false)
      const restoresData = this.keepsData(prefix!, wanted)
      const current = await this.tracked(repo, prefix!)
      const removed = [...current].filter((file) => !wanted.has(file) && (restoresData || !this.isData(prefix!, file)))
      await this.must(['checkout', '--quiet', id, ...FROM_STDIN], repo.top, '无法取回旧版本', pathList(target))
      if (removed.length > 0) await this.must(['rm', '--quiet', ...FROM_STDIN], repo.top, '无法移除旧版本中没有的文件', pathList(removed))
      const committed = await this.commit(repo.top, [...target, ...removed], `${basename(dir)} 退回到 ${id.slice(0, 7)}`)
      if (!committed && backup === undefined) throw new GitError('当前内容与这个版本相同')
      const data = restoresData ? '' : '。这个版本不含测试数据，data/ 没有改动，标程或生成器有变化时请重造数据'
      return `已退回到 ${id.slice(0, 7)}${backup === undefined ? '' : '，退回前的内容已自动保存为一个版本'}${data}`
    })
  }

  /** 推送前的核对：推到哪里、推送什么、仓库是否公开。 */
  async pushPlan(): Promise<GitPushPlan> {
    const { repo, remote, branch, target } = await this.pushTarget()
    const urls = (await this.must(['remote', 'get-url', '--push', '--all', remote.name], repo.top, '无法读取远程仓库地址')).trim().split(/\r?\n/)
    const levels = await Promise.all(urls.map((url) => visibilityOf(url, repo.top)))
    const visibility = (['public', 'unknown', 'private', 'local'] as const).find((level) => levels.includes(level))!
    const versions = await this.outgoing(repo, remote)
    const names = await this.hasCommits(repo)
      ? lines(await this.must(['log', '--format=', '--name-only', '--diff-filter=d', '-z', 'HEAD', '--not', `--remotes=${remote.name}`], repo.top, '无法列出要推送的内容'))
      : []
    const files = [...new Set(names.map((file) => file.trim()).filter(Boolean))]
    const ignored = await this.ignored(repo, files)
    return {
      remote: remote.name, urls: urls.map(hideCredentials), branch, target, visibility, versions, files: files.length,
      ignored: ignored.length, ignoredFiles: ignored.slice(0, MAX_NAMED_FILES),
    }
  }

  /**
   * 推送当前分支，不强制覆盖。
   * @param accepted - 用户在核对时看到并同意的可见性。推送前重新检查，变得更公开时拒绝。
   * @param ignored - 用户看过并同意推送的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
   */
  push(accepted: GitVisibility, ignored = 0): Promise<string> {
    return exclusive(async () => {
      const plan = await this.pushPlan()
      const risky = plan.visibility === 'public' || plan.visibility === 'unknown'
      if (risky && accepted !== plan.visibility) {
        throw new GitError(plan.visibility === 'public' ? '远程仓库是公开的，推送后任何人都能看到题目。没有推送，请重新核对' : '无法确认远程仓库是否公开。没有推送，请重新核对')
      }
      if (plan.ignored > ignored) {
        throw new GitError(`要推送的版本中有 ${plan.ignored} 个被 .gitignore 忽略的文件，例如 ${plan.ignoredFiles.slice(0, 3).join('、')}。没有推送，请重新核对`)
      }
      const { repo, remote, branch, target, upstream } = await this.pushTarget()
      const env = await sshWithoutPrompt(repo.top)
      const result = await git(['push', '--porcelain', ...(upstream ? [] : ['--set-upstream']), remote.name, `refs/heads/${branch}:refs/heads/${target}`], {
        cwd: repo.top, timeoutMs: NETWORK_TIMEOUT_MS, env,
      })
      if (!result.ok) throw new GitError(pushFailure(`${result.stderr}\n${hideCredentials(result.stdout)}`))
      return `已推送到 ${remote.name} 的 ${target} 分支`
    })
  }

  // ── 仓库 ─────────────────────────────────────────────────────────────────

  private async unavailable(): Promise<string | undefined> {
    if (!existsSync(this.rootDir)) return `工作台目录不存在：${this.rootDir}`
    const { ok, stdout } = await git(['--version'], { cwd: this.rootDir })
    if (!ok) return '没有找到 git，安装后重新打开面板'
    const [, major, minor] = /(\d+)\.(\d+)/.exec(stdout) ?? []
    const old = Number(major) < MINIMUM[0] || (Number(major) === MINIMUM[0] && Number(minor) < MINIMUM[1])
    return old ? `git 版本过低（${stdout.trim()}），需要 ${MINIMUM.join('.')} 或更高版本` : undefined
  }

  private async find(dir: string): Promise<Repository | undefined> {
    const { ok, stdout, stderr } = await git(['rev-parse', '--show-toplevel'], { cwd: dir })
    if (!ok) {
      if (/not a git repository/i.test(stderr)) return undefined
      throw new GitError(`无法读取 git 仓库：${stderr}`)
    }
    const top = await realpath(stdout.replace(/\r?\n$/, ''))
    const prefix = relative(top, await realpath(this.rootDir)).split(sep).join('/')
    return { top, prefix: prefix === '' ? '' : `${prefix}/` }
  }

  /**
   * 题目所在的仓库与题目在其中的前缀。
   * @param skipped - 给出时，不属于这个仓库的题目记在这里并略过，否则报错。
   */
  private async locate(dirs: readonly string[], skipped?: string[]): Promise<{ repo: Repository; prefixes: string[] }> {
    const unavailable = await this.unavailable()
    if (unavailable !== undefined) throw new GitError(unavailable)
    const repo = await this.find(this.rootDir)
    if (repo === undefined) throw new GitError('工作台目录还不是 git 仓库，请先开始记录版本')
    const prefixes = await Promise.all(dirs.map(async (dir) => {
      const path = relative(repo.top, dir).split(sep).join('/')
      const problem = (await this.find(dir))?.top !== repo.top ? `${basename(dir)} 自己是另一个 git 仓库，请在 agent 里管理它的版本`
        : path === '' || path.startsWith('../') ? `题目需要放在工作台目录的子目录中：${dir}` : undefined
      if (problem === undefined) return `${path}/`
      if (skipped === undefined) throw new GitError(problem)
      skipped.push(basename(dir))
      return undefined
    }))
    return { repo, prefixes: prefixes.filter((prefix) => prefix !== undefined) }
  }

  private async hasCommits(repo: Repository): Promise<boolean> {
    return (await git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { cwd: repo.top })).ok
  }

  private async branch(repo: Repository): Promise<string | undefined> {
    const { ok, stdout } = await git(['symbolic-ref', '--quiet', '--short', 'HEAD'], { cwd: repo.top })
    return ok ? stdout.trim() : undefined
  }

  /** 仓库处于合并等中间状态时不能保存。 */
  private async blocked(repo: Repository): Promise<string | undefined> {
    const names = [['MERGE_HEAD', '合并'], ['CHERRY_PICK_HEAD', '拣选'], ['REVERT_HEAD', '还原'], ['rebase-merge', '变基'], ['rebase-apply', '变基']] as const
    const paths = (await git(['rev-parse', ...names.flatMap(([name]) => ['--git-path', name])], { cwd: repo.top })).stdout.split('\n')
    for (const [index, [, label]] of names.entries()) {
      const path = paths[index]?.trim() ?? ''
      if (path !== '' && existsSync(resolve(repo.top, path))) return `仓库里有一次没有完成的${label}，请先在 agent 里处理完`
    }
    if (await this.branch(repo) === undefined) return '当前不在任何分支上，保存的版本可能丢失，请先在 agent 里切换到一个分支'
    return undefined
  }

  private async requireWritable(repo: Repository): Promise<void> {
    const blocked = await this.blocked(repo)
    if (blocked !== undefined) throw new GitError(blocked)
    await this.requireIdentity(repo.top)
  }

  private async requireIdentity(cwd: string): Promise<void> {
    if ((await git(['var', 'GIT_COMMITTER_IDENT'], { cwd })).ok) return
    throw new GitError('git 还不知道作者是谁，请先运行 git config --global user.name "你的名字" 与 git config --global user.email "你的邮箱"')
  }

  private async requireVersion(repo: Repository, version: string): Promise<string> {
    if (!/^[0-9a-f]{7,64}$/.test(version)) throw new GitError('版本编号无效')
    const { ok, stdout } = await git(['rev-parse', '--verify', '--quiet', `${version}^{commit}`], { cwd: repo.top })
    if (!ok) throw new GitError('没有找到这个版本')
    return stdout.trim()
  }

  // ── 改动 ─────────────────────────────────────────────────────────────────

  private async tracked(repo: Repository, scope: string): Promise<ReadonlySet<string>> {
    return new Set(lines(await this.must(['ls-files', '-z', '--', scope], repo.top, '无法读取 git 仓库')))
  }

  private async changes(repo: Repository, scope: string): Promise<readonly GitChange[]> {
    const text = await this.must(['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', scope], repo.top, '无法读取 git 仓库')
    return lines(text).map((item) => {
      const [code, path] = [item.slice(0, 2), item.slice(3)]
      return { path, state: code === '??' || code.includes('A') ? 'new' : code.includes('D') ? 'deleted' : 'modified' }
    })
  }

  /** 测试数据，不含放在 `data/` 中的 checker 等源码与配置。 */
  private isData(prefix: string, path: string): boolean {
    return path.startsWith(`${prefix}data/`) && !DATA_SOURCE.test(path)
  }

  private keepsData(prefix: string, tracked: ReadonlySet<string>): boolean {
    for (const file of tracked) if (this.isData(prefix, file)) return true
    return false
  }

  /**
   * 一道题中要保存的改动：已经保存过的文件，与没有被忽略的新文件。
   * 新的测试数据只在以前保存过数据时包含；被忽略的文件从不包含，由 {@link unsavedData} 列出。
   */
  private select(prefix: string, changes: readonly GitChange[], tracked: ReadonlySet<string>): GitChange[] {
    const keepsData = this.keepsData(prefix, tracked)
    return changes.filter(({ path }) => path.startsWith(prefix)
      // 以 / 结尾的是嵌套的仓库。
      && !path.endsWith('/')
      && (tracked.has(path) || (!GENERATED.test(path.slice(prefix.length)) && (keepsData || !this.isData(prefix, path)))))
  }

  /** `data/` 中既没有保存过、这次也不会保存的文件，以及其中被 `.gitignore` 忽略的。 */
  private unsavedData(repo: Repository, prefix: string, changes: readonly GitChange[], tracked: ReadonlySet<string>, selected: readonly GitChange[]): { leftOut: string[]; ignored: string[] } {
    const chosen = new Set(selected.map(({ path }) => path))
    const leftOut = dataFiles(join(repo.top, prefix)).map((file) => `${prefix}${file}`)
      .filter((path) => !tracked.has(path) && !chosen.has(path) && !GENERATED.test(path.slice(prefix.length)))
    // git status 列出全部没有被忽略的新文件。
    const visible = new Set(changes.map(({ path }) => path))
    return { leftOut, ignored: leftOut.filter((path) => !visible.has(path)) }
  }

  /** 给出的文件中被 `.gitignore` 忽略的，不论是否已经提交。 */
  private async ignored(repo: Repository, files: readonly string[]): Promise<string[]> {
    if (files.length === 0) return []
    // 这个命令不接受 GIT_LITERAL_PATHSPECS；没有匹配时退出码是 1，不算出错。
    const { ok, stdout, stderr } = await git(['check-ignore', '--no-index', '--stdin', '-z'], { cwd: repo.top, input: pathList(files), env: { GIT_LITERAL_PATHSPECS: undefined } })
    if (!ok && /^(?:fatal|error):/m.test(stderr)) throw new GitError(`无法核对忽略规则：${stderr}`)
    return lines(stdout)
  }

  private async saveFiles(repo: Repository, prefixes: readonly string[], message: string | undefined, withData: boolean, accepted = 0): Promise<string | undefined> {
    const [changes, tracked] = await Promise.all([this.changes(repo, '.'), this.tracked(repo, '.')])
    const [changesOf, trackedOf] = [groupByPrefix(changes, ({ path }) => path, prefixes), groupByPrefix(tracked, (path) => path, prefixes)]
    const ignored: string[] = []
    const groups = prefixes.map((prefix) => {
      const [own, known] = [changesOf.get(prefix)!, new Set(trackedOf.get(prefix))]
      const files = this.select(prefix, own, known)
      if (withData) {
        const data = this.unsavedData(repo, prefix, own, known, files)
        files.push(...data.leftOut.map((path): GitChange => ({ path, state: 'new' })))
        ignored.push(...data.ignored)
      }
      return { name: basename(prefix), files }
    }).filter(({ files }) => files.length > 0)
    if (ignored.length > accepted) {
      throw new GitError(`有 ${ignored.length} 个文件被 .gitignore 忽略：${ignored.slice(0, 5).join('、')}${ignored.length > 5 ? ' 等' : ''}。没有保存，确认要提交它们时再保存一次`)
    }
    const files = groups.flatMap((group) => group.files)
    if (files.length === 0) return undefined
    const large = files.filter(({ path, state }) => state !== 'deleted' && (statSync(join(repo.top, path), { throwIfNoEntry: false })?.size ?? 0) > MAX_FILE_BYTES)
    if (large.length > 0) {
      throw new GitError(`文件超过 100 MB，GitHub 不接收：${large.slice(0, 5).map(({ path }) => path).join('、')}。没有保存，请改用生成器，或单独保存这些文件`)
    }
    const names = groups.map(({ name }) => name)
    const title = message?.trim() || `更新 ${names.length > 3 ? `${names.slice(0, 3).join('、')} 等 ${names.length} 道题` : names.join('、')}`
    if (!await this.commit(repo.top, files.map(({ path }) => path), title, ignored.length > 0)) return undefined
    return `已保存 ${names.length === 1 ? `${names[0]} ` : `${names.length} 道题`}的 ${files.length} 个文件`
  }

  /** 只提交给出的文件，用户已经暂存的其他内容保持原样。没有变化时返回 false。只有 `force` 时才接受被忽略的新文件。 */
  private async commit(top: string, files: readonly string[], message: string, force = false): Promise<boolean> {
    // 已经从暂存区删除的文件，再次添加时 git 会报告找不到。
    const tracked = new Set(lines(await this.must(['ls-files', '-z'], top, '无法读取 git 仓库')))
    const [known, created] = [files.filter((file) => tracked.has(file)), files.filter((file) => !tracked.has(file) && existsSync(join(top, file)))]
    // --update 只更新已经保存过的文件，它们在被忽略的目录中时也可以；新文件由 git 再核对一次忽略规则。
    if (known.length > 0) await this.must(['add', '--update', ...FROM_STDIN], top, '无法保存', pathList(known))
    if (created.length > 0) await this.must(['add', ...(force ? ['--force'] : []), ...FROM_STDIN], top, '无法保存', pathList(created))
    const chosen = new Set(files)
    const staged = lines(await this.must(['diff', '--cached', '--name-only', '--no-renames', '-z'], top, '无法保存')).filter((file) => chosen.has(file))
    if (staged.length === 0) return false
    await this.must(['commit', '--quiet', '--only', '-m', message, ...FROM_STDIN], top, '无法保存', pathList(staged))
    return true
  }

  // ── 远程 ─────────────────────────────────────────────────────────────────

  /** 当前分支推送到的远程仓库；有多个又没有指定时为 undefined。 */
  private async remote(repo: Repository): Promise<{ name: string; url: string } | undefined> {
    const names = (await git(['remote'], { cwd: repo.top })).stdout.split('\n').filter((name) => name !== '')
    const branch = await this.branch(repo)
    const keys = [...(branch === undefined ? [] : [`branch.${branch}.pushRemote`]), 'remote.pushDefault', ...(branch === undefined ? [] : [`branch.${branch}.remote`])]
    const configured = await Promise.all(keys.map(async (key) => (await git(['config', '--get', key], { cwd: repo.top })).stdout.trim()))
    const name = configured.find((value) => names.includes(value)) ?? (names.length === 1 ? names[0] : names.find((value) => value === 'origin'))
    if (name === undefined) return undefined
    return { name, url: hideCredentials((await git(['remote', 'get-url', '--push', name], { cwd: repo.top })).stdout.trim()) }
  }

  private async pushTarget(): Promise<{ repo: Repository; remote: { name: string; url: string }; branch: string; target: string; upstream: boolean }> {
    const { repo } = await this.locate([])
    const [remote, branch] = await Promise.all([this.remote(repo), this.branch(repo)])
    if (branch === undefined) throw new GitError('当前不在任何分支上，请先在 agent 里切换到一个分支')
    if (remote === undefined) throw new GitError('还没有配置远程仓库。先建一个私有仓库，再运行 git remote add origin <仓库地址>')
    if (!await this.hasCommits(repo)) throw new GitError('还没有保存过版本')
    const [from, merge] = await Promise.all(['remote', 'merge'].map(async (key) => (await git(['config', '--get', `branch.${branch}.${key}`], { cwd: repo.top })).stdout.trim()))
    const upstream = from !== ''
    return { repo, remote, branch, upstream, target: from === remote.name && merge!.startsWith('refs/heads/') ? merge!.slice('refs/heads/'.length) : branch }
  }

  /** 远程仓库还没有的版本数，按上次与它联系时的情况计算。 */
  private async outgoing(repo: Repository, remote: { readonly name: string }): Promise<number> {
    return Number((await git(['rev-list', '--count', 'HEAD', '--not', `--remotes=${remote.name}`], { cwd: repo.top })).stdout.trim() || 0)
  }

  private async must(args: readonly string[], cwd: string, failure: string, input?: string): Promise<string> {
    const result = await git(args, { cwd, ...(input === undefined ? {} : { input }) })
    if (!result.ok) throw new GitError(`${failure}：${result.stderr}`)
    return result.stdout
  }
}

/** 密钥需要口令时直接失败。用户自己配置了 ssh 命令时不改动。 */
async function sshWithoutPrompt(cwd: string): Promise<NodeJS.ProcessEnv> {
  if (process.env.GIT_SSH_COMMAND || process.env.GIT_SSH) return {}
  if ((await git(['config', '--get', 'core.sshCommand'], { cwd })).stdout.trim() !== '') return {}
  return { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' }
}

function pushFailure(text: string): string {
  const detail = text.trim()
  if (/\[rejected\]|non-fast-forward|fetch first/i.test(detail)) return `远程仓库里有本机没有的版本。没有推送，请让 agent 拉取并合并后再推送\n${detail}`
  if (/could not read (?:Username|Password)|Authentication failed|Permission denied|terminal prompts disabled/i.test(detail)) {
    return `本机的 git 没有登录这个远程仓库。请先在终端里成功运行一次 git push\n${detail}`
  }
  if (/Host key verification failed/i.test(detail)) return `还没有信任这个远程仓库的主机。请先在终端里成功运行一次 git push\n${detail}`
  return `推送失败：${detail}`
}

/**
 * 把远程地址换成不登录也能访问的网页地址；本机目录返回 `local`，认不出时为 undefined。
 */
export async function anonymousUrl(url: string): Promise<string | undefined> {
  if (/^https?:\/\//i.test(url)) {
    const parsed = new URL(url)
    parsed.username = ''
    parsed.password = ''
    return parsed.href
  }
  if (/^file:\/\//i.test(url) || /^(?:[a-z]:)?[\\/]|^\.{1,2}[\\/]/i.test(url)) return 'local'
  const [, host, path] = /^ssh:\/\/(?:[^/@]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(url) ?? /^(?:[^/@:]+@)?([^/:]+):(?!:|\/\/)(.+)$/.exec(url) ?? []
  if (host === undefined || path === undefined || !/^[a-z0-9][a-z0-9.-]*$/i.test(host)) return undefined
  // 主机名可能是 ~/.ssh/config 里的别名。
  const real = await new Promise<string>((done) => {
    execFile('ssh', ['-G', host], { timeout: 5_000, windowsHide: true }, (error, stdout) => done(error === null ? /^hostname (\S+)$/m.exec(stdout)?.[1] ?? host : host))
  })
  // 这两个域名用 443 端口提供 SSH，网页在主域名上。
  const web = { 'ssh.github.com': 'github.com', 'altssh.gitlab.com': 'gitlab.com' }[real] ?? real
  return `https://${web}/${path.replace(/^\/+/, '')}`
}

/**
 * 仓库是否公开：不带任何登录信息读取一次。能读到就是公开的，要求登录就是没有公开，其他情况都算无法确认。
 */
export async function visibilityOf(url: string, cwd: string): Promise<GitVisibility> {
  const address = await anonymousUrl(url).catch(() => undefined)
  if (address === undefined) return 'unknown'
  if (address === 'local') return 'local'
  // 换成空的主目录，避免用到已保存的登录、.netrc 与地址改写；网络设置单独带上。
  const home = await mkdtemp(join(tmpdir(), 'aho-git-'))
  try {
    const settings: string[] = []
    for (const key of ['http.proxy', 'http.sslCAInfo', 'http.sslBackend', 'http.sslVerify']) {
      const value = (await git(['config', '--get-urlmatch', key, address], { cwd })).stdout.trim()
      if (value !== '') settings.push('-c', `${key}=${value}`)
    }
    const { ok, stderr } = await git([...settings, 'ls-remote', address, 'HEAD'], {
      cwd: home,
      timeoutMs: VISIBILITY_TIMEOUT_MS,
      env: { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: join(home, 'none'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_PARAMETERS: undefined, GIT_CONFIG_COUNT: undefined, GIT_CEILING_DIRECTORIES: dirname(home), GIT_ASKPASS: '', SSH_ASKPASS: '' },
    })
    if (ok) return 'public'
    return /could not read (?:Username|Password)|Authentication failed/i.test(stderr) ? 'private' : 'unknown'
  } finally {
    await rm(home, { recursive: true, force: true })
  }
}
