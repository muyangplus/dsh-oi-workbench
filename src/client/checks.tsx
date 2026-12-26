/**
 * Saved results of the checks of one problem, and whether they are out of date.
 *
 * @module @muyangplus/algohone/client/checks
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { CheckKind, ProblemEntry, SavedCheck, WorkbenchState } from '../api/contract.js'
import { fetchSavedChecks } from './api.js'
import { checkPrompt } from './flow.js'
import { SendPrompt } from './send.js'

/** Last results read, by problem path. Shown while they are read again, so that going back to a problem does not flicker. */
const seen = new Map<string, readonly SavedCheck[]>()

/** Read the saved results again whenever the panel state was refreshed or an action finished. */
export function useSavedChecks(problem: ProblemEntry, state: WorkbenchState, busy: boolean): readonly SavedCheck[] {
  const { path } = problem
  const [loaded, setLoaded] = useState<{ readonly path: string; readonly checks: readonly SavedCheck[] } | null>(null)
  useEffect(() => {
    if (busy) return
    let stopped = false
    void fetchSavedChecks(path).then((result) => {
      const checks = result.ok ? result.value : []
      seen.set(path, checks)
      if (!stopped) setLoaded({ path, checks })
    })
    return () => { stopped = true }
  }, [path, state, busy])
  return loaded?.path === path ? loaded.checks : seen.get(path) ?? []
}

/** Local time of an ISO timestamp. */
export function localTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', { hour12: false })
}

/** Which files changed after the result; nothing while it is up to date. */
export function StaleNote(props: { readonly check: Pick<SavedCheck, 'changed'> | undefined; readonly action?: string }): ReactElement | null {
  const changed = props.check?.changed ?? []
  if (changed.length === 0) return null
  const names = `${changed.slice(0, 3).join('、')}${changed.length > 3 ? ` 等 ${changed.length} 个文件` : ''}`
  return <p className="aho-hint aho-warn">结果已过期，之后改动过 {names}，建议{props.action ?? '重跑'}。</p>
}

/** Last result of one check, for sections without a report of their own. */
export function SavedResult(props: { readonly problem: ProblemEntry; readonly checks: readonly SavedCheck[]; readonly kind: CheckKind }): ReactElement | null {
  const check = props.checks.find((entry) => entry.kind === props.kind)
  if (check === undefined) return null
  return (
    <>
      <p className={check.ok ? 'aho-hint' : 'aho-hint aho-warn'}>上次结果：{check.message}（{localTime(check.finishedAt)}）</p>
      <StaleNote check={check} />
      {check.ok ? null : <div className="aho-row"><SendPrompt {...checkPrompt(props.problem, props.kind === 'stress' ? '对拍' : '数据校验', check.message)} action="让 agent 处理" /></div>}
    </>
  )
}
