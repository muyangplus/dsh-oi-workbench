/**
 * Shared layout pieces of the workbench panel: the list-and-detail split every
 * data tab uses, and the progress marks.
 *
 * @module @muyangplus/algohone/client/layout
 */
import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { BackIcon } from './icons.js'

/** Color of a status mark: done, needs attention, or nothing there yet. */
export type Tone = 'ok' | 'warn' | 'off'

/** One selectable row of a split's list. */
export interface SplitItem {
  readonly key: string
  readonly title: string
  /** Another name, on a line of its own under the title. */
  readonly alias?: string | undefined
  /** Short status at the end of the title line. */
  readonly meta?: ReactNode
  /** Second line. */
  readonly extra?: ReactNode
}

/** Ticked entries of a list, for operations on several of them. */
export interface Ticks {
  readonly picked: ReadonlySet<string>
  /** With `order`, everything listed between this entry and the last one ticked follows. */
  readonly toggle: (key: string, order?: readonly string[]) => void
  readonly set: (keys: readonly string[]) => void
}

export function useTicks(): Ticks {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const last = useRef<string | null>(null)
  // Both are stable, so that ticking one row does not render the others.
  const set = useCallback((keys: readonly string[]): void => { last.current = null; setPicked(new Set(keys)) }, [])
  const toggle = useCallback((key: string, order: readonly string[] = []): void => {
    const ends = [order.indexOf(last.current ?? key), order.indexOf(key)]
    const keys = ends.includes(-1) ? [key] : order.slice(Math.min(...ends), Math.max(...ends) + 1)
    last.current = key
    setPicked((before) => {
      const next = new Set(before)
      for (const entry of keys) {
        if (before.has(key)) next.delete(entry)
        else next.add(entry)
      }
      return next
    })
  }, [])
  return { picked, toggle, set }
}

/** One row of the list. Memoized, so that a long list stays cheap while the detail next to it changes. */
const SplitRow = memo(function SplitRow(props: {
  readonly item: SplitItem
  readonly active: boolean
  readonly onSelect: (key: string) => void
  /** Absent when the list has no check boxes. */
  readonly ticked?: boolean | undefined
  readonly onTick?: ((key: string, range: boolean) => void) | undefined
}): ReactElement {
  const { item, active, onTick } = props
  const name = item.alias === undefined ? item.title : `${item.title} ${item.alias}`
  return (
    <li className={props.ticked === undefined ? undefined : props.ticked ? 'has-tick is-ticked' : 'has-tick'}>
      {props.ticked === undefined ? null : (
        <input
          type="checkbox"
          aria-label={`选择 ${name}`}
          checked={props.ticked}
          onChange={(event) => onTick?.(item.key, (event.nativeEvent as MouseEvent).shiftKey)}
        />
      )}
      <button
        type="button"
        className={active ? 'aho-item is-active' : 'aho-item'}
        aria-current={active ? 'true' : undefined}
        onClick={() => props.onSelect(item.key)}
      >
        <span className="aho-item-line">
          <span className="aho-item-title" title={item.title}>{item.title}</span>
          {item.meta === undefined ? null : <span className="aho-item-meta">{item.meta}</span>}
        </span>
        {item.alias === undefined ? null : <span className="aho-item-note" title={item.alias}>{item.alias}</span>}
        {item.extra}
      </button>
    </li>
  )
})

/**
 * List on the left, the selected entry on the right. A narrow panel shows one
 * of the two at a time, so the split also remembers whether the detail is open.
 */
