/**
 * Operations on several selected problems: a bar at the bottom of the panel or, when the user
 * prefers it, a page in place of the problem. Both use the same forms and show the same progress.
 *
 * @module @muyangplus/algohone/client/batch
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { BATCH_STEPS, OJ_LABELS, PACKAGE_LABELS } from '../api/contract.js'
import type { BatchItem, BatchJob, BatchStep, GitState, PackageKind, ProblemEdit, ProblemEntry, TeamRef, TimeoutRule, WorkbenchState } from '../api/contract.js'
import { factsText, MAX_DIFFICULTY, nextContestId } from '../api/pick.js'
import { fetchBatch } from './api.js'
import { CredentialForm } from './credential.js'
import { batchPrompt, factsPrompt, problemStatus, publicationsOn } from './flow.js'
import { CheckIcon, CloseIcon, UploadIcon } from './icons.js'
import { DetailHead, Dot, Highlight } from './layout.js'
import type { Tone } from './layout.js'
import { ProfilePicker } from './publish.js'
import { SendPrompt } from './send.js'
import { splitName } from './shared.js'
import type { RunAction } from './shared.js'
import { useTopics } from './tags.js'
import { TeamPicker } from './team.js'
import { TopicPicker } from './topic-picker.js'

/** Pause between two reads of a running batch. */
const POLL_MS = 1_000
/** Failed reads in a row after which the panel stops waiting; the host keeps the batch running. */
const MAX_MISSES = 20

/** Whether a batch still runs. */
export const isActive = (job: BatchJob | null): boolean => job?.status === 'running' || job?.status === 'stopping'

/** The batch of the host, followed while it runs. `onDone` is called once at its end. */
export function useBatch(onDone: () => void): { readonly job: BatchJob | null; readonly follow: (job: BatchJob) => void; readonly dismiss: () => void } {
  const [job, setJob] = useState<BatchJob | null>(null)
  const done = useRef(onDone)
  done.current = onDone
  const active = isActive(job)
  const id = job?.id
  useEffect(() => {
    let current = true
    // A batch from before the panel was opened; a finished one is old news.
    void fetchBatch().then((result) => { if (current && result.ok && isActive(result.value)) setJob(result.value) })
    return () => { current = false }
  }, [])
  useEffect(() => {
    if (!active) return undefined
    let misses = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let current = true
    const read = async (): Promise<void> => {
      const result = await fetchBatch()
      if (!current) return
      misses = result.ok ? 0 : misses + 1
      const lost = result.ok ? result.value?.id !== id && '服务已重启，结果未知' : misses >= MAX_MISSES && `一直连接不上服务（${result.error}）`
      if (lost) setJob((before) => before && { ...before, status: 'failed', message: lost })
      else if (result.ok) setJob(result.value)
      if (lost || result.ok && !isActive(result.value)) done.current()
      else timer = setTimeout(() => void read(), POLL_MS)
    }
    timer = setTimeout(() => void read(), POLL_MS / 4)
    return () => { current = false; clearTimeout(timer) }
  }, [active, id])
  return { job, follow: setJob, dismiss: useCallback(() => setJob(null), []) }
}

export interface BatchContext {
  readonly state: WorkbenchState
  readonly git: GitState | null
  /** The selected problems, in list order. */
  readonly selected: readonly ProblemEntry[]
  readonly disabled: boolean
  readonly run: RunAction
  readonly onConnect: () => void
}

const dirsOf = (problems: readonly ProblemEntry[]): string[] => problems.map((problem) => problem.path)

/** How many problems a check handles at once. Fewer leave the computer usable; a value set elsewhere is offered as well. */
function JobsChoice({ state, disabled, run }: Pick<BatchContext, 'state' | 'disabled' | 'run'>): ReactElement {
  const { batchJobs, cores } = state
  const choices = [...new Set([Math.ceil(cores / 2), Math.ceil(cores / 4), 1, ...(batchJobs === null ? [] : [batchJobs])])]
    .filter((jobs) => jobs < cores || jobs === batchJobs).sort((left, right) => right - left)
  return (
    <label className="aho-row" title="适用于校验、对拍、检查题目与重造数据，下次开始时生效">
      <span className="aho-hint">最多同时处理</span>
      <select className="aho-select" value={batchJobs ?? ''} disabled={disabled} onChange={(event) => void run('batch-jobs', '保存并行数', { kind: 'batch-jobs', jobs: event.target.value === '' ? null : Number(event.target.value) })}>
        <option value="">{cores} 道（占满全部核心）</option>
        {choices.map((jobs) => <option key={jobs} value={jobs}>{jobs} 道</option>)}
      </select>
    </label>
  )
}

