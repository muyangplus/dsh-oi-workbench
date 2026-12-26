/**
 * Source of a program shipped with the skill, to copy and submit on another machine.
 *
 * @module @muyangplus/algohone/client/source
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { SharedProgram } from '../api/contract.js'
import { fetchProgram } from './api.js'
import type { ApiResult } from './api.js'
import { copyText } from './shared.js'

/** The file name opens the source; it can also be copied without opening it. */
export function ProgramSource(props: { readonly name: SharedProgram }): ReactElement {
  const { name } = props
  const area = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<ApiResult<string> | null>(null)
  const [copied, setCopied] = useState<boolean | null>(null)
  // Read at once: browsers allow copying only right after the click.
  useEffect(() => {
    let current = true
    void fetchProgram(name).then((next) => { if (current) setResult(next) })
    return () => { current = false }
  }, [name])
  // Copying was refused, so the text is left selected for the keyboard.
  useEffect(() => {
    if (copied !== false || !open) return
    area.current?.focus()
    area.current?.select()
  }, [copied, open])

  const text = result?.ok === true ? result.value : null
  const copy = async (): Promise<void> => {
    if (text === null) return
    const ok = await copyText(text)
    if (!ok) setOpen(true)
    setCopied(ok)
  }
  return (
    <div className="aho-stack">
      <div className="aho-row">
        <button type="button" className="aho-btn small" aria-expanded={open} onClick={() => { setCopied(null); setOpen(!open) }}>{open ? '收起' : '查看'} {name}</button>
        <button type="button" className="aho-btn small" disabled={text === null} onClick={() => void copy()}>{copied === true ? '已复制' : '复制源代码'}</button>
        {copied === false ? <span className="aho-hint" role="status">浏览器不允许自动复制，代码已选中，请按 Ctrl+C 或 ⌘C</span> : null}
      </div>
      {result?.ok === false ? <span className="aho-form-error" role="alert">{result.error}</span> : null}
      {!open || text === null ? null : <textarea ref={area} className="aho-input aho-textarea aho-source" rows={12} readOnly spellCheck={false} wrap="off" aria-label={`${name} 的源代码`} value={text} />}
    </div>
  )
}
