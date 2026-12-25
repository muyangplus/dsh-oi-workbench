/**
 * Send an instruction to an agent that is already open: the buttons, the
 * confirmation, and what became of the instruction. The conversation itself,
 * with its answers and permission prompts, stays in the agent.
 *
 * @module @muyangplus/algohone/client/send
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { InboxItem, InboxState, PanelHost, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { fetchInbox, runAction } from './api.js'
import { conversationsOf, sendToConversation } from './conversations.js'
import type { Conversation } from './conversations.js'
import { SendIcon, TerminalIcon } from './icons.js'
import { Dot } from './layout.js'
import type { Tone } from './layout.js'
import { formatTime, toMessage } from './shared.js'

/** What the user says once in the conversation of an agent. */
const START = '开始接收算砚的指令'

/** Pause between two reads while something may change, and while nothing is on its way. */
const ACTIVE_POLL_MS = 2_000
const IDLE_POLL_MS = 10_000

/** An instruction before it is sent. */
export interface Instruction {
  /** What it is about, in a few words. */
  readonly label: string
  readonly text: string
  /** Name of the problem it belongs to. */
  readonly about?: string
}

/** Where an instruction can go: a conversation of the host, or an agent that waits for one. */
type Target = { readonly key: string; readonly label: string } & ({ readonly conversation: Conversation } | { readonly agent: string })

interface Sender {
  readonly host: PanelHost
  readonly root: string
  readonly inbox: InboxState
  readonly error: string | null
  /** Asks first, unless the user turned that off. */
  readonly send: (instruction: Instruction) => void
  readonly change: (action: Extract<WorkbenchAction, { kind: 'inbox-send' | 'inbox-remove' | 'inbox-confirm' }>) => Promise<void>
}

const SenderContext = createContext<Sender | null>(null)

/** Copy a text; false when the browser refuses, for example over plain HTTP from another machine. */
async function copyText(text: string): Promise<boolean> {
  return await Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).catch(() => false) === true
}

function targetsOf(root: string, inbox: InboxState): Target[] {
  return [
    ...conversationsOf(root).map((conversation) => ({ key: `conversation:${conversation.id}`, label: `对话「${conversation.title}」`, conversation })),
    ...inbox.listeners.map((agent) => ({ key: `agent:${agent}`, label: agent, agent })),
  ]
}

