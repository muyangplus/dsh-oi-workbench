/**
 * First-start guide: check the toolchain, compare the speed of this computer
 * with the standard judge machine, then point to the first things to do.
 *
 * @module @muyangplus/algohone/client/guide
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { ActionOutcome, DoctorCheck, SpeedReport, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { speedAdvice, speedText } from '../api/speed.js'
import { runAction } from './api.js'
import { isConnected } from './environments.js'
import { Dot } from './layout.js'
import { presetOf } from './presets.js'
import { toMessage } from './shared.js'
import type { TabKey } from './shared.js'
import { StandardForm } from './verify.js'

const STEPS = ['检查环境', '这台电脑的速度', '开始使用'] as const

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
  // An opened dialog focuses its first button, which would skip the guide.
  useEffect(() => { dialog.current?.showModal(); forward.current?.focus(); void runDoctor({ kind: 'doctor' }) }, [runDoctor])
  // Starts when its step is opened, because the environment check would slow the measurement down.
  const measured = useRef(false)
  useEffect(() => {
    if (step !== 1 || doctor.running || measured.current) return
    measured.current = true
    void runSpeed({ kind: 'speed-check' })
  }, [step, doctor.running, runSpeed])
  const leave = (to?: TabKey | 'create'): void => { next.current = to; dialog.current?.close() }
  return (
    <dialog ref={dialog} className="aho-dialog aho-guide" aria-labelledby="aho-guide-title" onClose={() => props.onClose(next.current)}>
      <ol className="aho-guide-steps">
        {STEPS.map((label, index) => <li key={label} className={index <= step ? 'is-done' : undefined} aria-current={index === step ? 'step' : undefined}>{label}</li>)}
      </ol>
      <h2 id="aho-guide-title">{STEPS[step]}</h2>
      {step === 0 ? <CheckStep task={doctor} root={state.root} onRetry={() => void runDoctor({ kind: 'doctor' })} />
        : step === 1 ? <SpeedStep task={speed} waiting={doctor.running} state={state} onMeasure={() => void runSpeed({ kind: 'speed-check' })} onState={onState} />
          : <StartStep state={state} onLeave={leave} />}
      <div className="aho-form-actions">
        {step === STEPS.length - 1 ? null : <button type="button" className="aho-btn ghost aho-guide-skip" onClick={() => leave()}>跳过引导</button>}
        {step === 0 ? null : <button type="button" className="aho-btn" onClick={() => setStep(step - 1)}>上一步</button>}
        <button type="button" className="aho-btn primary" ref={forward} onClick={() => (step === STEPS.length - 1 ? leave() : setStep(step + 1))}>{step === STEPS.length - 1 ? '完成' : '下一步'}</button>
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

/** Bars of the comparison; the line marks the standard machine. */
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
  const [standard, setStandard] = useState(false)
  if (props.waiting) return <Waiting text="等待环境检查完成" />
  if (task.running) return <Waiting text="正在测速，需要几秒，请先不要运行其他程序" />
  if (task.error !== undefined) return <Failed text={task.error} onRetry={props.onMeasure} />
  const speed = task.outcome?.speed
  if (speed === undefined) return <Waiting text="准备测速" />
  const advice = speedAdvice(speed, state.judging)
  return (
    <>
      <div className="aho-speed-total">
        <strong>{speed.ratio >= 1.05 || speed.ratio <= 1 / 1.05 ? `${speedText(speed.ratio).replace(' ', '约 ')}` : '速度差不多'}</strong>
        <span className="aho-hint" title={speed.standard}>与内置标准环境相比，不同的程序在 {speed.low.toFixed(1)} 到 {speed.high.toFixed(1)} 倍之间。条越长越慢，竖线是内置标准环境。</span>
      </div>
      <SpeedBars speed={speed} />
      <div className={advice.tone === 'warn' ? 'aho-guide-tip is-warn' : 'aho-guide-tip'} role="status">
        <strong>{advice.title}</strong>
        <span>{advice.text}</span>
        <div className="aho-row">
          {advice.factor === undefined ? null : (
            <button type="button" className="aho-btn small primary" disabled={saving.running} onClick={() => void save({ kind: 'judging-save', settings: { limitFactor: advice.factor! } })}>
              把倍数调到 {advice.factor}
            </button>
          )}
          {advice.standard !== true ? null : <button type="button" className="aho-btn small" aria-expanded={standard} onClick={() => setStandard(!standard)}>改用我的 OJ 作标准</button>}
          <button type="button" className="aho-btn small ghost" onClick={props.onMeasure}>重新测速</button>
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
