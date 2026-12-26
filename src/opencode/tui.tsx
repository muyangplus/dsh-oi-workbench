/** @jsxImportSource @opentui/solid */
/**
 * OpenCode 内置面板：在会话侧栏显示题目进度与下一步，并提供检查、评测与打包。
 *
 * 这个文件由 OpenCode 直接加载，不经过编译，也不能引用本仓库的其他模块。数据与操作都通过
 * `algohone` 命令取得，命令写在同目录的 `package.json` 里，由 `algohone install` 生成。
 */
import { type ChildProcess, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { Plugin } from '@opencode/plugin/tui'
import type { Context } from '@opencode/plugin/tui/plugin'
import { createSignal, For, onMount, Show } from 'solid-js'

/** `algohone status --json` 的输出。 */
interface Status {
  readonly root: string
  readonly problems: readonly Problem[]
}

interface Problem {
  readonly dir: string
  readonly path: string
  readonly stages: readonly { readonly label: string; readonly done: boolean }[]
  /** 第一个未完成的阶段；全部完成时为 `null`。 */
  readonly next: string | null
}

/** `algohone check|judge|build --json` 的输出。 */
interface Outcome {
  readonly ok: boolean
  readonly message: string
  readonly stdout: string
  readonly stderr: string
}

const ACTIONS = { check: '检查', judge: '评测', build: '打包' } as const
type Action = keyof typeof ACTIONS

const GROUP = '算砚 AlgoHone'
/** 侧栏里最多列出的题目数，其余在 `/algohone-panel` 菜单里选择。 */
const LISTED = 6
/** agent 连续调用工具时，两次读取进度的最短间隔。 */
const REFRESH_MS = 2_000
/** 查看当前打开的是不是同一个会话的间隔。 */
const WATCH_MS = 1_000
/** 接收命令出错后，过多久再试。 */
const RETRY_MS = 60_000

const { aho } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { readonly aho: readonly string[] }

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 一个目录的进度与正在进行的操作；同一目录的多个会话共用。 */
class Workbench {
  readonly status: () => Status | undefined
  readonly error: () => string
  readonly job: () => string
  readonly result: () => (Outcome & { readonly title: string }) | undefined
  private readonly set: {
    readonly status: (value: Status) => void
    readonly error: (value: string) => void
    readonly job: (value: string) => void
    readonly result: (value: Outcome & { readonly title: string }) => void
    readonly chosen: (value: string) => void
  }
  private readonly chosen: () => string
  private readonly children = new Set<ChildProcess>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private reading = false
  private stale = false
  private panelUrl: string | undefined
  private closed = false

  constructor(readonly root: string) {
    const [status, setStatus] = createSignal<Status>()
    const [error, setError] = createSignal('')
    const [job, setJob] = createSignal('')
    const [result, setResult] = createSignal<Outcome & { readonly title: string }>()
    const [chosen, setChosen] = createSignal('')
    this.status = status
    this.error = error
    this.job = job
    this.result = result
    this.chosen = chosen
    this.set = { status: setStatus, error: setError, job: setJob, result: setResult, chosen: setChosen }
  }

  problems(): readonly Problem[] {
    return this.status()?.problems ?? []
  }

  /** 操作的对象：用户选中的题目，缺省为第一道没有完成的题。 */
  current(): Problem | undefined {
    const problems = this.problems()
    return problems.find((problem) => problem.dir === this.chosen()) ?? problems.find((problem) => problem.next !== null) ?? problems[0]
  }

  /** 侧栏列出的题目：保持原有顺序，放不下时先略去已完成的。 */
  listed(): readonly Problem[] {
    const problems = this.problems()
    if (problems.length <= LISTED) return problems
    const current = this.current()
    const rank = (problem: Problem): number => (problem === current ? 0 : problem.next !== null ? 1 : 2)
    const kept = new Set([...problems].sort((left, right) => rank(left) - rank(right)).slice(0, LISTED))
    return problems.filter((problem) => kept.has(problem))
  }

  select(dir: string): void {
    this.set.chosen(dir)
  }

  /** 稍后重新读取进度；短时间内的多次请求合并为一次。 */
  refreshSoon(): void {
    this.timer ??= setTimeout(() => {
      this.timer = undefined
      void this.refresh()
    }, REFRESH_MS)
  }

  async refresh(): Promise<void> {
    if (this.reading) {
      this.stale = true
      return
    }
    this.reading = true
    try {
      do {
        this.stale = false
        const { code, stdout, stderr } = await this.run(['status', '--json'])
        if (code !== 0) throw new Error(stderr.trim() || `algohone 退出码 ${code}`)
        this.set.status(JSON.parse(stdout) as Status)
        this.set.error('')
      } while (this.stale && !this.closed)
    } catch (error) {
      this.set.error(errorText(error))
    } finally {
      this.reading = false
    }
  }

  /** 执行一个操作；已有操作在进行时返回 `undefined`。 */
  async act(action: Action, problem: Problem): Promise<Outcome | undefined> {
    if (this.job() !== '') return undefined
    const title = `${ACTIONS[action]} ${problem.dir}`
    this.set.job(title)
    let outcome: Outcome
    try {
      const { code, stdout, stderr } = await this.run([action, problem.path, '--json'])
      // 参数错误时没有 JSON，只在标准错误里说明原因。
      outcome = code === 2 || stdout.trim() === ''
        ? { ok: false, message: stderr.trim() || `algohone 退出码 ${code}`, stdout: '', stderr: '' }
        : JSON.parse(stdout) as Outcome
    } catch (error) {
      outcome = { ok: false, message: errorText(error), stdout: '', stderr: '' }
    }
    this.set.result({ ...outcome, title })
    this.set.job('')
    void this.refresh()
    return outcome
  }

  /** 启动完整面板并返回地址；它随 OpenCode 一起退出。已经启动时返回原来的地址。 */
  async openPanel(): Promise<{ readonly url: string; readonly reused: boolean }> {
    if (this.panelUrl !== undefined) return { url: this.panelUrl, reused: true }
    const child = this.start(['panel'])
    return new Promise((done, fail) => {
      let output = ''
      const read = (chunk: Buffer): void => {
        output += chunk.toString()
        const url = /http:\/\/127\.0\.0\.1:\S+/.exec(output)?.[0]
        if (url === undefined || this.panelUrl !== undefined) return
        this.panelUrl = url
        done({ url, reused: false })
      }
      child.stdout?.on('data', read)
      child.stderr?.on('data', (chunk: Buffer) => { output += chunk.toString() })
      child.on('error', fail)
      child.on('close', (code) => {
        this.panelUrl = undefined
        fail(new Error(output.trim() || `algohone 退出码 ${code}`))
      })
    })
  }

  /**
   * 等待用户在管理面板中发送的指令。`keep` 变为 false 时停止，避免取走后没有对话可以执行。
   * 停止或到时间时返回 `undefined`。
   */
  async receive(keep: () => boolean): Promise<{ readonly id: string; readonly text: string } | undefined> {
    const child = this.start(['inbox', 'wait', '--agent', 'OpenCode', '--json'])
    const watch = setInterval(() => { if (!keep()) child.kill() }, WATCH_MS)
    try {
      const { code, stdout, stderr } = await this.collect(child)
      if (stdout.trim() === '') {
        if (code !== null && code !== 0) throw new Error(stderr.trim() || `algohone 退出码 ${code}`)
        return undefined
      }
      const found = JSON.parse(stdout) as { readonly id: string | null; readonly text: string }
      return found.id === null ? undefined : { id: found.id, text: found.text }
    } finally {
      clearInterval(watch)
    }
  }

  /** 指令没有送进对话时告诉面板。 */
  async reject(id: string, reason: string): Promise<void> {
    await this.run(['inbox', 'done', id, '--failed', '--summary', reason]).catch(() => undefined)
  }

  dispose(): void {
    this.closed = true
    clearTimeout(this.timer)
    for (const child of this.children) child.kill()
  }

  private start(args: readonly string[]): ChildProcess {
    const [command = 'node', ...prefix] = aho
    // Windows 上 npx 是脚本，要写出扩展名才能启动。
    const program = process.platform === 'win32' && command === 'npx' ? 'npx.cmd' : command
    const child = spawn(program, [...prefix, ...args, '--root', this.root], { cwd: this.root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    this.children.add(child)
    child.on('close', () => this.children.delete(child))
    child.on('error', () => this.children.delete(child))
    return child
  }

  private run(args: readonly string[]): Promise<{ readonly code: number | null; readonly stdout: string; readonly stderr: string }> {
    return this.collect(this.start(args))
  }

  private collect(child: ChildProcess): Promise<{ readonly code: number | null; readonly stdout: string; readonly stderr: string }> {
    return new Promise((done, fail) => {
      const stdout: Buffer[] = []
      const stderr: Buffer[] = []
      child.stdout?.on('data', (chunk: Buffer) => stdout.push(chunk))
      child.stderr?.on('data', (chunk: Buffer) => stderr.push(chunk))
      child.on('error', fail)
      child.on('close', (code) => done({ code, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString() }))
    })
  }
}

/** 各阶段的完成情况，例如 `■■■■□□`。 */
function progressBar({ stages }: Problem): string {
  return stages.map((stage) => (stage.done ? '■' : '□')).join('')
}

export default Plugin.define({
  id: 'algohone.panel',
  setup(context) {
    const benches = new Map<string, Workbench>()
    const benchOf = (root: string): Workbench => {
      let bench = benches.get(root)
      if (bench === undefined) {
        bench = new Workbench(root)
        benches.set(root, bench)
        void bench.refresh()
      }
      return bench
    }
    const sessionRoot = (sessionID: string): string => context.data.session.get(sessionID)?.location.directory ?? context.data.location.default().directory
    /** 命令作用的目录：打开着的会话所在的目录，否则是 OpenCode 的启动目录。 */
    const active = (): Workbench => {
      const route = context.ui.router.current()
      return benchOf(route.type === 'session' ? sessionRoot(route.sessionID) : context.data.location.default().directory)
    }
    const ui = createActions(context)

    // agent 改动文件后进度可能变化。只更新已经显示过的目录。
    const stops = (['session.tool.success', 'session.tool.failed', 'session.execution.succeeded'] as const)
      .map((type) => context.data.on(type, () => { for (const bench of benches.values()) bench.refreshSoon() }))

    context.ui.slot({
      append: 'sidebar.content',
      render: (input) => <Sidebar context={context} bench={() => benchOf(sessionRoot(input.sessionID))} ui={ui} />,
    })

    const hasProblems = (): boolean => active().problems().length > 0
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        { id: 'algohone.menu', title: '选择题目与操作', group: GROUP, palette: true, slash: { name: 'algohone-panel' }, run: () => ui.menu(active()) },
        ...(Object.keys(ACTIONS) as Action[]).map((action) => ({
          id: `algohone.${action}`, title: `${ACTIONS[action]}当前题目`, group: GROUP, palette: true as const, enabled: hasProblems, run: () => ui.act(active(), action),
        })),
        { id: 'algohone.panel', title: '打开完整面板', group: GROUP, palette: true, enabled: hasProblems, run: () => ui.panel(active()) },
      ],
    }))

    // 打开着会话时接收面板发送的指令，直接放进这个会话；回复与权限确认都照常在会话中。
    let closed = false
    const openSession = (): string | undefined => {
      const route = context.ui.router.current()
      return !closed && route.type === 'session' ? route.sessionID : undefined
    }
    const receive = async (): Promise<void> => {
      while (!closed) {
        const sessionID = openSession()
        const bench = sessionID === undefined ? undefined : benchOf(sessionRoot(sessionID))
        if (bench === undefined || bench.problems().length === 0) {
          await new Promise((done) => setTimeout(done, WATCH_MS))
          continue
        }
        try {
          const found = await bench.receive(() => openSession() === sessionID)
          if (found === undefined) continue
          try {
            await context.client.session.prompt({ sessionID: sessionID!, text: found.text })
          } catch (error) {
            await bench.reject(found.id, `没有送进 OpenCode 的会话：${errorText(error)}`)
          }
        } catch {
          // 接收不可用时不影响面板的其他功能。
          await new Promise((done) => setTimeout(done, RETRY_MS))
        }
      }
    }
    void receive()

    return () => {
      closed = true
      for (const stop of stops) stop()
      for (const bench of benches.values()) bench.dispose()
    }
  },
})

