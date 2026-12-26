/**
 * One-click verification of a problem: run every solution, then show which test
 * cases each one fails and whether that matches the expectation.
 *
 * @module @muyangplus/algohone/client/verify
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { TIMEOUT_RULES } from '../api/contract.js'
import type { ProblemEntry, JudgingSettings, RetestSettings, SavedCheck, SolutionKind, SolutionRole, TimeoutRule, VerifiedSolution, VerifyJob, WorkbenchAction } from '../api/contract.js'
import { fetchVerifyJobs } from './api.js'
import { localTime, StaleNote } from './checks.js'
import { PlayIcon } from './icons.js'
import { Dot } from './layout.js'
import { ProgramSource } from './source.js'

/** Pause between two reads of a running verification. */
const POLL_MS = 1_000

const ROLE_LABELS: Readonly<Record<SolutionRole, string>> = { std: '标程', brute: '暴力', wrong: '错解' }

const KIND_LABELS: Readonly<Record<SolutionKind, string>> = { detail: '细节错误', idea: '思路错误', slow: '做法太慢', close: '慢一档' }

/** What the user chose for the unexpected timeouts of one solution. */
export type TimeoutChoice = NonNullable<Extract<WorkbenchAction, { kind: 'verify' }>['onTimeout']>

/** Button, progress and latest result. The result is saved with the problem, so it survives a restart. */
export function VerifySection(props: {
  readonly problem: ProblemEntry
  readonly checks: readonly SavedCheck[]
  /** A run started from this panel is under way. */
  readonly active: boolean
  readonly disabled: boolean
  readonly onStart: () => void
  readonly onChoose: (choice: TimeoutChoice) => void
  readonly retest: RetestSettings
  readonly onRetest: (enabled: boolean) => void
  readonly judging: JudgingSettings
  readonly onJudging: (settings: Partial<JudgingSettings>) => void
}): ReactElement {
  const { name } = props.problem
  const [job, setJob] = useState<VerifyJob | null>(null)
  const active = props.active || job?.status === 'running'

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async (): Promise<void> => {
      const result = await fetchVerifyJobs()
      if (stopped) return
      if (result.ok) setJob(result.value.find((entry) => entry.problem === name) ?? null)
      if (active) timer = setTimeout(() => void read(), POLL_MS)
    }
    void read()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [name, active])

  const saved = props.checks.find((entry) => entry.kind === 'verify')
  // A run that ended without a report saved nothing, so its message is newer than the saved result.
  const failed = job !== null && job.report === undefined && !(saved !== undefined && saved.finishedAt > (job.finishedAt ?? ''))
  const record = failed ? undefined : saved
  const latest = record ?? job
  const report = active ? undefined : latest?.report
  return (
    <section className="aho-section">
      <h3>一键验题</h3>
      <div className="aho-row">
        <button type="button" className="aho-btn" disabled={props.disabled || active} onClick={props.onStart}>
          <PlayIcon size={13} />{active ? '正在验题' : latest === null ? '开始验题' : '重新验题'}
        </button>
        <span className="aho-hint" aria-live="polite">
          {active
            ? job?.status === 'running' && job.steps > 0 ? `第 ${job.step} 份，共 ${job.steps} 份：${job.message}` : '准备评测'
            : latest === null ? '运行标程、暴力与全部错解，核对每份解法的预期结果。'
              : `${latest.message}${latest.finishedAt === undefined ? '' : `（${localTime(latest.finishedAt)} 的结果）`}`}
        </span>
      </div>
      <label className="aho-check" title="适用于这台电脑上的全部题目，下次验题与评测时生效">
        <input type="checkbox" checked={props.retest.enabled} disabled={props.disabled || active} onChange={(event) => props.onRetest(event.target.checked)} />
        超过时限不多时自动重测，最多 {props.retest.times} 次，有一次没有超过时限就算通过
      </label>
      <JudgingRule settings={props.judging} disabled={props.disabled || active} onSave={props.onJudging} />
      {active ? null : <StaleNote check={record} />}
      {report === undefined ? null : (
        <>
          {report.problems?.map((text) => <p key={text} className="aho-form-error">{text}</p>)}
          {report.warnings.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
          {report.compile === undefined ? null : <p className="aho-hint">C++ 编译选项 {report.compile}，C++ 时限 {report.timeMs} ms。</p>}
          {report.machine == null || report.warnings.some((text) => text.includes(report.machine!.message)) ? null : <p className="aho-hint">{report.machine.message}</p>}
          {report.overscored === undefined || report.overscored.length === 0 ? null : (
            <div className="aho-overscored">
              <strong>得分过高的解法</strong>
              <ul>
                {report.overscored.map((entry) => (
                  <li key={entry.source}>
                    <b>{entry.source}</b> {entry.score} 分，上限 {entry.limit} 分（{entry.kind === null ? '没有标注类别' : KIND_LABELS[entry.kind]}）。{entry.stress.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="aho-verify">
            {report.solutions.map((solution) => <SolutionResult key={solution.source} solution={solution} cases={report.cases} disabled={props.disabled} onChoose={props.onChoose} />)}
          </ul>
        </>
      )}
    </section>
  )
}

/** Which rule decides that a solution is too slow, and a form to change it. */
function JudgingRule(props: { readonly settings: JudgingSettings; readonly disabled: boolean; readonly onSave: (settings: Partial<JudgingSettings>) => void }): ReactElement {
  const { limitFactor, wideFactor, onTimeout, standardMs, standardOutdated } = props.settings
  const [open, setOpen] = useState(false)
  const [factor, setFactor] = useState('')
  const [wide, setWide] = useState('')
  const [rule, setRule] = useState<TimeoutRule>(onTimeout)
  const [standard, setStandard] = useState('')
  const toggle = (): void => {
    setFactor(String(limitFactor))
    setWide(String(wideFactor))
    setRule(onTimeout)
    setStandard(standardMs === null ? '' : String(standardMs))
    setOpen(!open)
  }
  const save = (): void => {
    props.onSave({ limitFactor: Number(factor), wideFactor: Number(wide), onTimeout: rule, standardMs: standard.trim() === '' ? null : Number(standard) })
    setOpen(false)
  }
  return (
    <>
      <div className="aho-row" title="适用于这台电脑上的全部题目，下次验题与评测时生效">
        <span className="aho-hint">
          {standardMs !== null
            ? `超过时限算超时，到 ${limitFactor} 倍强制结束。用时按标准环境换算，它运行基准程序用 ${standardMs} ms`
            : `超过时限算超时，到 ${limitFactor} 倍强制结束。${standardOutdated === true ? '基准程序已更换，请重新提交并填写标准环境的用时' : '没有设置标准环境'}`}
          {onTimeout === 'strict' ? '' : onTimeout === 'wide' ? `。不该超时的解法，时限放宽到 ${wideFactor} 倍` : '。不该超时的错解与暴力超时只提醒'}
        </span>
        <button type="button" className="aho-btn" aria-expanded={open} disabled={props.disabled} onClick={toggle}>{open ? '取消' : '修改'}</button>
      </div>
      {!open ? null : (
        <form className="aho-section" onSubmit={(event) => { event.preventDefault(); save() }}>
          <div className="aho-fields">
            <label className="aho-field">
              <span>到时限的几倍强制结束</span>
              <input className="aho-input" type="number" min={1} max={10} step="any" required value={factor} onChange={(event) => setFactor(event.target.value)} />
            </label>
            <label className="aho-field">
              <span>不该超时的解法超时后</span>
              <select className="aho-input" value={rule} onChange={(event) => setRule(event.target.value as TimeoutRule)}>
                {(Object.keys(TIMEOUT_RULES) as TimeoutRule[]).map((key) => <option key={key} value={key}>{TIMEOUT_RULES[key]}</option>)}
              </select>
            </label>
            {rule !== 'wide' ? null : (
              <label className="aho-field">
                <span>时限放宽到几倍</span>
                <input className="aho-input" type="number" min={1} max={10} step="any" required value={wide} onChange={(event) => setWide(event.target.value)} />
              </label>
            )}
            <label className="aho-field">
              <span>标准环境的用时（毫秒）</span>
              <input className="aho-input" type="number" min={100} max={60000} step="any" value={standard} placeholder="留空表示没有" onChange={(event) => setStandard(event.target.value)} />
            </label>
          </div>
          <span className="aho-hint">用时超过时限就算超时。超过时限、但在强制结束之前跑完的可以重测，有一次没有超过时限就算通过。</span>
          <span className="aho-hint">不该超时的解法，是预期结果中没有 TLE 的解法，例如标程和只会答错的错解。验题后也可以在结果旁为一份解法单独选择。</span>
          <span className="aho-hint">标准环境是正式评测的机器。把下面的基准程序提交到 OJ，没有输入，时限设为 10 秒，再填写 OJ 显示的用时（毫秒）。设置后用换算后的用时判断；清空后保存就是清除。</span>
          <ProgramSource name="benchmark.cpp" />
          <div className="aho-row"><button type="submit" className="aho-btn primary" disabled={props.disabled}>保存</button></div>
        </form>
      )}
    </>
  )
}

/** Sets the machine that judges officially, for the guide. */
export function StandardForm(props: { readonly disabled: boolean; readonly onSave: (standardMs: number) => void }): ReactElement {
  const [value, setValue] = useState('')
  return (
    <form className="aho-stack" onSubmit={(event) => { event.preventDefault(); props.onSave(Number(value)) }}>
      <span className="aho-hint">把下面的基准程序提交到 OJ，没有输入，时限设为 10 秒，再填写 OJ 显示的用时（毫秒）。之后用换算后的用时判断是否超时。</span>
      <ProgramSource name="benchmark.cpp" />
      <div className="aho-row">
        <input className="aho-input" type="number" min={100} max={60000} step="any" required aria-label="OJ 显示的毫秒数" placeholder="OJ 显示的毫秒数" value={value} onChange={(event) => setValue(event.target.value)} />
        <button type="submit" className="aho-btn small primary" disabled={props.disabled}>保存</button>
      </div>
    </form>
  )
}

/** Score, or its bound while cases are pending or skipped; same as `score_text` in `generator/solutions.py`. */
function scoreText(solution: VerifiedSolution): string {
  const { score, scoreMax } = solution
  if (scoreMax == null || scoreMax === score) return `${score} 分`
  return solution.pending?.length ? `至少 ${score} 分，${solution.pending.length} 个测试点未确定` : `不超过 ${scoreMax} 分`
}

/** Lets the user decide what the unexpected timeouts of a solution mean, or take an earlier decision back. */
function TimeoutChoices(props: { readonly solution: VerifiedSolution; readonly disabled: boolean; readonly onChoose: (choice: TimeoutChoice) => void }): ReactElement | null {
  const { source, timeouts = [], choices = [], rule, chosen, relied } = props.solution
  const [remember, setRemember] = useState(false)
  if (choices.length === 0 && chosen == null && relied !== true) return null
  const button = (next: TimeoutChoice['rule'], label: string, title?: string): ReactElement => (
    <button key={next} type="button" className="aho-btn small" title={title} disabled={props.disabled}
      onClick={() => props.onChoose({ source, rule: next, ...(remember && choices.length > 0 && next !== 'default' ? { remember } : {}) })}>{label}</button>
  )
  return (
    <div className="aho-row">
      <span className="aho-hint">
        {choices.length > 0 ? `${timeouts.length} 个测试点意外超时，可能只是这台电脑较慢${chosen == null ? '' : `。已为它选择：${TIMEOUT_RULES[chosen]}`}`
          : `${chosen == null ? '按偏好设置' : '已为它选择'}：${TIMEOUT_RULES[chosen ?? rule?.[0] ?? 'strict']}`}
      </span>
      {choices.includes('wide') ? button('wide', '放宽后重测', '只重跑超时的测试点，时限放宽的倍数在上方修改') : null}
      {choices.includes('accept') ? button('accept', '接受超时', '超时只提醒，不算不符合预期') : null}
      {chosen != null ? button('default', '恢复默认') : relied === true ? button('strict', '按超时算') : null}
      {choices.length === 0 ? null : <label className="aho-check"><input type="checkbox" checked={remember} disabled={props.disabled} onChange={(event) => setRemember(event.target.checked)} />以后都这样处理</label>}
    </div>
  )
}

/** One solution: its summary, what is wrong with it, and one mark per test case. */
function SolutionResult(props: { readonly solution: VerifiedSolution; readonly cases: readonly string[]; readonly disabled: boolean; readonly onChoose: (choice: TimeoutChoice) => void }): ReactElement {
  const { solution } = props
  const passed = solution.problems.length === 0 && solution.settled !== false
  return (
    <li>
      <div className="aho-verify-head">
        <Dot tone={passed ? 'ok' : 'warn'} />
        <strong>{solution.source}</strong>
        <span>{ROLE_LABELS[solution.role]}</span>
        {solution.kind == null ? null : <span>{KIND_LABELS[solution.kind]}</span>}
        <span>预期 {solution.expect.join(' / ')}</span>
        {solution.score === null ? null : <span>{scoreText(solution)}</span>}
        {solution.maxMs === null ? null : <span>最慢 {Math.round(solution.maxMs)} ms{solution.convertedMs == null ? '' : `，换算约 ${Math.round(solution.convertedMs)} ms`}</span>}
        {solution.timeMs === undefined || solution.timeFactor === undefined || solution.timeFactor === 1 ? null : <span>时限 {solution.timeMs} ms，C++ 的 {solution.timeFactor} 倍</span>}
        <span className={passed ? 'aho-verify-state is-ok' : 'aho-verify-state is-warn'}>{passed ? '符合预期' : solution.problems.length === 0 ? '待复测' : '不符合预期'}</span>
      </div>
      {solution.keep == null ? null : <p className="aho-hint">允许满分，理由：{solution.keep}</p>}
      {solution.problems.map((text) => <p key={text} className="aho-form-error">{text}</p>)}
      {solution.warnings.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
      <TimeoutChoices solution={solution} disabled={props.disabled} onChoose={props.onChoose} />
      {solution.skipped?.length ? <p className="aho-hint">得分已有定论，其余 {solution.skipped.length} 个测试点没有运行。</p> : null}
      <ol className="aho-verify-cases" aria-label={`${solution.source} 的各测试点结果`}>
        {props.cases.map((file) => {
          const result = solution.cases[file]
          if (result === undefined) return null
          const label = file.replace(/\.in$/, '')
          const pending = solution.pending?.includes(file) === true
          return (
            <li key={file} className={`is-${result.verdict.toLowerCase()}`} title={`${file}：${pending ? '待复测，机器正忙时测得 ' : ''}${result.verdict}，${result.detail}`}>
              {label}{result.verdict === 'AC' ? <span className="aho-sr">AC</span> : <b>{result.verdict}{pending ? '？' : ''}</b>}
            </li>
          )
        })}
      </ol>
    </li>
  )
}
