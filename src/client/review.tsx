/**
 * Optional review of one problem. An agent does it; this section chooses the
 * parts, hands over the request and shows the last result.
 *
 * @module @muyangplus/algohone/client/review
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { ProblemEntry, ReviewItem, ReviewKey, ReviewMistake, ReviewState, WorkbenchState } from '../api/contract.js'
import { runAction } from './api.js'
import { localTime, StaleNote } from './checks.js'
import { adoptPrompt, reviewPrompt } from './flow.js'
import { TerminalIcon } from './icons.js'
import { Dot } from './layout.js'

const MISTAKE_LABELS: Readonly<Record<NonNullable<ReviewMistake['status']>, string>> = {
  killed: '已被卡住', alive: '仍能得满分', weak: '没有按预期的方式出错', unknown: '需要重新验题', missing: '没有代码',
}

/** Button that copies a request for an agent. */
export function CopyPrompt(props: { readonly text: string; readonly label?: string; readonly primary?: boolean; readonly disabled?: boolean }): ReactElement {
  const { text } = props
  // The text that was copied, so that the button changes back once the request does.
  const [copied, setCopied] = useState<{ readonly text: string; readonly ok: boolean } | null>(null)
  const latest = copied?.text === text ? copied : null
  const copy = async (): Promise<void> => {
    // There is no clipboard when the panel is opened over plain HTTP from another machine.
    const ok = await Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).catch(() => false) === true
    setCopied({ text, ok })
  }
  return (
    <>
      <button type="button" className={props.primary === true ? 'aho-btn primary' : 'aho-btn'} title={text} disabled={props.disabled} onClick={() => void copy()}>
        <TerminalIcon size={13} />{latest?.ok === true ? '已复制，粘贴给 agent' : props.label ?? '复制给 agent 的提示词'}
      </button>
      {latest?.ok === false ? <p className="aho-prompt" role="status">浏览器不允许自动复制，请手动复制：{text}</p> : null}
    </>
  )
}

export function ReviewSection(props: {
  readonly problem: ProblemEntry
  readonly state: WorkbenchState
  /** The section is on screen; nothing is read before that. */
  readonly active: boolean
  readonly busy: boolean
}): ReactElement {
  const { problem, state, active, busy } = props
  const { path } = problem
  const [review, setReview] = useState<ReviewState | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Parts whose selection the user changed.
  const [picked, setPicked] = useState<Partial<Record<ReviewKey, boolean>>>({})

  // The agent saves the result outside the panel, so read it again on every refresh.
  useEffect(() => {
    if (!active || busy) return
    let current = true
    void runAction({ kind: 'review', dir: path }).then((result) => {
      if (!current) return
      const next = result.ok ? result.value.review : undefined
      if (next !== undefined) setReview(next)
      setError(next !== undefined ? null : result.ok ? result.value.message : result.error)
    })
    return () => { current = false }
  }, [path, state, active, busy])

  const items = review?.items ?? []
  const isPicked = (item: ReviewItem): boolean => picked[item.key] ?? item.default
  const chosen = items.filter(isPicked)
  const reviewed = items.filter((item) => item.result !== undefined)
  const adoptable = reviewed.filter((item) => item.result!.findings.length > 0)
  return (
    <section className="aho-section">
      <h3>题目审查<span className="aho-optional">可选</span></h3>
      <p className="aho-hint">选择要审查的项，把提示词交给 agent。审查只给建议，不改动题目，也不影响发布。结果保存后刷新面板查看。</p>
      {items.length === 0 ? null : (
        <div className="aho-review-items">
          {items.map((item) => (
            <label key={item.key}>
              <input type="checkbox" checked={isPicked(item)} onChange={(event) => setPicked({ ...picked, [item.key]: event.target.checked })} />
              <span><strong>{item.label}</strong><span className="aho-hint">{item.hint}</span></span>
            </label>
          ))}
        </div>
      )}
      {error === null ? null : <p className="aho-form-error">{error}</p>}
      <div className="aho-review-actions">
        <CopyPrompt text={reviewPrompt(problem, chosen)} label={reviewed.length === 0 ? '复制审查提示词' : '复制重新审查的提示词'} disabled={chosen.length === 0} />
        {adoptable.length === 0 ? null : <CopyPrompt text={adoptPrompt(problem, adoptable)} label="复制修改提示词" />}
      </div>
      {reviewed.length === 0 ? null : (
        <ul className="aho-verify">
          {reviewed.map((item) => <ReviewEntry key={item.key} item={item} />)}
        </ul>
      )}
    </section>
  )
}

