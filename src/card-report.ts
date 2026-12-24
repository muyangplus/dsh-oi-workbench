/**
 * 从工具的文本结果中取出对话内卡片要显示的内容。
 *
 * 卡片只依赖文本，因此不支持卡片的客户端收到的结果与之前完全相同。
 * 本模块同时打包进浏览器，不能引用 Node 与第三方库。
 *
 * @module @muyangplus/algohone/card-report
 */

/** 一道题的进度，由 `progressLine` 的一行文本还原。 */
export interface CardProgress {
  readonly name: string
  /** 按出题顺序排列的各阶段是否完成。 */
  readonly done: readonly boolean[]
  readonly pending: readonly string[]
}

export interface CardCase {
  readonly name: string
  readonly verdict: string
  readonly detail: string
}

export interface CardReport {
  /** 第一行，一句话结论。 */
  readonly message: string
  /** 结论之后的完整输出。 */
  readonly log: string
  readonly score?: string
  readonly cases: readonly CardCase[]
  readonly subtasks: readonly string[]
  /** 错误、警告与需要手动处理的事项。 */
  readonly notes: readonly { readonly level: 'error' | 'warn' | 'note'; readonly text: string }[]
  /** 输出过长，开头部分没有传给客户端。 */
  readonly truncated: boolean
}

export function parseProgress(line: string): CardProgress | undefined {
  const match = /^(.+?) {2}([■□]+) \d+\/\d+ {2}(?:已完成|待完成：(.+))$/.exec(line)
  if (match === null) return undefined
  return { name: match[1]!, done: [...match[2]!].map((mark) => mark === '■'), pending: match[3]?.split('、') ?? [] }
}

export function parseReport(text: string): CardReport {
  const [message = '', ...rest] = text.split('\n')
  const cases: CardCase[] = []
  const subtasks: string[] = []
  const notes: CardReport['notes'][number][] = []
  let score: string | undefined
  for (const line of rest) {
    const subtask = /^\s*\[subtask (\d+)\] (\S+) \+(\d+)/.exec(line)
    const test = /^\s*\[\d+\] (.+?): ([A-Z]+)(?: \+\d+)? \((.*?)\)?$/.exec(line)
    const note = /^\s*\[(error|warn|note)\] (.+)$/.exec(line)
    if (subtask !== null) subtasks.push(`子任务 ${subtask[1]}：${subtask[2]}，${subtask[3]} 分`)
    else if (test !== null) cases.push({ name: test[1]!, verdict: test[2]!, detail: test[3]! })
    else if (note !== null) notes.push({ level: note[1] as 'error' | 'warn' | 'note', text: note[2]! })
    score = /^\[result\] (\d+\/\d+)/.exec(line)?.[1] ?? score
  }
  const natural = new Intl.Collator('en', { numeric: true })
  cases.sort((a, b) => natural.compare(a.name, b.name))
  return {
    message,
    log: rest.join('\n').trim(),
    ...(score === undefined ? {} : { score }),
    cases,
    subtasks,
    notes,
    truncated: rest.some((line) => line.startsWith('…（已省略前 ')),
  }
}
