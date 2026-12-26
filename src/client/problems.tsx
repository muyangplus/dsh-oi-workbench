/**
 * Problems page: the searchable list and the workflow of one problem.
 *
 * @module @muyangplus/algohone/client/problems
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { PACKAGE_LABELS, placeName } from '../api/contract.js'
import type { BatchJob, DifficultyLevel, GitState, OjProfile, PackageKind, ProblemEntry, WorkbenchState } from '../api/contract.js'
import { chosenTopics, countGroups, indexProblems, matches } from '../api/filter.js'
import type { IndexedProblem } from '../api/filter.js'
import { BatchBar, BatchJobPage, BatchPage } from './batch.js'
import { useSavedChecks } from './checks.js'
import { CreateForm } from './create.js'
import { DataTools } from './data-tools.js'
import { FilesView } from './files.js'
import { agentPrompt, editorialPrompt, missingFiles, nextStep, problemStatus, progressOf, publicationsOn, STEP_LINKS } from './flow.js'
import type { Step } from './flow.js'
import { changedFiles, GitSection } from './git.js'
import { BoxIcon, CheckIcon, FolderIcon, PlayIcon, PlusIcon, UploadIcon } from './icons.js'
import { DetailHead, Dot, Highlight, Ring, Segments, SplitView } from './layout.js'
import type { SplitItem, Ticks } from './layout.js'
import { presetOf } from './presets.js'
import { PublishForm } from './publish.js'
import { ReviewSection } from './review.js'
import { ProblemInbox, SendPrompt } from './send.js'
import { localTitle, splitName } from './shared.js'
import type { RunAction } from './shared.js'
import { SimilarSection } from './similar.js'
import { NO_CHOICE, TagFilter, TagLine, tagLineKey, useTopics } from './tags.js'
import { VerifySection } from './verify.js'
import type { TimeoutChoice } from './verify.js'

/** Groups of tools in the detail of a problem, in the order a problem goes through them. */
export type ProblemView = 'files' | 'write' | 'data' | 'verify' | 'publish' | 'git'

/** List rows by problem; an unchanged problem keeps its row. */
const problemRows = new WeakMap<ProblemEntry, { readonly changed: number; readonly status: string; readonly tags: string; readonly item: SplitItem }>()

function problemRow(entry: IndexedProblem, levels: readonly DifficultyLevel[], changed: number, profiles: readonly OjProfile[]): SplitItem {
  const { problem } = entry
  const tags = tagLineKey(entry, levels)
  const status = problemStatus(problem, profiles)
  let row = problemRows.get(problem)
  if (row === undefined || row.changed !== changed || row.status !== status || row.tags !== tags) {
    const item: SplitItem = {
      key: problem.name,
      title: splitName(problem.name).title,
      alias: localTitle(problem),
      meta: changed === 0 ? status : (
        <>{status}<span className="aho-changed" title={`${changed} 个文件的改动没有保存为版本`}>改 {changed}</span></>
      ),
      extra: <><TagLine entry={entry} levels={levels} /><Segments label="出题进度" steps={progressOf(problem, profiles)} /></>,
    }
    row = { changed, status, tags, item }
    problemRows.set(problem, row)
  }
  return row.item
}

const PROBLEM_VIEWS: readonly { readonly key: ProblemView; readonly label: string }[] = [
  { key: 'files', label: '文件' },
  { key: 'write', label: '编写' },
  { key: 'data', label: '数据' },
  { key: 'verify', label: '验题' },
  { key: 'publish', label: '发布' },
  { key: 'git', label: '版本' },
]

/** Tools that belong to the next step of a problem. */
export function viewOf(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemView {
  const step = nextStep(problem, profiles)
  if (step === 'update' || step === 'done') return 'publish'
  if (step !== 'write') return step
  return missingFiles(problem).filter((label) => label !== '题解').every((label) => label === '数据') ? 'data' : 'write'
}

/** Which problems the list shows. */
type ProblemFilter = 'all' | 'wip' | 'ready' | 'done'

const FILTER_OF: Readonly<Record<Step, ProblemFilter>> = { write: 'wip', verify: 'wip', publish: 'ready', update: 'ready', done: 'done' }

/** Button that picks a problem package. */
function ImportButton(props: { readonly busy: string | null; readonly onImport: (file: File) => void }): ReactElement {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button
        type="button"
        className="aho-btn"
        title="导入 Hydro、HOJ 或 Polygon 的题目包"
        disabled={props.busy !== null}
        onClick={() => input.current?.click()}
      >
        <UploadIcon size={13} />{props.busy === 'import' ? '导入中…' : '导入题目包'}
      </button>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        aria-label="选择题目包"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared so that choosing the same file again also counts as a change.
          event.target.value = ''
          if (file !== undefined) props.onImport(file)
        }}
      />
    </>
  )
}

