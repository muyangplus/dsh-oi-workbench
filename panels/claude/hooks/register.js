/**
 * Claude Code 内置面板。只负责显示与按键，数据和操作都来自 `algohone` 命令的 JSON 输出。
 *
 * 按键与命令的处理有时间上限（旧版本为 10 秒，等待命令也计入），所以启动操作后立即返回，结果靠重绘显示。
 * Claude Code 静态检查本文件：`$` 的调用要写全，传递 `$` 的函数要声明在顶层。
 */
import { OIWB } from './cli.js'

const PANE = 'algohone'
const ACTIONS = [
  { kind: 'check', label: '检查', hotkey: 'c' },
  { kind: 'judge', label: '评测标程', hotkey: 'j' },
  { kind: 'build', label: '打包', hotkey: 'b' },
]
/** 与 `algohone` 中评测和打包的最长等待时间一致，也是 Claude Code 允许的上限。 */
const ACTION_TIMEOUT_MS = 600_000
/** 停靠在对话旁时的宽度。 */
const COLUMNS = 44
/** 保留的输出行数，以及操作失败时不展开也显示的行数；结论在输出末尾。 */
const OUTPUT_LINES = 40
const FAILED_LINES = 6
/** 终端以外列出的题数；终端按面板高度计算。 */
const LIST_LENGTH = 6
/** 终端中除题目与结果外占用的行：标题、各阶段、操作、“另外 N 道”、底部按钮。 */
const FIXED_ROWS = 5
/** 终端面板不足这个高度时去掉空行。 */
const ROOMY_ROWS = 14

/** 面板是否打开过。没打开时不在后台读取进度。 */
let opened = false
let loading = false
/** `algohone status --json` 的结果。 */
let status = null
let statusError = ''
/** 当前题目的 dir。 */
let selected = ''
/** 正在运行的操作：{ kind, dir }。 */
let running = null
/** 最近一次操作：{ dir, ok, message, lines }。 */
let result = null
/** 是否展开操作输出、是否列出全部题目。 */
let showOutput = false
let showAll = false
/** 已按过一次打包、等待再按一次确认的题目。 */
let confirming = ''
/** 完整面板：{ state: 'starting' | 'open' | 'failed', url, message }。 */
let full = null

const errorText = (error) => (error instanceof Error ? error.message : String(error))
/** 去掉绝对路径中的目录，只留文件名；网址与分数不受影响。 */
const shortenPaths = (text) => text.replace(/(?<![\w.:/\\])(?:[A-Za-z]:)?[\\/](?:[^\s\\/:]+[\\/])+/g, '')
const lastLines = (text, count) => text.split('\n').map((line) => line.trimEnd()).filter((line) => line !== '').slice(-count)

/** 终端里的显示宽度，中文等宽字符占两格。 */
const cells = (text) => [...text].reduce((sum, char) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(char) ? 2 : 1), 0)

/** 放不下时省略开头，保留最能区分题目的末尾。 */
function fit(text, width) {
  if (cells(text) <= width) return text
  let rest = text
  while (rest !== '' && cells(rest) > width - 1) rest = rest.slice(1)
  return `…${rest}`
}

async function command($, args) {
  if (OIWB !== null) return [...OIWB, ...args]
  // 只在直接加载仓库时用到；2.1.310 还没有这个方法。
  const { CLAUDE_PLUGIN_ROOT: root } = await $.process.hookEnv()
  return ['node', `${root}/../../lib/cli.js`, ...args]
}

/** 重新读取进度；读取失败时保留上一次的内容。 */
async function refresh($) {
  if (loading) return
  loading = true
  $.ui.invalidate('ui.render')
  try {
    const { exitCode, stdout, stderr } = await $.process.run(await command($, ['status', '--json']))
    if (exitCode !== 0) throw new Error(lastLines(stderr, 3).join('\n') || `algohone 退出码 ${exitCode}`)
    status = JSON.parse(stdout)
    statusError = ''
    if (!status.problems.some((problem) => problem.dir === selected)) {
      selected = (status.problems.find((problem) => problem.next !== null) ?? status.problems[0])?.dir ?? ''
    }
  } catch (error) {
    statusError = errorText(error)
  }
  loading = false
  $.ui.invalidate('ui.render')
}

