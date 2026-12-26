/**
 * Contests page: saved plans, the plan form, building, and creating a contest on an OJ.
 *
 * @module @muyangplus/algohone/client/contests
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { CONTEST_RULES, isPublishedAt } from '../api/contract.js'
import type { ContestEntry, ContestRule, OjKind, ProblemEntry, TeamRef, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { contestsByProblem, nextContestId } from '../api/pick.js'
import { AnalysisSection } from './analysis.js'
import { PublishMissing } from './contest-problems.js'
import { CredentialForm } from './credential.js'
import { nextStep, problemStatus, progressOf, STEP_LINKS } from './flow.js'
import { BoxIcon, DownloadIcon, PlusIcon, TrashIcon, UploadIcon } from './icons.js'
import { DetailHead, Segments, SplitView, useTicks } from './layout.js'
import { MultiPage, ViewSwitch } from './multi.js'
import type { ContestsView } from './multi.js'
import { PickForm, problemFacts } from './pick.js'
import type { PickStart } from './pick.js'
import { presetOf, RULE_LABELS } from './presets.js'
import { ProfilePicker } from './publish.js'
import { contestStatus, formatTime, splitName } from './shared.js'
import type { RunAction } from './shared.js'
import { SyncojForm } from './syncoj.js'
import { useTopics } from './tags.js'
import { TeamPicker, usedTeams } from './team.js'

/** Contest draft kept while the new-contest form is open. */
interface ContestDraft {
  id: string
  title: string
  problems: string[]
  /** Empty follows the preset in use. */
  preset: string
  subtitle: string
  level: string
  time: string
}

/** The wanted rule where the OJ has it, else its first one. */
function defaultRule(kind: OjKind, wanted: ContestRule): ContestRule {
  return CONTEST_RULES[kind].includes(wanted) ? wanted : CONTEST_RULES[kind][0] ?? 'oi'
}

/** When the start time applies, and who sees the contest once it exists. */
const CONTEST_HINTS: Readonly<Record<Exclude<OjKind, 'syncoj'>, string>> = {
  hydro: '开始时间按 Hydro 账号设置的时区理解。',
  hoj: '开始时间按本机时区理解，比赛创建后默认对选手隐藏。',
  domjudge: '开始时间按本机时区理解，参赛队在开始前一小时能看到比赛，开始后能看到题目。',
  qduoj: '开始时间按本机时区理解，比赛创建后默认对选手隐藏。题目会复制一份放进比赛，之后更新原题不会改动比赛中的副本。',
  uoj: '开始时间按本机时区理解，比赛创建后立即出现在比赛列表中，不计 rating。题目按编号从小到大排列。',
}

/** Warns when problems with partial score meet a rule that has none. Nothing is changed. */
function PartialScoreWarning(props: { readonly names: readonly string[]; readonly problems: readonly ProblemEntry[]; readonly reason: string }): ReactElement | null {
  const partial = props.problems.filter((problem) => props.names.includes(problem.name) && problem.badges.partial).map((problem) => splitName(problem.name).title)
  if (partial.length === 0) return null
  return <div className="aho-banner is-warn"><span>{partial.join('、')} 有部分分，与{props.reason}不一致。题目不会被改动，请确认是否继续使用。</span></div>
}

/** Operations on the ticked contest plans. */
function ContestBar(props: { readonly picked: readonly ContestEntry[]; readonly disabled: boolean; readonly run: RunAction; readonly onClear: () => void }): ReactElement {
  const { picked, disabled, run } = props
  const [asked, setAsked] = useState(false)
  const remove = async (): Promise<void> => {
    for (const { id, title } of picked) if (!await run(`contest-delete:${id}`, `删除比赛 ${title}`, { kind: 'contest-delete', id })) return
  }
  return (
    <div className="aho-dock" role="region" aria-label="批量操作比赛">
      {!asked ? null : (
        <div className="aho-dock-window">
          <h3>删除 {picked.length} 场比赛？</h3>
          <p className="aho-hint aho-warn">会删除方案、赛后分析与保存的成绩，不能撤回。题目与 OJ 上的比赛不受影响。</p>
          <p>{picked.map((contest) => contest.title).join('、')}</p>
          <div className="aho-row">
            <button type="button" className="aho-btn danger is-confirm" disabled={disabled} onClick={() => void remove()}>确认删除 {picked.length} 场</button>
            <button type="button" className="aho-btn" onClick={() => setAsked(false)}>取消</button>
          </div>
        </div>
      )}
      <div className="aho-dock-bar">
        <strong>已选 {picked.length} 场比赛</strong>
        <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void run('batch', '批量构建', { kind: 'batch-contest-build', ids: picked.map((contest) => contest.id) }).then((ok) => { if (ok) props.onClear() })}>构建</button>
        <button type="button" className="aho-btn danger" disabled={disabled} aria-expanded={asked} onClick={() => setAsked(!asked)}>删除</button>
        <button type="button" className="aho-btn ghost" onClick={props.onClear}>清除</button>
      </div>
    </div>
  )
}