/** Problems tab: searchable list on the left, the whole workflow of one problem on the right. */
export function ProblemsTab(props: {
  readonly state: WorkbenchState
  readonly git: GitState | null
  readonly busy: string | null
  readonly run: RunAction
  readonly problem: ProblemEntry | undefined
  readonly view: ProblemView | null
  readonly onView: (view: ProblemView) => void
  readonly startOpen: boolean
  /** The form for a new problem is open. */
  readonly creating: boolean
  readonly onCreating: (creating: boolean) => void
  readonly onSelect: (name: string) => void
  readonly ticks: Ticks
  /** The running or last operation on several problems. */
  readonly job: BatchJob | null
  readonly onDismiss: () => void
  readonly onOpen: (name: string) => void
  readonly onImport: (file: File) => void
  readonly onConnect: () => void
  /** Output of the last command on this problem. */
  readonly output: ReactNode
}): ReactElement {
  const problems = props.state.problems ?? []
  const { problem } = props
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ProblemFilter>('all')
  const [filtering, setFiltering] = useState(false)
  const [choice, setChoice] = useState(NO_CHOICE)
  const topics = useTopics(props.state)
  const levels = presetOf(props.state, undefined).levels
  const index = useMemo(() => indexProblems(problems, levels, topics?.topics ?? [], topics?.groups ?? []), [problems, levels, topics])
  const counts = useMemo(() => countGroups(index, topics?.groups ?? []), [index, topics])
  // With the batch page on the right, a click on a problem leaves it and ticking comes back to it.
  const [away, setAway] = useState(false)
  // A narrow panel shows the list or the page, so there the page is opened with a button.
  const [opened, setOpened] = useState(false)
  const [targets, setTargets] = useState<Record<string, PackageKind>>({})

  const showAll = (): void => { setQuery(''); setFilter('all'); setChoice(NO_CHOICE) }
  const form = !props.creating ? null : (
    <CreateForm
      state={props.state}
      topics={topics}
      busy={props.busy}
      run={props.run}
      onCreated={(name) => { setAway(true); props.onSelect(name); showAll() }}
      onCancel={() => props.onCreating(false)}
    />
  )
  const createButton = (
    <button type="button" className="aho-btn primary" disabled={props.busy !== null} onClick={() => props.onCreating(true)}><PlusIcon size={13} />新建题目</button>
  )
  const toggle = props.ticks.toggle
  const tick = useCallback((key: string, order?: readonly string[]): void => { setAway(false); toggle(key, order) }, [toggle])

  if (problem === undefined) {
    if (form !== null) return <div className="aho-page">{form}</div>
    return (
      <div className="aho-page">
        <div className="aho-placeholder">
          <h2>还没有题目</h2>
          <p>新建一道题，或导入 Hydro、HOJ、Polygon 的题目包。</p>
          <div className="aho-row">
            {createButton}
            <ImportButton busy={props.busy} onImport={props.onImport} />
          </div>
          <p className="aho-hint">当前根目录：<code className="aho-code">{props.state.root}</code></p>
        </div>
      </div>
    )
  }

  const { profiles } = props.state.oj
  const groups = problems.map((entry) => FILTER_OF[nextStep(entry, profiles)])
  const wanted = { text: query, levels: choice.levels, topics: chosenTopics(counts, choice.groups, choice.topics) }
  const shown = index.filter((entry, at) => (filter === 'all' || groups[at] === filter) && matches(entry, wanted))
  const chosen = choice.levels.size + choice.groups.size + choice.topics.size
  const hidden = !shown.some((entry) => entry.problem === problem)
  const { ticks, job } = props
  const picked = problems.filter((entry) => ticks.picked.has(entry.name))
  const allShown = shown.length > 0 && shown.every((entry) => ticks.picked.has(entry.problem.name))
  const tickShown = (): void => {
    const names = new Set(shown.map((entry) => entry.problem.name))
    const others = picked.map((entry) => entry.name).filter((name) => !names.has(name))
    ticks.set(allShown ? others : [...others, ...names])
  }
  const paged = props.state.batchView === 'page'
  const batch = { state: props.state, git: props.git, selected: picked, disabled: props.busy !== null, run: props.run, onConnect: props.onConnect, onClear: () => ticks.set([]) }
  const page = !paged || away ? null
    : job !== null ? <BatchJobPage job={job} state={props.state} disabled={props.busy !== null} run={props.run} onDismiss={props.onDismiss} onOpenProblem={(name) => { setAway(true); props.onOpen(name) }} />
      : picked.length > 0 ? <BatchPage {...batch} /> : null
  const filters: readonly { readonly key: ProblemFilter; readonly label: string; readonly count: number }[] = [
    { key: 'all', label: '全部', count: problems.length },
    { key: 'wip', label: '制作中', count: groups.filter((group) => group === 'wip').length },
    { key: 'ready', label: '待发布', count: groups.filter((group) => group === 'ready').length },
    { key: 'done', label: '已发布', count: groups.filter((group) => group === 'done').length },
  ]

  return (
    <>
    <SplitView
      label="题目列表"
      items={shown.map((entry) => problemRow(entry, levels, changedFiles(props.git, entry.problem.name), profiles))}
      selected={form === null ? problem.name : undefined}
      onSelect={(name) => { setAway(true); props.onSelect(name) }}
      ticks={{ ...ticks, toggle: tick }}
      startOpen={props.startOpen}
      forceOpen={form !== null || page !== null && opened}
      onBack={() => { props.onCreating(false); setOpened(false) }}
      top={(
        <div className="aho-list-top">
          <div className="aho-search-row">
            <input
              className="aho-input"
              type="search"
              aria-label="搜索题目"
              placeholder="搜索题名、知识点"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="button" className={chosen === 0 ? 'aho-btn' : 'aho-btn is-active'} aria-expanded={filtering} onClick={() => setFiltering(!filtering)}>
              筛选{chosen === 0 ? '' : ` ${chosen}`}
            </button>
          </div>
          {filtering ? <TagFilter index={index} levels={levels} counts={counts} choice={choice} onChange={setChoice} /> : null}
          <div className="aho-filters" role="group" aria-label="筛选题目">
            {filters.map((entry) => (
              <button
                key={entry.key}
                type="button"
                className={entry.key === filter ? 'is-active' : undefined}
                aria-pressed={entry.key === filter}
                onClick={() => setFilter(entry.key)}
              >
                {entry.label}<span>{entry.count}</span>
              </button>
            ))}
            <Highlight />
          </div>
          <div className="aho-new-row">
            {createButton}
            <ImportButton busy={props.busy} onImport={props.onImport} />
          </div>
          <div className="aho-list-count">
            <span aria-live="polite">{shown.length === problems.length ? `共 ${problems.length} 道` : `符合 ${shown.length} 道`}{picked.length === 0 ? '' : `，已选 ${picked.length} 道`}</span>
            <button type="button" className="aho-link" disabled={shown.length === 0} onClick={() => { setAway(false); tickShown() }}>{allShown ? '取消全选' : '全选'}</button>
          </div>
        </div>
      )}
      empty={<p className="aho-list-empty">没有符合条件的题目</p>}
    >
      {form !== null || page !== null || !hidden ? null : (
        <div className="aho-banner is-warn" role="status">
          <span>左侧的列表中没有这道题：{splitName(problem.name).title} 不符合当前的搜索或筛选条件。</span>
          <button type="button" className="aho-btn small" onClick={showAll}>显示全部题目</button>
        </div>
      )}
      {form ?? page ?? <ProblemDetail
        key={problem.name}
        state={props.state}
        git={props.git}
        problem={problem}
        busy={props.busy}
        run={props.run}
        view={props.view}
        onView={props.onView}
        target={targets[problem.name] ?? 'hydro'}
        onTarget={(target) => setTargets((current) => ({ ...current, [problem.name]: target }))}
        onConnect={props.onConnect}
        output={props.output}
      />}
    </SplitView>
    {form !== null || page !== null && opened || job !== null && !paged || picked.length === 0 && job === null ? null : !paged ? <BatchBar {...batch} /> : (
      <div className={page === null ? 'aho-dock' : 'aho-dock is-narrow-only'} role="region" aria-label="批量操作">
        <div className="aho-dock-bar">
          <strong>{job !== null ? job.title : `已选 ${picked.length} 道题`}</strong>
          <button type="button" className="aho-btn primary" onClick={() => { setAway(false); setOpened(true) }}>批量操作</button>
          {job !== null ? null : <button type="button" className="aho-btn ghost" onClick={() => ticks.set([])}>清除</button>}
        </div>
      </div>
    )}
    </>
  )
}

