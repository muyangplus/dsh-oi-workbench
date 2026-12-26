/**
 * The window that asks before an update, installs it, and restarts the panel afterwards.
 *
 * @module @muyangplus/algohone/client/update-prompt
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { PanelHost, PanelUpdate, WorkbenchState } from '../api/contract.js'
import { fetchUpdate, runAction } from './api.js'
import { ReleaseNotes } from './update.js'

/** The host looks for a new version shortly after it starts. */
const FIRST_LOOK_MS = 8_000
const LOOK_MS = 60_000
/** While the window is open, so that the buttons follow running tasks. */
const FOLLOW_MS = 3_000
const RECONNECT_MS = 1_000
/** After this the restarted panel counts as lost. */
const RECONNECT_LIMIT_MS = 60_000

interface Props {
  readonly update: PanelUpdate
  readonly host: PanelHost
  /** Something is running in this page. */
  readonly busy: boolean
  readonly open: boolean
  readonly onOpen: () => void
  readonly onClose: () => void
  readonly onState: (state: WorkbenchState) => void
}

/** Whether opening a window now would interrupt the user. */
function occupied(): boolean {
  const active = document.activeElement
  return document.querySelector('dialog[open]') !== null
    || active instanceof HTMLElement && (active.isContentEditable || active.matches('input:not([type=checkbox]):not([type=radio]), textarea, select'))
}

/** Looks for a pending update in the background and brings up the window when the host asks for it. */
export function UpdatePrompt(props: Props): ReactElement | null {
  const { open, busy, onOpen } = props
  const [fresh, setFresh] = useState<PanelUpdate | null>(null)
  // A newer snapshot of the whole state wins.
  useEffect(() => setFresh(null), [props.update])
  useEffect(() => {
    if (open || busy) return undefined
    let ended = false
    const look = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') return
      const result = await fetchUpdate()
      if (ended || !result.ok) return
      setFresh(result.value)
      if (result.value.ask && !occupied()) onOpen()
    }
    const first = setTimeout(() => void look(), FIRST_LOOK_MS)
    const timer = setInterval(() => void look(), LOOK_MS)
    return () => {
      ended = true
      clearTimeout(first)
      clearInterval(timer)
    }
    // `onOpen` only sets a state, so an older one does the same.
  }, [open, busy])
  return open ? <UpdateDialog {...props} update={fresh ?? props.update} /> : null
}

type Phase = 'ask' | 'installing' | 'restarting' | 'installed'

