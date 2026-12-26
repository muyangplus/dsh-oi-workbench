/**
 * First-start guide: choose the series of contests, check the toolchain, compare the speed of this computer
 * with a judge machine, then point to the first things to do.
 *
 * @module @muyangplus/algohone/client/guide
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { SERIES } from '../api/contract.js'
import type { ActionOutcome, DoctorCheck, ReferenceMachine, SeriesId, SeriesPlan, SpeedReport, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { compareWith, speedAdvice, speedText } from '../api/speed.js'
import { runAction } from './api.js'
import { isConnected } from './environments.js'
import { Dot } from './layout.js'
import { presetOf } from './presets.js'
import { toMessage } from './shared.js'
import type { TabKey } from './shared.js'
import { ProgramSource } from './source.js'
import { StandardForm } from './verify.js'

const STEPS = ['赛事系列', '检查环境', '这台电脑的速度', '开始使用'] as const

/** An action run by the guide itself: its log drawer would be hidden behind the window. */
interface Task {
  readonly running: boolean
  readonly outcome?: ActionOutcome
  readonly error?: string
}

function useTask(onState: (state: WorkbenchState) => void): [Task, (action: WorkbenchAction) => Promise<boolean>] {
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const [task, setTask] = useState<Task>({ running: false })
  const run = useCallback(async (action: WorkbenchAction): Promise<boolean> => {
    setTask({ running: true })
    try {
      const result = await runAction(action)
      if (!alive.current) return false
      if (!result.ok) {
        setTask({ running: false, error: result.error })
        return false
      }
      const outcome = result.value
      // A failed environment check still lists what is missing.
      setTask({ running: false, outcome, ...(outcome.ok || outcome.checks !== undefined ? {} : { error: outcome.message }) })
      if (outcome.state !== undefined) onState(outcome.state)
      return outcome.ok
    } catch (error) {
      if (alive.current) setTask({ running: false, error: toMessage(error) })
      return false
    }
  }, [onState])
  return [task, run]
}

/** The guide as a window over the panel. Closing it in any way counts as done. */
export function Guide(props: {
  readonly state: WorkbenchState
  readonly onState: (state: WorkbenchState) => void
  /** Closes the guide, and opens a page when one was chosen. */
  readonly onClose: (next?: TabKey | 'create') => void
}): ReactElement {
  const { state, onState } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const forward = useRef<HTMLButtonElement>(null)
  const next = useRef<TabKey | 'create' | undefined>(undefined)
  const [step, setStep] = useState(0)
  const [doctor, runDoctor] = useTask(onState)
  const [speed, runSpeed] = useTask(onState)
  const current = presetOf(state, undefined).series
  const [series, setSeries] = useState<SeriesId>(current)
  const [choosing, runSeries] = useTask(onState)
  // An opened dialog focuses its first button, which would skip the guide.
  useEffect(() => { dialog.current?.showModal(); forward.current?.focus(); void runDoctor({ kind: 'doctor' }) }, [runDoctor])
  // Starts when its step is opened, because the environment check would slow the measurement down.
  const measured = useRef(false)
  useEffect(() => {
    if (step !== 2 || doctor.running || measured.current) return
    measured.current = true
    void runSpeed({ kind: 'speed-check' })
  }, [step, doctor.running, runSpeed])
  const pick = (id: SeriesId): void => {
    setSeries(id)
    void runSeries({ kind: 'series-use', series: id, preview: true })
  }
  const forwards = async (): Promise<void> => {
    if (step === STEPS.length - 1) leave()
    else if (step !== 0 || series === current || await runSeries({ kind: 'series-use', series })) setStep(step + 1)
  }
  const leave = (to?: TabKey | 'create'): void => { next.current = to; dialog.current?.close() }
  return (
    <dialog ref={dialog} className="aho-dialog aho-guide" aria-labelledby="aho-guide-title" onClose={() => props.onClose(next.current)}>
      <ol className="aho-guide-steps">
        {STEPS.map((label, index) => <li key={label} className={index <= step ? 'is-done' : undefined} aria-current={index === step ? 'step' : undefined}>{label}</li>)}
      </ol>
      <h2 id="aho-guide-title">{STEPS[step]}</h2>
      {step === 0 ? <SeriesStep current={current} chosen={series} task={choosing} onPick={pick} />
        : step === 1 ? <CheckStep task={doctor} root={state.root} onRetry={() => void runDoctor({ kind: 'doctor' })} />
        : step === 2 ? <SpeedStep task={speed} waiting={doctor.running} state={state} onMeasure={() => void runSpeed({ kind: 'speed-check' })} onState={onState} />
          : <StartStep state={state} onLeave={leave} />}
      <div className="aho-form-actions">
        {step === STEPS.length - 1 ? null : <button type="button" className="aho-btn ghost aho-guide-skip" onClick={() => leave()}>跳过引导</button>}
        {step === 0 ? null : <button type="button" className="aho-btn" onClick={() => setStep(step - 1)}>上一步</button>}
        <button type="button" className="aho-btn primary" ref={forward} disabled={step === 0 && choosing.running} onClick={() => void forwards()}>
          {step === STEPS.length - 1 ? '完成' : step === 0 && series !== current ? `改为 ${SERIES[series].label}，下一步` : '下一步'}
        </button>
      </div>
    </dialog>
  )
}

