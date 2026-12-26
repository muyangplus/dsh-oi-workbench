/**
 * Problems of one contest plan and where each stands on the chosen OJ, with one
 * confirmation to publish all that are missing there.
 *
 * @module @muyangplus/algohone/client/contest-problems
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import { choosesIds, isPublishedAt, placeName } from '../api/contract.js'
import type { NextIds, OjProfile, ProblemEntry, TeamRef } from '../api/contract.js'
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
  // The ids that were previewed are the ones published.
  const [ids, setIds] = useState<ReadonlyMap<string, string>>(new Map())
  const [existing, setExisting] = useState<readonly string[]>([])
  const [problems, setProblems] = useState<readonly string[]>([])
  const [working, setWorking] = useState<string | null>(null)
  const names = missing.map((problem) => problem.name).join('\n')
  const unverified = missing.filter((problem) => problem.verified !== 'ok' || missingFiles(problem).some((label) => label !== '题解'))
  if (missing.length === 0) return null

  /** Stops at the first failure, whose output stays on screen. */
  const each = async (dryRun: boolean, numbers: ReadonlyMap<string, string>): Promise<boolean> => {
    for (const [index, problem] of missing.entries()) {
      setWorking(`${dryRun ? '预演' : '发布'}第 ${index + 1} 道，共 ${missing.length} 道：${problem.name}`)
      const ok = await run(
        `publish:${problem.path}`,
        `${dryRun ? '预演发布' : '发布'} ${problem.name}`,
        { kind: 'publish', dir: problem.path, profileId: profile.id, ...(team === undefined ? {} : { team }), pid: numbers.get(problem.path) ?? '', hidden: true, dryRun },
      )
      if (!ok) return false
    }
    return true
  }
  const start = async (dryRun: boolean): Promise<void> => {
    setPreviewed('')
    let numbers = ids
    if (dryRun && choosesIds(profile.kind)) {
      setWorking('正在编排编号')
      let plan: NextIds | undefined
      await run('publish:ids', '编排题目编号', { kind: 'oj-next-ids', profileId: profile.id, ...(team === undefined ? {} : { team }), dirs: missing.map((problem) => problem.path) }, (outcome) => { plan = outcome.nextIds })
      numbers = new Map(plan?.items.map(({ id }, index) => [missing[index]!.path, id]))
      setIds(numbers)
      setExisting(plan?.items.filter(({ exists }) => exists).map(({ id }) => id) ?? [])
      const wrong = plan?.items.flatMap(({ problem }) => problem ?? []) ?? []
      setProblems(wrong)
      if (plan === undefined || wrong.length > 0) return setWorking(null)
    }
    const ok = await each(dryRun, numbers)
    setWorking(null)
    if (dryRun && ok) setPreviewed(names)
  }

  const ready = previewed === names
  const locked = props.disabled || working !== null
  return (
    <>
      <div className="aho-row">
        <span className="aho-hint" aria-live="polite">
          {working ?? `有 ${missing.length} 道题没有从这里发布到 ${placeName(profile, team)}，${profile.kind === 'domjudge' ? '加入比赛前参赛队看不到' : '会对选手隐藏'}，${profile.kind === 'uoj' ? '编号由 UOJ 分配' : profile.idRule === undefined ? '编号取自各题 spec.json，没有写的自动编排' : `编号按规则 ${profile.idRule} 编排`}。已经在线上的题目，请先在题目页核对一次。${team === undefined ? '' : '全站公开的题目可以直接使用，不用再发布到团队。'}`}
        </span>
        <button type="button" className="aho-btn" disabled={locked} onClick={() => void start(true)}>预演 {missing.length} 道</button>
        <button type="button" className={ready ? 'aho-btn primary' : 'aho-btn'} disabled={locked || !ready || !props.configured} onClick={() => void start(false)}>
          <UploadIcon size={13} />确认发布 {missing.length} 道
        </button>
      </div>
      {problems.length === 0 ? null : <p className="aho-hint aho-warn">{problems.join('；')}。请在「OJ」页修改编号规则，或到题目页填写编号后单独发布。</p>}
      {!ready || ids.size === 0 ? null : <p className="aho-hint">将使用编号 {missing.map((problem) => ids.get(problem.path)).join('、')}。</p>}
      {!ready || existing.length === 0 ? null : (
        <p className="aho-hint aho-warn">编号 {existing.join('、')} 在 {placeName(profile, team)} 上已经存在，发布会在那里停下。请到题目页核对线上题目，或换一个编号后单独发布。</p>
      )}
      {unverified.length === 0 ? null : (
        <p className="aho-hint aho-warn">其中 {unverified.map((problem) => problem.name).join('、')} 还没有做完或没有通过验题。</p>
      )}
    </>
  )
}
