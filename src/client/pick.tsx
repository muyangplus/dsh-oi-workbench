/**
 * Picks the problems of a contest by conditions, inside the form of a contest plan.
 *
 * @module @muyangplus/algohone/client/pick
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import type { DifficultyLevel, PickGroup, ProblemEntry } from '../api/contract.js'
import { MAX_DIFFICULTY, shortageText } from '../api/pick.js'
import { PlusIcon, RefreshIcon, TrashIcon } from './icons.js'
import type { RunAction } from './shared.js'

/** One group as typed. */
interface GroupDraft {
  readonly key: number
  readonly count: string
  readonly min: string
  readonly max: string
  readonly tags: string
}

/** Difficulty, knowledge points and earlier contests of a problem, for lists. */
export function problemFacts(problem: ProblemEntry | undefined, used: readonly string[] = []): string {
  if (problem === undefined) return '找不到这道题'
  const { difficulty, tags = [] } = problem.badges
  return [
    difficulty === undefined ? '难度未填' : `难度 ${difficulty}`,
    ...(tags.length === 0 ? [] : [tags.join('、')]),
    ...(used.length === 0 ? [] : [`用过：${used.join('、')}`]),
  ].join('，')
}

/** Conditions of one group, or what is wrong with them. */
function parseDraft(draft: GroupDraft): PickGroup | string {
  const count = Number(draft.count.trim())
  if (!Number.isInteger(count) || count < 1 || count > 100) return '题数需为 1–100 之间的整数'
  const [min, max] = [draft.min, draft.max].map((text) => (text.trim() === '' ? undefined : Number(text.trim())))
  if ([min, max].some((value) => value !== undefined && !(value >= 0 && value <= MAX_DIFFICULTY))) return `难度需为 0–${MAX_DIFFICULTY} 之间的数`
  if (min !== undefined && max !== undefined && min > max) return '最低难度不能高于最高难度'
  const tags = draft.tags.split(/[,，、]/).map((tag) => tag.trim()).filter((tag) => tag !== '')
  return { count, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), tags }
}

/** Conditions to start from, and where they come from. */
export interface PickStart {
  readonly groups: readonly PickGroup[]
  readonly note: string
}

function toDraft({ count, min, max, tags = [] }: PickGroup, key: number): GroupDraft {
  return { key, count: String(count), min: min === undefined ? '' : String(min), max: max === undefined ? '' : String(max), tags: tags.join('、') }
}

