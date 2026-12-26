/**
 * Changes an agent suggests: a banner on every page while some wait, and the
 * window where the user corrects, confirms or drops them. Confirming cannot be
 * turned off; nothing is written without it.
 *
 * @module @muyangplus/algohone/client/proposals
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { ActionOutcome, Proposal, ProposalItem, ProposalKind, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { MAX_DIFFICULTY } from '../api/pick.js'
import { publicationsOn } from './flow.js'
import { CheckIcon } from './icons.js'
import { formatTime, splitName } from './shared.js'
import type { RunAction } from './shared.js'
import { useTopics } from './tags.js'
import { TopicPicker } from './topic-picker.js'

/** Suggestions listed at once. */
const PAGE = 20

interface EditorProps {
  readonly item: ProposalItem
  readonly state: WorkbenchState
  readonly disabled: boolean
  readonly onSave: (data: ProposalItem['data']) => void
  readonly onCancel: () => void
}

/** What differs between the kinds in the window. */
interface KindView {
  readonly title: string
  /** Form that corrects one suggestion before it is confirmed. */
  readonly Editor: (props: EditorProps) => ReactElement
  /** What else the user should know about the ticked ones. */
  readonly note?: (items: readonly ProposalItem[], state: WorkbenchState) => string | undefined
}

const KINDS: Readonly<Record<ProposalKind, KindView>> = {
  'problem-facts': {
    title: '题目的难度与知识点',
    Editor: FactsEditor,
    note: (items, state) => {
      const online = items.filter((item) => {
        const problem = state.problems.find((entry) => entry.name === item.title)
        return problem !== undefined && publicationsOn(problem, state.oj.profiles).length > 0
      }).length
      return online === 0 ? undefined : `其中 ${online} 道已发布，写入后会提示更新 OJ。`
    },
  },
}

function FactsEditor({ item, state, disabled, onSave, onCancel }: EditorProps): ReactElement {
  const topics = useTopics(state)
  const { difficulty: suggested, tags: names } = item.data as { readonly difficulty?: number; readonly tags?: readonly string[] }
  const problem = state.problems.find((entry) => entry.name === item.title)
  const [difficulty, setDifficulty] = useState(String(suggested ?? problem?.badges.difficulty ?? ''))
  const [tags, setTags] = useState<readonly string[]>(names ?? problem?.badges.tags ?? [])
  const value = Number(difficulty)
  const valid = difficulty.trim() === '' || value > 0 && value <= MAX_DIFFICULTY
  const save = (): void => onSave({
    dir: item.data.dir, ...(difficulty.trim() === '' ? {} : { difficulty: value }), ...(tags.length === 0 ? {} : { tags }),
  })
  return (
    <div className="aho-proposal-editor">
      <div className="aho-fields">
        <label className="aho-field is-count"><span>难度</span><input className="aho-input" inputMode="decimal" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} /></label>
        <TopicPicker className="is-tags" label="知识点" preset={topics} value={tags} onChange={setTags} unlisted={problem?.badges.tags ?? []} />
      </div>
      {valid ? null : <p className="aho-form-error">难度应大于 0，不超过 {MAX_DIFFICULTY}</p>}
      <div className="aho-row">
        <button type="button" className="aho-btn small" disabled={disabled || !valid || difficulty.trim() === '' && tags.length === 0} onClick={save}>改好了</button>
        <button type="button" className="aho-btn small ghost" onClick={onCancel}>取消</button>
      </div>
    </div>
  )
}

