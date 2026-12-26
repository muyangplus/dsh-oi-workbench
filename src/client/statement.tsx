/**
 * Statement preview of one problem. The host renders `problem.md` and returns
 * sanitized HTML; this component only loads and shows it.
 *
 * @module @muyangplus/algohone/client/statement
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { ProblemEntry, ProblemStatement, WorkbenchState } from '../api/contract.ts'
import { fetchStatement, KATEX_STYLESHEET } from './api.js'
import type { ApiResult } from './api.js'
import { explanationPrompt } from './flow.js'
import { SendPrompt } from './send.js'
import type { RunAction } from './shared.js'

/** Reads the statement again whenever the panel state is refreshed. */
export function StatementPreview(props: { readonly problem: ProblemEntry; readonly state: WorkbenchState; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { problem, state } = props
  const dir = problem.path
  const [result, setResult] = useState<ApiResult<ProblemStatement> | null>(null)
  useEffect(() => {
    let current = true
    void fetchStatement(dir).then((next) => { if (current) setResult(next) })
    return () => { current = false }
  }, [dir, state])

  return (
    <div className="aho-preview">
      <link rel="stylesheet" href={KATEX_STYLESHEET} />
      {result === null ? <p className="aho-hint">正在读取题面…</p> : !result.ok ? <p className="aho-form-error">{result.error}</p> : (
        <>
          <PartPicker problem={problem} statement={result.value} disabled={props.disabled} run={props.run} />
          {result.value.warnings.map((warning, index) => <p key={index} className="aho-form-error">{warning}</p>)}
          <div className="aho-statement" dangerouslySetInnerHTML={{ __html: result.value.html }} />
          <p className="aho-hint">修改 problem.md 后点击刷新即可更新。各 OJ 的字体与间距会略有不同，发布后仍需到网页上核对。</p>
        </>
      )}
    </div>
  )
}

/** Switches for what contestants see. Each one is saved at once, and the preview below follows. */
function PartPicker(props: { readonly problem: ProblemEntry; readonly statement: ProblemStatement; readonly disabled: boolean; readonly run: RunAction }): ReactElement | null {
  const { problem, statement: { parts, misleading, trap }, disabled } = props
  // What the switch was before it was used here; the explanation has to be rewritten then.
  const [before] = useState(misleading)
  if (parts.length === 0) return null
  const hidden = parts.filter((part) => !part.shown).map((part) => part.key)
  const save = (hide: readonly string[], next: boolean): void => {
    void props.run(`statement:${problem.path}`, `保存题面设置 ${problem.name}`, { kind: 'statement-save', dir: problem.path, hide, misleading: next })
  }
  const absent = parts.filter((part) => !part.present).map((part) => part.label)
  const explanation = parts.find((part) => part.key === 'explanation')
  return (
    <div className="aho-parts" role="group" aria-label="题面包含的部分">
      <div className="aho-row">
        <strong>包含</strong>
        {parts.filter((part) => part.present).map((part) => (
          <label key={part.key} className="aho-check">
            <input
              type="checkbox"
              checked={part.shown}
              disabled={disabled}
              onChange={() => save(part.shown ? [...hidden, part.key] : hidden.filter((key) => key !== part.key), misleading)}
            />
            {part.label}
          </label>
        ))}
        {explanation?.shown === true ? (
          <label className="aho-check">
            <input type="checkbox" checked={misleading} disabled={disabled} onChange={() => save(hidden, !misleading)} />
            样例解释误导向
          </label>
        ) : null}
      </div>
      {misleading && trap !== null && explanation?.shown === true ? <p className={trap.status === 'caught' ? 'aho-ok' : 'aho-warn'}>{trap.message}</p> : null}
      {misleading !== before || (misleading && trap?.status === 'unset') ? (
        <div className="aho-row">
          <span className="aho-hint">开关不会改写已有的样例解释，需要让 agent 重写。</span>
          <SendPrompt label={`重写 ${problem.name} 的样例解释`} about={problem.name} text={explanationPrompt(problem, misleading)} />
        </div>
      ) : null}
      <p className="aho-hint">取消勾选的部分不进预览、整卷 PDF 与题目包，problem.md 保留原文，可以随时恢复。{absent.length === 0 ? '' : `题面中没有写：${absent.join('、')}。`}</p>
    </div>
  )
}
