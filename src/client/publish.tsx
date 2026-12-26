/**
 * Publish form of a problem, and the connection picker it shares with the contests.
 *
 * @module @muyangplus/algohone/client/publish
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { choosesIds, hasTeams, isPublishedAt, OJ_LABELS, placeName } from '../api/contract.js'
import type { NextIds, OjProfile, ProblemEntry, TeamRef, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { runAction } from './api.js'
import { CredentialForm } from './credential.js'
import { publicationsOn } from './flow.js'
import { PlusIcon, UploadIcon } from './icons.js'
import { PublishedProblem } from './published.js'
import { formatTime } from './shared.js'
import type { RunAction } from './shared.js'
import { SyncojForm } from './syncoj.js'
import { TeamPicker } from './team.js'

/** Connection picker shared by the publish forms. */
export function ProfilePicker(props: {
  readonly profiles: readonly OjProfile[]
  readonly value: string
  readonly disabled: boolean
  readonly onChange: (id: string) => void
}): ReactElement {
  return (
    <label className="aho-field">
      <span>连接</span>
      <select className="aho-select" value={props.value} disabled={props.disabled} onChange={(event) => props.onChange(event.target.value)}>
        {props.profiles.map((entry) => (
          <option key={entry.id} value={entry.id}>{entry.name || entry.id}（{OJ_LABELS[entry.kind]}）</option>
        ))}
      </select>
    </label>
  )
}

/** Where the id that was filled in comes from, and what to watch out for. */
function IdHint({ place, plan, onUse }: { readonly place: string; readonly plan: NextIds; readonly onUse: (id: string) => void }): ReactElement {
  const item = plan.items[0]!
  if (item.problem !== undefined) return <p className="aho-hint aho-warn">{item.problem}。请填写编号，或在「OJ」页修改规则。</p>
  if (item.exists) {
    return (
      <div className="aho-row">
        <span className="aho-hint aho-warn">{item.origin === 'spec' ? 'spec.json 中的' : ''}编号 {item.id} 在 {place} 上已经存在。如果就是这道题，请核对线上题目；如果不是，请换一个编号。</span>
        <button type="button" className="aho-btn small" onClick={() => onUse(plan.next)}>改用 {plan.next}</button>
      </div>
    )
  }
  const from = item.origin === 'spec' ? `编号取自 spec.json。`
    : plan.source === 'rule' ? `编号按规则 ${plan.from} 编排，可以在「OJ」页修改。`
      : plan.source === 'detected' ? `编号接着 ${place} 上从 ${plan.from} 开始的题目，可以在「OJ」页改用固定的规则。`
        : `编号从 ${plan.from} 开始，可以在「OJ」页修改。`
  const read = plan.checked ? '' : plan.failure === undefined ? '登录后会避开 OJ 上已有的编号。' : `没有读到 OJ 上已有的编号，可能重复：${plan.failure}`
  return <p className={plan.failure === undefined ? 'aho-hint' : 'aho-hint aho-warn'}>{from}{read}</p>
}