/** Files of a problem that are written by hand or by an agent. */
const WRITTEN: readonly { readonly label: string; readonly file: string }[] = [
  { label: '题面', file: 'problem.md' },
  { label: '标程', file: 'std/' },
  { label: '样例', file: 'sample/' },
  { label: '题解', file: 'solution/solution.md' },
]

/** One line under the name of each group of tools: where the problem stands there. */
function viewNote(view: ProblemView, problem: ProblemEntry, profiles: readonly OjProfile[], git: GitState | null): { readonly text: string; readonly done: boolean } {
  const missing = missingFiles(problem)
  if (view === 'files') return { text: '查看内容', done: false }
  if (view === 'write') {
    const absent = WRITTEN.filter((entry) => missing.includes(entry.label)).map((entry) => entry.label)
    return { text: absent.length === 0 ? '文件齐全' : `缺${absent.join('、')}`, done: absent.every((label) => label === '题解') }
  }
  if (view === 'data') return missing.includes('数据') ? { text: '数据不全', done: false } : { text: `${problem.badges.caseCount} 个测试点`, done: true }
  if (view === 'verify') return { text: { none: '还没有验题', ok: '全部符合预期', failed: '没有通过', stale: '结果已过期', pending: '待复测' }[problem.verified], done: problem.verified === 'ok' }
  if (view === 'publish') {
    const published = publicationsOn(problem, profiles)
    if (published.length === 0) return { text: '还没有发布', done: false }
    const stale = published.some((entry) => entry.stale)
    return { text: stale ? '有改动未更新' : '已发布', done: !stale }
  }
  const changed = changedFiles(git, problem.name)
  return { text: git?.status !== 'ready' ? '未启用' : changed === 0 ? '已保存' : `${changed} 个文件未保存`, done: git?.status === 'ready' && changed === 0 }
}