/** Groups of conditions and the button that picks; `onPick` receives the problems in contest order. */
export function PickForm(props: {
  readonly problems: readonly ProblemEntry[]
  /** Plan being edited, whose own problems do not count as used. */
  readonly contestId: string | undefined
  /** Difficulty levels of the preset, offered as shortcuts for a range. */
  readonly levels: readonly DifficultyLevel[]
  readonly disabled: boolean
  readonly run: RunAction
  readonly onPick: (problems: readonly string[]) => void
  readonly start?: PickStart | undefined
}): ReactElement {
  const [groups, setGroups] = useState<readonly GroupDraft[]>(props.start?.groups.map(toDraft) ?? [{ key: 0, count: '4', min: '', max: '', tags: '' }])
  const [repeat, setRepeat] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shortages, setShortages] = useState<readonly string[]>([])
  const [picked, setPicked] = useState(false)
  const known = [...new Set(props.problems.flatMap((problem) => problem.badges.tags ?? []))].sort((a, b) => a.localeCompare(b, 'zh-CN'))

  const change = (key: number, value: Partial<GroupDraft>): void => {
    setGroups(groups.map((group) => (group.key === key ? { ...group, ...value } : group)))
    setPicked(false)
  }

  const pick = (): void => {
    const parsed: PickGroup[] = []
    for (const [index, group] of groups.entries()) {
      const value = parseDraft(group)
      if (typeof value === 'string') {
        setError(groups.length === 1 ? value : `第 ${index + 1} 组：${value}`)
        return
      }
      parsed.push(value)
    }
    setError(null)
    void props.run('contest-pick', '按条件选题', {
      kind: 'contest-pick', groups: parsed, repeat, ...(props.contestId === undefined ? {} : { id: props.contestId }),
    }, ({ picked: answer }) => {
      if (answer === undefined) return
      setShortages(answer.map((group, index) => shortageText(parsed[index]!, group)).filter((text) => text !== ''))
      const names = answer.flatMap((group) => group.problems)
      // Finding nothing keeps what was selected before.
      if (names.length === 0) return
      setPicked(true)
      props.onPick(names)
    })
  }

  return (
    <div className="aho-field">
      <span>按条件选题</span>
      {props.start === undefined ? null : <div className="aho-banner"><span>{props.start.note}</span></div>}
      <div className="aho-pick-groups">
        {groups.map((group, index) => (
          <div className="aho-fields" key={group.key} role="group" aria-label={`第 ${index + 1} 组条件`}>
            <label className="aho-field is-count">
              <span>题数</span>
              <input className="aho-input" inputMode="numeric" value={group.count} onChange={(event) => change(group.key, { count: event.target.value })} />
            </label>
            <label className="aho-field is-count">
              <span>难度等级</span>
              <select
                className="aho-select"
                value={props.levels.find((level) => group.min === String(level.min) && group.max === String(level.max))?.name ?? ''}
                onChange={(event) => {
                  const level = props.levels.find((entry) => entry.name === event.target.value)
                  change(group.key, level === undefined ? { min: '', max: '' } : { min: String(level.min), max: String(level.max) })
                }}
              >
                <option value="">{group.min === '' && group.max === '' ? '不限' : '自定'}</option>
                {props.levels.map((level) => <option key={level.name} value={level.name}>{level.name}</option>)}
              </select>
            </label>
            <label className="aho-field is-count">
              <span>最低难度</span>
              <input className="aho-input" inputMode="decimal" value={group.min} placeholder="不限" onChange={(event) => change(group.key, { min: event.target.value })} />
            </label>
            <label className="aho-field is-count">
              <span>最高难度</span>
              <input className="aho-input" inputMode="decimal" value={group.max} placeholder="不限" onChange={(event) => change(group.key, { max: event.target.value })} />
            </label>
            <label className="aho-field is-tags">
              <span>知识点</span>
              <input className="aho-input" value={group.tags} placeholder={known.length === 0 ? '不限' : `不限，例如 ${known.slice(0, 2).join('、')}`} onChange={(event) => change(group.key, { tags: event.target.value })} />
            </label>
            {groups.length === 1 ? null : (
              <button
                type="button"
                className="aho-btn ghost"
                aria-label={`删除第 ${index + 1} 组条件`}
                title="删除这组条件"
                onClick={() => { setGroups(groups.filter((entry) => entry.key !== group.key)); setPicked(false) }}
              >
                <TrashIcon size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="aho-row">
        <button
          type="button"
          className="aho-btn"
          disabled={groups.length >= 20}
          onClick={() => { setGroups([...groups, { key: Math.max(...groups.map((group) => group.key)) + 1, count: '1', min: '', max: '', tags: '' }]); setPicked(false) }}
        >
          <PlusIcon size={13} />添加一组条件
        </button>
        <label className="aho-check">
          <input type="checkbox" checked={repeat} onChange={(event) => { setRepeat(event.target.checked); setPicked(false) }} />
          允许选其他比赛用过的题
        </label>
        <button type="button" className="aho-btn" disabled={props.disabled} onClick={pick}>
          <RefreshIcon size={13} />{picked ? '换一批' : '选题'}
        </button>
      </div>
      <span className="aho-hint">难度为 0–10，多个知识点用逗号分开，满足一个即可，写别名也能选到。只选题面、标程与数据齐全的题，选中的题会替换下面的选择。</span>
      {error === null ? null : <div className="aho-form-error">{error}</div>}
      {shortages.map((text) => <p className="aho-hint aho-warn" key={text}>{text}</p>)}
    </div>
  )
}