function CheckForm({ state, selected, disabled, run }: BatchContext): ReactElement {
  const [steps, setSteps] = useState<readonly BatchStep[]>(['validate', 'verify', 'stress', 'check'])
  const [reuse, setReuse] = useState(true)
  return (
    <>
      <div className="aho-row">
        {(['validate', 'verify', 'stress', 'check'] as const).map((step) => (
          <label className="aho-check" key={step}>
            <input type="checkbox" checked={steps.includes(step)} onChange={(event) => setSteps(event.target.checked ? [...steps, step] : steps.filter((entry) => entry !== step))} />
            {BATCH_STEPS[step]}
          </label>
        ))}
      </div>
      <label className="aho-check"><input type="checkbox" checked={reuse} onChange={(event) => setReuse(event.target.checked)} />跳过已经通过、之后没有改动的</label>
      <JobsChoice state={state} disabled={disabled} run={run} />
      <div className="aho-row">
        <button type="button" className="aho-btn primary" disabled={disabled || steps.length === 0} onClick={() => void run('batch', '批量检查', { kind: 'batch-check', dirs: dirsOf(selected), steps, rerun: !reuse })}>
          <CheckIcon size={13} />开始检查 {selected.length} 道
        </button>
        <span className="aho-hint">验题逐题进行，保证用时可靠。可以中途停止，做完的结果会保留。</span>
      </div>
    </>
  )
}

function EditForm({ state, selected, disabled, run }: BatchContext): ReactElement {
  const [difficulty, setDifficulty] = useState('')
  const [add, setAdd] = useState<readonly string[]>([])
  const [remove, setRemove] = useState<readonly string[]>([])
  const topics = useTopics(state)
  const [preview, setPreview] = useState<{ readonly of: string; readonly edits: readonly ProblemEdit[] } | null>(null)
  const value = Number(difficulty)
  const valid = difficulty.trim() === '' || value > 0 && value <= MAX_DIFFICULTY
  const change = {
    kind: 'problems-edit', dirs: dirsOf(selected), add, remove, ...(difficulty.trim() === '' ? {} : { difficulty: value }),
  } as const
  // Any change of the fields or the selection needs another look.
  const of = JSON.stringify(change)
  const edits = preview?.of === of ? preview.edits : null
  const online = edits?.filter((edit) => publicationsOn(selected.find((problem) => problem.name === edit.name)!, state.oj.profiles).length > 0).length ?? 0
  const known = [...new Set(selected.flatMap((problem) => problem.badges.tags))]
  // Only what the selected problems have can be taken away; names outside the list are offered as well.
  const present = topics === null ? null : { ...topics, topics: topics.topics.filter((topic) => known.includes(topic.name)) }
  return (
    <>
      <div className="aho-fields">
        <label className="aho-field is-count"><span>难度</span><input className="aho-input" inputMode="decimal" value={difficulty} placeholder="不改" onChange={(event) => setDifficulty(event.target.value)} /></label>
        <TopicPicker className="is-tags" label="添加知识点" preset={topics} value={add} onChange={setAdd} placeholder="不添加" />
        <TopicPicker className="is-tags" label="去掉知识点" preset={present} value={remove} onChange={setRemove} placeholder="不去掉" all unlisted={known} />
      </div>
      <div className="aho-row">
        <button
          type="button"
          className={edits === null ? 'aho-btn primary' : 'aho-btn'}
          disabled={disabled || !valid || difficulty.trim() === '' && add.length === 0 && remove.length === 0}
          onClick={() => void run('problems-edit', '预览改动', change, (outcome) => setPreview({ of, edits: outcome.edits ?? [] }))}
        >
          预览改动
        </button>
      </div>
      <div className="aho-row">
        <span className="aho-hint">也可以让 agent 逐题判断，建议列在面板中，确认后才写入。</span>
        <SendPrompt {...factsPrompt(selected)} action="让 agent 判断" />
      </div>
      {valid ? null : <p className="aho-form-error">难度应大于 0，不超过 {MAX_DIFFICULTY}</p>}
      {edits === null ? null : edits.length === 0 ? <p className="aho-hint">所选题目已经是这样，没有需要改的。</p> : (
        <>
          <ul className="aho-rows aho-batch-list">
            {edits.map((edit) => <li key={edit.name}><strong title={edit.name}>{splitName(edit.name).title}</strong><span className="aho-hint">{factsText(edit.before)} → {factsText(edit.after)}</span></li>)}
          </ul>
          <div className="aho-row">
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void run('problems-edit', '改难度与知识点', { ...change, dryRun: false }).then((ok) => {
              setPreview(null)
              if (!ok) return
              setDifficulty('')
              setAdd([])
              setRemove([])
            })}>确认改 {edits.length} 道</button>
            {online === 0 ? null : <span className="aho-hint">其中 {online} 道已发布，改后会提示更新 OJ。</span>}
          </div>
        </>
      )}
    </>
  )
}

