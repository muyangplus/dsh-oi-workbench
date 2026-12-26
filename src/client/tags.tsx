/**
 * Difficulty and knowledge points of problems: the tags in a list row, and the filter of the problem list.
 *
 * @module @muyangplus/algohone/client/tags
 */
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

import { GROUP_COLORS } from '../api/contract.js'
import type { DifficultyLevel, GroupColor, PresetDetail, WorkbenchState } from '../api/contract.js'
import { fittingTags, UNKNOWN_GROUP, UNLEVELED, UNRATED } from '../api/filter.js'
import type { GroupCount, IndexedProblem } from '../api/filter.js'
import { fetchPreset } from './api.js'

/** Width for the tags of a row in the narrowest list, beside the checkbox, in pixels. A longer line is cut off by the style. */
const ROW_WIDTH = 190

/** Class and style that give an element the color of a group; `undefined` is a tag that is in no group. */
export function groupColor(color: GroupColor | undefined): { readonly className: string; readonly style?: CSSProperties } {
  const hue = color === undefined ? null : GROUP_COLORS[color].hue
  return hue === null ? { className: 'aho-tag' } : { className: 'aho-tag is-colored', style: { '--aho-hue': hue } as CSSProperties }
}

/** Topics and groups of the preset in use. The last answer is kept, so that the colors are there at once on the next visit. */
let lastDetail: PresetDetail | null = null

export function useTopics(state: WorkbenchState): PresetDetail | null {
  const [detail, setDetail] = useState(lastDetail)
  const { current } = state.presets
  useEffect(() => {
    let active = true
    void fetchPreset(current).then((result) => {
      // Without an answer the tags stay readable, only without colors and aliases.
      if (!active || !result.ok) return
      lastDetail = result.value
      setDetail(result.value)
    })
    return () => { active = false }
  }, [current])
  return detail
}

/** Which third of the levels a level is in, from easy to hard; undefined when it is not a level. */
function toneOf(level: string, levels: readonly DifficultyLevel[]): number | undefined {
  const at = levels.findIndex((entry) => entry.name === level)
  return at < 0 ? undefined : levels.length === 1 ? 0 : Math.round((at / (levels.length - 1)) * 2)
}

export function levelClass(level: string, levels: readonly DifficultyLevel[]): string {
  const tone = toneOf(level, levels)
  return tone === undefined ? 'aho-tag is-level' : `aho-tag is-level is-tone-${tone}`
}

function levelText({ problem, level }: IndexedProblem): string {
  const { difficulty } = problem.badges
  if (level === UNRATED) return '难度未填'
  return level === UNLEVELED ? `难度 ${difficulty}` : `${level} ${difficulty}`
}

/** What {@link TagLine} shows; equal texts mean that a row does not have to be drawn again. */
export function tagLineKey(entry: IndexedProblem, levels: readonly DifficultyLevel[]): string {
  return JSON.stringify([levelText(entry), toneOf(entry.level, levels), entry.topics.map(({ name, group }) => [name, group?.name, group?.color])])
}

/** Difficulty and knowledge points in one line; those that do not fit are counted at the end. */
export function TagLine(props: { readonly entry: IndexedProblem; readonly levels: readonly DifficultyLevel[] }): ReactElement {
  const { entry, levels } = props
  const { topics } = entry
  const text = levelText(entry)
  const shown = topics.length === 0 ? 0 : Math.max(fittingTags([text, ...topics.map((topic) => topic.name)], ROW_WIDTH) - 1, 1)
  const rest = topics.slice(shown)
  return (
    <span className="aho-tags">
      <span className={levelClass(entry.level, levels)}>{text}</span>
      {topics.slice(0, shown).map(({ name, group }) => (
        <span key={name} {...groupColor(group?.color)} title={group === undefined ? name : `${group.name}：${name}`}>{name}</span>
      ))}
      {rest.length === 0 ? null : <span className="aho-tags-more" title={rest.map((topic) => topic.name).join('、')}>+{rest.length}</span>}
    </span>
  )
}

/** Chosen levels, groups and topics, by their keys. */
export interface TagChoice {
  readonly levels: ReadonlySet<string>
  readonly groups: ReadonlySet<string>
  readonly topics: ReadonlySet<string>
}

export const NO_CHOICE: TagChoice = { levels: new Set(), groups: new Set(), topics: new Set() }

