/**
 * SyncOJ part of the publish forms: pick a contest, preview the import, then
 * confirm. Overwriting problems and changing a running contest each need their
 * own confirmation.
 *
 * @module @muyangplus/algohone/client/syncoj
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { OjProfile, SyncojContest, SyncojPreview } from '../api/contract.ts'
import { CredentialForm } from './credential.js'
import { UploadIcon } from './icons.js'
import type { RunAction } from './shared.js'

/** What gets published: one problem directory, or a saved contest plan. */
export type SyncojSource =
  | { readonly dir: string; readonly name: string }
  | { readonly plan: string; readonly name: string }

const STATUS_LABELS: Readonly<Record<string, string>> = { draft: '未开始', running: '进行中', frozen: '封榜', closed: '已结束', finished: '已结束' }

/** Status of a contest, for the picker and the preview. */
function contestNote(contest: SyncojContest): string {
  return STATUS_LABELS[contest.status] ?? contest.status
}

/** Publish form of one SyncOJ connection. Mount it with a key that changes with the connection and the source. */
export function SyncojForm(props: {
  readonly profile: OjProfile
  readonly source: SyncojSource
  readonly configured: boolean
  readonly disabled: boolean
  readonly run: RunAction
  /** The connection picker shared with the other OJs. */
  readonly children: ReactNode
}): ReactElement {
  const { profile, source, disabled } = props
  const [contests, setContests] = useState<readonly SyncojContest[] | null>(null)
  const [contestId, setContestId] = useState(0)
  const [ident, setIdent] = useState('')
  const [preview, setPreview] = useState<SyncojPreview | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [running, setRunning] = useState(false)

  const single = 'dir' in source
  const target = single ? { dir: source.dir, ident: ident.trim() } : { plan: source.plan }
  const overwritten = (preview?.problems ?? []).filter((problem) => problem.exists).map((problem) => problem.ident)
  const isRunning = preview?.inProgress === true
  const confirmed = preview !== null && (overwritten.length === 0 || overwrite) && (!isRunning || running)
  const locked = disabled || !props.configured
  const forget = (): void => {
    setPreview(null)
    setOverwrite(false)
    setRunning(false)
  }

  const loadContests = (): void => {
    forget()
    void props.run(`syncoj-contests:${profile.id}`, `读取场次 ${profile.name}`, { kind: 'syncoj-contests', id: profile.id }, (outcome) => {
      if (outcome.contests === undefined) return
      const found = outcome.contests
      setContests(found)
      setContestId((current) => (found.some((entry) => entry.id === current) ? current : 0))
    })
  }
  const startPreview = (): void => {
    forget()
    void props.run(
      `syncoj-preview:${source.name}`,
      `预演发布 ${source.name}`,
      { kind: 'syncoj-publish', profileId: profile.id, contestId, ...target, dryRun: true },
      (outcome) => setPreview(outcome.preview ?? null),
    )
  }
  const publish = (): void => {
    forget()
    void props.run(
      `syncoj-publish:${source.name}`,
      `发布 ${source.name}`,
      { kind: 'syncoj-publish', profileId: profile.id, contestId, ...target, overwrite, running, dryRun: false },
    )
  }

  return (
    <>
      <div className="aho-fields">
        {props.children}
        <label className="aho-field">
          <span>场次</span>
          <select
            className="aho-select"
            value={contestId}
            disabled={locked || contests === null}
            onChange={(event) => { setContestId(Number(event.target.value)); forget() }}
          >
            <option value={0}>{contests === null ? '先读取场次' : contests.length === 0 ? '还没有场次' : '请选择'}</option>
            {(contests ?? []).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}（{contestNote(entry)}）</option>)}
          </select>
        </label>
        <button type="button" className={contests === null ? 'aho-btn primary' : 'aho-btn'} disabled={locked} onClick={loadContests}>
          {contests === null ? '读取场次' : '刷新场次'}
        </button>
        {single ? (
          <label className="aho-field">
            <span>题目标识</span>
            <input
              className="aho-input"
              value={ident}
              disabled={disabled}
              onChange={(event) => { setIdent(event.target.value); forget() }}
              placeholder="使用题目目录名"
            />
          </label>
        ) : null}
        <button type="button" className={contestId !== 0 && preview === null ? 'aho-btn primary' : 'aho-btn'} disabled={locked || contestId === 0} onClick={startPreview}>预演</button>
      </div>
      {preview === null ? null : (
        <>
          <p className="aho-hint">将写入场次「{preview.contest.name}」（{isRunning ? '进行中' : contestNote(preview.contest)}）</p>
          <ul className="aho-rows is-boxed">
            {preview.problems.map((problem) => (
              <li key={problem.key}>
                <strong>{problem.ident} {problem.title}</strong>
                <span className="aho-hint">
                  {[
                    problem.kind,
                    ...(problem.timeMs === null ? [] : [`${problem.timeMs} ms`]),
                    ...(problem.memoryMb === null ? [] : [`${problem.memoryMb} MB`]),
                    `${problem.cases} 个测试点`,
                    `${problem.score} 分`,
                    ...problem.warnings,
                  ].join('，')}
                </span>
                <span className={problem.exists ? 'aho-warn' : 'aho-ok'}>{problem.exists ? '覆盖' : '新建'}</span>
              </li>
            ))}
          </ul>
          {preview.reminders.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
          {preview.notes.length === 0 ? null : <p className="aho-hint">{preview.notes.join('；')}</p>}
          {overwritten.length === 0 ? null : (
            <label className="aho-banner is-warn">
              <input type="checkbox" checked={overwrite} disabled={disabled} onChange={(event) => setOverwrite(event.target.checked)} />
              <span>覆盖场次中已有的 {overwritten.join('、')}，原来的数据与评测设置会被替换</span>
            </label>
          )}
          {isRunning ? (
            <label className="aho-banner is-warn">
              <input type="checkbox" checked={running} disabled={disabled} onChange={(event) => setRunning(event.target.checked)} />
              <span>这个场次正在进行，仍要修改题目</span>
            </label>
          ) : null}
          <div className="aho-row">
            <button type="button" className="aho-btn primary" disabled={locked || !confirmed} onClick={publish}>
              <UploadIcon size={13} />确认发布
            </button>
          </div>
        </>
      )}
      <p className="aho-hint">
        {props.configured
          ? '先选场次并预演，再确认发布。预演会上传题目包供 SyncOJ 核对，不改动场次。'
          : '此连接还没有访问令牌，请先在下面填写。'}
      </p>
      {props.configured ? null : <CredentialForm profile={profile} disabled={disabled} run={props.run} />}
    </>
  )
}
