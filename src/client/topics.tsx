/**
 * Knowledge points and difficulty levels of one preset.
 *
 * @module @muyangplus/algohone/client/topics
 */
import { Fragment, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { DifficultyLevel, PresetDetail, ProblemEntry, Topic, TopicView } from '../api/contract.js'
import { findTopics, levelOf, UNLEVELED } from '../api/filter.js'
import type { TopicQuery, TopicStatus } from '../api/filter.js'
import { foldTopic, MAX_DIFFICULTY, topicResolver } from '../api/pick.js'
import { GroupsSection } from './groups.js'
import { BackIcon, PlusIcon } from './icons.js'
import { DetailHead, useTicks } from './layout.js'
import { PAGE_SIZES, Pager } from './pager.js'
import type { RunAction } from './shared.js'
import { Choice, groupColor, levelClass, LevelChoices, toggled } from './tags.js'

/** The topic being edited, or the start of a new one. */
type Editing = { readonly topic: Topic } | { readonly name: string }

interface ViewProps {
  readonly preset: PresetDetail
  readonly problems: readonly ProblemEntry[]
  readonly disabled: boolean
  readonly run: RunAction
}

const splitNames = (text: string): string[] => text.split(/[,，、\n]/).map((name) => name.trim()).filter((name) => name !== '')

const STATUS_LABELS: Readonly<Record<TopicStatus, string>> = { all: '全部状态', included: '新题可用', excluded: '已停用', custom: '自己添加的' }
/** Value for several groups in the field that offers one; no group can have a blank name. */
const MANY = ' '
const NO_QUERY: TopicQuery = { text: '', levels: new Set(), groups: new Set(), status: 'all', sort: undefined }

export function KnowledgeView(props: ViewProps & { readonly view: TopicView; readonly onBack: () => void }): ReactElement {
  const { preset, problems, disabled, run } = props
  const { topics, levels, groups, builtin } = preset
  const [query, setQuery] = useState(NO_QUERY)
  const [page, setPage] = useState(0)
  const [size, setSize] = useState<number>(PAGE_SIZES[0])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [managing, setManaging] = useState<'levels' | 'groups' | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const ticks = useTicks()

  const { byTopic, used, unknown } = useMemo(() => {
    const resolve = topicResolver(topics)
    const names = new Set(topics.map((topic) => topic.name))
    const found = new Map<string, ProblemEntry[]>()
    for (const problem of problems) for (const name of new Set(problem.badges.tags.map(resolve))) found.set(name, [...found.get(name) ?? [], problem])
    return { byTopic: found, used: new Map([...found].map(([name, list]) => [name, list.length])), unknown: [...found.keys()].filter((name) => !names.has(name)) }
  }, [topics, problems])

  // Renaming or deleting a group or a level must not leave the list narrowed to something that is gone.
  const chosen = useMemo(() => new Set([...query.groups].filter((name) => groups.some((group) => group.name === name))), [query.groups, groups])
  const wantedLevels = useMemo(() => new Set([...query.levels].filter((name) => name === UNLEVELED || levels.some((level) => level.name === name))), [query.levels, levels])
  const result = useMemo(() => findTopics(topics, levels, groups, used, { ...query, groups: chosen, levels: wantedLevels }), [topics, levels, groups, used, query, chosen, wantedLevels])
  const listed = result.topics.map((topic) => topic.id)
  const current = Math.min(page, Math.max(0, Math.ceil(listed.length / size) - 1))
  const rows = result.topics.slice(current * size, (current + 1) * size)
  const ticked = rows.filter((topic) => ticks.picked.has(topic.id)).length
  const picked = topics.filter((topic) => ticks.picked.has(topic.id))
  const inGroups = [...result.byGroup.values()].reduce((sum, count) => sum + count, 0)
  const narrowed = query.text.trim() !== '' || wantedLevels.size > 0 || chosen.size > 0 || query.status !== 'all'

  const change = (part: Partial<TopicQuery>): void => { setQuery({ ...query, ...part }); setPage(0) }
  const turn = (to: number): void => { setPage(to); top.current?.scrollIntoView({ block: 'nearest' }) }
  const tickPage = (): void => {
    const own = new Set(rows.map((topic) => topic.id))
    const others = [...ticks.picked].filter((id) => !own.has(id))
    ticks.set(ticked === rows.length ? others : [...others, ...own])
  }
  const manage = (what: 'levels' | 'groups'): void => setManaging(managing === what ? null : what)
  const pick = (names: readonly string[]): void => change({ groups: new Set(names) })
  const side = props.view === 'side'
  // With one group every row would say the same.
  const grouped = chosen.size !== 1
  const groupTools = (
    <>
      <button type="button" className="aho-btn small" aria-expanded={managing === 'groups'} onClick={() => manage('groups')}>{managing === 'groups' ? '收起大类管理' : '管理大类'}</button>
      <button type="button" className="aho-btn ghost small" disabled={disabled} title="换一种样子，下次打开时保持" onClick={() => void run('knowledge-view', '保存大类的位置', { kind: 'knowledge-view', view: side ? 'top' : 'side' })}>{side ? '大类放到上方' : '大类放到左侧'}</button>
    </>
  )
  const form = (topic: Topic | undefined, name: string): ReactElement => (
    <TopicForm
      key={topic?.id ?? name}
      {...props}
      topic={topic}
      initialName={name}
      related={topic === undefined ? [] : byTopic.get(topic.name) ?? []}
      onClose={() => setEditing(null)}
      // A new topic may be on any page, so it is searched for.
      onSaved={(saved) => { if (topic === undefined) { setQuery({ ...NO_QUERY, text: saved }); setPage(0) } }}
    />
  )
  const sortHead = (by: 'difficulty' | 'count', label: string, first: boolean): ReactElement => {
    const active = query.sort?.by === by ? query.sort : undefined
    const next = active === undefined ? { by, descending: first } : active.descending === first ? { by, descending: !first } : undefined
    return (
      <th scope="col" className={`is-${by}`} aria-sort={active === undefined ? 'none' : active.descending ? 'descending' : 'ascending'}>
        <button type="button" className={active === undefined ? undefined : 'is-active'} title={next === undefined ? '恢复默认顺序' : `按${label}从${next.descending ? '大到小' : '小到大'}排列`} onClick={() => change({ sort: next })}>
          {label}<span aria-hidden="true">{active === undefined ? '↕' : active.descending ? '↓' : '↑'}</span>
        </button>
      </th>
    )
  }

  return (
    <>
      <DetailHead title={`${preset.name}的知识点与难度`} note={builtin ? '名称、别名与大类由所有预设共用，可以修改。难度、收录范围与等级要先复制一份预设再改。' : '名称、别名与大类由所有预设共用，难度、收录范围与等级只属于这套预设。'}>
        <button type="button" className="aho-btn" onClick={props.onBack}><BackIcon size={13} />返回预设</button>
        <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => setEditing({ name: '' })}><PlusIcon size={13} />添加知识点</button>
      </DetailHead>
      {managing === 'levels' ? (
        <section className="aho-section">
          <h3>难度等级</h3>
          <p className="aho-hint">等级只是给 0–{MAX_DIFFICULTY} 的区间起名，题目保存的始终是数字。调整后，按等级组卷立即使用新的范围。</p>
          <LevelsForm preset={preset} disabled={disabled} run={run} onClose={() => setManaging(null)} />
        </section>
      ) : null}
      {managing === 'groups' ? <GroupsSection preset={preset} disabled={disabled} run={run} /> : null}
      {editing !== null && 'name' in editing ? form(undefined, editing.name) : null}
      {unknown.length === 0 ? null : (
        <section className="aho-section">
          <h3>题目中有、列表里没有的标签</h3>
          <div className="aho-row">
            {unknown.map((name) => <button type="button" className="aho-btn small" key={name} title="添加为知识点" onClick={() => setEditing({ name })}><PlusIcon size={11} />{name}</button>)}
          </div>
        </section>
      )}
      <section className="aho-section aho-topics">
        <div className={`aho-topics-split${side ? '' : ' is-top'}`} ref={top}>
          {!side ? null : (
            <div className="aho-topics-rail" role="group" aria-label="按大类筛选">
              <button type="button" aria-pressed={chosen.size === 0} onClick={() => pick([])}>全部<small>{inGroups}</small></button>
              {groups.map(({ id, name, color }) => (
                <button type="button" key={id} aria-pressed={chosen.has(name)} title={name} onClick={() => pick([name])}>
                  <i {...groupColor(color)} /><span>{name}</span><small>{result.byGroup.get(name) ?? 0}</small>
                </button>
              ))}
              <div>{groupTools}</div>
            </div>
          )}
          <div className="aho-topics-main">
            <div className="aho-search-row">
              <input className="aho-input" type="search" aria-label="查找知识点" placeholder="按名称、别名或大类查找" value={query.text} onChange={(event) => change({ text: event.target.value })} />
              {!side ? null : (
                <select className="aho-select aho-topics-narrow" aria-label="大类" value={chosen.size > 1 ? MANY : [...chosen][0] ?? ''} onChange={(event) => pick(event.target.value === '' ? [] : [event.target.value])}>
                  <option value="">全部大类</option>
                  {chosen.size > 1 ? <option value={MANY} disabled>已选 {chosen.size} 个大类</option> : null}
                  {groups.map(({ id, name }) => <option key={id} value={name}>{name}（{result.byGroup.get(name) ?? 0}）</option>)}
                </select>
              )}
              <select className="aho-select" aria-label="状态" value={query.status} onChange={(event) => change({ status: event.target.value as TopicStatus })}>
                {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <div className="aho-topics-levels">
              <LevelChoices levels={levels} counts={result.byLevel} chosen={wantedLevels} onChange={(chosen) => change({ levels: chosen })} />
              {builtin ? null : <button type="button" className="aho-btn small" aria-expanded={managing === 'levels'} onClick={() => manage('levels')}>{managing === 'levels' ? '收起等级' : '调整等级'}</button>}
              {side ? <div className="aho-topics-tools aho-topics-narrow">{groupTools}</div> : null}
            </div>
            {side ? null : (
              <div className="aho-topics-tags" role="group" aria-label="按大类筛选">
                <div className="aho-tag-choices">
                  {groups.map(({ id, name, color }) => (
                    <Choice key={id} active={chosen.has(name)} look={groupColor(color)} onToggle={() => pick([...toggled(chosen, name)])}>{name}<small>{result.byGroup.get(name) ?? 0}</small></Choice>
                  ))}
                </div>
                <div className="aho-topics-tools">{groupTools}</div>
              </div>
            )}
            {rows.length === 0 ? (
              <div className="aho-row">
                <span className="aho-hint">没有符合条件的知识点。</span>
                {narrowed ? <button type="button" className="aho-btn small" onClick={() => change({ ...NO_QUERY, sort: query.sort })}>清除筛选</button> : null}
              </div>
            ) : (
              <>
                <table className="aho-topics-table">
                  <thead>
                    <tr>
                      <th className="is-tick"><input type="checkbox" aria-label="选择本页全部知识点" checked={ticked === rows.length} ref={(box) => { if (box !== null) box.indeterminate = ticked > 0 && ticked < rows.length }} onChange={tickPage} /></th>
                      <th scope="col">名称</th>
                      <th scope="col" className="is-alias">别名</th>
                      {grouped ? <th scope="col" className="is-group">大类</th> : null}
                      {sortHead('difficulty', '难度', false)}
                      {sortHead('count', '题数', true)}
                      <th className="is-edit"><span className="aho-sr">操作</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((topic) => {
                      const open = editing !== null && 'topic' in editing && editing.topic.id === topic.id
                      const level = levelOf(topic.difficulty, levels)
                      const aliases = topic.aliases.join('、')
                      return (
                        <Fragment key={topic.id}>
                          <tr className={`${open ? 'is-open' : ''}${topic.included ? '' : ' is-off'}`}>
                            <td><input type="checkbox" aria-label={`选择 ${topic.name}`} checked={ticks.picked.has(topic.id)} onChange={(event) => ticks.toggle(topic.id, (event.nativeEvent as MouseEvent).shiftKey ? listed : undefined)} /></td>
                            <td title={aliases === '' ? topic.name : `${topic.name}（${aliases}）`}><strong>{topic.name}</strong>{topic.included ? null : <small>已停用</small>}</td>
                            <td className="is-alias" title={aliases}>{aliases}</td>
                            {grouped ? <td className="is-group"><span {...groupColor(groups.find((entry) => entry.name === topic.group)?.color)} title={topic.group}>{topic.group}</span></td> : null}
                            <td><span className={levelClass(level, levels)}>{level === UNLEVELED ? '未分级' : level} {topic.difficulty}</span></td>
                            <td className="is-count">{used.get(topic.name) ?? ''}</td>
                            <td><button type="button" className="aho-btn small" aria-label={`编辑${topic.name}`} aria-expanded={open} onClick={() => setEditing(open ? null : { topic })}>{open ? '收起' : '编辑'}</button></td>
                          </tr>
                          {open ? <tr className="is-form"><td colSpan={grouped ? 7 : 6}>{form(topic, topic.name)}</td></tr> : null}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
                <Pager page={current} size={size} total={listed.length} onPage={turn} onSize={(next) => { setSize(next); turn(Math.floor((current * size) / next)) }} />
              </>
            )}
          </div>
        </div>
      </section>
      {picked.length === 0 ? null : <TopicBar key={picked.map((topic) => topic.id).join()} {...props} picked={picked} hidden={picked.length - ticked} byTopic={byTopic} onClear={() => ticks.set([])} />}
    </>
  )
}

/** Operations on the ticked topics. Merging says which problems it retags before it does. */
function TopicBar(props: ViewProps & { readonly picked: readonly Topic[]; /** How many of them are not on the page. */ readonly hidden: number; readonly byTopic: ReadonlyMap<string, readonly ProblemEntry[]>; readonly onClear: () => void }): ReactElement {
  const { preset, picked, disabled, run } = props
  const [into, setInto] = useState<string | null>(null)
  const target = picked.find((topic) => topic.id === into)
  const from = picked.filter((topic) => topic.id !== into)
  const related = [...new Set(from.flatMap((topic) => props.byTopic.get(topic.name) ?? []))]
  const include = (included: boolean): void => {
    void run('topics-include', `${included ? '启用' : '停用'} ${picked.length} 个知识点`, { kind: 'topics-include', preset: preset.id, topics: picked.map((topic) => topic.id), included }).then((ok) => { if (ok) props.onClear() })
  }
  const merge = (): void => {
    void run('topic-merge', `并入 ${target!.name}`, { kind: 'topic-merge', from: from.map((topic) => topic.id), into: target!.id, retag: related.map((problem) => problem.path) }).then((ok) => { if (ok) props.onClear() })
  }
  return (
    <div className="aho-dock is-inline" role="region" aria-label="批量操作知识点">
      {target === undefined ? null : (
        <div className="aho-dock-window">
          <h3>合并知识点</h3>
          <label className="aho-field">
            <span>保留</span>
            <select className="aho-select" value={target.id} onChange={(event) => setInto(event.target.value)}>
              {picked.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
            </select>
          </label>
          <p className="aho-hint">{from.map((topic) => topic.name).join('、')} 会成为“{target.name}”的别名，对所有预设生效。{related.length === 0 ? '没有题目在用它们。' : `${related.length} 道题的标签会改为“${target.name}”：${related.map((problem) => problem.name).join('、')}`}</p>
          <div className="aho-row">
            <button type="button" className="aho-btn danger is-confirm" disabled={disabled} onClick={merge}>确认合并 {from.length} 个</button>
            <button type="button" className="aho-btn" onClick={() => setInto(null)}>取消</button>
          </div>
        </div>
      )}
      <div className="aho-dock-bar">
        <strong>已选 {picked.length} 个知识点{props.hidden === 0 ? '' : `，${props.hidden} 个不在本页`}</strong>
        <button type="button" className="aho-btn" disabled={disabled || preset.builtin || picked.every((topic) => topic.included)} title={preset.builtin ? '内置预设不能改，请先复制一份' : undefined} onClick={() => include(true)}>启用</button>
        <button type="button" className="aho-btn" disabled={disabled || preset.builtin || picked.every((topic) => !topic.included)} title={preset.builtin ? '内置预设不能改，请先复制一份' : undefined} onClick={() => include(false)}>停用</button>
        <button type="button" className="aho-btn" disabled={disabled || picked.length < 2} onClick={() => setInto(target === undefined ? picked[0]!.id : null)}>合并</button>
        <button type="button" className="aho-btn ghost" onClick={props.onClear}>清除</button>
      </div>
    </div>
  )
}

function LevelsForm(props: Pick<ViewProps, 'preset' | 'disabled' | 'run'> & { readonly onClose: () => void }): ReactElement {
  const [rows, setRows] = useState(props.preset.levels.map((level, key) => ({ key, name: level.name, min: String(level.min), max: String(level.max) })))
  const change = (key: number, value: Partial<typeof rows[number]>): void => setRows(rows.map((row) => (row.key === key ? { ...row, ...value } : row)))
  const save = async (levels: readonly DifficultyLevel[] | null): Promise<void> => {
    if (await props.run('preset-save:levels', levels === null ? '恢复难度等级' : '保存难度等级', { kind: 'preset-save', id: props.preset.id, item: 'levels', value: levels })) props.onClose()
  }
  const valid = rows.length > 0 && rows.every((row) => row.name.trim() !== '' && row.min.trim() !== '' && row.max.trim() !== '')
  return (
    <div className="aho-pick-groups">
      {rows.map((row) => (
        <div className="aho-fields" key={row.key}>
          <label className="aho-field is-short"><span>名称</span><input className="aho-input" value={row.name} onChange={(event) => change(row.key, { name: event.target.value })} /></label>
          <label className="aho-field is-count"><span>最低</span><input className="aho-input" inputMode="decimal" value={row.min} onChange={(event) => change(row.key, { min: event.target.value })} /></label>
          <label className="aho-field is-count"><span>最高</span><input className="aho-input" inputMode="decimal" value={row.max} onChange={(event) => change(row.key, { max: event.target.value })} /></label>
          <button type="button" className="aho-btn ghost" onClick={() => setRows(rows.filter((other) => other.key !== row.key))}>删除</button>
        </div>
      ))}
      <div className="aho-row">
        <button type="button" className="aho-btn primary" disabled={props.disabled || !valid} onClick={() => void save(rows.map((row) => ({ name: row.name, min: Number(row.min), max: Number(row.max) })))}>保存等级</button>
        <button type="button" className="aho-btn" disabled={rows.length > MAX_DIFFICULTY} onClick={() => setRows([...rows, { key: Math.max(-1, ...rows.map((row) => row.key)) + 1, name: '', min: '', max: '' }])}><PlusIcon size={13} />加一级</button>
        <button type="button" className="aho-btn" onClick={() => void save(null)} disabled={props.disabled}>恢复默认</button>
      </div>
    </div>
  )
}

/** Adds, changes, merges or removes one topic. Tags of problems change only where the user ticks them. */
function TopicForm(props: ViewProps & {
  readonly topic: Topic | undefined
  readonly initialName: string
  readonly related: readonly ProblemEntry[]
  readonly onClose: () => void
  /** The name it was saved with. */
  readonly onSaved: (name: string) => void
}): ReactElement {
  const { preset, topic, related, disabled, run } = props
  const [name, setName] = useState(props.initialName)
  const [aliases, setAliases] = useState((topic?.aliases ?? []).join('、'))
  const [difficulty, setDifficulty] = useState(topic === undefined ? '' : String(topic.difficulty))
  const [group, setGroup] = useState(preset.groups.find((entry) => entry.name === (topic?.group ?? '自己添加'))?.id ?? preset.groups.find((entry) => entry.fallback)!.id)
  const [included, setIncluded] = useState(topic?.included ?? true)
  const [target, setTarget] = useState('')
  const [ticks, setTicks] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [confirming, setConfirming] = useState(false)

  const into = topic === undefined || target.trim() === '' ? undefined
    : preset.topics.find((other) => other.id !== topic.id && [other.name, ...other.aliases].some((text) => foldTopic(text) === foldTopic(target)))
  const finalName = into?.name ?? name.trim()
  // Every spelling that belongs to the topic, except the name it will have.
  const spellings = new Set(topic === undefined ? [] : [topic.name, ...topic.aliases, ...splitNames(aliases)].map(foldTopic))
  const outdated = related.filter((problem) => problem.badges.tags.some((tag) => spellings.has(foldTopic(tag)) && tag !== finalName))
  const renaming = topic !== undefined && finalName !== '' && finalName !== topic.name
  // Only a new name suggests changing the problems; nothing happens to them without the button that says so.
  const isTicked = (problem: ProblemEntry): boolean => ticks.get(problem.path) ?? renaming
  const retag = outdated.filter(isTicked).map((problem) => problem.path)
  const suffix = retag.length === 0 ? '' : `并改 ${retag.length} 道题的标签`
  const value = Number(difficulty)
  const valid = name.trim() !== '' && difficulty.trim() !== '' && value >= 0 && value <= MAX_DIFFICULTY

  const save = async (): Promise<void> => {
    const done = into !== undefined
      ? await run('topic-merge', `把 ${topic!.name} 并入 ${into.name}`, { kind: 'topic-merge', from: [topic!.id], into: into.id, retag })
      : await run('topic-save', `保存知识点 ${name}`, {
        kind: 'topic-save', preset: preset.id, ...(topic === undefined ? {} : { topic: topic.id }), name, aliases: splitNames(aliases), difficulty: value, included, group, retag,
      })
    if (!done) return
    props.onClose()
    props.onSaved(finalName)
  }

  return (
    <form className={topic === undefined ? 'aho-section aho-preset-editor' : 'aho-preset-editor'} onSubmit={(event) => { event.preventDefault(); void save() }}>
      {topic === undefined ? <h3>添加知识点</h3> : null}
      <div className="aho-fields">
        <label className="aho-field"><span>名称</span><input className="aho-input" value={name} maxLength={40} disabled={disabled || into !== undefined} onChange={(event) => setName(event.target.value)} /></label>
        <label className="aho-field"><span>别名，用逗号分开</span><input className="aho-input" value={aliases} disabled={disabled || into !== undefined} onChange={(event) => setAliases(event.target.value)} /></label>
        <label className="aho-field is-count">
          <span>难度</span>
          <input className="aho-input" inputMode="decimal" value={difficulty} placeholder={`0–${MAX_DIFFICULTY}`} disabled={disabled || into !== undefined || (preset.builtin && topic !== undefined)} onChange={(event) => setDifficulty(event.target.value)} />
        </label>
        <label className="aho-field is-short">
          <span>大类</span>
          <select className="aho-select" value={group} disabled={disabled || into !== undefined} onChange={(event) => setGroup(event.target.value)}>
            {preset.groups.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        {topic === undefined ? null : (
          <label className="aho-field">
            <span>并入另一个知识点</span>
            <input className="aho-input" list="aho-topic-names" value={target} disabled={disabled} placeholder="不合并" onChange={(event) => setTarget(event.target.value)} />
            <datalist id="aho-topic-names">{preset.topics.filter((other) => other.id !== topic.id).map((other) => <option key={other.id} value={other.name} />)}</datalist>
          </label>
        )}
      </div>
      {topic === undefined || preset.builtin ? null : (
        <label className="aho-check"><input type="checkbox" checked={included} disabled={disabled || into !== undefined} onChange={(event) => setIncluded(event.target.checked)} />新题可以使用。停用后旧题的标签不变，仍能按它组卷。</label>
      )}
      {target.trim() !== '' && into === undefined ? <span className="aho-form-error">没有名为“{target.trim()}”的知识点</span> : null}
      {renaming ? <span className="aho-hint">“{topic.name}”会成为“{finalName}”的别名，组卷时两种写法都能选到。</span> : null}
      {related.length === 0 ? null : (
        <div className="aho-field">
          <span>使用它的 {related.length} 道题，它们自己的难度不会改变</span>
          <div className="aho-picker">
            {related.map((problem) => {
              const old = outdated.includes(problem)
              const text = `难度 ${problem.badges.difficulty ?? '未填'}，标签 ${problem.badges.tags.join('、')}${old && problem.publications.length > 0 ? '，已发布，改标签后会提示更新 OJ' : ''}`
              return (
                <label className="aho-pick" key={problem.path}>
                  {old ? <input type="checkbox" checked={isTicked(problem)} disabled={disabled} onChange={(event) => setTicks(new Map(ticks).set(problem.path, event.target.checked))} /> : null}
                  <span>{problem.name}</span>
                  <span className="aho-hint">{text}</span>
                </label>
              )
            })}
          </div>
          {outdated.length === 0 ? null : <span className="aho-hint">勾选的题会把标签改为“{finalName}”。</span>}
        </div>
      )}
      <div className="aho-row">
        <button type="submit" className="aho-btn primary" disabled={disabled || !valid || (target.trim() !== '' && into === undefined)}>{into === undefined ? '保存' : '合并'}{suffix}</button>
        <button type="button" className="aho-btn" onClick={props.onClose}>取消</button>
        {topic?.custom !== true ? null : (
          <button
            type="button"
            className={confirming ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
            disabled={disabled}
            onBlur={() => setConfirming(false)}
            onClick={() => { if (confirming) void run('topic-delete', `删除知识点 ${topic.name}`, { kind: 'topic-delete', topic: topic.id }).then((ok) => { if (ok) props.onClose() }); setConfirming(!confirming) }}
          >
            {confirming ? '确认从所有预设删除？' : '删除'}
          </button>
        )}
      </div>
    </form>
  )
}