/** Banner while suggestions wait; it opens the window. */
export function Proposals(props: { readonly state: WorkbenchState; readonly disabled: boolean; readonly run: RunAction }): ReactElement | null {
  const { proposals } = props.state
  const [open, setOpen] = useState(false)
  const count = proposals.reduce((sum, proposal) => sum + proposal.items.length, 0)
  if (count === 0 && !open) return null
  return (
    <>
      {count === 0 ? null : (
        <div className="aho-banner is-top" role="status">
          <span>agent 提交了 {count} 条修改建议，还没有写入，等你确认。</span>
          <button type="button" className="aho-btn primary" onClick={() => setOpen(true)}>核对建议</button>
        </div>
      )}
      {open ? <ProposalDialog {...props} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function ProposalDialog(props: { readonly state: WorkbenchState; readonly disabled: boolean; readonly run: RunAction; readonly onClose: () => void }): ReactElement {
  const { proposals } = props.state
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState<{ readonly text: string; readonly ok: boolean } | null>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const act = async (title: string, action: WorkbenchAction): Promise<boolean> => {
    let answer: ActionOutcome | undefined
    const ok = await props.run('proposals', title, action, (outcome) => { answer = outcome })
    // The log is behind this window.
    setMessage({ text: answer?.message ?? '没有成功，原因见面板底部的输出', ok })
    return ok
  }
  return (
    <dialog ref={dialog} className="aho-dialog aho-proposals" aria-labelledby="aho-proposals-title" onClose={props.onClose}>
      <h2 id="aho-proposals-title">核对 agent 的建议</h2>
      <p className="aho-hint">只写入勾选并确认的建议。没有处理的会留在这里，关闭后可以再打开。</p>
      {message === null ? null : <p className={message.ok ? 'aho-ok' : 'aho-form-error'} role="status">{message.text}</p>}
      {proposals.length === 0 ? <p>建议都处理完了。</p> : proposals.map((proposal) => <ProposalSection key={proposal.id} proposal={proposal} state={props.state} disabled={props.disabled} act={act} />)}
      <div className="aho-form-actions">
        <button type="button" className="aho-btn" onClick={() => dialog.current?.close()}>关闭</button>
      </div>
    </dialog>
  )
}

function ProposalSection(props: {
  readonly proposal: Proposal
  readonly state: WorkbenchState
  readonly disabled: boolean
  readonly act: (title: string, action: WorkbenchAction) => Promise<boolean>
}): ReactElement {
  const { proposal: { id, kind, agent, note, at, items }, state, disabled, act } = props
  const { title, Editor, note: remark } = KINDS[kind]
  // All are ticked at first; confirming is a step of its own.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  const [from, setFrom] = useState(0)
  const start = Math.min(from, Math.floor((items.length - 1) / PAGE) * PAGE)
  const chosen = items.filter((item) => !left.has(item.key))
  const online = remark?.(chosen, state)
  const toggle = (key: string): void => {
    const next = new Set(left)
    if (!next.delete(key)) next.add(key)
    setLeft(next)
  }
  return (
    <section className="aho-section">
      <div className="aho-section-head">
        <h3>{title}</h3>
        <label className="aho-check">
          <input type="checkbox" checked={chosen.length === items.length} onChange={(event) => setLeft(event.target.checked ? new Set() : new Set(items.map((item) => item.key)))} />全选
        </label>
      </div>
      <p className="aho-hint">{agent === undefined ? '' : `${agent}，`}{formatTime(at)}，共 {items.length} 条</p>
      {note === undefined ? null : <p className="aho-proposal-note">{note}</p>}
      <ul className="aho-proposal-list">
        {items.slice(start, start + PAGE).map((item) => (
          <li key={item.key}>
            <input type="checkbox" aria-label={`采纳 ${item.title}`} checked={!left.has(item.key)} disabled={disabled} onChange={() => toggle(item.key)} />
            <div>
              <div className="aho-row">
                <strong title={item.title}>{kind === 'problem-facts' ? splitName(item.title).title : item.title}</strong>
                {editing === item.key ? null : <button type="button" className="aho-link" disabled={disabled} onClick={() => setEditing(item.key)}>修改</button>}
              </div>
              {editing === item.key ? (
                <Editor
                  item={item} state={state} disabled={disabled} onCancel={() => setEditing(null)}
                  onSave={(data) => void act('修改建议', { kind: 'proposal-edit', id, key: item.key, data }).then((ok) => { if (ok) setEditing(null) })}
                />
              ) : (
                <dl>
                  <dt>改前</dt><dd>{item.before}</dd>
                  <dt>改后</dt><dd className="is-after">{item.after}</dd>
                  {item.reason === undefined ? null : <><dt>理由</dt><dd>{item.reason}</dd></>}
                </dl>
              )}
              {item.details === undefined || item.details.length === 0 ? null : (
                <details className="aho-diff"><summary>一起改动 {item.details.length} 处</summary><ul>{item.details.map((text) => <li key={text}>{text}</li>)}</ul></details>
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.length <= PAGE ? null : (
        <div className="aho-row">
          <button type="button" className="aho-btn small" disabled={start === 0} onClick={() => setFrom(start - PAGE)}>上一页</button>
          <span className="aho-hint">第 {start + 1}–{Math.min(start + PAGE, items.length)} 条，共 {items.length} 条</span>
          <button type="button" className="aho-btn small" disabled={start + PAGE >= items.length} onClick={() => setFrom(start + PAGE)}>下一页</button>
        </div>
      )}
      <div className="aho-row aho-proposal-actions">
        <button
          type="button" className="aho-btn primary" disabled={disabled || chosen.length === 0 || editing !== null}
          onClick={() => void act('写入建议', { kind: 'proposal-apply', id, items: chosen.map(({ key, before, after, details }) => ({ key, before, after, ...(details === undefined ? {} : { details }) })) })}
        >
          <CheckIcon size={13} />确认写入 {chosen.length} 条
        </button>
        <button
          type="button" className={dropping ? 'aho-btn danger is-confirm' : 'aho-btn'} disabled={disabled} onBlur={() => setDropping(false)}
          onClick={() => { if (dropping) void act('不采纳建议', { kind: 'proposal-dismiss', id }); else setDropping(true) }}
        >
          {dropping ? `确认丢弃 ${items.length} 条？` : '全部不采纳'}
        </button>
        {editing !== null ? <span className="aho-hint">先完成正在修改的一条。</span> : online === undefined ? null : <span className="aho-hint">{online}</span>}
      </div>
    </section>
  )
}
