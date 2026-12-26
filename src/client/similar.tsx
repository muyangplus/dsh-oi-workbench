/**
 * Duplicate search of one problem. The host checks that the text gives nothing
 * away; the user then pastes it into a search site. Nothing is sent from here.
 *
 * @module @muyangplus/algohone/client/similar
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { ProblemEntry, SimilarReport, WorkbenchState } from '../api/contract.js'
import { runAction } from './api.js'
import { similarPrompt } from './flow.js'
import { CheckIcon, EyeIcon } from './icons.js'
import { SendPrompt } from './send.js'

export function SimilarSection(props: { readonly problem: ProblemEntry; readonly state: WorkbenchState; readonly disabled: boolean }): ReactElement {
  const { problem, state } = props
  const { path } = problem
  const [text, setText] = useState('')
  const [edited, setEdited] = useState(false)
  const [report, setReport] = useState<SimilarReport | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [notice, setNotice] = useState<{ readonly text: string; readonly bad?: boolean } | null>(null)

  // Show the text an agent or an earlier visit left in similar.txt, but never over what was typed here.
  const shown = useRef({ typed: text, own: edited })
  shown.current = { typed: text, own: edited }
  useEffect(() => {
    let current = true
    void runAction({ kind: 'similar', dir: path }).then((result) => {
      if (!current || !result.ok || result.value.similar === undefined) return
      const { text: saved } = result.value.similar
      const { typed, own } = shown.current
      if (saved === '' || saved === typed || own && typed !== '') return
      setText(saved)
      setEdited(false)
      // What was checked and confirmed is not this text.
      setReport(null)
      setConfirmed(false)
    })
    return () => { current = false }
  }, [path, state])

  const change = (value: string): void => {
    setText(value)
    setEdited(true)
    setReport(null)
    setConfirmed(false)
    setNotice(null)
  }

  const check = async (): Promise<void> => {
    setBusy(true)
    setConfirmed(false)
    setNotice(null)
    const result = await runAction({ kind: 'similar', dir: path, ...(edited ? { text } : {}) })
    setBusy(false)
    const next = result.ok ? result.value.similar : undefined
    setReport(next ?? null)
    if (next === undefined) return setNotice({ text: result.ok ? result.value.message : result.error, bad: true })
    // The file may have changed since it was loaded; what is confirmed must be what is copied.
    setText(next.text)
    setEdited(false)
  }

  /** Copy the confirmed text, then open the site. Each confirmation is good for one site. */
  const open = async (site: SimilarReport['sites'][number]): Promise<void> => {
    if (report === null) return
    setConfirmed(false)
    // Copy first: the page loses the focus the clipboard needs once the site opens.
    // There is no clipboard at all when the panel is opened over plain HTTP from another machine.
    const copied = await Promise.resolve(navigator.clipboard?.writeText(report.text).then(() => true)).catch(() => false)
    window.open(site.url, '_blank', 'noopener,noreferrer')
    setNotice(copied === true
      ? { text: `已复制文字并打开 ${site.name}，粘贴后搜索。相似的题需要自己打开原题比较。` }
      : { text: `已打开 ${site.name}。浏览器不允许自动复制，请手动复制上面的文字。`, bad: true })
  }

  const locked = props.disabled || busy
  return (
    <section className="aho-section">
      <h3>原题查重</h3>
      <p className="aho-hint">用一到三句话写出抽象后的题意，不要写题名、背景故事、比赛信息与样例。检查只在本机进行，工作台不会替你提交。</p>
      <textarea
        className="aho-input aho-textarea"
        aria-label="抽象后的题意"
        rows={4}
        value={text}
        disabled={busy}
        onChange={(event) => change(event.target.value)}
        placeholder="例如：给定 n 个正整数，每次选两个数合并成它们的和，代价为和的大小。求合并成一个数的最小总代价。"
      />
      {text.trim() !== '' ? null : <div className="aho-row"><SendPrompt {...similarPrompt(problem)} action="让 agent 起草" /></div>}
      <div className="aho-row">
        <span className="aho-hint" aria-live="polite">
          {busy ? '正在检查…' : report === null ? '检查时保存到题目目录的 similar.txt。' : report.ok ? '没有发现泄露题面的内容。' : '不能提交，请先修改。'}
        </span>
        <button type="button" className="aho-btn" disabled={locked || text.trim() === ''} onClick={() => void check()}>
          <CheckIcon size={13} />检查是否脱敏
        </button>
      </div>
      {report?.errors.map((entry) => <p key={entry} className="aho-form-error">{entry}</p>)}
      {report?.warnings.map((entry) => <p key={entry} className="aho-hint aho-warn">{entry}</p>)}
      {report?.ok !== true ? null : (
        <>
          <label className="aho-check">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            <span>我已读过上面的文字，同意公开给外部网站</span>
          </label>
          {report.sites.map((site) => (
            <div key={site.url} className="aho-row">
              <span className="aho-hint">{site.note}</span>
              <button type="button" className="aho-btn" disabled={locked || !confirmed} onClick={() => void open(site)}>
                <EyeIcon size={13} />复制并打开 {site.name}
              </button>
            </div>
          ))}
        </>
      )}
      {notice === null ? null : <p className={notice.bad === true ? 'aho-form-error' : 'aho-hint'} role="status">{notice.text}</p>}
    </section>
  )
}