export function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set)
  if (!next.delete(key)) next.add(key)
  return next
}

export function Choice(props: { readonly active: boolean; readonly look: { readonly className: string; readonly style?: CSSProperties }; readonly onToggle: () => void; readonly children: ReactNode }): ReactElement {
  const { className, style } = props.look
  return <button type="button" className={`${className} is-choice${props.active ? ' is-active' : ''}`} style={style} aria-pressed={props.active} onClick={props.onToggle}>{props.children}</button>
}

/** Levels to choose from, with how many entries each has. Entries outside the levels get choices of their own when there are any. */
export function LevelChoices(props: {
  readonly levels: readonly DifficultyLevel[]
  readonly counts: ReadonlyMap<string, number>
  readonly chosen: ReadonlySet<string>
  readonly onChange: (chosen: ReadonlySet<string>) => void
}): ReactElement {
  const { levels, counts, chosen } = props
  const offered = (key: string): boolean => counts.has(key) || chosen.has(key)
  const options = [
    ...levels.map(({ name, min, max }) => ({ key: name, label: `${name} ${min === max ? min : `${min}–${max}`}` })),
    ...(offered(UNLEVELED) ? [{ key: UNLEVELED, label: '未分级' }] : []),
    ...(offered(UNRATED) ? [{ key: UNRATED, label: '未填' }] : []),
  ]
  return (
    <div className="aho-tag-choices">
      {options.map(({ key, label }) => (
        <Choice key={key} active={chosen.has(key)} look={{ className: levelClass(key, levels) }} onToggle={() => props.onChange(toggled(chosen, key))}>
          {label}<small>{counts.get(key) ?? 0}</small>
        </Choice>
      ))}
    </div>
  )
}

/** Difficulty levels and knowledge points to choose from. The topics of a group appear once the group is chosen. */
export function TagFilter(props: {
  readonly index: readonly IndexedProblem[]
  readonly levels: readonly DifficultyLevel[]
  readonly counts: readonly GroupCount[]
  readonly choice: TagChoice
  readonly onChange: (choice: TagChoice) => void
}): ReactElement {
  const { index, levels, counts, choice, onChange } = props
  const found = new Map<string, number>()
  for (const { level } of index) found.set(level, (found.get(level) ?? 0) + 1)
  const toggleGroup = ({ key, topics }: GroupCount): void => {
    // Its topics are no longer shown, so they must not stay chosen.
    const own = new Set(topics.map((topic) => topic.name))
    onChange({ ...choice, groups: toggled(choice.groups, key), topics: new Set([...choice.topics].filter((name) => !own.has(name))) })
  }
  return (
    <div className="aho-tag-filter" role="group" aria-label="按难度和知识点筛选">
      <h4>难度</h4>
      <LevelChoices levels={levels} counts={found} chosen={choice.levels} onChange={(chosen) => onChange({ ...choice, levels: chosen })} />
      <h4>知识点</h4>
      {counts.length === 0 ? <p className="aho-hint">题目都没有填写知识点</p> : (
        <div className="aho-tag-choices">
          {counts.map((entry) => (
            <Choice key={entry.key} active={choice.groups.has(entry.key)} look={groupColor(entry.group?.color)} onToggle={() => toggleGroup(entry)}>
              {entry.key === UNKNOWN_GROUP ? '未归类' : entry.key}<small>{entry.count}</small>
            </Choice>
          ))}
        </div>
      )}
      {counts.filter((entry) => choice.groups.has(entry.key)).map((entry) => (
        <div className="aho-tag-choices is-topics" key={entry.key} role="group" aria-label={`${entry.key === UNKNOWN_GROUP ? '未归类' : entry.key}中的知识点`}>
          {entry.topics.map(({ name, group, count }) => (
            <Choice key={name} active={choice.topics.has(name)} look={groupColor(group?.color)} onToggle={() => onChange({ ...choice, topics: toggled(choice.topics, name) })}>
              {name}<small>{count}</small>
            </Choice>
          ))}
        </div>
      ))}
      <div className="aho-tag-foot">
        <span className="aho-hint">{choice.groups.size === 0 ? '选一个大类，可以再选其中的知识点' : '满足任意一个知识点即可'}</span>
        <button type="button" className="aho-btn ghost small" disabled={choice.levels.size + choice.groups.size === 0} onClick={() => onChange(NO_CHOICE)}>清除</button>
      </div>
    </div>
  )
}
