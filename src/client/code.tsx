/**
 * Code with syntax colors: read-only text, and an editor that keeps the native
 * textarea (undo, input methods, selection) over a colored copy.
 *
 * @module @muyangplus/algohone/client/code
 */
import { createContext, useContext, useMemo, useRef } from 'react'
import type { ReactElement, UIEvent } from 'react'

import { CODE_THEMES } from '../api/contract.js'
import type { CodeTheme } from '../api/contract.js'
import { highlight, markSlots } from '../vendor/highlight.js'

/** The colors in use and how to change them, provided by the panel. */
export const CodeColors = createContext<{ readonly theme: CodeTheme; readonly disabled: boolean; readonly choose: (theme: CodeTheme) => void }>({ theme: 'blue', disabled: true, choose: () => undefined })

/** Chooses the colors of all code in the panel. */
export function ThemePicker(): ReactElement {
  const { theme, disabled, choose } = useContext(CodeColors)
  return (
    <select className="aho-select aho-code-theme" aria-label="代码配色" title="代码配色，用于面板中的全部代码" value={theme} disabled={disabled} onChange={(event) => choose(event.target.value as CodeTheme)}>
      {Object.entries(CODE_THEMES).map(([key, label]) => <option key={key} value={key}>配色：{label}</option>)}
    </select>
  )
}

/** Read-only text; `language` undefined shows it plain. */
export function CodeText(props: { readonly text: string; readonly language: string | undefined; readonly className: string }): ReactElement {
  const { text, language } = props
  const html = useMemo(() => highlight(text, language), [text, language])
  return <pre className={props.className} tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
}

/** Editor for one template. In Markdown, fill-in notes in `{{ }}` stand out as in the preview. */
export function CodeEditor(props: {
  readonly value: string
  readonly language: string
  readonly label: string
  readonly rows: number
  readonly readOnly: boolean
  readonly disabled: boolean
  readonly placeholder?: string | undefined
  readonly onChange: (value: string) => void
  /** How far the text is scrolled, from 0 to 1. */
  readonly onScroll?: (ratio: number) => void
}): ReactElement {
  const { value, language } = props
  const copy = useRef<HTMLPreElement>(null)
  // Long lines of prose wrap; code scrolls sideways.
  const prose = language === 'markdown'
  const html = useMemo(() => (prose ? markSlots(highlight(value, language), true) : highlight(value, language)), [value, language, prose])
  const follow = (event: UIEvent<HTMLTextAreaElement>): void => {
    const { scrollLeft, scrollTop, scrollHeight, clientHeight } = event.currentTarget
    // Moved instead of scrolled: the copy has no scrollbars, so its own scroll range is shorter.
    if (copy.current !== null) copy.current.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`
    props.onScroll?.(scrollHeight > clientHeight ? scrollTop / (scrollHeight - clientHeight) : 0)
  }
  return (
    <div className={`aho-editor${prose ? ' is-prose' : ''}${props.disabled ? ' is-disabled' : ''}`} style={{ height: `${props.rows * 20 + 18}px` }}>
      <pre ref={copy} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <textarea
        aria-label={props.label}
        wrap={prose ? 'soft' : 'off'}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        readOnly={props.readOnly}
        disabled={props.disabled}
        value={value}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        onScroll={follow}
      />
    </div>
  )
}