/** 侧栏、命令与菜单共用的操作。 */
function createActions(context: Context) {
  const { dialog, toast } = context.ui

  const act = async (bench: Workbench, action: Action): Promise<void> => {
    const problem = bench.current()
    if (problem === undefined) return toast.show({ message: '当前目录没有题目', variant: 'warning' })
    const outcome = await bench.act(action, problem)
    if (outcome === undefined) return toast.show({ message: `正在${bench.job()}，请等它完成`, variant: 'warning' })
    toast.show({ title: GROUP, message: outcome.message, variant: outcome.ok ? 'success' : 'error' })
  }

  const panel = async (bench: Workbench): Promise<void> => {
    try {
      const { url, reused } = await bench.openPanel()
      if (reused) await dialog.alert({ title: '完整面板已在运行', message: `浏览器页面关掉后，可以重新打开：\n${url}` })
      else toast.show({ title: GROUP, message: '已在浏览器中打开完整面板，没有弹出时再点一次可以看到地址', variant: 'success' })
    } catch (error) {
      toast.show({ title: GROUP, message: `完整面板启动失败：${errorText(error)}`, variant: 'error' })
    }
  }

  const output = (bench: Workbench): void => {
    const result = bench.result()
    if (result === undefined) return
    const text = [result.message, result.stdout.trim(), result.stderr.trim()].filter((part) => part !== '').join('\n\n')
    dialog.show(() => (
      <box paddingLeft={2} paddingRight={2} paddingBottom={1} gap={1}>
        <text fg={context.theme.text.base}><b>{result.title}</b></text>
        <scrollbox height={20} focused>
          <text fg={context.theme.text.muted}>{text}</text>
        </scrollbox>
        <text fg={context.theme.text.faint}>↑↓ 滚动，Esc 关闭</text>
      </box>
    ))
    dialog.set({ size: 'large' })
  }

  const choose = async (bench: Workbench): Promise<void> => {
    const dir = await dialog.select({
      title: '选择题目',
      placeholder: '输入题目名称',
      current: bench.current()?.dir ?? '',
      options: bench.problems().map((problem) => ({
        title: problem.dir, value: problem.dir, footer: progressBar(problem), description: problem.next === null ? '已完成' : `下一步：${problem.next}`,
      })),
    })
    if (dir !== undefined) bench.select(dir)
  }

  const menu = async (bench: Workbench): Promise<void> => {
    await bench.refresh()
    if (bench.error() !== '') return toast.show({ title: GROUP, message: `读取进度失败：${bench.error()}`, variant: 'error' })
    const problem = bench.current()
    type Choice = Action | 'choose' | 'output' | 'panel'
    const choice = await dialog.select<Choice>({
      title: problem === undefined ? '当前目录没有题目' : `${problem.dir}  ${progressBar(problem)}`,
      options: [
        ...(problem === undefined ? [] : [
          ...(Object.keys(ACTIONS) as Action[]).map((action) => ({ title: ACTIONS[action], value: action, disabled: bench.job() !== '' })),
          { title: '换一道题', value: 'choose' as const, disabled: bench.problems().length < 2 },
        ]),
        ...(bench.result() === undefined ? [] : [{ title: '查看上次的输出', value: 'output' as const }]),
        { title: '打开完整面板', value: 'panel' as const, description: '发布、比赛与题面预览' },
      ],
    })
    if (choice === undefined) return
    if (choice === 'panel') return panel(bench)
    if (choice === 'output') return output(bench)
    if (choice !== 'choose') return act(bench, choice)
    await choose(bench)
    return menu(bench)
  }

  return { act, panel, output, choose, menu }
}