export function SplitView(props: {
  readonly label: string
  readonly items: readonly SplitItem[]
  readonly selected: string | undefined
  readonly onSelect: (key: string) => void
  /** Adds a check box to every row. */
  readonly ticks?: Ticks
  /** Controls above the list. */
  readonly top?: ReactNode
  /** Shown in place of an empty list. */
  readonly empty?: ReactNode
  /** Whether a narrow panel starts on the detail. */
  readonly startOpen?: boolean
  /** Keeps the detail in view, for example while a new entry is being filled in. */
  readonly forceOpen?: boolean
  readonly onBack?: () => void
  readonly children: ReactNode
}): ReactElement {
  const [opened, setOpened] = useState(props.startOpen === true)
  // What was filled in stays in view after it is saved.
  if (props.forceOpen === true && !opened) setOpened(true)
  const open = opened || props.forceOpen === true
  const detail = useRef<HTMLDivElement>(null)
  const { onSelect, selected } = props
  const select = useCallback((key: string): void => { onSelect(key); setOpened(true) }, [onSelect])
  const { ticks, items } = props
  const order = useRef(items)
  order.current = items
  const toggle = ticks?.toggle
  const tick = useCallback((key: string, range: boolean): void => toggle?.(key, range ? order.current.map((item) => item.key) : undefined), [toggle])
  // Another entry starts at its top, not where the previous one was scrolled to.
  useLayoutEffect(() => { detail.current?.scrollTo(0, 0) }, [selected])
  return (
    <div className={open ? 'aho-split is-open' : 'aho-split'}>
      <aside className="aho-list-pane" aria-label={props.label}>
        {props.top}
        {props.items.length === 0 ? props.empty : (
          <ul className="aho-items">
            {props.items.map((item) => <SplitRow key={item.key} item={item} active={item.key === selected} onSelect={select} ticked={props.ticks?.picked.has(item.key)} onTick={props.ticks === undefined ? undefined : tick} />)}
          </ul>
        )}
      </aside>
      <div className="aho-detail" ref={detail}>
        <button type="button" className="aho-btn ghost aho-back" onClick={() => { setOpened(false); props.onBack?.() }}>
          <BackIcon size={13} />返回列表
        </button>
        {props.children}
      </div>
    </div>
  )
}

/**
 * Highlight that slides to the active entry of a row or column of buttons. Render it as a
 * child of the positioned group, next to buttons that mark the active one with `is-active`.
 */
export function Highlight(): ReactElement {
  const mark = useRef<HTMLSpanElement>(null)
  const place = useCallback((): void => {
    const bar = mark.current
    const active = bar?.parentElement?.querySelector<HTMLElement>(':scope > .is-active')
    if (!bar || !active) return
    // The first placement, also after the group was hidden, must not slide in from the edge.
    const jump = bar.offsetWidth === 0
    if (jump) bar.style.transition = 'none'
    bar.style.width = `${active.offsetWidth}px`
    bar.style.height = `${active.offsetHeight}px`
    bar.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`
    if (jump) {
      void bar.offsetWidth
      bar.style.transition = ''
    }
  }, [])
  useLayoutEffect(place)
  useLayoutEffect(() => {
    const group = mark.current?.parentElement
    if (!group || typeof ResizeObserver !== 'function') return undefined
    const observer = new ResizeObserver(place)
    observer.observe(group)
    for (const button of group.querySelectorAll(':scope > button')) observer.observe(button)
    return () => observer.disconnect()
  }, [place])
  return <span className="aho-highlight" ref={mark} aria-hidden="true" />
}

/** Title block of a detail pane. */
export function DetailHead(props: { readonly title: string; readonly note?: ReactNode; readonly children?: ReactNode }): ReactElement {
  return (
    <header className="aho-detail-head">
      <div className="aho-detail-name">
        <h2>{props.title}</h2>
        {props.note === undefined ? null : <p>{props.note}</p>}
      </div>
      {props.children === undefined ? null : <div className="aho-row">{props.children}</div>}
    </header>
  )
}

/** One segment per step, filled when done. */
export function Segments(props: { readonly label: string; readonly steps: readonly { readonly label: string; readonly done: boolean }[] }): ReactElement {
  const done = props.steps.filter((step) => step.done).length
  return (
    <span className="aho-segments" role="progressbar" aria-label={props.label} aria-valuemin={0} aria-valuemax={props.steps.length} aria-valuenow={done}>
      {props.steps.map((step) => <span key={step.label} className={step.done ? 'is-done' : undefined} title={`${step.label}：${step.done ? '已完成' : '未完成'}`} />)}
    </span>
  )
}

/** Ring filled to `value / total`, with a short text inside. */
export function Ring(props: { readonly value: number; readonly total: number; readonly text: string }): ReactElement {
  const share = props.total === 0 ? 0 : (props.value / props.total) * 100
  return (
    <span className="aho-ring" aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="17" />
        <circle cx="20" cy="20" r="17" pathLength={100} strokeDasharray={`${share} 100`} transform="rotate(-90 20 20)" />
      </svg>
      <span>{props.text}</span>
    </span>
  )
}

/** Status dot. */
export function Dot(props: { readonly tone: Tone }): ReactElement {
  return <span className={`aho-dot is-${props.tone}`} aria-hidden="true" />
}