/** Holds the instructions of the workbench and shows the confirmation. */
export function SendProvider(props: {
  readonly state: WorkbenchState | null
  /** An agent finished an instruction, so the files may have changed. */
  readonly onFinished: () => void
  readonly children: ReactNode
}): ReactElement {
  const { state, onFinished } = props
  const [inbox, setInbox] = useState<InboxState>({ confirm: true, listeners: [], items: [] })
  const [pending, setPending] = useState<Instruction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const root = state?.root ?? ''
  const host = state?.host ?? 'standalone'

  // Ids that were still open at the last look.
  const open = useRef(new Set<string>())
  const accept = useCallback((next: InboxState): void => {
    if (next.items.some((item) => (item.status === 'done' || item.status === 'failed') && open.current.has(item.id))) onFinished()
    open.current = new Set(next.items.filter((item) => item.status === 'waiting' || item.status === 'running').map((item) => item.id))
    setInbox((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
  }, [onFinished])

  const given = state?.inbox
  useEffect(() => { if (given !== undefined) accept(given) }, [given, accept])

  const active = pending !== null || inbox.items.some((item) => item.status === 'waiting' || item.status === 'running')
  const ready = state !== null
  useEffect(() => {
    if (!ready) return undefined
    let current = true
    const read = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') return
      const result = await fetchInbox()
      if (current && result.ok) accept(result.value)
    }
    if (active) void read()
    const timer = setInterval(() => void read(), active ? ACTIVE_POLL_MS : IDLE_POLL_MS)
    return () => { current = false; clearInterval(timer) }
  }, [ready, active, accept])

  const change = useCallback<Sender['change']>(async (action) => {
    const result = await runAction(action)
    if (result.ok && result.value.inbox !== undefined) accept(result.value.inbox)
    setError(result.ok ? result.value.ok ? null : result.value.message : result.error)
  }, [accept])

  const deliver = useCallback(async (instruction: Instruction, target: Target | undefined): Promise<void> => {
    if (target === undefined || 'agent' in target) return change({ kind: 'inbox-send', ...instruction, ...(target === undefined ? {} : { to: target.agent }) })
    const result = await runAction({ kind: 'inbox-send', ...instruction, to: 'DeepSeek Harness', direct: true })
    const sent = result.ok ? result.value : undefined
    if (sent?.delivery === undefined || sent.id === undefined) return setError(result.ok ? result.value.message : result.error)
    if (sent.inbox !== undefined) accept(sent.inbox)
    setError(null)
    try {
      await sendToConversation(target.conversation.id, sent.delivery)
    } catch (failure) {
      await change({ kind: 'inbox-remove', id: sent.id })
      setError(`没有送进${target.label}：${toMessage(failure)}`)
    }
  }, [accept, change])

  const { confirm } = inbox
  const send = useCallback((instruction: Instruction): void => {
    if (confirm) {
      setPending(instruction)
      return
    }
    // With several agents waiting, the first one that asks gets it.
    const targets = targetsOf(root, inbox)
    void deliver(instruction, targets.find((target) => 'conversation' in target))
  }, [confirm, inbox, root, deliver])

  const sender = useMemo<Sender>(() => ({ host, root, inbox, error, send, change }), [host, root, inbox, error, send, change])
  return (
    <SenderContext.Provider value={sender}>
      {props.children}
      {pending === null ? null : (
        <SendDialog
          instruction={pending}
          targets={targetsOf(root, inbox)}
          onClose={() => setPending(null)}
          onSend={(target, always) => {
            setPending(null)
            void (always ? change({ kind: 'inbox-confirm', confirm: false }) : Promise.resolve()).then(() => deliver(pending, target))
          }}
        />
      )}
    </SenderContext.Provider>
  )
}

/** The instructions of this workbench and how to send one. */
export function useSender(): Sender {
  const sender = useContext(SenderContext)
  if (sender === null) throw new Error('SendProvider is missing')
  return sender
}

/** Tells how to make an agent listen, while none does. */
function StartHint(): ReactElement {
  const { host, root } = useSender()
  if (conversationsOf(root).length > 0) return <p className="aho-hint">指令会直接送进这个目录的对话，发送时可以选择。</p>
  if (host === 'dsh') return <p className="aho-hint">没有在这个目录中打开的对话。先为工作台目录新建一个对话，就可以直接送进去；现在发送的指令会等其他 agent 来取。</p>
  return <p className="aho-hint">还没有 agent 在接收。在它的对话里说一次「{START}」就会开始；也可以先发送，指令会等它来取。</p>
}

function SendDialog(props: {
  readonly instruction: Instruction
  readonly targets: readonly Target[]
  readonly onSend: (target: Target | undefined, always: boolean) => void
  readonly onClose: () => void
}): ReactElement {
  const { instruction, targets } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [always, setAlways] = useState(false)
  const [copied, setCopied] = useState<boolean | null>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const target = targets.find((entry) => entry.key === chosen) ?? targets[0]
  return (
    <dialog ref={dialog} className="aho-dialog" aria-labelledby="aho-send-title" onClose={props.onClose}>
      <h2 id="aho-send-title">发送给 agent</h2>
      <p className="aho-hint">{instruction.label}</p>
      {/* Focusable, so that a long instruction can be scrolled with the keyboard. */}
      <div className="aho-instruction" tabIndex={0} role="group" aria-label="指令全文">{instruction.text}</div>
      {target === undefined ? <StartHint /> : targets.length === 1 ? <p>接收者：{target.label}</p> : (
        <label className="aho-field">
          <span>接收者</span>
          <select className="aho-select" value={target.key} onChange={(event) => setChosen(event.target.value)}>
            {targets.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
          </select>
        </label>
      )}
      <p className="aho-hint">回复和权限确认都在 agent 的对话里，面板只显示状态。</p>
      {copied === false ? <p className="aho-warn" role="status">浏览器不允许自动复制，请选中上面的文字复制。</p> : null}
      <label className="aho-check">
        <input type="checkbox" checked={always} onChange={(event) => setAlways(event.target.checked)} />
        以后跳过确认，直接发送
      </label>
      <div className="aho-form-actions">
        <button type="button" className="aho-btn ghost" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" className="aho-btn" onClick={() => void copyText(instruction.text).then(setCopied)}><TerminalIcon size={13} />{copied === true ? '已复制' : '只复制'}</button>
        <button type="button" className="aho-btn primary" autoFocus onClick={() => props.onSend(target, always)}><SendIcon size={13} />发送</button>
      </div>
    </dialog>
  )
}

/** Buttons that send an instruction, or copy it for an agent that cannot receive one. */
export function SendPrompt(props: Instruction & {
  /** Text of the button that sends. */
  readonly action?: string
  readonly primary?: boolean
  readonly disabled?: boolean
}): ReactElement {
  const { label, text, about, disabled } = props
  const { send } = useSender()
  // The text that was copied, so that the button changes back once the instruction does.
  const [copied, setCopied] = useState<{ readonly text: string; readonly ok: boolean } | null>(null)
  const latest = copied?.text === text ? copied : null
  return (
    <>
      <span className="aho-send">
        <button type="button" className={props.primary === true ? 'aho-btn primary' : 'aho-btn'} title={text} disabled={disabled} onClick={() => send({ label, text, ...(about === undefined ? {} : { about }) })}>
          <SendIcon size={13} />{props.action ?? '发送给 agent'}
        </button>
        <button type="button" className="aho-btn" title={text} disabled={disabled} onClick={() => void copyText(text).then((ok) => setCopied({ text, ok }))}>
          <TerminalIcon size={13} />{latest?.ok === true ? '已复制，粘贴给 agent' : '复制提示词'}
        </button>
      </span>
      {latest?.ok === false ? <p className="aho-prompt" role="status">浏览器不允许自动复制，请手动复制：{text}</p> : null}
    </>
  )
}

const TONES: Readonly<Record<InboxItem['status'], Tone>> = { waiting: 'off', running: 'warn', done: 'ok', failed: 'warn' }

function statusText({ status, agent }: InboxItem): string {
  if (status === 'waiting') return agent === undefined ? '待取走' : `等 ${agent} 取走`
  const who = agent ?? 'agent'
  return status === 'running' ? `${who} 进行中` : status === 'done' ? `${who} 已完成` : `${who} 没有完成`
}

function InboxRow(props: { readonly item: InboxItem }): ReactElement {
  const { item } = props
  const { change, send } = useSender()
  return (
    <li className="aho-inbox-item">
      <div className="aho-row">
        <Dot tone={TONES[item.status]} />
        <strong title={item.text}>{item.label}</strong>
        <span className="aho-hint" role="status">{statusText(item)}，{formatTime(item.finishedAt ?? item.sentAt)}</span>
        <span className="aho-inbox-actions">
          {item.status === 'failed' || item.status === 'running' ? (
            <button type="button" className="aho-link" onClick={() => send({ label: item.label, text: item.text, ...(item.about === undefined ? {} : { about: item.about }) })}>再次发送</button>
          ) : null}
          <button
            type="button"
            className="aho-link"
            title={item.status === 'running' ? '只移除这里的记录，不会让 agent 停下' : undefined}
            onClick={() => void change({ kind: 'inbox-remove', id: item.id })}
          >
            {item.status === 'waiting' ? '撤回' : '移除'}
          </button>
        </span>
      </div>
      {item.summary === undefined ? null : <p className="aho-inbox-summary">{item.summary}</p>}
    </li>
  )
}

/** The latest instruction about one problem. */
export function ProblemInbox(props: { readonly name: string }): ReactElement | null {
  const { root, inbox, error } = useSender()
  const item = inbox.items.find((entry) => entry.about === props.name)
  if (item === undefined && error === null) return null
  return (
    <div className="aho-inbox">
      {error === null ? null : <p className="aho-form-error" role="alert">{error}</p>}
      {item === undefined ? null : <ul><InboxRow item={item} /></ul>}
      {item?.status === 'waiting' && item.agent === undefined && inbox.listeners.length === 0 && conversationsOf(root).length === 0 ? <StartHint /> : null}
    </div>
  )
}

/** How many instructions the overview lists. */
const LISTED = 5

/** Overview card: who is listening, the latest instructions, and the setting. */
export function InboxCard(): ReactElement {
  const { inbox, error, change } = useSender()
  return (
    <section className="aho-card">
      <h2 className="aho-card-title">发给 agent 的指令</h2>
      {error === null ? null : <p className="aho-form-error" role="alert">{error}</p>}
      {inbox.listeners.length > 0 ? <p><Dot tone="ok" /> {inbox.listeners.join('、')} 正在接收</p> : <StartHint />}
      {inbox.items.length === 0 ? null : <ul className="aho-inbox">{inbox.items.slice(0, LISTED).map((item) => <InboxRow key={item.id} item={item} />)}</ul>}
      <label className="aho-check">
        <input type="checkbox" checked={inbox.confirm} onChange={(event) => void change({ kind: 'inbox-confirm', confirm: event.target.checked })} />
        发送前显示全文并确认
      </label>
    </section>
  )
}
