/**
 * Published problem part of the publish form: fetch the problem from the OJ,
 * list how it differs from the local one, then update it after a
 * confirmation.
 *
 * @module @muyangplus/algohone/client/published
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import type { ActionOutcome, OjChange, OjComparison, OjProfile, ProblemEntry, TeamRef, WorkbenchAction } from '../api/contract.ts'
import { placeName } from '../api/contract.js'
import { UploadIcon } from './icons.js'

const KIND_LABELS: Readonly<Record<OjChange['kind'], string>> = { changed: '修改', added: '新增', removed: '删除' }

/** File names listed before the rest is only counted. */
const SHOWN_EXTRAS = 10

/** Short names of the files only the OJ has. */
function extrasText(extras: readonly string[]): string {
  const shown = extras.slice(0, SHOWN_EXTRAS).join('、')
  return extras.length > SHOWN_EXTRAS ? `${shown} 等 ${extras.length} 个文件` : `${shown}，共 ${extras.length} 个文件`
}

/** One difference, with its lines folded. */
function ChangeRow(props: { readonly change: OjChange }): ReactElement {
  const { change } = props
  const sides = change.kind === 'changed' && (change.remote !== '' || change.local !== '')
    ? `线上 ${change.remote || '空'}，本地 ${change.local || '空'}`
    : change.local
  return (
    <li>
      <strong>{change.area === change.name ? change.name : `${change.area}：${change.name}`}</strong>
      <span className="aho-hint">{sides}</span>
      <span className="aho-warn">{KIND_LABELS[change.kind]}</span>
      {change.detail.length === 0 ? null : (
        <details className="aho-diff">
          <summary>查看改动</summary>
          <pre className="aho-pre">{change.detail.join('\n')}</pre>
        </details>
      )}
    </li>
  )
}

/** Compare and update form of one published problem. Mount it with a key that changes with the connection, the team, the problem and the id. */
export function PublishedProblem(props: {
  readonly profile: OjProfile
  readonly team: TeamRef | undefined
  readonly problem: ProblemEntry
  /** Problem id on the OJ; empty uses the `pid` of `spec.json`. */
  readonly pid: string
  readonly disabled: boolean
  readonly run: (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>
}): ReactElement {
  const { profile, team, problem, pid, disabled } = props
  const [found, setFound] = useState<OjComparison | null>(null)
  const [deleteExtra, setDeleteExtra] = useState(false)
  const target = { dir: problem.path, profileId: profile.id, ...(team === undefined ? {} : { team }), pid }
  const forget = (): void => {
    setFound(null)
    setDeleteExtra(false)
  }

  const compare = (): void => {
    forget()
    void props.run(`oj-compare:${problem.path}`, `核对 ${placeName(profile, team)} 上的 ${problem.name}`, { kind: 'oj-compare', ...target }, (outcome) => setFound(outcome.comparison ?? null))
  }
  const update = (expect: string): void => {
    forget()
    void props.run(`oj-update:${problem.path}`, `更新 ${placeName(profile, team)} 上的 ${problem.name}`, { kind: 'oj-update', ...target, expect, deleteExtra })
  }

  return (
    <>
      <div className="aho-row">
        <button type="button" className="aho-btn" disabled={disabled} onClick={compare}>核对线上题目</button>
        <span className="aho-hint">已经发布过的题目：取回线上内容与本地比较，不改动线上；有差异时可以更新。</span>
      </div>
      {found === null ? null : (
        <>
          <p className={found.same ? 'aho-hint aho-ok' : 'aho-hint'}>
            {found.same ? `${found.pid} 与本地一致，核对了 ${found.checked} 个文件` : `${found.pid} 有 ${found.changes.length} 处与本地不同，更新会用本地内容覆盖线上`}
            {found.facts.map((fact) => `，${fact.label} ${fact.value}`).join('')}
          </p>
          {found.changes.length === 0 ? null : (
            <ul className="aho-rows">
              {found.changes.map((change) => <ChangeRow key={`${change.area} ${change.name}`} change={change} />)}
            </ul>
          )}
          {found.warnings.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
          {found.extras.length === 0 ? null : found.extrasRemoved ? (
            <p className="aho-hint aho-warn">线上多出测试数据 {extrasText(found.extras)}{found.same ? '' : '，更新时会一并删除'}</p>
          ) : (
            <label className="aho-banner is-warn">
              <input type="checkbox" checked={deleteExtra} disabled={disabled} onChange={(event) => setDeleteExtra(event.target.checked)} />
              <span>同时删除线上多出的测试数据：{extrasText(found.extras)}</span>
            </label>
          )}
          {found.same && !deleteExtra ? null : (
            <div className="aho-row">
              <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => update(found.fingerprint)}>
                <UploadIcon size={13} />确认更新
              </button>
              <span className="aho-hint">更新前会备份线上内容。编号、可见性与提交记录不变，已有提交不会自动重测。</span>
            </div>
          )}
        </>
      )}
    </>
  )
}
