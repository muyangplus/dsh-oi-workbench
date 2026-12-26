/**
 * Problems of one contest plan and where each stands on the chosen OJ, with one
 * confirmation to publish all that are missing there.
 *
 * @module @muyangplus/algohone/client/contest-problems
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import { isPublishedAt, placeName } from '../api/contract.js'
import type { OjProfile, ProblemEntry, TeamRef } from '../api/contract.js'
import { missingFiles } from './flow.js'
import { UploadIcon } from './icons.js'
import type { RunAction } from './shared.js'

/** Publishes every missing problem, one after another. Mount it with a key that changes with the connection, the team and the plan. */
export function PublishMissing(props: {
  readonly profile: OjProfile
  readonly team: TeamRef | undefined
  readonly problems: readonly ProblemEntry[]
  readonly configured: boolean
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement | null {
  const { profile, team, run } = props
  // Not published there from this machine.
  const missing = props.problems.filter((problem) => !problem.publications.some((entry) => isPublishedAt(entry, profile, team)))
  // Tied to the problems that were previewed, so that a changed list needs another preview.
  const [previewed, setPreviewed] = useState('')
  const [working, setWorking] = useState<string | null>(null)
  const names = missing.map((problem) => problem.name).join('\n')
  const unverified = missing.filter((problem) => problem.verified !== 'ok' || missingFiles(problem).some((label) => label !== '题解'))
  if (missing.length === 0) return null

  /** Stops at the first failure, whose output stays on screen. */
  const each = async (dryRun: boolean): Promise<boolean> => {
    for (const [index, problem] of missing.entries()) {
      setWorking(`${dryRun ? '预演' : '发布'}第 ${index + 1} 道，共 ${missing.length} 道：${problem.name}`)
      const ok = await run(
        `publish:${problem.path}`,
        `${dryRun ? '预演发布' : '发布'} ${problem.name}`,
        { kind: 'publish', dir: problem.path, profileId: profile.id, ...(team === undefined ? {} : { team }), pid: '', hidden: true, dryRun },
      )
      if (!ok) return false
    }
    return true
  }
  const start = async (dryRun: boolean): Promise<void> => {
    setPreviewed('')
    const ok = await each(dryRun)
    setWorking(null)
    if (dryRun && ok) setPreviewed(names)
  }

  const ready = previewed === names
  const locked = props.disabled || working !== null
  return (
    <>
      <div className="aho-row">
        <span className="aho-hint" aria-live="polite">
          {working ?? `有 ${missing.length} 道题没有从这里发布到 ${placeName(profile, team)}，${profile.kind === 'domjudge' ? '加入比赛前参赛队看不到' : '会对选手隐藏'}，${profile.kind === 'uoj' ? '编号由 UOJ 分配' : '编号取自各题 spec.json'}。已经在线上的题目，请先在题目页核对一次。${team === undefined ? '' : '全站公开的题目可以直接使用，不用再发布到团队。'}`}
        </span>
        <button type="button" className="aho-btn" disabled={locked} onClick={() => void start(true)}>预演 {missing.length} 道</button>
        <button type="button" className={ready ? 'aho-btn primary' : 'aho-btn'} disabled={locked || !ready || !props.configured} onClick={() => void start(false)}>
          <UploadIcon size={13} />确认发布 {missing.length} 道
        </button>
      </div>
      {unverified.length === 0 ? null : (
        <p className="aho-hint aho-warn">其中 {unverified.map((problem) => problem.name).join('、')} 还没有做完或没有通过验题。</p>
      )}
    </>
  )
}
