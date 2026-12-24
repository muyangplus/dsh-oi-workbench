/**
 * 对话内交互卡片（MCP Apps，`io.modelcontextprotocol/ui`）。
 *
 * 页面运行在客户端的沙盒 iframe 中，只能通过 postMessage 与客户端通信，不能访问网络。
 * 题目名称与命令输出都按纯文本插入。卡片不自动调用工具，所有操作都由用户点击触发。
 *
 * @module @muyangplus/algohone/client/card
 */
import { PACKAGE_LABELS } from '../api/contract.js'
import { parseProgress, parseReport, type CardProgress, type CardReport } from '../card-report.js'
import { CARD_STYLES } from './card-styles.js'

type Json = Record<string, unknown>
type Action = 'algohone_check' | 'algohone_judge' | 'algohone_build'
interface ToolResult {
  readonly content?: readonly { readonly type: string; readonly text?: string }[]
  readonly isError?: boolean
  readonly _meta?: Json
}
interface Outcome {
  readonly report: CardReport
  readonly failed: boolean
}
interface Problem {
  readonly dir: string
  progress?: CardProgress
  outcome?: Outcome
  source: string
  target: string
}

const LIST_LIMIT = 6
const FAILED_LIMIT = 10
const ACTION_LABELS: Readonly<Record<Action, string>> = { algohone_check: '检查', algohone_judge: '评测', algohone_build: '打包' }

const problems = new Map<string, Problem>()
let input: Json = {}
let tool = ''
let selected: string | undefined
let busy: { readonly dir: string; readonly action: Action } | undefined
let expanded = false
/** 状态卡片列出全部题目；其他卡片只显示一道题。 */
let listing = false
let received = false
let footer = ''
let notice = ''
let canCall = false
let canUpdateContext = false

// ---- 与客户端通信 ----

let nextId = 0
const waiting = new Map<number, { readonly resolve: (value: Json) => void; readonly reject: (error: Error) => void }>()

function post(message: Json): void {
  window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*')
}

function request(method: string, params: Json): Promise<Json> {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject })
    post({ id, method, params })
  })
}

window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window.parent) return
  const message = event.data as { id?: number | string; method?: string; params?: Json; result?: Json; error?: { message?: string } } | null
  if (message === null || typeof message !== 'object') return
  if (message.method === undefined) {
    const pending = waiting.get(message.id as number)
    waiting.delete(message.id as number)
    if (message.error !== undefined) pending?.reject(new Error(message.error.message ?? '客户端拒绝了请求'))
    else pending?.resolve(message.result ?? {})
    return
  }
  const params = message.params ?? {}
  if (message.method === 'ui/notifications/tool-input') input = (params.arguments as Json | undefined) ?? {}
  else if (message.method === 'ui/notifications/tool-result') receive(params as ToolResult)
  else if (message.method === 'ui/notifications/tool-cancelled') {
    received = true
    notice = '操作已取消'
    render()
  } else if (message.method === 'ui/notifications/host-context-changed') applyContext(params)
  else if (message.id !== undefined) {
    // `ping` 与 `ui/resource-teardown` 只需要应答。
    if (message.method === 'ping' || message.method === 'ui/resource-teardown') post({ id: message.id, result: {} })
    else post({ id: message.id, error: { code: -32601, message: 'Method not found' } })
  }
})

function applyContext(context: Json): void {
  const root = document.documentElement
  if (context.theme === 'light' || context.theme === 'dark') root.style.colorScheme = context.theme
  const variables = (context.styles as { variables?: Record<string, string | undefined> } | undefined)?.variables
  for (const [name, value] of Object.entries(variables ?? {})) if (name.startsWith('--') && value !== undefined) root.style.setProperty(name, value)
  const name = (context.toolInfo as { tool?: { name?: string } } | undefined)?.tool?.name
  if (name !== undefined) tool = name
}

// ---- 数据 ----

function textOf(result: ToolResult): string {
  return (result.content ?? []).map((part) => part.text ?? '').join('\n')
}

function problem(dir: string): Problem {
  let entry = problems.get(dir)
  if (entry === undefined) problems.set(dir, entry = { dir, source: '', target: 'both' })
  return entry
}

function record(entry: Problem, result: ToolResult): Outcome {
  const outcome = { report: parseReport(textOf(result)), failed: result.isError === true }
  entry.outcome = outcome
  const progress = result._meta?.progress
  if (typeof progress === 'string') entry.progress = parseProgress(progress)
  return outcome
}

