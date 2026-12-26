/**
 * Analysis of several contests, by knowledge point first: what is weak, who is, and what the next contest should ask.
 *
 * @module @muyangplus/algohone/client/multi
 */
import { useEffect, useMemo, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { ProblemEntry, ScoreBook, ScoreContest, WorkbenchState } from '../api/contract.js'
import { isUncertain, isWeak, levelRows, pickGroupFor, studentRows, topicRows, WEAK } from '../api/multi.js'
import type { Cell, TopicGroupRow } from '../api/multi.js'
import { fetchScores } from './api.js'
import { factsPrompt } from './flow.js'
import { DetailHead, Highlight, SplitView } from './layout.js'
import type { PickStart } from './pick.js'
import { ScoresPage } from './scores.js'
import { SendPrompt } from './send.js'
import type { RunAction } from './shared.js'

/** The two halves of the contests page. */
export type ContestsView = 'plans' | 'multi'

const percent = (rate: number): string => `${Math.round(rate * 100)}%`

/** Hidden names stay hidden until the panel is closed: a page change must not reveal them on a projector. */
let namesHidden = false

export function ViewSwitch(props: { readonly view: ContestsView; readonly onChange: (view: ContestsView) => void }): ReactElement {
  return (
    <div className="aho-views" role="group" aria-label="比赛页的内容">
      {([['plans', '比赛方案'], ['multi', '多场分析']] as const).map(([key, label]) => (
        <button key={key} type="button" className={key === props.view ? 'is-active' : undefined} aria-pressed={key === props.view} onClick={() => props.onChange(key)}>{label}</button>
      ))}
      <Highlight />
    </div>
  )
}

function rangeText([min, max]: readonly [number, number]): string {
  return min === max ? String(min) : `${min}–${max}`
}

function HeatCell(props: { readonly cell: Cell | null; readonly detail?: boolean; readonly weak?: boolean }): ReactElement {
  const { cell } = props
  if (cell === null) return <td>–</td>
  return (
    <td className={props.weak === true ? 'is-weak' : undefined} style={{ '--aho-rate': cell.rate } as React.CSSProperties}>
      {percent(cell.rate)}
      {props.detail !== true || cell.difficulty === undefined ? null : <small>难度 {rangeText(cell.difficulty)}</small>}
      {props.weak === true ? <span className="aho-sr">，薄弱</span> : null}
    </td>
  )
}

function Heat(props: { readonly contests: readonly ScoreContest[]; readonly label: string; readonly last?: string; readonly children: ReactNode }): ReactElement {
  return (
    <div className="aho-heat-wrap">
      <table className="aho-heat" aria-label={props.label}>
        <thead>
          <tr>
            <td />
            {props.contests.map((contest, index) => (
              <th key={contest.id} scope="col" title={contest.title}>第 {index + 1} 场<small>{shortDate(contest.date)}</small></th>
            ))}
            <th scope="col">合计</th>
            {props.last === undefined ? null : <th scope="col">{props.last}</th>}
          </tr>
        </thead>
        <tbody>{props.children}</tbody>
      </table>
    </div>
  )
}

function shortDate(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(month)}/${Number(day)}`
}

function Scale(): ReactElement {
  return (
    <div className="aho-scale">
      <span>得分率</span>
      {[0.1, 0.4, 0.7, 1].map((rate) => <i key={rate} style={{ '--aho-rate': rate } as React.CSSProperties} />)}
      <span>低到高</span>
      <span className="aho-weak-key">合计低于 {percent(WEAK)}</span>
    </div>
  )
}

export function MultiPage(props: {
  readonly state: WorkbenchState
  readonly disabled: boolean
  readonly run: RunAction
  readonly onView: (view: ContestsView) => void
  /** Start a new contest from these conditions. */
  readonly onPick: (start: PickStart) => void
  readonly onOpenContest: (id: string) => void
}): ReactElement {
  const { state } = props
  const [book, setBook] = useState<ScoreBook | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const [managing, setManaging] = useState(false)
  const [hidden, setHidden] = useState(namesHidden)

  // Problems, contests and knowledge points are part of the book, so it follows the state.
  useEffect(() => {
    let stopped = false
    void fetchScores().then((result) => {
      if (stopped) return
      if (result.ok) setBook(result.value)
      setError(result.ok ? null : result.error)
    })
    return () => { stopped = true }
  }, [state])

  const contests = useMemo(() => book?.contests.filter(({ id }) => !left.has(id)) ?? [], [book, left])
  const missing = state.contests.filter(({ id }) => !state.scored.includes(id))
  const toggle = (id: string): void => setLeft((current) => {
    const next = new Set(current)
    if (!next.delete(id)) next.add(id)
    return next
  })
  const hide = (value: boolean): void => {
    namesHidden = value
    setHidden(value)
  }
  const list = (
    <div className="aho-include">
      <span className="aho-hint">计入分析的比赛</span>
      {book?.contests.map((contest) => (
        <label key={contest.id}>
          <input type="checkbox" checked={!left.has(contest.id)} onChange={() => toggle(contest.id)} />
          <span><strong>{contest.title}</strong><span className="aho-hint">{contest.date}，{contest.rows.length} 人，{contest.problems.length} 道题</span></span>
        </label>
      ))}
      {missing.map((contest) => (
        <label key={contest.id}>
          <input type="checkbox" checked={false} disabled />
          <span><strong>{contest.title}</strong><span className="aho-hint">没有保存每个人的成绩</span></span>
        </label>
      ))}
    </div>
  )
  return (
    <SplitView
      label="多场分析"
      items={[]}
      selected={managing ? 'scores' : 'analysis'}
      onSelect={() => undefined}
      startOpen
      top={<div className="aho-list-top"><ViewSwitch view="multi" onChange={props.onView} /></div>}
      empty={list}
    >
      {error !== null ? <div className="aho-banner is-error" role="alert"><span>{error}</span></div>
        : book === null ? <p className="aho-hint" role="status">正在读取成绩…</p>
          : managing ? <ScoresPage book={book} state={state} hidden={hidden} onHide={hide} disabled={props.disabled} run={props.run} onClose={() => setManaging(false)} onBook={setBook} onOpenContest={props.onOpenContest} />
            : <Analysis book={book} contests={contests} hidden={hidden} onHide={hide} disabled={props.disabled} problems={state.problems} onPick={props.onPick} onManage={() => setManaging(true)} />}
    </SplitView>
  )
}

function Analysis(props: {
  readonly book: ScoreBook
  readonly contests: readonly ScoreContest[]
  /** Problems of the workbench. */
  readonly problems: readonly ProblemEntry[]
  readonly hidden: boolean
  readonly onHide: (value: boolean) => void
  readonly disabled: boolean
  readonly onPick: (start: PickStart) => void
  readonly onManage: () => void
}): ReactElement {
  const { book, contests } = props
  const [selected, setSelected] = useState('')
  // `undefined` opens the weakest group, `null` none.
  const [opened, setOpened] = useState<string | null | undefined>(undefined)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())

  const present = useMemo(() => new Set(contests.flatMap((contest) => contest.rows.map((row) => row.person))), [contests])
  const names = useMemo(() => new Map(book.people.map((person, index) => [person.id, props.hidden ? `学生 ${index + 1}` : person.name])), [book, props.hidden])
  const person = present.has(selected) ? selected : undefined
  const rows = useMemo(() => topicRows(book, contests, person), [book, contests, person])
  const levels = useMemo(() => levelRows(book, contests, person), [book, contests, person])
  const open = opened === undefined ? rows[0]?.name : opened ?? undefined
  const students = useMemo(() => (open === undefined || person !== undefined ? [] : studentRows(book, contests, open)), [book, contests, open, person])

  const head = (
    <DetailHead title="多场分析" note={contests.length === 0 ? '把自己办的多场比赛放在一起，找出薄弱点，决定下一场出什么题' : `${contests.length} 场比赛，${present.size} 人，${contests.reduce((sum, contest) => sum + contest.problems.length, 0)} 道题。没有参加的场次不计入`}>
      {contests.length === 0 ? null : (
        <>
          <select className="aho-select" aria-label="查看谁的成绩" value={person ?? ''} onChange={(event) => setSelected(event.target.value)}>
            <option value="">全体学生</option>
            {book.people.filter(({ id }) => present.has(id)).map(({ id }) => <option key={id} value={id}>{names.get(id)}</option>)}
          </select>
          <label className="aho-check"><input type="checkbox" checked={props.hidden} onChange={(event) => props.onHide(event.target.checked)} />隐藏姓名</label>
        </>
      )}
      <button type="button" className="aho-btn" onClick={props.onManage}>成绩与对照表</button>
    </DetailHead>
  )
  if (contests.length === 0) {
    return (
      <>
        {head}
        <section className="aho-section">
          <h3>{book.contests.length === 0 ? '还没有可以分析的成绩' : '没有选中比赛'}</h3>
          <p className="aho-text">{book.contests.length === 0
            ? '在「比赛方案」中选中一场结束的比赛，在「赛后分析」里勾选「同时保存每个人的成绩」再开始分析。以前分析过的比赛没有保存每个人的成绩，需要重新分析一次。'
            : '在左侧勾选要计入的比赛。'}</p>
        </section>
      </>
    )
  }

  const weak = rows.filter(isWeak)
  const chosen = weak.filter(({ name }) => !skipped.has(name))
  const bare = contests.flatMap((contest) => contest.problems).filter(({ topics }) => topics.length === 0).map(({ name }) => name)
  const untagged = bare.length
  // Those that were deleted or renamed cannot be tagged.
  const taggable = props.problems.filter((problem) => bare.includes(problem.name))
  const undecided = book.suggestions.filter(({ ids }) => ids.every((id) => present.has(id))).length
  const below = (group: TopicGroupRow): string => {
    const all = studentRows(book, contests, group.name)
    return `，${all.filter((row) => row.total.rate < WEAK).length} / ${all.length} 人低于 ${percent(WEAK)}`
  }
  const facts = (group: TopicGroupRow): string => [
    `平均 ${percent(group.total.rate)}${person === undefined ? below(group) : ''}。考过 ${group.problems} 道`,
    ...(group.total.difficulty === undefined ? [] : [`难度 ${rangeText(group.total.difficulty)}`]),
    ...(isUncertain(group) ? ['题少，仅供参考'] : []),
  ].join('，')

  return (
    <>
      {head}
      {undecided === 0 ? null : <div className="aho-banner is-warn"><span>有 {undecided} 组用户名可能是同一个学生，确认前按不同的人计算。请到「成绩与对照表」核对。</span></div>}
      <section className="aho-section">
        <div className="aho-section-head"><h3>各知识点的得分率</h3><Scale /></div>
        {rows.length === 0 ? <p className="aho-hint">这些比赛的题目都没有知识点。</p> : (
          <Heat contests={contests} label="各知识点的得分率">
            {rows.flatMap((group) => [
              <tr key={group.name}>
                <th scope="row">
                  <button type="button" aria-expanded={group.name === open} onClick={() => setOpened(group.name === open ? null : group.name)}>{group.name}</button>
                  <small>{group.problems} 道</small>
                </th>
                {group.cells.map((cell, index) => <HeatCell key={contests[index]!.id} cell={cell} detail />)}
                <HeatCell cell={group.total} weak={isWeak(group)} />
              </tr>,
              ...(group.name !== open ? [] : group.topics.map((topic) => (
                <tr key={`${group.name} ${topic.name}`} className="is-part">
                  <th scope="row">{topic.name}<small>{topic.problems} 道</small></th>
                  {topic.cells.map((cell, index) => <HeatCell key={contests[index]!.id} cell={cell} detail />)}
                  <HeatCell cell={topic.total} weak={isWeak(topic)} />
                </tr>
              ))),
            ])}
          </Heat>
        )}
        {untagged === 0 ? null : <p className="aho-hint aho-warn">有 {untagged} 道题没有知识点或已经找不到，没有计入上表。</p>}
        {taggable.length === 0 ? null : <div className="aho-row"><SendPrompt {...factsPrompt(taggable)} action={`让 agent 判断这 ${taggable.length} 道题的知识点`} /></div>}
      </section>
      <section className="aho-section">
        <h3>薄弱点</h3>
        {weak.length === 0 ? <p className="aho-hint">没有合计低于 {percent(WEAK)} 且考过 2 道以上的知识点。</p> : (
          <>
            <ol className="aho-rows aho-weak">
              {weak.map((group) => (
                <li key={group.name}>
                  <strong>{group.name}</strong>
                  <span className="aho-hint">{facts(group)}</span>
                  <label className="aho-check">
                    <input
                      type="checkbox"
                      checked={!skipped.has(group.name)}
                      onChange={() => setSkipped(new Set(skipped.has(group.name) ? [...skipped].filter((name) => name !== group.name) : [...skipped, group.name]))}
                    />
                    选入
                  </label>
                </li>
              ))}
            </ol>
            <div className="aho-row">
              <button
                type="button"
                className="aho-btn primary"
                disabled={props.disabled || chosen.length === 0}
                onClick={() => props.onPick({
                  groups: chosen.map(pickGroupFor),
                  note: `条件来自多场分析的薄弱点：${chosen.map((group) => `${group.name}（平均 ${percent(group.total.rate)}）`).join('、')}。最低难度比考过的低 1，可以直接修改。`,
                })}
              >
                按选中的薄弱点组卷
              </button>
              <span className="aho-hint">带着知识点与难度条件打开「新建比赛」，条件可以再改。</span>
            </div>
          </>
        )}
      </section>
      {students.length === 0 || open === undefined ? null : (
        <section className="aho-section">
          <div className="aho-section-head"><h3>{open}：每个学生</h3><Scale /></div>
          <Heat contests={contests} label={`${open}：每个学生的得分率`} last="相对全体的变化">
            {students.map((row) => (
              <tr key={row.person.id}>
                <th scope="row">{names.get(row.person.id)}</th>
                {row.cells.map((cell, index) => <HeatCell key={contests[index]!.id} cell={cell} />)}
                <HeatCell cell={row.total} weak={isWeak(row)} />
                <td>{row.change === null ? '场次不够' : row.change > 0 ? `+${row.change}` : row.change < 0 ? `−${-row.change}` : '0'}</td>
              </tr>
            ))}
          </Heat>
          <p className="aho-hint">变化是考过这类题的最后两场与全体平均的差，减去最初两场的差，单位为百分点，以减少各场题目难度不同的影响。至少要有 4 场考过，并且这几场都参加了。</p>
        </section>
      )}
      {levels.length === 0 ? null : (
        <section className="aho-section">
          <h3>各难度等级的得分率</h3>
          <Heat contests={contests} label="各难度等级的得分率">
            {levels.map((level) => (
              <tr key={level.name}>
                <th scope="row">{level.name}<small>{level.range}，{level.problems} 道</small></th>
                {level.cells.map((cell, index) => <HeatCell key={contests[index]!.id} cell={cell} />)}
                <HeatCell cell={level.total} />
              </tr>
            ))}
          </Heat>
        </section>
      )}
    </>
  )
}