/** Heading and explanation of the next step. */
function stepText(step: Step, problem: ProblemEntry, profiles: readonly OjProfile[]): readonly [string, string] {
  const missing = missingFiles(problem).filter((label) => label !== '题解')
  if (step === 'write') return [`下一步：补齐${missing.join('、')}`, '可以交给 agent，也可以自己编写。补齐后检查一次。']
  if (step === 'verify') {
    if (problem.verified === 'failed') return ['下一步：处理没有通过的解法', '不符合预期的解法与原因列在「验题」中，修正后重新验题。']
    if (problem.verified === 'pending') return ['下一步：复测', '上次验题时机器正忙，有的测试点不能确定是否超时。空闲后重新验题，只会重跑这些测试点。']
    return ['下一步：验题', problem.verified === 'stale' ? '上次验题之后有改动，重新运行一次。' : '运行标程、暴力与全部错解，确认数据能区分它们。']
  }
  const names = publicationsOn(problem, profiles).filter((entry) => step === 'done' || entry.stale)
    .map((entry) => placeName(profiles.find((profile) => profile.id === entry.profileId)!, entry.team)).join('、')
  if (step === 'update') return [`下一步：更新 ${names} 上的题目`, '本地内容与线上可能不同。先核对差异，再确认更新。']
  if (step === 'done') return [`已发布到 ${names}`, '本地没有新的改动。']
  return ['下一步：发布', '先预演核对，再确认发布。也可以导出题目包，自己上传。']
}