/** 对一道题运行检查、评测或打包，同一时间只运行一个。 */
async function runAction($, kind, dir) {
  if (running !== null) return
  running = { kind, dir }
  result = null
  showOutput = false
  confirming = ''
  $.ui.invalidate('ui.render')
  try {
    const { exitCode, stdout, stderr } = await $.process.run(await command($, [kind, dir, '--json']), { timeoutMs: ACTION_TIMEOUT_MS })
    // 退出码 2 表示参数有误，此时没有 JSON 输出。
    if (exitCode !== 0 && exitCode !== 1) throw new Error(lastLines(stderr, 3).join('\n') || `algohone 退出码 ${exitCode}`)
    const outcome = JSON.parse(stdout)
    const lines = lastLines(shortenPaths(`${outcome.stdout}\n${outcome.stderr}`), OUTPUT_LINES)
    result = { dir, ok: outcome.ok, message: shortenPaths(outcome.message), lines }
  } catch (error) {
    result = { dir, ok: false, message: errorText(error), lines: [] }
  }
  running = null
  await refresh($)
}

/** 启动完整面板。它随 Claude Code 会话结束而停止。 */
async function openFull($) {
  if (full !== null && full.state !== 'failed') return
  full = { state: 'starting', url: '', message: '' }
  $.ui.invalidate('ui.render')
  let output = ''
  try {
    for await (const { text } of $.process.spawn({ argv: await command($, ['panel']) })) {
      output = (output + text).slice(-4_000)
      const url = /https?:\/\/\S+/.exec(output)?.[0]
      if (url !== undefined && full.state === 'starting') {
        full = { state: 'open', url, message: '' }
        $.ui.invalidate('ui.render')
      }
    }
    full = full.state === 'open' ? null : { state: 'failed', url: '', message: lastLines(output, 3).join('\n') || '完整面板没有启动' }
  } catch (error) {
    full = { state: 'failed', url: '', message: errorText(error) }
  }
  $.ui.invalidate('ui.render')
}

const doneCount = (problem) => problem.stages.filter((stage) => stage.done).length
const nextLabel = (problem) => problem.next ?? '完成'

async function openPane($) {
  opened = true
  await $.ui.open({ id: PANE, title: '算砚', focus: true, columns: COLUMNS })
  void refresh($)
  return {}
}

