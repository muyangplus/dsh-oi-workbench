/**
 * Command log: message, argv, output, and timing of the last command.
 *
 * @module @muyangplus/algohone/client/log
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { CommandResult, PublishJob } from '../api/contract.js'
import { CloseIcon, TerminalIcon } from './icons.js'
import { SendPrompt } from './send.js'
import type { Instruction } from './send.js'

/** One entry of the command log drawer. */
export interface LogEntry {
  readonly title: string
  readonly tone: 'running' | 'ok' | 'error'
  readonly message?: string
  readonly command?: CommandResult
  /** Step position of a running publication. */
  readonly progress?: { readonly step: number; readonly steps: number }
  /** Directory or name of the problem the command ran on. */
  readonly problem?: string
  /** Hands the result to an agent. */
  readonly prompt?: Instruction
}

/** Log entry of one publication. */
export function publishLog(job: PublishJob): LogEntry {
  return {
    title: job.update === true ? `更新 ${job.target} 上的 ${job.problem}` : `发布 ${job.problem} 到 ${job.target}`,
    tone: job.status === 'failed' ? 'error' : job.status,
    message: job.message,
    ...(job.contest === undefined ? { problem: job.problem } : {}),
    ...(job.command === undefined ? {} : { command: job.command }),
    ...(job.status === 'running' ? { progress: { step: job.step, steps: job.steps } } : {}),
  }
}

/** Command log: message, argv, stdout, stderr, timing. */
export function LogDrawer(props: { readonly log: LogEntry; readonly startExpanded: boolean; readonly onDismiss: () => void }): ReactElement {
  const [expanded, setExpanded] = useState(props.startExpanded)
  const frame = useRef<HTMLElement>(null)
  const first = useRef(props.log)
  // Inside a detail pane the output can start below the visible part. Coming back to old output does not scroll.
  useEffect(() => {
    if (props.log === first.current && props.log.tone !== 'running') return
    frame.current?.scrollIntoView({ block: 'nearest' })
  }, [props.log])
  const toneClass = props.log.tone === 'ok'
    ? 'aho-log-tone is-ok'
    : props.log.tone === 'error'
      ? 'aho-log-tone is-error'
      : 'aho-log-tone is-running'
  const toneText = props.log.tone === 'ok' ? '完成' : props.log.tone === 'error' ? '失败' : '进行中'
  const command = props.log.command
  const stdout = command?.stdout ?? ''
  const stderr = command?.stderr ?? ''
  return (
    <section className="aho-log" aria-live="polite" ref={frame}>
      <header className="aho-log-head">
        <span className="aho-log-title"><TerminalIcon size={13} />{props.log.title}</span>
        <span className={toneClass}>{toneText}</span>
        {command === undefined ? null : (
          <span className="aho-log-meta">
            退出码 {command.exitCode} · {command.durationMs} ms
          </span>
        )}
        <span className="aho-log-actions">
          <button type="button" className="aho-btn ghost" onClick={() => setExpanded((value) => !value)}>
            {expanded ? '收起' : '展开'}
          </button>
          <button type="button" className="aho-btn icon" aria-label="关闭日志" onClick={props.onDismiss}>
            <CloseIcon size={12} />
          </button>
        </span>
      </header>
      {expanded ? (
        <div className="aho-log-body">
          {props.log.message === undefined || props.log.message === ''
            ? null
            : <p className="aho-log-msg">{props.log.message}</p>}
          {props.log.prompt === undefined ? null : <div className="aho-row"><SendPrompt {...props.log.prompt} action="让 agent 处理" /></div>}
          {props.log.tone === 'running' ? (
            <div className="aho-running"><span className="aho-spinner" />
              {props.log.progress === undefined ? '执行中…' : (
                <span className="aho-progress" role="progressbar" aria-label="发布进度" aria-valuemin={0} aria-valuemax={props.log.progress.steps} aria-valuenow={props.log.progress.step}>
                  <span className="aho-progress-bar">
                    <span style={{ width: `${(props.log.progress.step / props.log.progress.steps) * 100}%` }} />
                  </span>
                  第 {props.log.progress.step} 步，共 {props.log.progress.steps} 步
                </span>
              )}
            </div>
          ) : null}
          {command === undefined ? null : (
            <>
              {command.argv.length === 0 ? null : (
                <div className="aho-log-argv"><code>{command.argv.join(' ')}</code></div>
              )}
              {stdout.trim() === '' ? null : (
                <>
                  <div className="aho-log-label">stdout</div>
                  <pre className="aho-pre">{stdout}</pre>
                </>
              )}
              {stderr.trim() === '' ? null : (
                <>
                  <div className="aho-log-label is-error">stderr</div>
                  <pre className="aho-pre is-error">{stderr}</pre>
                </>
              )}
              {stdout.trim() === '' && stderr.trim() === '' ? (
                <p className="aho-log-msg">（没有命令输出）</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}