function Waiting(props: { readonly text: string }): ReactElement {
  return <p className="aho-row" role="status"><span className="aho-spinner" aria-hidden="true" />{props.text}</p>
}

function Failed(props: { readonly text: string; readonly onRetry: () => void }): ReactElement {
  return (
    <div className="aho-row">
      <span className="aho-form-error" role="alert">{props.text}</span>
      <button type="button" className="aho-btn small" onClick={props.onRetry}>重试</button>
    </div>
  )
}

/** Choose what the defaults follow; another series first shows what would change. */
function SeriesStep(props: { readonly current: SeriesId; readonly chosen: SeriesId; readonly task: Task; readonly onPick: (id: SeriesId) => void }): ReactElement {
  const { current, chosen, task } = props
  const plan = task.outcome?.seriesPlan?.series === chosen ? task.outcome.seriesPlan : undefined
  return (
    <>
      <p>你主要出哪一类比赛的题？题面、计分、数据与 agent 的出题要求都先按它来，之后每一项都可以单独修改。</p>
      <div className="aho-guide-series" role="radiogroup" aria-label="赛事系列">
        {(Object.keys(SERIES) as SeriesId[]).map((id) => (
          <label key={id} className={id === chosen ? 'is-chosen' : undefined}>
            <input type="radio" name="aho-series" checked={id === chosen} disabled={task.running} onChange={() => props.onPick(id)} />
            <strong>{SERIES[id].label}</strong>
            <span className="aho-hint">{SERIES[id].use}{id === current ? '。正在使用' : ''}</span>
          </label>
        ))}
      </div>
      {task.error === undefined ? null : <span className="aho-form-error" role="alert">{task.error}</span>}
      {chosen === current || plan === undefined ? null : <SeriesChanges plan={plan} />}
    </>
  )
}

function SeriesChanges(props: { readonly plan: SeriesPlan }): ReactElement {
  const { changes, kept, contests } = props.plan
  return (
    <div className="aho-guide-tip" role="status">
      <strong>{changes.length === 0 ? '默认值不变，以后可以在「模板」页逐项修改' : '新题与新比赛的这些默认值会改变'}</strong>
      {changes.length === 0 ? null : (
        <dl className="aho-guide-changes">
          {changes.map(({ label, from, to }) => <div key={label}><dt>{label}</dt><dd><span className="aho-hint">{from}</span> → {to}</dd></div>)}
        </dl>
      )}
      {kept.length === 0 ? null : <span>你改过的保持不变：{kept.join('、')}。</span>}
      <span className="aho-hint">已有的题目不变。{contests === 0 ? '' : `有 ${contests} 场比赛没有另选预设，它们的封面、比赛说明与默认赛制会跟着改变。`}</span>
    </div>
  )
}

const CHECK_TONES = { ok: 'ok', warn: 'warn', error: 'warn', skip: 'off' } as const

function CheckStep(props: { readonly task: Task; readonly root: string; readonly onRetry: () => void }): ReactElement {
  const { task } = props
  const checks: readonly DoctorCheck[] = task.outcome?.checks ?? []
  const broken = checks.some((check) => check.status === 'error')
  return (
    <>
      {task.running ? <Waiting text="正在检查 Python、g++ 等程序，需要几秒" /> : task.error !== undefined ? <Failed text={task.error} onRetry={props.onRetry} /> : (
        <>
          <p>{broken ? '有必需的程序不能用，修复后才能正常出题。' : '可以正常出题。'}</p>
          <ul className="aho-guide-checks">
            {checks.map((check) => (
              <li key={check.name}>
                <Dot tone={CHECK_TONES[check.status]} />
                <strong>{check.name}</strong>
                <span className="aho-hint">{check.detail}{check.fix === undefined ? null : <><br />修复：{check.fix}</>}</span>
              </li>
            ))}
          </ul>
          {broken ? <div className="aho-row"><button type="button" className="aho-btn small" onClick={props.onRetry}>重新检查</button></div> : null}
        </>
      )}
      <p>题目保存在 <code className="aho-code">{props.root}</code></p>
    </>
  )
}

