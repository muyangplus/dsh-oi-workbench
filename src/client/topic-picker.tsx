/**
 * Field that chooses knowledge points: type to search by name, alias or group, chosen ones become tags.
 *
 * @module @muyangplus/algohone/client/topic-picker
 */
import { useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import type { PresetDetail, Topic, TopicGroup } from '../api/contract.js'
import { foldTopic } from '../api/pick.js'
import { groupColor } from './tags.js'

/** Heading of names that are not in the list of knowledge points. */
const UNLISTED = '未归类'

interface Option {
  readonly name: string
  readonly group: string
  readonly color: TopicGroup['color'] | undefined
  /** Everything it can be found by. */
  readonly words: readonly string[]
}

/** Options in the order of their groups; `unlisted` are names outside the list. */
function optionsOf(topics: readonly Topic[], groups: readonly TopicGroup[], unlisted: readonly string[]): Option[] {
  const names = new Set(topics.map((topic) => topic.name))
  return [
    ...groups.flatMap((group) => topics.filter((topic) => topic.group === group.name).map((topic) => ({
      name: topic.name, group: group.name, color: group.color, words: [topic.name, ...topic.aliases, group.name].map(foldTopic),
    }))),
    ...unlisted.filter((name) => !names.has(name)).map((name) => ({ name, group: UNLISTED, color: undefined, words: [foldTopic(name)] })),
  ]
}

/** How well an option fits, smaller is better: its name first, then an alias, then its group. */
function rank(option: Option, wanted: string): number {
  if (option.words[0] === wanted) return 0
  if (option.words[0]!.includes(wanted)) return 1
  return option.words.slice(1, -1).some((word) => word.includes(wanted)) ? 2 : 3
}

export function TopicPicker(props: {
  readonly label: string
  /** Topics and groups of a preset; `null` until they are read. */
  readonly preset: PresetDetail | null
  readonly value: readonly string[]
  readonly onChange: (value: readonly string[]) => void
  readonly placeholder?: string
  readonly className?: string
  /** Offer topics that the preset leaves out as well, for searching existing problems. */
  readonly all?: boolean
  /** Names to offer that are not in the list. */
  readonly unlisted?: readonly string[]
}): ReactElement {
  const { preset, value, onChange, all = false, unlisted } = props
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const options = useMemo(() => optionsOf((preset?.topics ?? []).filter((topic) => all || topic.included), preset?.groups ?? [], unlisted ?? []), [preset, all, unlisted])
  const colors = useMemo(() => {
    const byGroup = new Map((preset?.groups ?? []).map((group) => [group.name, group.color]))
    return new Map((preset?.topics ?? []).map((topic) => [topic.name, byGroup.get(topic.group)]))
  }, [preset])
  const wanted = foldTopic(query)
  const shown = useMemo(() => {
    const left = options.filter((option) => !value.includes(option.name))
    if (wanted === '') return left
    // Sorting keeps equal ones in the order of their groups.
    return left.filter((option) => option.words.some((word) => word.includes(wanted))).sort((a, b) => rank(a, wanted) - rank(b, wanted))
  }, [options, value, wanted])
  const at = Math.min(active, shown.length - 1)

  const search = (text: string): void => { setQuery(text); setActive(0); setOpen(true) }
  const add = (name: string): void => {
    onChange([...value, name])
    setQuery('')
    setActive(0)
    input.current?.focus()
  }
  const move = (to: number): void => {
    setOpen(true)
    if (shown.length === 0) return
    const next = (to + shown.length) % shown.length
    setActive(next)
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }
  const onKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Enter and the arrows belong to the input method while it is composing.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown') move(open ? at + 1 : at)
    else if (event.key === 'ArrowUp') move(at - 1)
    else if (event.key === 'Enter' && open && shown[at] !== undefined) add(shown[at].name)
    else if (event.key === 'Escape' && open) setOpen(false)
    else if (event.key === 'Backspace' && query === '' && value.length > 0) { onChange(value.slice(0, -1)); return }
    else return
    event.preventDefault()
    // Escape closes only the list, not the window the field is in.
    event.stopPropagation()
  }

  return (
    <div className={`aho-field aho-topic-picker ${props.className ?? ''}`} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <label htmlFor={id}>{props.label}</label>
      {/* A press beside the text keeps the focus where it is, or moves it to the input. */}
      <div className="aho-input aho-topic-box" onMouseDown={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); input.current?.focus(); setOpen(true) } }}>
        {value.map((name) => {
          const { className, style } = groupColor(colors.get(name))
          return (
            <button key={name} type="button" className={`${className} is-chosen`} style={style} aria-label={`去掉 ${name}`} title={`去掉 ${name}`} onClick={() => { onChange(value.filter((other) => other !== name)); input.current?.focus() }}>
              {name}<span aria-hidden="true">×</span>
            </button>
          )
        })}
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && shown.length > 0 ? `${id}-${at}` : undefined}
          autoComplete="off"
          value={query}
          placeholder={value.length === 0 ? props.placeholder ?? '搜索名称、别名或大类' : ''}
          onChange={(event) => search(event.target.value)}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
        />
      </div>
      {!open ? null : (
        // Pressing the list must not take the focus, or it would close before the click.
        <div className="aho-topic-list" id={`${id}-list`} role="listbox" aria-label={props.label} aria-multiselectable="true" onMouseDown={(event) => event.preventDefault()}>
          {shown.length === 0 ? <p className="aho-hint">{preset === null ? '正在读取知识点…' : '没有找到。可以在「模板」页的「知识点与难度」中添加。'}</p> : shown.map((option, index) => (
            <div key={option.name} role="presentation">
              {wanted === '' && option.group !== shown[index - 1]?.group ? <h5>{option.group}</h5> : null}
              <div id={`${id}-${index}`} role="option" aria-selected={false} className={index === at ? 'is-active' : undefined} onClick={() => add(option.name)}>
                <span {...groupColor(option.color)}>{option.name}</span>
                {wanted === '' ? null : <small>{option.group}</small>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
