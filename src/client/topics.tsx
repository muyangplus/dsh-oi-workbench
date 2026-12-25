/**
 * Knowledge points and difficulty levels of one preset.
 *
 * @module @muyangplus/algohone/client/topics
 */
import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'

import type { DifficultyLevel, PresetDetail, ProblemEntry, Topic } from '../api/contract.js'
import { foldTopic, MAX_DIFFICULTY, topicResolver } from '../api/pick.js'
import { GroupsSection } from './groups.js'
import { BackIcon, PlusIcon } from './icons.js'
import { DetailHead, useTicks } from './layout.js'
import type { RunAction } from './shared.js'
import { groupColor } from './tags.js'

/** The topic being edited, or the start of a new one. */
type Editing = { readonly topic: Topic } | { readonly name: string }

interface ViewProps {
  readonly preset: PresetDetail
  readonly problems: readonly ProblemEntry[]
  readonly disabled: boolean
  readonly run: RunAction
}

function levelName(levels: readonly DifficultyLevel[], difficulty: number): string {
  return levels.find((level) => difficulty >= level.min && difficulty <= level.max)?.name ?? '未分级'
}

const splitNames = (text: string): string[] => text.split(/[,，、\n]/).map((name) => name.trim()).filter((name) => name !== '')

export function KnowledgeView(props: ViewProps & { readonly onBack: () => void }): ReactElement {
  const { preset, problems, disabled, run } = props
  const { topics, levels, builtin } = preset
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<Editing | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const ticks = useTicks()

  const { byTopic, unknown } = useMemo(() => {
    const resolve = topicResolver(topics)
    const names = new Set(topics.map((topic) => topic.name))
    const found = new Map<string, ProblemEntry[]>()
    for (const problem of problems) for (const name of new Set(problem.badges.tags.map(resolve))) found.set(name, [...found.get(name) ?? [], problem])
    return { byTopic: found, unknown: [...found.keys()].filter((name) => !names.has(name)) }
  }, [topics, problems])

  const wanted = foldTopic(filter)
  const visible = topics.filter((topic) => wanted === '' || [topic.name, ...topic.aliases, topic.group, levelName(levels, topic.difficulty)].some((text) => foldTopic(text).includes(wanted)))
  const groups = preset.groups.filter((group) => visible.some((topic) => topic.group === group.name))
  const listed = groups.flatMap((group) => visible.filter((topic) => topic.group === group.name).map((topic) => topic.id))
  const picked = topics.filter((topic) => ticks.picked.has(topic.id))
  const form = (topic: Topic | undefined, name: string): ReactElement => (
    <TopicForm key={topic?.id ?? name} {...props} topic={topic} initialName={name} related={topic === undefined ? [] : byTopic.get(topic.name) ?? []} onClose={() => setEditing(null)} />
  )

  return (
    <>
      <DetailHead title={`${preset.name}的知识点与难度`} note={builtin ? '名称、别名与大类由所有预设共用，可以修改。难度、收录范围与等级要先复制一份预设再改。' : '名称、别名与大类由所有预设共用，难度、收录范围与等级只属于这套预设。'}>
        <button type="button" className="aho-btn" onClick={props.onBack}><BackIcon size={13} />返回预设</button>
        <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => setEditing({ name: '' })}><PlusIcon size={13} />添加知识点</button>
      </DetailHead>
      <section className="aho-section">
        <h3>难度等级</h3>
        <div className="aho-row">
          {levels.map((level) => <span className="aho-level" key={level.name}>{level.name}<span>{level.min === level.max ? level.min : `${level.min}–${level.max}`}</span></span>)}
          {builtin ? null : <button type="button" className="aho-btn small" onClick={() => setAdjusting(!adjusting)}>{adjusting ? '收起' : '调整'}</button>}
        </div>
        <p className="aho-hint">等级只是给 0–{MAX_DIFFICULTY} 的区间起名，题目保存的始终是数字。调整后，按等级组卷立即使用新的范围。</p>
        {adjusting ? <LevelsForm preset={preset} disabled={disabled} run={run} onClose={() => setAdjusting(false)} /> : null}
      </section>
      <GroupsSection preset={preset} disabled={disabled} run={run} />
      {editing !== null && 'name' in editing ? form(undefined, editing.name) : null}
      {unknown.length === 0 ? null : (
        <section className="aho-section">
          <h3>题目中有、列表里没有的标签</h3>
          <div className="aho-row">
            {unknown.map((name) => <button type="button" className="aho-btn small" key={name} title="添加为知识点" onClick={() => setEditing({ name })}><PlusIcon size={11} />{name}</button>)}
          </div>
        </section>
      )}
      <section className="aho-section">
        <input className="aho-input" type="search" aria-label="查找知识点" placeholder="按名称、别名、分类或等级查找" value={filter} onChange={(event) => setFilter(event.target.value)} />
        {visible.length === 0 ? <p className="aho-hint">没有找到，可以添加一个。</p> : null}
        {groups.map((group) => (
          <div key={group.id}>
            <h4 className="aho-topic-group"><span {...groupColor(group.color)}>{group.name}</span></h4>
            <ul className="aho-rows aho-topic-ticks">
              {visible.filter((topic) => topic.group === group.name).map((topic) => {
                const open = editing !== null && 'topic' in editing && editing.topic.id === topic.id
                const count = byTopic.get(topic.name)?.length ?? 0
                return (
                  <li key={topic.id} className={`aho-preset-item${open ? ' is-open' : ''}${topic.included ? '' : ' is-off'}`}>
                    <input type="checkbox" aria-label={`选择 ${topic.name}`} checked={ticks.picked.has(topic.id)} onChange={(event) => ticks.toggle(topic.id, (event.nativeEvent as MouseEvent).shiftKey ? listed : undefined)} />
                    <strong title={topic.name}>{topic.name}</strong>
                    <span className="aho-hint" title={topic.aliases.join('、')}>{topic.aliases.length === 0 ? '' : `别名：${topic.aliases.join('、')}`}</span>
                    <span className="aho-preset-state">{topic.included ? '' : '已停用，'}{count === 0 ? '' : `${count} 道题，`}{levelName(levels, topic.difficulty)} {topic.difficulty}</span>
                    <button type="button" className="aho-btn small" aria-label={`编辑${topic.name}`} aria-expanded={open} onClick={() => setEditing(open ? null : { topic })}>{open ? '收起' : '编辑'}</button>
                    {open ? form(topic, topic.name) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>
      {picked.length === 0 ? null : <TopicBar key={picked.map((topic) => topic.id).join()} {...props} picked={picked} byTopic={byTopic} onClear={() => ticks.set([])} />}
    </>
  )
}

/** Operations on the ticked topics. Merging says which problems it retags before it does. */
function TopicBar(props: ViewProps & { readonly picked: readonly Topic[]; readonly byTopic: ReadonlyMap<string, readonly ProblemEntry[]>; readonly onClear: () => void }): ReactElement {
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
        <strong>已选 {picked.length} 个知识点</strong>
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
    if (done) props.onClose()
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