/** Result of one part: conclusion, details of its own, then the suggestions. */
function ReviewEntry(props: { readonly item: ReviewItem }): ReactElement {
  const { item } = props
  const result = item.result!
  const { findings, difficulty, current, mistakes = [], tagsMissed = [], tagsAdded = [] } = result
  const required = findings.filter((entry) => entry.level === 'must').length
  const open = mistakes.some((entry) => entry.status === 'alive' || entry.status === 'weak')
  return (
    <li>
      <div className="aho-verify-head">
        <Dot tone={required > 0 || open ? 'warn' : 'ok'} />
        <strong>{item.label}</strong>
        <span>{localTime(item.finishedAt!)}</span>
        <span className={required > 0 ? 'aho-verify-state is-warn' : 'aho-verify-state'}>
          {findings.length === 0 ? '没有修改意见' : [...(required > 0 ? [`${required} 处需要修改`] : []), ...(findings.length > required ? [`${findings.length - required} 条建议`] : [])].join('，')}
        </span>
      </div>
      <p>{result.summary}</p>
      <StaleNote check={{ changed: item.changed ?? [] }} action="重新审查" />
      {result.solution === undefined ? null : (
        <>
          <p className="aho-review-solution">
            <strong>{result.solved === true ? '审题者的做法' : '审题者没有想出满分做法'}</strong>{result.solution}
            {result.complexity ? <span className="aho-hint">{result.complexity}</span> : null}
          </p>
          {tagsMissed.length === 0 && tagsAdded.length === 0 ? null : (
            <p className="aho-hint">
              {[...(tagsMissed.length > 0 ? [`现有标签中审题者没有提到：${tagsMissed.join('、')}`] : []), ...(tagsAdded.length > 0 ? [`审题者另外提到：${tagsAdded.join('、')}`] : [])].join('；')}
            </p>
          )}
        </>
      )}
      {difficulty === undefined ? null : (
        <>
          <p className="aho-review-difficulty">
            <strong>估计难度 {difficulty}{result.level ? `，${result.level}` : ''}</strong>
            <span className={current != null && Math.abs(current - difficulty) >= 2 ? 'aho-warn' : 'aho-hint'}>
              {current == null ? '题目还没有设置难度' : current === difficulty ? '与现有设置相同' : `现有设置 ${current}${result.currentLevel ? `，${result.currentLevel}` : ''}`}
            </span>
            {result.expected ? <span className="aho-hint">预计得分：{result.expected}</span> : null}
          </p>
          <ul className="aho-review-list">{(result.reasons ?? []).map((text) => <li key={text}>{text}</li>)}</ul>
        </>
      )}
      {mistakes.length === 0 ? null : (
        <ul className="aho-review-mistakes">
          {mistakes.map((entry, index) => (
            <li key={index}>
              <span className="aho-hint">{entry.layer}</span>
              <span>{entry.idea}{entry.source === '' ? null : <code>{entry.source}</code>}</span>
              {entry.status === undefined ? null : <span
                className={entry.status === 'killed' ? 'aho-ok' : entry.status === 'missing' ? 'aho-hint' : 'aho-warn'}
                title={(entry.cases ?? []).length === 0 ? undefined : `出错的测试点：${entry.cases!.map((file) => file.replace(/\.in$/, '')).join('、')}`}
              >
                {MISTAKE_LABELS[entry.status]}
              </span>}
            </li>
          ))}
        </ul>
      )}
      {findings.length === 0 ? null : (
        <ul className="aho-review-findings">
          {findings.map((entry, index) => (
            <li key={index} className={entry.level === 'must' ? 'is-must' : undefined}>
              <p><b>{entry.level === 'must' ? '需要修改' : '建议'}</b>{entry.where === '' ? null : <strong>{entry.where}</strong>}{entry.issue}</p>
              {entry.suggestion === '' ? null : <p className="aho-hint">改法：{entry.suggestion}</p>}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