/** Publish form: the real run unlocks only after a dry run of the same settings. */
export function PublishForm(props: {
  readonly state: WorkbenchState
  readonly problem: ProblemEntry
  readonly disabled: boolean
  readonly run: RunAction
  readonly onConnect: () => void
}): ReactElement {
  const { problem, disabled } = props
  const { profiles, activeProfileId } = props.state.oj
  // Where an update is due, else where the problem already is on the default connection.
  const [initial] = useState(() => {
    const fallback = activeProfileId || (profiles[0]?.id ?? '')
    const published = publicationsOn(problem, profiles)
    return published.find((entry) => entry.stale) ?? published.find((entry) => entry.profileId === fallback) ?? { profileId: fallback, team: undefined }
  })
  const [profileId, setProfileId] = useState(initial.profileId)
  const [team, setTeam] = useState<TeamRef | undefined>(initial.team)
  // Set to publish once more under another id.
  const [again, setAgain] = useState(false)
  // The id typed by the user; `null` follows the numbering.
  const [pid, setPid] = useState<string | null>(null)
  const [plan, setPlan] = useState<NextIds | null>(null)
  const [hidden, setHidden] = useState(true)
  const [previewed, setPreviewed] = useState(false)
  const profile = profiles.find((entry) => entry.id === profileId)
  const signedIn = profile !== undefined && props.state.credentials[profile.id]?.configured === true
  const wanted = profile !== undefined && choosesIds(profile.kind) && (again || !problem.publications.some((entry) => isPublishedAt(entry, profile, team)))

  useEffect(() => {
    setPlan(null)
    setPid(null)
    setPreviewed(false)
    if (!wanted) return undefined
    let current = true
    void runAction({ kind: 'oj-next-ids', profileId, ...(team === undefined ? {} : { team }), dirs: [problem.path] }).then((result) => {
      if (current && result.ok) setPlan(result.value.nextIds ?? null)
    })
    return () => { current = false }
  }, [wanted, signedIn, profileId, team?.id, profile?.idRule, problem.path])

  if (profile === undefined) {
    return (
      <div className="aho-row">
        <span className="aho-hint">还没有可用的 OJ 连接。</span>
        <button type="button" className="aho-btn" onClick={props.onConnect}><PlusIcon size={13} />新增连接</button>
      </div>
    )
  }
  const configured = signedIn
  // UOJ numbers new problems itself; a given id only names one to compare.
  const numbered = profile.kind === 'uoj'
  const suggested = plan?.items[0]
  const id = (pid ?? (suggested?.problem === undefined ? suggested?.id : undefined) ?? '').trim()
  const typed = pid?.trim() ?? ''
  const action = (dryRun: boolean): WorkbenchAction => ({
    kind: 'publish', dir: problem.path, profileId: profile.id, ...(team === undefined ? {} : { team }), pid: numbered ? '' : id, hidden, dryRun,
  })

  const moveTo = (id: string, next: TeamRef | undefined): void => {
    setProfileId(id)
    setTeam(next)
    setPreviewed(false)
    setAgain(false)
  }
  const picker = (
    <>
      <ProfilePicker profiles={profiles} value={profile.id} disabled={disabled} onChange={(id) => moveTo(id, publicationsOn(problem, profiles).find((entry) => entry.profileId === id)?.team)} />
      <TeamPicker profile={profile} problems={props.state.problems} value={team} configured={configured} disabled={disabled} run={props.run} onChange={(next) => moveTo(profile.id, next)} />
    </>
  )

  if (profile.kind === 'syncoj') {
    return (
      <SyncojForm key={`${profile.id} ${problem.path}`} profile={profile} source={{ dir: problem.path, name: problem.name }} configured={configured} disabled={disabled} run={props.run}>
        {picker}
      </SyncojForm>
    )
  }

  const published = problem.publications.find((entry) => isPublishedAt(entry, profile, team))
  if (published !== undefined && !again) {
    return (
      <>
        <div className="aho-fields">
          {picker}
          <button type="button" className="aho-btn ghost" disabled={disabled} onClick={() => setAgain(true)}>重新发布一份</button>
        </div>
        <p className={published.stale ? 'aho-hint aho-warn' : 'aho-hint aho-ok'}>
          {published.pid === '' ? '已发布，编号由 OJ 分配' : `已发布，编号 ${published.pid}`}
          {published.at === undefined ? '' : `（${formatTime(published.at)}）`}
          {!published.stale ? '。本地没有新的改动。' : published.at === undefined ? '。上次核对时本地与线上不同，请核对后更新。' : '。之后本地有改动，请核对后更新。'}
        </p>
        {configured ? null : <CredentialForm profile={profile} disabled={disabled} run={props.run} />}
        <PublishedProblem key={`${profile.id} ${team?.id ?? ''} ${problem.path}`} profile={profile} team={team} problem={problem} pid={published.pid} disabled={disabled || !configured} run={props.run} />
      </>
    )
  }

  return (
    <>
      <div className="aho-fields">
        {picker}
        <label className="aho-field">
          <span>{numbered ? '已有题目的编号' : '题目编号'}</span>
          <input
            className="aho-input"
            value={pid ?? id}
            disabled={disabled}
            onChange={(event) => { setPid(event.target.value); setPreviewed(false) }}
            placeholder={numbered ? '只在核对时填写' : plan === null ? '正在编排' : ''}
          />
        </label>
        {profile.kind === 'domjudge' ? null : (
          <label className="aho-check">
            <input
              type="checkbox"
              checked={hidden}
              disabled={disabled}
              onChange={(event) => { setHidden(event.target.checked); setPreviewed(false) }}
            />
            <span>对选手隐藏</span>
          </label>
        )}
        <button
          type="button"
          className="aho-btn"
          disabled={disabled || (wanted && id === '')}
          onClick={() => void props.run(`publish-preview:${problem.path}`, `预演发布 ${problem.name}`, action(true)).then(setPreviewed)}
        >
          预演
        </button>
        <button
          type="button"
          className={previewed ? 'aho-btn primary' : 'aho-btn'}
          disabled={disabled || !previewed || !configured}
          onClick={() => {
            setPreviewed(false)
            void props.run(`publish:${problem.path}`, `发布 ${problem.name}`, action(false)).then((ok) => { if (ok) setAgain(false) })
          }}
        >
          <UploadIcon size={13} />确认发布
        </button>
      </div>
      {plan === null || pid !== null ? null : <IdHint place={placeName(profile, team)} plan={plan} onUse={(next) => { setPid(next); setPreviewed(false) }} />}
      <p className="aho-hint">
        {configured ? '先预演核对标题与编号，再确认发布。预演不会发送任何内容。' : '此连接还没有登录：可以先预演，在下面登录后再发布。'}
        {profile.kind === 'domjudge' ? '题目会进入题库，加入比赛之前参赛队看不到。' : numbered ? '新题目的编号由 UOJ 分配。' : ''}
        {team !== undefined ? `只有「${team.name}」的成员能看到，HOJ 会在题目编号前面加上团队简称。` : hasTeams(profile.kind) ? '要放进团队，先读取团队再选择。' : ''}
      </p>
      {configured ? null : <CredentialForm profile={profile} disabled={disabled} run={props.run} />}
      {/* An id that was only suggested names no problem on the OJ. */}
      <PublishedProblem key={`${profile.id} ${team?.id ?? ''} ${problem.path} ${typed}`} profile={profile} team={team} problem={problem} pid={typed} disabled={disabled || !configured || (numbered && typed === '')} run={props.run} />
    </>
  )
}