const MACHINE_KINDS: Readonly<Record<ReferenceMachine['kind'], string>> = { estimate: '估计值', measured: '实测', unknown: '没有数据', own: '自己测', builtin: '内置' }

/** Which machine to compare with, and what is known about it. */
function MachineChoice(props: { readonly state: WorkbenchState; readonly task: Task; readonly run: (action: WorkbenchAction) => Promise<boolean> }): ReactElement {
  const { state, task, run } = props
  const { current, list } = state.machines
  const machine = list.find((entry) => entry.id === current)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [result, setResult] = useState('')
  const add = async (): Promise<void> => {
    if (!await run({ kind: 'machine-add', name, result })) return
    setAdding(false)
    setName('')
    setResult('')
  }
  return (
    <div className="aho-stack">
      <div className="aho-row">
        <label className="aho-row aho-guide-machine">
          <span>参考环境</span>
          <select className="aho-select" value={current} disabled={task.running} onChange={(event) => { setAdding(false); void run({ kind: 'machine-use', id: event.target.value }) }}>
            {list.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}（{MACHINE_KINDS[entry.kind]}）</option>)}
          </select>
        </label>
        <button type="button" className="aho-btn small" aria-expanded={adding || machine?.kind === 'own'} onClick={() => setAdding(!adding)}>添加实测结果</button>
        {machine?.kind !== 'measured' ? null : <button type="button" className="aho-btn small ghost" disabled={task.running} onClick={() => void run({ kind: 'machine-remove', id: machine.id })}>删除</button>}
      </div>
      {machine === undefined ? null : (
        <span className="aho-hint">
          {machine.detail}。{machine.note}
          {machine.source === undefined ? null : <a href={machine.source} target="_blank" rel="noreferrer">配置来源</a>}
        </span>
      )}
      {!adding && machine?.kind !== 'own' ? null : (
        <form className="aho-stack" onSubmit={(event) => { event.preventDefault(); void add() }}>
          <span className="aho-hint">
            在那台机器上运行 <code className="aho-code">npx @muyangplus/algohone speed --share</code>，或把下面的测速程序提交到 OJ 的在线运行，不用输入。把输出的一行粘贴到这里。
          </span>
          <ProgramSource name="speed_check.cpp" />
          <div className="aho-row">
            <input className="aho-input" required maxLength={40} aria-label="机器名称" placeholder="名称，例如 学校 OJ" value={name} onChange={(event) => setName(event.target.value)} />
            <input className="aho-input" required spellCheck={false} aria-label="测速结果" placeholder="aho-speed/1 compute=…" value={result} onChange={(event) => setResult(event.target.value)} />
            <button type="submit" className="aho-btn small primary" disabled={task.running}>添加</button>
          </div>
        </form>
      )}
      {task.error === undefined ? null : <span className="aho-form-error" role="alert">{task.error}</span>}
    </div>
  )
}