/** Creates a contest on an OJ; like publishing, the real run unlocks only after a dry run of the same settings. */
function ContestPublishForm(props: {
  readonly state: WorkbenchState
  readonly contest: ContestEntry
  readonly disabled: boolean
  readonly run: RunAction
  readonly onConnect: () => void
}): ReactElement {
  const { contest, disabled } = props
  const { profiles, activeProfileId } = props.state.oj
  const [profileId, setProfileId] = useState(activeProfileId || (profiles[0]?.id ?? ''))
  // Null until the user picks one: then it is the team that holds the problems, if any.
  const [chosen, setChosen] = useState<{ readonly team: TeamRef | undefined } | null>(null)
  const [start, setStart] = useState('')
  const preset = presetOf(props.state, contest.preset)
  const [hours, setHours] = useState(String(preset.rules.hours))
  // Null until the user picks one, so that a connection with few rules does not decide for the next connection.
  const [picked, setPicked] = useState<ContestRule | null>(null)
  const [pids, setPids] = useState('')
  // The plan can be edited after a preview, so the preview is tied to the version it saw.
  const [previewed, setPreviewed] = useState<string | null>(null)
  const profile = profiles.find((entry) => entry.id === profileId)

  if (profile === undefined) {
    return (
      <div className="aho-row">
        <span className="aho-hint">还没有可用的 OJ 连接。</span>
        <button type="button" className="aho-btn" onClick={props.onConnect}><PlusIcon size={13} />新增连接</button>
      </div>
    )
  }
  const members = props.state.problems.filter((entry) => contest.problems.includes(entry.name))
    .sort((a, b) => contest.problems.indexOf(a.name) - contest.problems.indexOf(b.name))
  const team = chosen === null ? usedTeams(members, profile).find(({ id }) => members.every((problem) => problem.publications.some((entry) => isPublishedAt(entry, profile, { id, name: '' })))) : chosen.team
  const rule = defaultRule(profile.kind, picked ?? preset.rules.contest)
  const configured = props.state.credentials[profile.id]?.configured === true
  const ready = previewed === contest.updatedAt
  const filled = start !== '' && Number(hours) > 0
  const action = (dryRun: boolean): WorkbenchAction => ({
    kind: 'contest-publish',
    id: contest.id,
    profileId: profile.id,
    ...(team === undefined ? {} : { team }),
    start,
    durationHours: Number(hours),
    rule,
    pids: pids.split(/[\s,，、]+/).filter((entry) => entry !== ''),
    dryRun,
  })
  const change = (set: (value: string) => void) => (event: { readonly target: { readonly value: string } }): void => {
    set(event.target.value)
    setPreviewed(null)
  }
  const selectProfile = (id: string): void => {
    setProfileId(id)
    setChosen(null)
    setPreviewed(null)
  }
  const picker = (
    <>
      <ProfilePicker profiles={profiles} value={profile.id} disabled={disabled} onChange={selectProfile} />
      <TeamPicker profile={profile} problems={props.state.problems} value={team} configured={configured} disabled={disabled} run={props.run} onChange={(next) => { setChosen({ team: next }); setPreviewed(null) }} />
    </>
  )

  if (profile.kind === 'syncoj') {
    return (
      <SyncojForm
        key={`${profile.id} ${contest.updatedAt}`}
        profile={profile}
        source={{ plan: contest.id, name: contest.title }}
        configured={configured}
        disabled={disabled}
        run={props.run}
      >
        {picker}
      </SyncojForm>
    )
  }

  return (
    <>
      <PublishMissing key={`${profile.id} ${team?.id ?? ''} ${contest.id} ${contest.updatedAt}`} profile={profile} team={team} problems={members} configured={configured} disabled={disabled} run={props.run} />
      <div className="aho-fields">
        {picker}
        <label className="aho-field">
          <span>开始时间</span>
          <input className="aho-input" type="datetime-local" value={start} disabled={disabled} onChange={change(setStart)} />
        </label>
        <label className="aho-field is-short">
          <span>时长（小时）</span>
          <input className="aho-input" inputMode="decimal" value={hours} disabled={disabled} onChange={change(setHours)} />
        </label>
        <label className="aho-field is-short">
          <span>赛制</span>
          <select className="aho-select" value={rule} disabled={disabled} onChange={change((value) => setPicked(value as ContestRule))}>
            {CONTEST_RULES[profile.kind].map((entry) => <option key={entry} value={entry}>{RULE_LABELS[entry]}</option>)}
          </select>
        </label>
        <label className="aho-field">
          <span>题目编号（按上面的顺序）</span>
          <input className="aho-input" value={pids} disabled={disabled} onChange={change(setPids)} placeholder={profile.kind === 'uoj' ? '使用发布时 UOJ 分配的编号' : '使用发布时的编号或 spec.json 中的 pid'} />
        </label>
        <button
          type="button"
          className="aho-btn"
          disabled={disabled || !filled}
          onClick={() => void props.run(`contest-preview:${contest.id}`, `预演创建比赛 ${contest.title}`, action(true))
            .then((ok) => setPreviewed(ok ? contest.updatedAt : null))}
        >
          预演
        </button>
        <button
          type="button"
          className={ready ? 'aho-btn primary' : 'aho-btn'}
          disabled={disabled || !filled || !ready || !configured}
          onClick={() => {
            setPreviewed(null)
            void props.run(`contest-publish:${contest.id}`, `创建比赛 ${contest.title}`, action(false))
          }}
        >
          <UploadIcon size={13} />确认创建
        </button>
      </div>
      <p className="aho-hint">
        {configured ? '题目要先发布到这个 OJ。先预演核对，再确认创建，预演不会发送任何内容。' : '此连接还没有登录：可以先预演，在下面登录后再创建。'}
        {`赛制默认取自模板预设「${preset.name}」。`}
        {CONTEST_HINTS[profile.kind]}
        {team === undefined ? '' : `只有「${team.name}」的成员能参加，题目从这个团队和全站公开的题目中查找。`}
      </p>
      {rule === 'acm' ? <PartialScoreWarning names={contest.problems} problems={props.state.problems} reason=" ACM 赛制" /> : null}
      {configured ? null : <CredentialForm profile={profile} disabled={disabled} run={props.run} />}
    </>
  )
}