function UpdateDialog(props: Props): ReactElement {
  const { host } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const alive = useRef(true)
  const [update, setUpdate] = useState(props.update)
  const [phase, setPhase] = useState<Phase>('ask')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    alive.current = true
    dialog.current?.showModal()
    // The window can appear by itself, so a stray key must not start the update.
    later.current?.focus()
    return () => { alive.current = false }
  }, [])
  useEffect(() => {
    if (phase !== 'ask') return undefined
    const follow = async (): Promise<void> => {
      const result = await fetchUpdate()
      if (alive.current && result.ok) setUpdate((before) => phase === 'ask' ? result.value : before)
    }
    void follow()
    const timer = setInterval(() => void follow(), FOLLOW_MS)
    return () => clearInterval(timer)
  }, [phase])

  const fail = (message: string): void => {
    setError(message)
    setPhase('ask')
  }
  const restart = async (running: string): Promise<void> => {
    setPhase('restarting')
    const result = await runAction({ kind: 'update-restart' })
    if (!alive.current) return
    if (result.ok && !result.value.ok) return fail(result.value.message)
    // No answer may mean that the restart was faster, so look for the new version either way.
    for (const end = Date.now() + RECONNECT_LIMIT_MS; Date.now() < end;) {
      await new Promise((resolve) => setTimeout(resolve, RECONNECT_MS))
      const found = await fetchUpdate()
      if (!alive.current) return
      if (found.ok && found.value.running !== running) {
        location.reload()
        return
      }
    }
    fail('面板没有重新启动。请在终端重新运行 algohone panel，再打开它给出的地址。')
  }
  const confirm = async (): Promise<void> => {
    setError(null)
    if (update.restart) return restart(update.running)
    setPhase('installing')
    const result = await runAction({ kind: 'update-install' })
    if (!alive.current) return
    if (!result.ok) return fail(result.error)
    const { ok, message, state } = result.value
    if (state !== undefined) {
      props.onState(state)
      setUpdate(state.update)
    }
    if (!ok) return fail(message)
    if (state?.update.restart && state.update.restartable) return restart(state.update.running)
    setPhase('installed')
  }
  const working = phase === 'installing' || phase === 'restarting'
  const target = update.restart || phase === 'installed' ? update.last?.to : update.latest
  const waiting = phase === 'ask' && update.tasks.length > 0
  // Someone else may have finished the update in the meantime.
  const nothing = phase === 'ask' && !update.restart && !update.installable
  return (
    <dialog
      ref={dialog} className="aho-dialog" aria-labelledby="aho-update-title"
      onCancel={(event) => { if (working) event.preventDefault() }}
      onClose={() => {
        if (phase === 'ask' && update.ask) void runAction({ kind: 'update-later' })
        props.onClose()
      }}
    >
      <h2 id="aho-update-title">{phase === 'installed' ? '更新完成' : nothing ? '没有需要更新的内容' : update.restart ? '重启后使用新版本' : `更新到 v${target}`}</h2>
      {nothing ? null : <p>{explain(phase, update, host)}</p>}
      {phase === 'installed' && !update.restart ? update.manual.map((command) => <div key={command}><code className="aho-code">{command}</code></div>) : null}
      {phase === 'ask' && !update.restart && update.notes.length > 0 ? (
        <div className="aho-update-notes" tabIndex={0} role="group" aria-label="更新日志"><ReleaseNotes notes={update.notes} /></div>
      ) : null}
      {waiting ? <p className="aho-warn" role="status">正在进行：{update.tasks.join('、')}。完成后才能继续。</p> : null}
      {working ? <p role="status"><span className="aho-spinner" aria-hidden="true" /> {phase === 'installing' ? '正在下载并安装，请不要关闭面板…' : '正在重启面板，完成后会自动载入…'}</p> : null}
      {error === null ? null : <p className="aho-form-error" role="alert">{error}</p>}
      <div className="aho-form-actions">
        <button ref={later} type="button" className="aho-btn" disabled={working} onClick={() => dialog.current?.close()}>{phase === 'installed' || nothing || update.restart && !update.restartable ? '知道了' : '稍后'}</button>
        {phase === 'installed' || nothing || update.restart && !update.restartable ? null : (
          <button type="button" className="aho-btn primary" disabled={working || waiting} onClick={() => void confirm()}>
            {update.restart ? '重启面板' : update.replaces && update.restartable ? '更新并重启' : '更新'}
          </button>
        )}
      </div>
    </dialog>
  )
}

function explain(phase: Phase, update: PanelUpdate, host: PanelHost): string {
  if (update.restart && !update.restartable) return `v${update.last?.to ?? update.latest} 已经装好，请重新启动${host === 'dsh' ? ' DeepSeek Harness' : '面板'}。正在运行的仍是 v${update.running}，在重启之前，部分操作可能失败。`
  if (phase === 'installed') return update.manual.length === 0 ? `已更新到 v${update.last?.to}。` : `已更新到 v${update.last?.to}。以下部分需要在终端更新：`
  if (update.restart) return `新版本已经装好，面板仍在运行 v${update.running}，部分操作可能失败。重启后页面会自动载入，没有保存的内容会丢失，请先保存。`
  if (!update.replaces) return '更新接入 agent 的技能与 MCP 服务，新的 agent 会话会使用新版本。正在运行的面板不受影响。'
  return update.restartable
    ? `正在运行 v${update.running}。安装后面板会自动重启并重新载入，没有保存的内容会丢失，请先保存。`
    : `正在运行 v${update.running}。安装后需要重新启动 DeepSeek Harness。`
}