/** The workflow of one problem: next step, then the tools of each step. */
function ProblemDetail(props: {
  readonly state: WorkbenchState
  readonly git: GitState | null
  readonly problem: ProblemEntry
  readonly busy: string | null
  readonly run: RunAction
  readonly view: ProblemView | null
  readonly onView: (view: ProblemView) => void
  readonly target: PackageKind
  readonly onTarget: (target: PackageKind) => void
  readonly onConnect: () => void
  readonly output: ReactNode
}): ReactElement {
  const { problem, target } = props
  const { profiles } = props.state.oj
  const disabled = props.busy !== null
  const view = props.view ?? 'files'
  const { folder, title } = splitName(problem.name)
  const step = nextStep(problem, profiles)
  const [heading, explanation] = stepText(step, problem, profiles)
  const progress = progressOf(problem, profiles)
  const done = progress.filter((stage) => stage.done).length
  const checks = useSavedChecks(problem, props.state, disabled)
  const verifying = props.busy === `verify:${problem.path}`

  // Marks the groups that hold an outdated result, because only one group is visible.
  const stale = new Set(checks.filter((entry) => entry.changed.length > 0)
    .map((entry): ProblemView => (entry.kind === 'verify' ? 'verify' : 'data')))

  const check = (): void => {
    void props.run(`check:${problem.path}`, `检查 ${problem.name}`, { kind: 'check', dir: problem.path })
  }
  const verify = (onTimeout?: TimeoutChoice): void => {
    props.onView('verify')
    void props.run(`verify:${problem.path}`, `一键验题 ${problem.name}`, { kind: 'verify', dir: problem.path, ...(onTimeout === undefined ? {} : { onTimeout }) })
  }

  return (
    <>
      <DetailHead title={title} note={[localTitle(problem), folder].filter((text) => text !== undefined).join('，')}>
        <button type="button" className="aho-btn" disabled={disabled} onClick={check}>
          <CheckIcon size={13} />检查
        </button>
        <button
          type="button"
          className="aho-btn"
          disabled={disabled}
          onClick={() => void props.run(`open:${problem.path}`, `打开目录 ${problem.name}`, { kind: 'open', dir: problem.path })}
        >
          <FolderIcon size={13} />打开目录
        </button>
      </DetailHead>

      <div className="aho-workflow">
        <section className="aho-next">
          <Ring value={done} total={progress.length} text={`${done}/${progress.length}`} />
          <div>
            <h3>{heading}</h3>
            <p>{explanation}{step !== 'write' && missingFiles(problem).includes('题解') ? '题解还没有写，不影响这一步。' : ''}</p>
          </div>
          {step === 'write' || problem.verified === 'failed' && step === 'verify' ? <SendPrompt label={`继续制作 ${problem.name}`} about={problem.name} text={agentPrompt(problem)} primary /> : null}
          {step === 'verify' ? (
            <button type="button" className={problem.verified === 'failed' ? 'aho-btn' : 'aho-btn primary'} disabled={disabled} onClick={() => verify()}>
              <PlayIcon size={13} />{verifying ? '正在验题' : problem.verified === 'none' ? '开始验题' : '重新验题'}
            </button>
          ) : null}
          {(step === 'publish' || step === 'update') && view !== 'publish' ? (
            <button type="button" className="aho-btn primary" onClick={() => props.onView('publish')}>
              <UploadIcon size={13} />{STEP_LINKS[step]}
            </button>
          ) : null}
        </section>
        <ProblemInbox name={problem.name} />

        <StepBar problem={problem} profiles={profiles} git={props.git} view={view} stale={stale} onView={props.onView} />

        {/* 切换分组时只隐藏，保留各表单已填的内容。 */}
        <div className="aho-view" hidden={view !== 'files'}>
          <FilesView problem={problem} state={props.state} active={view === 'files'} disabled={disabled} run={props.run} />
        </div>

        <div className="aho-view" hidden={view !== 'write'}>
          <section className="aho-section">
            <h3>题目文件</h3>
            <ul className="aho-rows">
              {WRITTEN.map((entry) => {
                const ready = !missingFiles(problem).includes(entry.label)
                return (
                  <li key={entry.label}>
                    <Dot tone={ready ? 'ok' : 'warn'} />
                    <strong>{entry.label}</strong>
                    <span className="aho-hint">{entry.file}</span>
                    <span className={ready ? 'aho-ok' : 'aho-warn'}>{ready ? '已有' : '缺少'}</span>
                  </li>
                )
              })}
            </ul>
            {step === 'write' || missingFiles(problem).length === 0 ? null : (
              <div className="aho-row"><SendPrompt label={`写 ${problem.name} 的题解`} about={problem.name} text={editorialPrompt(problem)} action="让 agent 写题解" /></div>
            )}
          </section>
          <SimilarSection problem={problem} state={props.state} disabled={disabled} />
        </div>

        <div className="aho-view" hidden={view !== 'data'}>
          <DataTools problem={problem} checks={checks} disabled={disabled} run={props.run} />
        </div>

        <div className="aho-view" hidden={view !== 'verify'}>
          <VerifySection
            problem={problem}
            checks={checks}
            active={verifying}
            disabled={disabled}
            onStart={() => verify()}
            onChoose={verify}
            retest={props.state.retest}
            onRetest={(enabled) => void props.run('retest', '保存重测设置', { kind: 'retest-save', settings: { enabled } })}
            judging={props.state.judging}
            onJudging={(settings) => void props.run('judging', '保存超时的判断方式', { kind: 'judging-save', settings })}
          />
          <JudgeForm problem={problem} disabled={disabled} run={props.run} />
          <ReviewSection problem={problem} state={props.state} active={view === 'verify'} busy={disabled} />
        </div>

        <div className="aho-view" hidden={view !== 'publish'}>
          <section className="aho-section">
            <h3>发布到 OJ</h3>
            <PublishForm state={props.state} problem={problem} disabled={disabled} run={props.run} onConnect={props.onConnect} />
          </section>
          <section className="aho-section">
            <h3>导出题目包</h3>
            <div className="aho-fields">
              <label className="aho-field">
                <span>目标 OJ</span>
                <select
                  className="aho-select"
                  value={target}
                  disabled={disabled}
                  onChange={(event) => props.onTarget(event.target.value as PackageKind)}
                >
                  {(Object.keys(PACKAGE_LABELS) as PackageKind[]).map((value) => (
                    <option key={value} value={value}>{PACKAGE_LABELS[value]}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="aho-btn"
                disabled={disabled}
                onClick={() => void props.run(`build:${problem.path}`, `构建 ${problem.name}（${PACKAGE_LABELS[target]}）`, { kind: 'build', dir: problem.path, target })}
              >
                <BoxIcon size={13} />构建
              </button>
            </div>
            <p className="aho-hint">
              {problem.stages.find((stage) => stage.label === '打包')?.done === true ? '已有最新的题目包，在题目目录旁边。' : '生成在题目目录旁边，用来自己上传。'}上面的发布会自动打包，不需要先构建。
            </p>
          </section>
        </div>

        <div className="aho-view" hidden={view !== 'git'}>
          <GitSection git={props.git} problem={problem} active={view === 'git'} disabled={disabled} run={props.run} />
        </div>
      </div>

      {props.output}
    </>
  )
}

/** The steps of a problem and where it stands in each; selecting one shows its tools. */
function StepBar(props: {
  readonly problem: ProblemEntry
  readonly profiles: readonly OjProfile[]
  readonly git: GitState | null
  readonly view: ProblemView
  readonly stale: ReadonlySet<ProblemView>
  readonly onView: (view: ProblemView) => void
}): ReactElement {
  return (
    <div className="aho-views is-steps" role="group" aria-label="出题步骤">
      {PROBLEM_VIEWS.map((entry) => {
        const { text, done } = viewNote(entry.key, props.problem, props.profiles, props.git)
        return (
          <button
            key={entry.key}
            type="button"
            className={entry.key === props.view ? 'is-active' : undefined}
            aria-pressed={entry.key === props.view}
            onClick={() => props.onView(entry.key)}
          >
            <strong className={done ? 'is-done' : undefined}>
              {done ? <CheckIcon size={13} /> : null}{entry.label}
              {props.stale.has(entry.key) ? <span className="aho-dot is-warn" title="有结果已过期" /> : null}
            </strong>
            <span>{text}</span>
          </button>
        )
      })}
      <Highlight />
    </div>
  )
}

/** Local judge form. */
function JudgeForm(props: { readonly problem: ProblemEntry; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { problem } = props
  const [source, setSource] = useState('')
  const [limit, setLimit] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (): void => {
    const file = source.trim()
    const timeLimitMs = limit.trim() === '' ? undefined : Number(limit.trim())
    if (timeLimitMs !== undefined && (!Number.isInteger(timeLimitMs) || timeLimitMs < 1 || timeLimitMs > 600_000)) {
      setError('时限需为 1–600000 之间的整数（毫秒）')
      return
    }
    setError(null)
    void props.run(`judge:${problem.path}`, `本地评测 ${problem.name}`, { kind: 'judge', dir: problem.path, ...(file === '' ? {} : { source: file }), ...(timeLimitMs === undefined ? {} : { timeLimitMs }) })
  }

  return (
    <section className="aho-section">
      <h3>本地评测</h3>
      <div className="aho-fields">
        <label className="aho-field">
          <span>源码路径（相对题目目录）</span>
          <input className="aho-input" value={source} onChange={(event) => setSource(event.target.value)} placeholder="不填时评测标程" />
        </label>
        <label className="aho-field is-short">
          <span>时限（毫秒）</span>
          <input className="aho-input" inputMode="numeric" value={limit} onChange={(event) => setLimit(event.target.value)} placeholder="题目时限" />
        </label>
        <button type="button" className="aho-btn" disabled={props.disabled} onClick={submit}>
          <PlayIcon size={13} />开始评测
        </button>
      </div>
      {error === null ? null : <p className="aho-form-error">{error}</p>}
    </section>
  )
}