export function register(on) {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({ name: 'algohone-panel', description: '打开算砚面板', immediate: true })
    await $.command.register({ name: 'oiwb', description: '旧命令，已改为 /algohone-panel', immediate: true })
    return started
  })

  on('command.run', { command: 'algohone-panel' }, openPane)
  on('command.run', { command: 'oiwb' }, openPane) // 旧命令

  // Claude 每完成一轮，题目文件都可能有变化。
  on('turn.complete', async ($, e, next) => {
    const completed = await next(e)
    if (opened && running === null) void refresh($)
    return completed
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE) return next(e)
    // 插件重新加载后变量会清空，但面板仍开着。
    opened = true
    const { Box, Text, Button, Link, Progress } = $.ui.resolve(e)
    const terminal = e.surface === 'terminal'
    // 只有桌面应用用卡片和进度条。终端用一行文字，旧版本也能显示；VS Code 只显示按钮的文字。
    const desktop = e.surface === 'desktop'
    const line = (text, props = {}) => Text({ wrap: 'wrap', ...props, children: [text] })
    const row = (children, columnGap) => Box({ flexDirection: 'row', flexWrap: 'wrap', columnGap, children })
    const section = (children, props = {}) => Box({ flexDirection: 'column', ...props, children })
    // 终端中只有 plain 按钮显示快捷键。
    const chrome = terminal ? { plain: true } : {}
    const redraw = () => $.ui.invalidate('ui.render')

    const problems = status?.problems ?? []
    const index = problems.findIndex((entry) => entry.dir === selected)
    const finished = problems.filter((entry) => entry.next === null).length
    const rows = terminal ? e.props.scroll.bodyRows : Infinity
    const roomy = rows >= ROOMY_ROWS
    // 结论可能换行，按词换行时会比按宽度算的多一行。
    const messageRows = result === null ? 0 : Math.ceil((cells(result.message) + 2) / e.props.bodyColumns)
    const resultRows = messageRows + (messageRows > 1 ? 1 : 0) + 1
    // 扣除结论、展开按钮与当前题目，剩下的才用来显示失败原因。
    const failedLines = Math.max(0, Math.min(FAILED_LINES, rows - FIXED_ROWS - 1 - resultRows))
    const heading = `${problems.length} 道，${finished} 道已完成`

    // 桌面应用中最小化后的小窗，点击不一定有效。
    if (e.props.placement === 'widget') {
      const problem = problems[index]
      return section([
        line(`题目 ${heading}`, { wrap: 'truncate-end' }),
        ...(problem === undefined ? [] : [line(`${problem.dir}：${nextLabel(problem)}`, { wrap: 'truncate-end', dimColor: true })]),
      ])
    }

    /** 列表中的一道题，点击后展开。 */
    const item = (problem) => {
      const current = problem.dir === selected
      const done = doneCount(problem)
      const total = problem.stages.length
      const button = {
        key: `problem:${problem.dir}`,
        plain: true,
        ...(current ? { autoFocus: true } : {}),
        onPress: () => {
          if (selected !== problem.dir) showOutput = false
          selected = problem.dir
          confirming = ''
          redraw()
        },
      }
      if (!desktop) {
        const lead = terminal ? `${current ? '›' : ' '} ${'■'.repeat(done)}${'□'.repeat(total - done)}` : `${done}/${total}`
        const width = e.props.bodyColumns - cells(lead) - cells(nextLabel(problem)) - 3
        return [Button({ ...button, label: `${lead} ${fit(problem.dir, Math.max(width, 8))} ${nextLabel(problem)}`, dimColor: !current })]
      }
      const cut = problem.dir.lastIndexOf('/')
      return [
        Button({
          ...button,
          label: `${problem.dir} ${nextLabel(problem)}`,
          children: [Box({
            flexDirection: 'row',
            justifyContent: 'space-between',
            columnGap: 1,
            children: [
              line(problem.dir.slice(cut + 1), { bold: current, wrap: 'truncate-end' }),
              line(nextLabel(problem), { color: problem.next === null ? 'success' : 'warning', wrap: 'truncate-end' }),
            ],
          })],
        }),
        Progress({
          label: cut > 0 ? problem.dir.slice(0, cut) : '进度',
          value: done,
          max: total,
          valueText: `${done}/${total}`,
          color: problem.next === null ? 'success' : 'claude',
        }),
      ]
    }

    const actionLabel = (problem, kind, label) => {
      if (running?.kind === kind && running.dir === problem.dir) return `${label}中…`
      return kind === 'build' && confirming === problem.dir ? `再按一次${label}` : label
    }

    /** 当前题目展开的部分：各阶段、操作与结果。 */
    const details = (problem) => {
      const parts = [
        row(problem.stages.map((stage) => line(`${stage.done ? '✓' : '○'} ${stage.label}`, stage.done ? { color: 'success' } : { dimColor: true })), terminal ? 1 : 2),
        row(ACTIONS.map(({ kind, label, hotkey }) => Button({
          key: kind,
          label: actionLabel(problem, kind, label),
          hotkey,
          ...chrome,
          dimColor: running !== null,
          onPress: () => {
            // 方向键会经过操作按钮，为避免误触，打包要按两次。
            if (kind === 'build' && confirming !== problem.dir) {
              confirming = problem.dir
              redraw()
            } else void runAction($, kind, problem.dir)
          },
        })), terminal ? 3 : 1),
      ]
      if (running !== null && running.dir !== problem.dir) parts.push(line(`正在处理 ${running.dir}…`, { dimColor: true }))
      if (result !== null && result.dir === problem.dir) {
        const collapsed = result.ok ? 0 : failedLines
        const shown = showOutput ? result.lines : result.lines.slice(result.lines.length - Math.min(collapsed, result.lines.length))
        parts.push(section([
          line(`${result.ok ? '✓' : '✗'} ${result.message}`, { color: result.ok ? 'success' : 'error' }),
          ...shown.map((text) => line(text, { dimColor: true, wrap: showOutput ? 'wrap' : 'truncate-end' })),
          ...(result.lines.length > collapsed ? [Button({
            key: 'output',
            label: showOutput ? '收起输出' : '展开输出',
            hotkey: 'e',
            plain: true,
            onPress: () => {
              showOutput = !showOutput
              redraw()
            },
          })] : []),
        ]))
      }
      return parts
    }

    const sections = []
    if (statusError !== '') sections.push(line(`读取进度失败：${statusError}`, { color: 'error' }))
    if (status === null && statusError === '') sections.push(line(loading ? '正在读取题目…' : '点击「刷新」读取题目。', { dimColor: true }))
    if (status !== null && problems.length === 0) {
      sections.push(section([
        line('当前目录下还没有题目。'),
        line('在对话里告诉 Claude 想出什么题，例如“出一道最短路的题”，完成后这里会显示进度。', { dimColor: true }),
        line(`当前目录：${status.root}`, { dimColor: true }),
      ]))
    }
    if (problems.length > 0) {
      const shownRows = result?.dir === selected ? resultRows + (result.ok ? 0 : Math.min(failedLines, result.lines.length)) : 0
      const limit = terminal ? Math.max(1, rows - FIXED_ROWS - shownRows - (roomy ? 1 : 0)) : LIST_LENGTH
      const start = showAll ? 0 : Math.max(0, index - limit + 1)
      const visible = showAll ? problems : problems.slice(start, start + limit)
      const list = visible.map((problem) => {
        if (problem.dir !== selected) return section(item(problem))
        const frame = terminal ? {} : { borderStyle: 'round', borderColor: 'subtle', paddingX: 1, rowGap: 1 }
        return section([...item(problem), ...details(problem)], frame)
      })
      if (problems.length > limit) {
        list.push(Button({
          key: 'all',
          label: showAll ? '收起列表' : `另外 ${problems.length - visible.length} 道`,
          hotkey: 'a',
          plain: true,
          onPress: () => {
            showAll = !showAll
            redraw()
          },
        }))
      }
      sections.push(section([line(`题目 ${heading}`, { bold: true }), ...list], terminal ? {} : { rowGap: 1 }))
    }
    sections.push(row([
      Button({ key: 'refresh', label: loading ? '刷新中…' : '刷新', hotkey: 'r', plain: true, onPress: () => { void refresh($) } }),
      Button({
        key: 'full',
        label: full?.state === 'starting' ? '正在打开…' : '完整面板',
        hotkey: 'o',
        plain: true,
        onPress: () => { void openFull($) },
      }),
    ], 3))
    if (full?.state === 'open') sections.push(section([line('完整面板已在浏览器中打开，也可以访问：', { dimColor: true }), Link({ href: full.url, label: full.url })]))
    if (full?.state === 'failed') sections.push(line(`完整面板打开失败：${full.message}`, { color: 'error' }))

    return section(sections, { rowGap: roomy ? 1 : 0 })
  })
}