/** Contests tab: saved plans, new plan form, build. */
export function ContestsTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
  readonly onConnect: () => void
  readonly onOpenProblem: (name: string) => void
}): ReactElement {
  const contests = props.state.contests ?? []
  const problems = props.state.problems ?? []
  const { profiles } = props.state.oj
  const [draft, setDraft] = useState<ContestDraft | null>(null)
  const [view, setView] = useState<ContestsView>('plans')
  const [pickStart, setPickStart] = useState<PickStart | undefined>(undefined)
  const [editing, setEditing] = useState(false)
  const [contestId, setContestId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const ticks = useTicks()
  const disabled = props.busy !== null

  useEffect(() => {
    if (pendingDelete === null) return undefined
    const timer = setTimeout(() => setPendingDelete(null), 5000)
    return () => clearTimeout(timer)
  }, [pendingDelete])

  const openNew = (start?: PickStart): void => {
    setPickStart(start)
    setView('plans')
    setDraft({ id: nextContestId(contests), title: '', problems: [], preset: '', subtitle: '', level: '', time: '' })
    setEditing(false)
    setFormError(null)
    setPendingDelete(null)
  }

  const openEdit = (entry: ContestEntry): void => {
    setDraft({
      id: entry.id, title: entry.title, problems: [...entry.problems],
      preset: entry.preset ?? '', subtitle: entry.subtitle ?? '', level: entry.level ?? '', time: entry.time ?? '',
    })
    setEditing(true)
    setFormError(null)
    setPendingDelete(null)
  }

  const toggleProblem = (name: string): void => {
    setDraft((current) => {
      if (current === null) return current
      const selected = current.problems.includes(name)
        ? current.problems.filter((entry) => entry !== name)
        : [...current.problems, name]
      return { ...current, problems: selected }
    })
  }

  const submit = (): void => {
    if (draft === null) return
    const id = draft.id.trim()
    const title = draft.title.trim()
    if (id === '') {
      setFormError('请填写比赛 id')
      return
    }
    if (/\s/.test(id)) {
      setFormError('比赛 id 不能包含空白字符')
      return
    }
    if (!editing && contests.some((entry) => entry.id === id)) {
      setFormError('这个比赛 id 已经存在')
      return
    }
    if (title === '') {
      setFormError('请填写比赛标题')
      return
    }
    if (draft.problems.length === 0) {
      setFormError('请至少选择一个题目')
      return
    }
    setFormError(null)
    void props.run(
      `contest-save:${id}`,
      `保存比赛方案 ${title}`,
      { kind: 'contest-save', contest: { ...draft, id, title } },
    ).then((ok) => {
      if (!ok) return
      setDraft(null)
      setContestId(id)
    })
  }

  const contest = contests.find((entry) => entry.id === contestId) ?? contests[0]
  // A deleted or moved problem stays listed, so that it can be removed from the plan.
  const choices = [...new Set([...problems.map((entry) => entry.name), ...(draft?.problems ?? [])])]
  const byName = new Map(problems.map((entry) => [entry.name, entry]))
  const used = contestsByProblem(contests, editing ? draft?.id : undefined)
  const topics = useTopics(props.state)
  const draftPreset = presetOf(props.state, draft?.preset)
  const form = draft === null ? null : (
        <section className="aho-form">
          <h2 className="aho-card-title">{editing ? '编辑比赛方案' : '新建比赛方案'}</h2>
          <div className="aho-form-grid">
            <label className="aho-field">
              <span>比赛 id</span>
              <input
                className="aho-input"
                disabled={editing}
                value={draft.id}
                onChange={(event) => setDraft({ ...draft, id: event.target.value })}
                placeholder="contest-1"
              />
              <span className="aho-hint">本地标识，建议小写短横线</span>
            </label>
            <label className="aho-field">
              <span>比赛标题</span>
              <input
                className="aho-input"
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="例如 2026 春季训练赛 Round 1"
              />
            </label>
            <label className="aho-field">
              <span>模板预设</span>
              <select className="aho-select" value={draft.preset} onChange={(event) => setDraft({ ...draft, preset: event.target.value })}>
                <option value="">跟随正在使用的（{presetOf(props.state, undefined).name}）</option>
                {props.state.presets.list.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
              </select>
              <span className="aho-hint">发布时默认选 {RULE_LABELS[draftPreset.rules.contest]} 赛制，为这场比赛新出的题按它写</span>
            </label>
            {([['subtitle', '副标题', draftPreset.cover.subtitle], ['level', '级别', draftPreset.cover.level], ['time', '考试时间', '']] as const).map(([key, label, standard]) => (
              <label className="aho-field" key={key}>
                <span>{label}</span>
                <input
                  className="aho-input"
                  value={draft[key]}
                  placeholder={standard !== '' ? standard : key === 'time' ? '例如 2026 年 8 月 22 日 13:00~16:00' : '不显示'}
                  onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
                />
                <span className="aho-hint">印在试卷封面上</span>
              </label>
            ))}
          </div>
          {problems.length === 0 ? null : (
            <PickForm
              key={editing ? `edit ${draft.id}` : 'new'}
              problems={problems}
              contestId={editing ? draft.id : undefined}
              levels={draftPreset.levels}
              topics={topics}
              disabled={disabled}
              run={props.run}
              start={editing ? undefined : pickStart}
              onPick={(names) => setDraft((current) => (current === null ? current : { ...current, problems: [...names] }))}
            />
          )}
          {draft.problems.length === 0 ? null : (
            <div className="aho-field">
              <span>已选 {draft.problems.length} 道，按出场顺序</span>
              <ol className="aho-rows">
                {draft.problems.map((name, index) => (
                  <li key={name}>
                    <strong title={name}>{index + 1}. {splitName(name).title}</strong>
                    <span className="aho-hint">{problemFacts(byName.get(name), used.get(name))}</span>
                    <button type="button" className="aho-btn ghost" onClick={() => toggleProblem(name)}>移除</button>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {draftPreset.rules.scoring === 'all' ? <PartialScoreWarning names={draft.problems} problems={problems} reason={`预设「${draftPreset.name}」`} /> : null}
          <div className="aho-field">
            <span>全部题目，可以手动勾选</span>
            {choices.length === 0 ? (
              <span className="aho-hint">工作台里还没有题目，先到「题目」页刷新。</span>
            ) : (
              <div className="aho-picker">
                {choices.map((name) => (
                  <label className="aho-pick" key={name}>
                    <input
                      type="checkbox"
                      checked={draft.problems.includes(name)}
                      onChange={() => toggleProblem(name)}
                    />
                    <span>{name}</span>
                    <span className="aho-hint">{problemFacts(byName.get(name), used.get(name))}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          {formError === null ? null : <div className="aho-form-error">{formError}</div>}
          <div className="aho-form-actions">
            <button type="button" className="aho-btn ghost" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={submit}>
              保存方案
            </button>
          </div>
        </section>
  )

  if (contest === undefined && form === null) {
    return (
      <div className="aho-page">
        <div className="aho-placeholder">
          <h2>还没有比赛方案</h2>
          <p>把若干题目组合成一个方案，之后可以一键重新构建。</p>
          <button type="button" className="aho-btn primary" onClick={() => openNew()} disabled={disabled}>
            <PlusIcon size={13} />新建比赛
          </button>
        </div>
      </div>
    )
  }

  if (view === 'multi' && form === null) {
    return (
      <MultiPage
        state={props.state}
        disabled={disabled}
        run={props.run}
        onView={setView}
        onPick={openNew}
        onOpenContest={(id) => { setContestId(id); setView('plans') }}
      />
    )
  }

  const picked = contests.filter((entry) => ticks.picked.has(entry.id))
  return (
    <>
    <SplitView
      label="比赛列表"
      ticks={ticks}
      items={contests.map((entry) => ({
        key: entry.id,
        title: entry.title,
        extra: <span className="aho-item-note">{contestStatus(entry, problems)}</span>,
      }))}
      selected={draft === null ? contest?.id : undefined}
      onSelect={(id) => { setContestId(id); setDraft(null); setPendingDelete(null) }}
      forceOpen={draft !== null}
      onBack={() => setDraft(null)}
      top={(
        <div className="aho-list-top">
          <ViewSwitch view="plans" onChange={(next) => { setDraft(null); setView(next) }} />
          <button type="button" className="aho-btn" onClick={() => openNew()} disabled={disabled}>
            <PlusIcon size={13} />新建比赛
          </button>
        </div>
      )}
      empty={<p className="aho-list-empty">保存后显示在这里</p>}
    >
      {form ?? (contest === undefined ? null : (
        <>
          <DetailHead title={contest.title} note={`${contest.id}，模板预设：${presetOf(props.state, contest.preset).name}，更新于 ${formatTime(contest.updatedAt)}`}>
            <button
              type="button"
              className="aho-btn primary"
              disabled={disabled}
              onClick={() => void props.run(`contest-build:${contest.id}`, `构建比赛 ${contest.title}`, { kind: 'contest-build', id: contest.id })}
            >
              <BoxIcon size={13} />构建整场
            </button>
            <button
              type="button"
              className="aho-btn"
              title="按比赛顺序把各题题解合并成一份"
              disabled={disabled}
              onClick={() => void props.run(`contest-solutions:${contest.id}`, `导出题解 ${contest.title}`, { kind: 'contest-solutions', id: contest.id })}
            >
              <DownloadIcon size={13} />导出题解
            </button>
            <button type="button" className="aho-btn" disabled={disabled} onClick={() => openEdit(contest)}>编辑</button>
            <button
              type="button"
              className={pendingDelete === contest.id ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
              disabled={disabled}
              onClick={() => {
                if (pendingDelete !== contest.id) {
                  setPendingDelete(contest.id)
                  return
                }
                setPendingDelete(null)
                void props.run(`contest-delete:${contest.id}`, `删除比赛 ${contest.title}`, { kind: 'contest-delete', id: contest.id })
              }}
            >
              <TrashIcon size={13} />{pendingDelete === contest.id ? '确认删除？' : '删除'}
            </button>
          </DetailHead>
          <section className="aho-section">
            <h3>题目</h3>
            {(contest.problems ?? []).length === 0 ? <p className="aho-hint">（未包含题目）</p> : (
              <ol className="aho-rows">
                {(contest.problems ?? []).map((name) => {
                  const problem = problems.find((entry) => entry.name === name)
                  return (
                    <li key={name}>
                      <strong title={name}>{splitName(name).title}</strong>
                      <span className="aho-hint">{problem === undefined ? '找不到这道题' : problemStatus(problem, profiles)}</span>
                      {problem === undefined ? null : (
                        <>
                          <Segments label="出题进度" steps={progressOf(problem, profiles)} />
                          <button type="button" className="aho-btn small" onClick={() => props.onOpenProblem(name)}>{STEP_LINKS[nextStep(problem, profiles)]}</button>
                        </>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
          <section className="aho-section">
            <h3>发布整场到 OJ</h3>
            <ContestPublishForm key={`${contest.id} ${presetOf(props.state, contest.preset).rules.contest}`} state={props.state} contest={contest} disabled={disabled} run={props.run} onConnect={props.onConnect} />
          </section>
          <AnalysisSection key={`analysis ${contest.id}`} state={props.state} contest={contest} disabled={disabled} run={props.run} />
        </>
      ))}
    </SplitView>
    {picked.length === 0 || props.busy === 'batch' ? null : <ContestBar key={picked.map((entry) => entry.id).join()} picked={picked} disabled={disabled} run={props.run} onClear={() => ticks.set([])} />}
    </>
  )
}