function ContestForm({ state, selected, disabled, run }: BatchContext): ReactElement {
  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const contest = state.contests.find((entry) => entry.id === id)
  const fresh = selected.map((problem) => problem.name).filter((name) => contest?.problems.includes(name) !== true)
  const save = (): void => {
    const target = contest ?? { id: nextContestId(state.contests), title: title.trim(), problems: [] }
    void run('contest-save', `加入比赛 ${target.title}`, { kind: 'contest-save', contest: { id: target.id, title: target.title, problems: [...target.problems, ...fresh] } })
      .then((ok) => { if (ok) { setTitle(''); setId(target.id) } })
  }
  return (
    <>
      <div className="aho-fields">
        <label className="aho-field">
          <span>比赛</span>
          <select className="aho-select" value={contest?.id ?? ''} onChange={(event) => setId(event.target.value)}>
            <option value="">新建比赛</option>
            {state.contests.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}（{entry.problems.length} 道题）</option>)}
          </select>
        </label>
        {contest !== undefined ? null : <label className="aho-field"><span>比赛标题</span><input className="aho-input" value={title} onChange={(event) => setTitle(event.target.value)} /></label>}
        <button type="button" className="aho-btn primary" disabled={disabled || fresh.length === 0 || contest === undefined && title.trim() === ''} onClick={save}>加入 {fresh.length} 道</button>
      </div>
      <p className="aho-hint">按列表中的顺序加在最后，可以到「比赛」中调整。{fresh.length < selected.length ? `有 ${selected.length - fresh.length} 道已在这场比赛中。` : ''}</p>
    </>
  )
}