/** Bars of the comparison; the line marks the reference machine. */
function SpeedBars(props: { readonly speed: SpeedReport }): ReactElement {
  const { speed } = props
  const scale = Math.max(2, speed.high * 1.1)
  return (
    <dl className="aho-speed">
      {speed.parts.map((part) => (
        <div key={part.name}>
          <dt>{part.label}</dt>
          <dd>
            <span className="aho-speed-track">
              <span style={{ width: `${(part.ratio / scale) * 100}%` }} />
              <i style={{ left: `${100 / scale}%` }} />
            </span>
            <span className="aho-bar-value">{speedText(part.ratio)}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function SpeedStep(props: {
  readonly task: Task
  /** The environment check still runs. */
  readonly waiting: boolean
  readonly state: WorkbenchState
  readonly onMeasure: () => void
  readonly onState: (state: WorkbenchState) => void
}): ReactElement {
  const { task, state } = props
  const [saving, save] = useTask(props.onState)
  const [choosing, choose] = useTask(props.onState)
  const [standard, setStandard] = useState(false)
  if (props.waiting) return <Waiting text="等待环境检查完成" />
  if (task.running) return <Waiting text="正在测速，需要几秒，请先不要运行其他程序" />
  if (task.error !== undefined) return <Failed text={task.error} onRetry={props.onMeasure} />
  const measured = task.outcome?.speed
  if (measured === undefined) return <Waiting text="准备测速" />
  const { current, list } = state.machines
  const speed = compareWith(measured, list.find((machine) => machine.id === current))
  const advice = speedAdvice(speed, state.judging)
  return (
    <>
      {speed.busy !== null ? null : <div className="aho-speed-total">
        <strong>{speed.ratio >= 1.05 || speed.ratio <= 1 / 1.05 ? `${speedText(speed.ratio).replace(' ', '约 ')}` : '速度差不多'}</strong>
        <span className="aho-hint" title={speed.standard}>
          与「{speed.machine}」相比{speed.estimate === undefined ? '' : <>，<strong>估计值</strong>，实际可能在 {speed.estimate.low.toFixed(1)} 到 {speed.estimate.high.toFixed(1)} 倍之间</>}。条越长越慢，竖线是「{speed.machine}」。
        </span>
      </div>}
      <MachineChoice state={state} task={choosing} run={choose} />
      {speed.busy !== null ? null : <SpeedBars speed={speed} />}
      <div className={advice.tone === 'warn' ? 'aho-guide-tip is-warn' : 'aho-guide-tip'} role="status">
        <strong>{advice.title}</strong>
        <span>{advice.text}</span>
        <div className="aho-row">
          {advice.change === undefined ? null : (
            <button type="button" className="aho-btn small primary" disabled={saving.running} onClick={() => void save({ kind: 'judging-save', settings: advice.change!.settings })}>
              {advice.change.label}
            </button>
          )}
          {advice.standard !== true ? null : <button type="button" className="aho-btn small" aria-expanded={standard} onClick={() => setStandard(!standard)}>改用我的 OJ 作标准</button>}
          <button type="button" className={speed.busy === null ? 'aho-btn small ghost' : 'aho-btn small primary'} onClick={props.onMeasure}>重新测速</button>
        </div>
        {saving.error === undefined ? null : <span className="aho-form-error" role="alert">{saving.error}</span>}
      </div>
      {!standard || advice.standard !== true ? null : <StandardForm disabled={saving.running} onSave={(standardMs) => void save({ kind: 'judging-save', settings: { standardMs } })} />}
    </>
  )
}

function StartStep(props: { readonly state: WorkbenchState; readonly onLeave: (to: TabKey | 'create') => void }): ReactElement {
  const { state } = props
  const problems = state.problems?.length ?? 0
  const profiles = state.oj?.profiles ?? []
  const agents = [...new Set(state.environments.filter(isConnected).map((entry) => entry.label))]
  const rows: readonly { readonly to: TabKey | 'create'; readonly title: string; readonly now: string; readonly button: string }[] = [
    { to: 'create', title: '题目', now: problems === 0 ? '新建第一道题，或让 agent 出题' : `已有 ${problems} 道`, button: '新建题目' },
    { to: 'environments', title: 'agent', now: agents.length === 0 ? '接入后可以在对话中出题' : `已接入 ${agents.join('、')}`, button: agents.length === 0 ? '去接入' : '管理' },
    { to: 'oj', title: 'OJ 连接', now: profiles.length === 0 ? '添加后可以直接发布题目' : profiles.map((profile) => profile.name).join('、'), button: profiles.length === 0 ? '去连接' : '管理' },
    { to: 'templates', title: '模板预设', now: `正在使用「${presetOf(state, undefined).name}」`, button: '更换' },
  ]
  return (
    <>
      <p>下面几项都可以以后再做。</p>
      <ul className="aho-rows">
        {rows.map((row) => (
          <li key={row.to}>
            <strong>{row.title}</strong>
            <span className="aho-hint">{row.now}</span>
            <button type="button" className="aho-btn small" onClick={() => props.onLeave(row.to)}>{row.button}</button>
          </li>
        ))}
      </ul>
      <p className="aho-hint">以后可以在「总览」或「帮助」中点击「重新引导」，再走一遍并重新测速，已有的设置不会改变。</p>
    </>
  )
}