/** 收到触发这张卡片的那次工具调用的结果。 */
function receive(result: ToolResult): void {
  received = true
  notice = ''
  if (typeof input.dir === 'string') {
    const entry = problem(input.dir)
    if (typeof input.source === 'string') entry.source = input.source
    if (typeof input.target === 'string') entry.target = input.target
    selected = entry.dir
    record(entry, result)
  } else {
    listing = true
    try {
      if (result.isError) throw new Error(textOf(result))
      const state = JSON.parse(textOf(result)) as { root: string; problems: { dir: string; progress: string }[]; contests: unknown[]; update?: string }
      for (const { dir, progress } of state.problems) problem(dir).progress = parseProgress(progress)
      if (state.problems.length === 1) selected = state.problems[0]!.dir
      footer = [state.root, ...(state.contests.length > 0 ? [`${state.contests.length} 场比赛计划`] : []), ...(state.update === undefined ? [] : [state.update])].join(' · ')
    } catch (error) {
      notice = error instanceof Error ? error.message : String(error)
    }
  }
  render()
}

async function run(action: Action, entry: Problem): Promise<void> {
  if (busy !== undefined) return
  busy = { dir: entry.dir, action }
  render()
  const args = { dir: entry.dir, ...(action === 'algohone_judge' ? (entry.source === '' ? {} : { source: entry.source }) : action === 'algohone_build' ? { target: entry.target } : {}) }
  try {
    const { report } = record(entry, await request('tools/call', { name: action, arguments: args }) as ToolResult)
    if (canUpdateContext) {
      const text = `用户在卡片中对题目 ${entry.dir} 执行了${ACTION_LABELS[action]}：${report.message}`
      request('ui/update-model-context', { content: [{ type: 'text', text }] }).catch(() => undefined)
    }
  } catch (error) {
    entry.outcome = { report: parseReport(`${ACTION_LABELS[action]}没有完成：${error instanceof Error ? error.message : String(error)}`), failed: true }
  }
  busy = undefined
  render()
}

// ---- 界面 ----

type Child = Node | string | undefined
function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: readonly Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className !== '') node.className = className
  node.append(...children.filter((child) => child !== undefined))
  return node
}

function button(label: string, key: string, onClick: () => void, className = 'btn'): HTMLButtonElement {
  const node = h('button', className, label)
  node.type = 'button'
  node.dataset.key = key
  node.addEventListener('click', onClick)
  return node
}

function progressView({ done, pending }: CardProgress): HTMLElement {
  const bar = h('span', 'bar', ...done.map((value) => h('i', value ? 'on' : '')))
  bar.setAttribute('aria-hidden', 'true')
  return h('span', 'progress', bar, h('span', 'count', `${done.length - pending.length}/${done.length}`),
    h('span', 'muted', pending.length === 0 ? '已完成' : `下一步：${pending[0]}`))
}

function outcomeView({ report, failed }: Outcome): HTMLElement {
  const wrong = report.cases.filter((test) => test.verdict !== 'AC')
  const partial = report.score !== undefined && wrong.length > 0
  const view = h('div', 'outcome', h('p', `message ${failed ? 'bad' : partial ? 'warn' : 'good'}`, report.message))
  if (report.cases.length > 0) {
    const cells = report.cases.map((test) => {
      const cell = h('span', test.verdict === 'AC' ? 'cell ok' : 'cell no', test.name.replace(/\.in$/, ''))
      cell.title = `${test.name} ${test.verdict} ${test.detail}`
      return cell
    })
    view.append(
      h('p', 'muted', `${report.cases.length} 个测试点，通过 ${report.cases.length - wrong.length} 个${report.truncated ? '（输出过长，只显示后面一部分）' : ''}`),
      h('div', 'cells', ...cells),
    )
    if (wrong.length > 0) {
      const more = wrong.length - FAILED_LIMIT
      view.append(h('ul', 'list', ...wrong.slice(0, FAILED_LIMIT).map((test) => h('li', '', h('b', '', `${test.name} ${test.verdict}`), ` ${test.detail}`)),
        more > 0 ? h('li', 'muted', `另有 ${more} 个，见完整输出`) : undefined))
    }
  }
  if (report.subtasks.length > 0) view.append(h('ul', 'list', ...report.subtasks.map((text) => h('li', '', text))))
  // 评测的警告只是重复结论。
  const notes = report.score === undefined ? report.notes : []
  if (notes.length > 0) {
    view.append(h('ul', 'list', ...notes.map(({ level, text }) => h('li', '', h('b', level, { error: '错误', warn: '警告', note: '注意' }[level]), ` ${text}`))))
  }
  if (report.log !== '') view.append(h('details', '', h('summary', '', '完整输出'), h('pre', '', report.log)))
  return view
}