function Sidebar(props: { readonly context: Context; readonly bench: () => Workbench; readonly ui: ReturnType<typeof createActions> }) {
  const theme = () => props.context.theme
  const bench = () => props.bench()
  const finished = () => bench().problems().filter((problem) => problem.next === null).length
  // 切换会话时侧栏会重新创建；期间在别处完成的改动这时补上。
  onMount(() => bench().refreshSoon())

  const Link = (link: { readonly label: string; readonly onPress: () => void; readonly disabled?: boolean }) => (
    <text fg={link.disabled === true ? theme().text.faint : theme().text.feedback.info.base} onMouseUp={() => { if (link.disabled !== true) link.onPress() }}>
      {link.label}
    </text>
  )

  return (
    // 其他项目里没有题目，不占用侧栏。
    <Show when={bench().problems().length > 0}>
      <box>
        <box flexDirection="row" justifyContent="space-between">
          <text fg={theme().text.base}><b>{GROUP}</b></text>
          <text fg={theme().text.muted}>{finished()}/{bench().problems().length}</text>
        </box>
        <For each={bench().listed()}>
          {(problem) => (
            <box>
              <box flexDirection="row" justifyContent="space-between" gap={1} onMouseUp={() => bench().select(problem.dir)}>
                <text flexShrink={1} wrapMode="none" fg={problem.dir === bench().current()?.dir ? theme().text.base : theme().text.muted}>
                  {problem.dir === bench().current()?.dir ? '▸ ' : '  '}{problem.dir}
                </text>
                <text flexShrink={0} fg={problem.next === null ? theme().text.feedback.success.base : theme().text.muted}>{progressBar(problem)}</text>
              </box>
              <Show when={problem.dir === bench().current()?.dir}>
                <box paddingLeft={2}>
                  <text fg={theme().text.muted}>{problem.next === null ? '全部完成' : `下一步：${problem.next}`}</text>
                  <box flexDirection="row" gap={2}>
                    <For each={Object.keys(ACTIONS) as Action[]}>
                      {(action) => <Link label={`[${ACTIONS[action]}]`} disabled={bench().job() !== ''} onPress={() => void props.ui.act(bench(), action)} />}
                    </For>
                  </box>
                </box>
              </Show>
            </box>
          )}
        </For>
        <Show when={bench().problems().length > LISTED}>
          <Link label={`  另有 ${bench().problems().length - LISTED} 题…`} onPress={() => void props.ui.choose(bench())} />
        </Show>
        <Show when={bench().job() !== ''}>
          <text fg={theme().text.feedback.warning.base}>正在{bench().job()}…</text>
        </Show>
        <Show when={bench().job() === '' && bench().result()}>
          {(result) => (
            <text fg={result().ok ? theme().text.feedback.success.base : theme().text.feedback.error.base} onMouseUp={() => props.ui.output(bench())}>
              {result().ok ? '✓' : '✗'} {result().message}（点击查看输出）
            </text>
          )}
        </Show>
        <Show when={bench().error() !== ''}>
          <text fg={theme().text.feedback.error.base}>读取进度失败：{bench().error()}</text>
        </Show>
        <Link label="打开完整面板" onPress={() => void props.ui.panel(bench())} />
      </box>
    </Show>
  )
}