function ExportForm({ selected, disabled, run }: BatchContext): ReactElement {
  const [target, setTarget] = useState<PackageKind>('hydro')
  return (
    <>
      <div className="aho-fields">
        <label className="aho-field">
          <span>目标 OJ</span>
          <select className="aho-select" value={target} onChange={(event) => setTarget(event.target.value as PackageKind)}>
            {Object.entries(PACKAGE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void run('batch', '批量导出', { kind: 'batch-build', dirs: dirsOf(selected), target })}>导出 {selected.length} 个题目包</button>
        <button type="button" className="aho-btn" disabled={disabled} onClick={() => void run('blind-export', `导出 ${selected.length} 道题的盲审题面`, { kind: 'blind-export', dirs: dirsOf(selected) })}>导出盲审题面</button>
      </div>
      <p className="aho-hint">题目包生成在各题目录旁边，同名的旧包会被替换。盲审题面不含题名、标程与标签，交给审题者。</p>
    </>
  )
}

function PublishPicker({ state, selected, disabled, run, onConnect }: BatchContext): ReactElement {
  const profiles = state.oj.profiles.filter((profile) => profile.kind !== 'syncoj')
  const [picked, setPicked] = useState(state.oj.activeProfileId)
  const [team, setTeam] = useState<TeamRef | undefined>(undefined)
  const profile = profiles.find((entry) => entry.id === picked) ?? profiles[0]
  const only = state.oj.profiles.length > profiles.length ? `${OJ_LABELS.syncoj} 按场次导入，请先加入比赛，再到「比赛」中发布整场。` : ''
  if (profile === undefined) {
    return <div className="aho-row"><span className="aho-hint">{only || '还没有可用的 OJ 连接。'}</span><button type="button" className="aho-btn" onClick={onConnect}>新增连接</button></div>
  }
  const configured = state.credentials[profile.id]?.configured === true
  return (
    <>
      <div className="aho-fields">
        <ProfilePicker profiles={profiles} value={profile.id} disabled={disabled} onChange={(id) => { setPicked(id); setTeam(undefined) }} />
        <TeamPicker profile={profile} problems={state.problems} value={team} configured={configured} disabled={disabled} run={run} onChange={setTeam} />
        <button type="button" className="aho-btn primary" disabled={disabled || !configured} onClick={() => void run('batch', '批量核对', { kind: 'batch-publish-plan', dirs: dirsOf(selected), profileId: profile.id, ...(team === undefined ? {} : { team }) })}>核对 {selected.length} 道</button>
      </div>
      <p className="aho-hint">逐题核对，列出会新建和会覆盖的题目，不改动线上。确认之后才会发布。{only}</p>
      {configured ? null : <CredentialForm profile={profile} disabled={disabled} run={run} />}
    </>
  )
}

function VersionForm({ git, selected, disabled, run }: BatchContext): ReactElement {
  const [message, setMessage] = useState('')
  const changed = selected.filter((problem) => (git?.problems.find((entry) => entry.name === problem.name)?.changed ?? 0) > 0)
  if (git?.status !== 'ready') return <p className="aho-hint">还没有启用版本，请先到「版本」中设置。</p>
  return (
    <>
      <div className="aho-fields">
        <label className="aho-field"><span>版本说明</span><input className="aho-input" value={message} maxLength={200} placeholder={`更新 ${changed.length} 道题`} onChange={(event) => setMessage(event.target.value)} /></label>
        <button
          type="button"
          className="aho-btn primary"
          disabled={disabled || changed.length === 0 || git.blocked !== undefined}
          onClick={() => void run('git-save', `保存 ${changed.length} 道题`, { kind: 'git-save', dirs: dirsOf(changed), message: message.trim() || `更新 ${changed.length} 道题` }).then((ok) => { if (ok) setMessage('') })}
        >
          保存 {changed.length} 道有改动的
        </button>
      </div>
      <p className={git.blocked === undefined ? 'aho-hint' : 'aho-hint aho-warn'}>{git.blocked ?? '保存为一个版本，没有选中的题目不受影响。'}</p>
    </>
  )
}

function DataForm({ state, selected, disabled, run }: BatchContext): ReactElement {
  const of = dirsOf(selected).join('\n')
  const [asked, setAsked] = useState('')
  return (
    <>
      <p className="aho-hint">用各题的生成器重新生成输入，再用标程生成答案。有变化的旧文件备份到 data-backup/，没有生成器的题目会跳过。</p>
      {asked === of ? <p className="aho-hint aho-warn">会改写这些题的 data/：{selected.map((problem) => problem.name).join('、')}</p> : null}
      <JobsChoice state={state} disabled={disabled} run={run} />
      <div className="aho-row">
        {asked !== of ? <button type="button" className="aho-btn" disabled={disabled} onClick={() => setAsked(of)}>重造 {selected.length} 道题的数据</button> : (
          <>
            <button type="button" className="aho-btn danger is-confirm" disabled={disabled} onClick={() => { setAsked(''); void run('batch', '批量重造数据', { kind: 'batch-check', dirs: dirsOf(selected), steps: ['data'], rerun: true }) }}>确认重造 {selected.length} 道</button>
            <button type="button" className="aho-btn" onClick={() => setAsked('')}>取消</button>
          </>
        )}
      </div>
    </>
  )
}

type Tool = 'check' | 'edit' | 'contest' | 'export' | 'publish' | 'version' | 'data'

const TOOLS: readonly { readonly key: Tool; readonly label: string; readonly Form: (props: BatchContext) => ReactElement; /** Only reached through “更多” in the bar. */ readonly rare?: boolean }[] = [
  { key: 'check', label: '检查', Form: CheckForm },
  { key: 'edit', label: '改难度与知识点', Form: EditForm },
  { key: 'contest', label: '加入比赛', Form: ContestForm },
  { key: 'export', label: '导出', Form: ExportForm },
  { key: 'publish', label: '发布到 OJ', Form: PublishPicker },
  { key: 'version', label: '保存版本', Form: VersionForm, rare: true },
  { key: 'data', label: '重造数据', Form: DataForm, rare: true },
]

/** The switch between the bar and the page. */
function ViewChoice({ state, run }: Pick<BatchContext, 'state' | 'run'>): ReactElement {
  return (
    <div className="aho-row">
      <span className="aho-hint">批量操作显示在</span>
      <div className="aho-views" role="group" aria-label="批量操作显示在">
        {([['bar', '底部'], ['page', '右侧']] as const).map(([view, label]) => (
          <button key={view} type="button" className={state.batchView === view ? 'is-active' : undefined} aria-pressed={state.batchView === view} onClick={() => { if (state.batchView !== view) void run('batch-view', '保存显示位置', { kind: 'batch-view', view }) }}>{label}</button>
        ))}
        <Highlight />
      </div>
    </div>
  )
}

/** Bar at the bottom of the panel with a window above it. */
function Dock(props: { readonly label: string; readonly popover?: ReactNode; readonly onClose: () => void; readonly children: ReactNode }): ReactElement {
  const { popover, onClose } = props
  return (
    <div className="aho-dock" role="region" aria-label={props.label} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      {popover === undefined ? null : (
        <div className="aho-dock-window">
          <button type="button" className="aho-btn icon ghost" aria-label="收起" onClick={onClose}><CloseIcon size={12} /></button>
          {popover}
        </div>
      )}
      <div className="aho-dock-bar">{props.children}</div>
    </div>
  )
}

/** What can be done with the selection, as a bar. */
export function BatchBar(props: BatchContext & { readonly onClear: () => void }): ReactElement {
  const [open, setOpen] = useState<Tool | 'more' | null>(null)
  const tool = TOOLS.find((entry) => entry.key === open)
  const toggle = (key: Tool | 'more'): void => setOpen(open === key ? null : key)
  return (
    <Dock
      label="批量操作"
      onClose={() => setOpen(null)}
      {...(tool !== undefined ? { popover: <><h3>{tool.label}</h3><tool.Form {...props} /></> } : open === 'more' ? {
        popover: (
          <>
            <h3>更多</h3>
            <div className="aho-row">
              {TOOLS.map((entry) => <button key={entry.key} type="button" className={entry.rare ? 'aho-btn' : 'aho-btn is-folded'} onClick={() => setOpen(entry.key)}>{entry.label}</button>)}
            </div>
            <ViewChoice state={props.state} run={props.run} />
          </>
        ),
      } : {})}
    >
      <strong aria-live="polite">已选 {props.selected.length} 道题</strong>
      {TOOLS.filter((entry) => !entry.rare).map((entry) => (
        <button key={entry.key} type="button" className={`aho-btn${entry.key === 'check' ? ' primary' : ' is-foldable'}${open === entry.key ? ' is-open' : ''}`} aria-expanded={open === entry.key} onClick={() => toggle(entry.key)}>{entry.label}</button>
      ))}
      <button type="button" className={open === 'more' || tool?.rare ? 'aho-btn is-open' : 'aho-btn'} aria-expanded={open === 'more'} onClick={() => toggle('more')}>更多</button>
      <button type="button" className="aho-btn ghost" onClick={props.onClear}>清除</button>
    </Dock>
  )
}

/** What can be done with the selection, as the page next to the list. */
export function BatchPage(props: BatchContext & { readonly onClear: () => void }): ReactElement {
  const { selected } = props
  const counts = new Map<string, number>()
  for (const problem of selected) {
    const status = problemStatus(problem, props.state.oj.profiles).split('，')[0]!
    counts.set(status, (counts.get(status) ?? 0) + 1)
  }
  const [listed, setListed] = useState(false)
  return (
    <>
      <DetailHead title={`已选 ${selected.length} 道题`} note={[...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([status, count]) => `${count} 道${status}`).join('，')}>
        <button type="button" className="aho-btn" aria-expanded={listed} onClick={() => setListed(!listed)}>{listed ? '收起题目' : '查看所选题目'}</button>
        <button type="button" className="aho-btn" onClick={props.onClear}>清除选择</button>
      </DetailHead>
      {listed ? <section className="aho-section"><p>{selected.map((problem) => problem.name).join('、')}</p></section> : null}
      {TOOLS.map(({ key, label, Form }) => <section className="aho-section" key={key}><h3>{label}</h3><Form {...props} /></section>)}
      <section className="aho-section"><h3>显示位置</h3><ViewChoice state={props.state} run={props.run} /></section>
    </>
  )
}

const TONES: Readonly<Record<BatchItem['status'], Tone>> = { ok: 'ok', warn: 'warn', failed: 'warn', waiting: 'off', running: 'off', skipped: 'off' }

interface JobProps {
  readonly job: BatchJob
  readonly state: WorkbenchState
  readonly disabled: boolean
  readonly run: RunAction
  readonly onDismiss: () => void
  readonly onOpenProblem: (name: string) => void
}

/** One line about the whole batch. */
function jobText(job: BatchJob): string {
  if (job.status === 'stopping') return `正在停止${job.op === 'check' ? '' : '，等当前这道做完'}`
  if (job.status === 'running') {
    const at = job.items.find((item) => item.status === 'running')
    return `${job.title}${at === undefined ? '' : `：${job.step === undefined ? '' : `正在${BATCH_STEPS[job.step]} `}${itemTitle(job, at.name)}`}`
  }
  const count = (status: BatchItem['status']): number => job.items.filter((item) => item.status === status).length
  const planned = job.op === 'publish-plan'
  const unplanned = planned ? job.items.filter((item) => item.status === 'skipped' && item.plan === undefined).length : 0
  const parts = ([['ok', '道完成'], ['failed', '道没有通过'], ['warn', '道要留意'], ['skipped', '道没有做完']] as const)
    .map(([status, label]) => [count(status) - (status === 'skipped' ? unplanned : 0), planned ? { ok: '道可以发布', failed: '道有问题', warn: '', skipped: '道不用更新' }[status] : job.op !== 'check' && status === 'failed' ? '道失败' : label] as const)
    .filter(([number]) => number > 0).map(([number, label]) => `${number} ${job.op === 'contest-build' ? label.replace('道', '场') : label}`)
  if (unplanned > 0) parts.push(`${unplanned} 道没有核对`)
  return `${job.title}${job.status === 'stopped' ? '，已停止' : ''}：${[job.message, parts.join('，')].filter((text) => text !== '').join('。')}`
}

function itemTitle(job: BatchJob, name: string): string {
  return job.op === 'contest-build' ? name : splitName(name).title
}

function Rows(props: { readonly title: string; readonly items: readonly BatchItem[]; readonly row: (item: BatchItem) => ReactElement; readonly children?: ReactNode }): ReactElement | null {
  if (props.items.length === 0) return null
  return <section className="aho-section"><h3>{props.title}</h3><ul className="aho-rows">{props.items.map(props.row)}</ul>{props.children}</section>
}

/** Progress and results of the batch, and the confirmation that follows a `publish-plan`. */
export function BatchDetail(props: JobProps): ReactElement {
  const { job, state, disabled, run } = props
  const titles = new Map(state.contests.map((contest) => [contest.id, contest.title]))
  const running = isActive(job)
  const row = (item: BatchItem): ReactElement => (
    <li key={item.name}>
      <Dot tone={TONES[item.status]} />
      <strong title={item.name}>{titles.get(item.name) ?? itemTitle(job, item.name)}</strong>
      <span className={item.status === 'failed' ? 'aho-hint aho-warn' : 'aho-hint'} title={item.message}>{item.message || '等待中'}</span>
      {job.op === 'contest-build' || !['failed', 'warn'].includes(item.status) ? null : <button type="button" className="aho-btn small" onClick={() => props.onOpenProblem(item.name)}>查看</button>}
    </li>
  )
  const failed = job.items.filter((item) => item.status === 'failed')
  const rest = job.items.filter((item) => item.status !== 'failed')
  const redo = job.items.filter((item) => item.status !== 'ok')
  const dirs = redo.map((item) => item.name)
  const late = (rule: TimeoutRule): string[] => job.items.filter((item) => item.timeouts?.includes(rule)).map((item) => item.name)
  const handle = (rule: TimeoutRule, label: string, title: string): ReactElement | null => late(rule).length === 0 ? null : (
    <button type="button" className="aho-btn" title={title} disabled={disabled}
      onClick={() => void run('batch', '批量检查', { kind: 'batch-check', dirs: late(rule), steps: ['verify'], onTimeout: rule })}>{label} {late(rule).length} 道</button>
  )
  return (
    <>
      {running ? (
        <div className="aho-batch-progress" role="progressbar" aria-label={job.title} aria-valuemin={0} aria-valuemax={job.total} aria-valuenow={job.done}>
          <span className="aho-progress-bar"><span style={{ width: `${(job.done / job.total) * 100}%` }} /></span>
        </div>
      ) : null}
      {!running && job.op === 'publish-plan' ? <PublishPlan key={job.id} {...props} /> : (
        <>
          <Rows title={job.op === 'check' ? `没有通过 ${failed.length} 道` : `失败 ${failed.length} ${job.op === 'contest-build' ? '场' : '道'}`} items={failed} row={row} />
          <Rows title={failed.length === 0 ? '全部' : '其余'} items={rest} row={row} />
          {running || job.items.every((item) => item.timeouts === undefined) ? null : (
            <div className="aho-row">
              <span className="aho-hint">有不该超时的解法超时，可能只是这台电脑较慢。可以一起处理，也可以到各题的「验题」中逐份选择。</span>
              {handle('wide', '全部放宽后重测', '只重跑超时的测试点')}
              {handle('accept', '全部接受超时', '错解与暴力超时只提醒，标程不变')}
            </div>
          )}
          {running || failed.length === 0 || !['check', 'build', 'contest-build'].includes(job.op) ? null : (
            <div className="aho-row"><SendPrompt {...batchPrompt(job.title, failed)} action={`让 agent 处理没有通过的 ${failed.length} ${job.op === 'contest-build' ? '场' : '道'}`} /></div>
          )}
          {running || redo.length === 0 || job.op !== 'check' && job.op !== 'publish' ? null : (
            <div className="aho-row">
              {job.op === 'check'
                ? <button type="button" className="aho-btn" disabled={disabled} onClick={() => void run('batch', '批量检查', { kind: 'batch-check', dirs, steps: job.steps ?? [] })}>只重跑没有通过的 {redo.length} 道</button>
                : <button type="button" className="aho-btn" disabled={disabled} onClick={() => void run('batch', '批量核对', { kind: 'batch-publish-plan', dirs, profileId: job.profileId ?? '', ...(job.team === undefined ? {} : { team: job.team }) })}>重新核对没有发布的 {redo.length} 道</button>}
            </div>
          )}
        </>
      )}
    </>
  )
}

/** Lists what publishing would do and publishes only what is ticked. Overwriting starts unticked. */
function PublishPlan({ job, state, disabled, run }: JobProps): ReactElement {
  const profile = state.oj.profiles.find((entry) => entry.id === job.profileId)
  const [ticks, setTicks] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [untested, setUntested] = useState(false)
  const verified = (name: string): boolean => state.problems.find((problem) => problem.name === name)?.verified === 'ok'
  const of = (change: string): BatchItem[] => job.items.filter((item) => item.plan?.change === change)
  const open = (item: BatchItem): boolean => untested || verified(item.name)
  const create = of('create').filter(open)
  const update = of('update').filter(open)
  const held = [...of('create'), ...of('update')].filter((item) => !open(item))
  const ticked = (item: BatchItem): boolean => ticks.get(item.name) ?? item.plan?.change === 'create'
  const chosen = [...create, ...update].filter(ticked)
  const counts = [create, update].map((items) => items.filter(ticked).length) as [number, number]
  const row = (item: BatchItem): ReactElement => (
    <li key={item.name}>
      <input type="checkbox" aria-label={item.name} checked={ticked(item)} disabled={disabled} onChange={(event) => setTicks(new Map(ticks).set(item.name, event.target.checked))} />
      <strong title={item.name}>{splitName(item.name).title}</strong>
      <span className={item.plan?.change === 'update' ? 'aho-hint aho-warn' : 'aho-hint'}>{item.message}</span>
      {item.plan?.changes === undefined ? null : (
        <details className="aho-diff">
          <summary>查看差异</summary>
          <p className="aho-hint">{[...item.plan.changes, ...item.plan.warnings ?? []].join('；')}。逐行差异在题目的「发布」中查看。</p>
        </details>
      )}
    </li>
  )
  const plain = (text?: string) => (item: BatchItem): ReactElement => (
    <li key={item.name}><Dot tone={item.plan?.change === 'same' ? 'ok' : 'warn'} /><strong title={item.name}>{splitName(item.name).title}</strong><span className="aho-hint">{text ?? item.message}</span></li>
  )
  const publish = (): void => {
    void run('batch', '批量发布', {
      kind: 'batch-publish', profileId: job.profileId ?? '', ...(job.team === undefined ? {} : { team: job.team }),
      items: chosen.map(({ name, plan }) => ({ dir: name, ...(plan === undefined ? {} : { pid: plan.pid, ...(plan.expect === undefined ? {} : { expect: plan.expect }) }) })),
    })
  }
  const configured = profile !== undefined && state.credentials[profile.id]?.configured === true
  return (
    <>
      <Rows title={`会${job.team === undefined ? '' : `在团队「${job.team.name}」中`}新建 ${create.length} 道${profile?.kind === 'domjudge' ? '' : '，对选手隐藏'}`} items={create} row={row} />
      <Rows title={`会覆盖线上 ${update.length} 道`} items={update} row={row}><p className="aho-hint">默认不勾选。覆盖前会备份线上内容，编号、可见性与提交记录不变。</p></Rows>
      <Rows title={`没有通过验题 ${held.length} 道`} items={held} row={plain('还没有验题，或结果没有通过、已过期')} />
      {held.length === 0 && !untested ? null : <label className="aho-check"><input type="checkbox" checked={untested} disabled={disabled} onChange={(event) => setUntested(event.target.checked)} />没有通过验题的也列入发布</label>}
      <Rows title="不能发布" items={job.items.filter((item) => item.status === 'failed')} row={plain()} />
      <Rows title="没有核对" items={job.items.filter((item) => item.status === 'skipped' && item.plan === undefined)} row={plain('核对提前结束，请重新核对')} />
      <Rows title="与线上一致，不用更新" items={of('same')} row={plain()} />
      {create.length + update.length === 0 ? null : (
        <div className="aho-form-actions">
          <button type="button" className={counts[1] > 0 ? 'aho-btn danger is-confirm' : 'aho-btn primary'} disabled={disabled || !configured || chosen.length === 0} onClick={publish}>
            <UploadIcon size={13} />{chosen.length === 0 ? '请勾选题目' : `确认${[counts[0] > 0 ? `新建 ${counts[0]} 道` : '', counts[1] > 0 ? `覆盖 ${counts[1]} 道` : ''].filter((text) => text !== '').join('、')}`}
          </button>
        </div>
      )}
    </>
  )
}

function JobButtons({ job, run, onDismiss }: Pick<JobProps, 'job' | 'run' | 'onDismiss'>): ReactElement {
  return isActive(job)
    ? <button type="button" className="aho-btn" disabled={job.status === 'stopping'} onClick={() => void run('batch-stop', '停止', { kind: 'batch-stop' })}>停止</button>
    : <button type="button" className="aho-btn" onClick={onDismiss}>关闭</button>
}

/** The batch as a bar, on every page of the panel. */
export function BatchJobBar(props: JobProps): ReactElement {
  const { job } = props
  // The confirmation of a publication is the next thing to do, and failures are what the user came for.
  const wanted = !isActive(job) && (job.op === 'publish-plan' || job.status === 'failed' || job.items.some((item) => item.status === 'failed'))
  const [choice, setChoice] = useState<{ readonly of: string; readonly open: boolean } | null>(null)
  const of = `${job.id} ${isActive(job)}`
  const open = choice?.of === of ? choice.open : wanted
  return (
    <Dock label="批量操作的进度" onClose={() => setChoice({ of, open: false })} {...(open ? { popover: <><h3>{job.title}</h3><BatchDetail {...props} /></> } : {})}>
      {isActive(job) ? <span className="aho-spinner" /> : <Dot tone={job.status === 'failed' || wanted && job.op !== 'publish-plan' ? 'warn' : 'ok'} />}
      <strong aria-live="polite" title={jobText(job)}>{jobText(job)}</strong>
      {isActive(job) ? <span className="aho-progress"><span className="aho-progress-bar"><span style={{ width: `${(job.done / job.total) * 100}%` }} /></span>{job.done}/{job.total}</span> : null}
      <button type="button" className="aho-btn" aria-expanded={open} onClick={() => setChoice({ of, open: !open })}>{open ? '收起' : '查看'}</button>
      <JobButtons {...props} />
    </Dock>
  )
}

/** The batch as the page next to the list. */
export function BatchJobPage(props: JobProps): ReactElement {
  return (
    <>
      <DetailHead title={props.job.title} note={jobText(props.job)}><JobButtons {...props} /></DetailHead>
      <BatchDetail {...props} />
    </>
  )
}