function detailView(entry: Problem): HTMLElement {
  const running = busy?.dir === entry.dir ? busy.action : undefined
  const view = h('div', 'detail')
  if (canCall) {
    const action = (name: Action): HTMLButtonElement => {
      const node = button(running === name ? `正在${ACTION_LABELS[name]}…` : ACTION_LABELS[name], `${name}:${entry.dir}`, () => void run(name, entry))
      node.disabled = busy !== undefined
      return node
    }
    const judge = action('algohone_judge')
    judge.title = `评测${entry.source === '' ? '标程' : ` ${entry.source}`}`
    const target = h('select', '', ...Object.entries({ both: 'Hydro 与 HOJ', ...PACKAGE_LABELS }).map(([value, label]) => {
      const option = h('option', '', label)
      option.value = value
      return option
    }))
    target.value = entry.target
    target.disabled = busy !== undefined
    target.dataset.key = `target:${entry.dir}`
    target.setAttribute('aria-label', '打包的目标 OJ')
    target.addEventListener('change', () => { entry.target = target.value })
    view.append(h('div', 'actions', action('algohone_check'), judge, h('span', 'group', target, action('algohone_build'))))
    if (entry.source !== '') view.append(h('p', 'muted', `评测的源码：${entry.source}`))
  }
  if (entry.outcome !== undefined && running === undefined) view.append(outcomeView(entry.outcome))
  return view
}

function listView(): HTMLElement[] {
  // 未完成的题目排在前面，其余保持原有顺序。
  const all = [...problems.values()].sort((a, b) => Number(a.progress?.pending.length === 0) - Number(b.progress?.pending.length === 0))
  const shown = expanded ? all : all.slice(0, LIST_LIMIT)
  const rows = shown.map((entry) => {
    const open = entry.dir === selected
    const head = button('', `row:${entry.dir}`, () => {
      selected = open ? undefined : entry.dir
      render()
    }, 'row')
    head.setAttribute('aria-expanded', String(open))
    head.append(h('span', 'name', entry.dir), entry.progress === undefined ? '' : progressView(entry.progress))
    return h('div', open ? 'item open' : 'item', head, open ? detailView(entry) : undefined)
  })
  if (all.length > LIST_LIMIT) {
    rows.push(h('div', 'more', button(expanded ? '收起' : `显示全部 ${all.length} 道题`, 'more', () => {
      expanded = !expanded
      render()
    }, 'link')))
  }
  return rows
}

function render(): void {
  // 整体重画会丢失键盘焦点，按 data-key 放回去。
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.key
  const body = h('main', '')
  if (notice !== '') body.append(h('p', 'message bad', notice))
  if (!received) body.append(h('p', 'muted', tool === 'algohone_judge' ? '正在评测…' : tool === 'algohone_build' ? '正在打包…' : '正在读取…'))
  else if (listing) {
    if (problems.size > 0) body.append(...listView())
    else if (notice === '') body.append(h('p', 'muted', '工作台里还没有题目。含有 spec.json 的目录会显示在这里。'))
  } else if (selected !== undefined) {
    const entry = problem(selected)
    body.append(h('div', 'title', h('span', 'name', entry.dir), entry.progress === undefined ? undefined : progressView(entry.progress)), detailView(entry))
  }
  if (footer !== '') body.append(h('p', 'footer', footer))
  document.body.replaceChildren(body)
  if (focused !== undefined) document.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus()
}

const style = document.createElement('style')
style.textContent = CARD_STYLES
document.head.append(style)
render()

let lastHeight = 0
new ResizeObserver(() => {
  const height = Math.ceil(document.body.getBoundingClientRect().height)
  if (height === lastHeight) return
  lastHeight = height
  post({ method: 'ui/notifications/size-changed', params: { width: document.documentElement.clientWidth, height } })
}).observe(document.body)

void request('ui/initialize', {
  protocolVersion: '2026-01-26',
  appInfo: { name: 'algohone-card', version: '1' },
  appCapabilities: { availableDisplayModes: ['inline'] },
}).then((result) => {
  const capabilities = (result.hostCapabilities as Json | undefined) ?? {}
  canCall = capabilities.serverTools !== undefined
  canUpdateContext = capabilities.updateModelContext !== undefined
  applyContext((result.hostContext as Json | undefined) ?? {})
  post({ method: 'ui/notifications/initialized', params: {} })
  render()
}, (error: Error) => {
  received = true
  notice = `卡片无法连接到客户端：${error.message}`
  render()
})
