/**
 * Files of one problem: the list on the left, the selected file on the right.
 * Nothing here is part of the panel state; it is read only for the problem on screen.
 *
 * @module @muyangplus/algohone/client/files
 */
import { useEffect, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { ProblemEntry, ProblemFile, ProblemFileGroup, ProblemFiles, ProblemFileText, WorkbenchState } from '../api/contract.js'
import { languageOf } from '../vendor/highlight.js'
import { fetchFiles, fetchFileText, KATEX_STYLESHEET } from './api.js'
import type { ApiResult } from './api.js'
import { CodeText, ThemePicker } from './code.js'
import { missingFiles } from './flow.js'
import type { RunAction } from './shared.js'
import { StatementPreview } from './statement.js'

const STATEMENT = 'problem.md'

/** Wait before reading, so that clicking through the list of problems does not read every one of them. */
const SETTLE_MS = 120

const GROUPS: readonly { readonly key: ProblemFileGroup; readonly label: string; readonly stages: readonly string[] }[] = [
  { key: 'statement', label: '题面', stages: ['题面'] },
  { key: 'solutions', label: '解法', stages: ['标程'] },
  { key: 'data', label: '样例与数据', stages: ['样例', '数据'] },
  { key: 'tools', label: '生成与校验', stages: [] },
  { key: 'other', label: '其他', stages: ['题解'] },
]

/** Files that exist from the start in a new problem; as long as their stage is missing they are untouched templates. */
const TEMPLATES: Readonly<Record<string, string>> = { 题面: STATEMENT, 标程: 'std/std.cpp', 题解: 'solution/solution.md' }

/** Folders whose files come in pairs of input and answer. */
const CASES = new Set(['sample', 'data'])

function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} 字节`
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Files of one group: single files as they are, the others under the folder they are in. */
function foldersOf(files: readonly ProblemFile[]): Map<string | undefined, ProblemFile[]> {
  const folders = new Map<string | undefined, ProblemFile[]>()
  for (const file of files) {
    const known = folders.get(file.folder)
    if (known === undefined) folders.set(file.folder, [file])
    else known.push(file)
  }
  return folders
}

/** The files page of one problem. */
export function FilesView(props: {
  readonly problem: ProblemEntry
  readonly state: WorkbenchState
  /** The page is on screen; nothing is read before that. */
  readonly active: boolean
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement {
  const { problem, state, active } = props
  const dir = problem.path
  const [result, setResult] = useState<ApiResult<ProblemFiles> | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())

  // Agents and editors change the files outside the panel, so list them again on every refresh.
  useEffect(() => {
    if (!active) return undefined
    let current = true
    const timer = setTimeout(() => {
      void fetchFiles(dir).then((next) => { if (current) setResult(next) })
    }, SETTLE_MS)
    return () => { current = false; clearTimeout(timer) }
  }, [dir, state, active])

  if (result === null) return <section className="aho-section"><p className="aho-hint">正在读取文件…</p></section>
  if (!result.ok) return <section className="aho-section"><p className="aho-form-error">{result.error}</p></section>

  const { files, more } = result.value
  const selected = (files.find((file) => file.path === picked) ?? files[0])?.path
  const missing = missingFiles(problem)
  const row = (file: ProblemFile): ReactElement => {
    const name = file.path.slice(file.folder === undefined ? file.path.lastIndexOf('/') + 1 : file.folder.length + 1)
    return (
      <button
        key={file.path}
        type="button"
        className={file.path === selected ? 'is-active' : undefined}
        aria-current={file.path === selected ? 'true' : undefined}
        title={file.path}
        onClick={() => setPicked(file.path)}
      >
        <span>{name}</span>
        {file.note === undefined ? null : <span>{file.note}</span>}
      </button>
    )
  }
  const folder = (name: string, inside: readonly ProblemFile[]): ReactElement => {
    const open = opened.has(name)
    const cases = inside.filter((file) => file.path.endsWith('.in')).length
    return (
      <div key={`${name}/`} className="aho-files-folder">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpened(new Set(open ? [...opened].filter((entry) => entry !== name) : [...opened, name]))}
        >
          <span>{name}/</span>
          <span>{CASES.has(name) && cases > 0 ? `${cases} 组` : `${inside.length} 个`}</span>
        </button>
        {open ? inside.map(row) : null}
      </div>
    )
  }

  return (
    <section className="aho-section aho-files" aria-label="题目文件">
      <div className="aho-files-split">
        <nav className="aho-files-list" aria-label="文件列表">
          {GROUPS.map((group) => {
            const own = files.filter((file) => file.group === group.key)
            const absent = group.stages.filter((label) => missing.includes(label))
            if (own.length === 0 && absent.length === 0) return null
            return (
              <div key={group.key} role="group" aria-label={group.label}>
                <h4>{group.label}</h4>
                {[...foldersOf(own)].map(([name, inside]) => (name === undefined ? inside.map(row) : folder(name, inside)))}
                {absent.map((label) => <p key={label} className="aho-warn">{label === '数据' && own.some((file) => file.folder === 'data') ? '数据不全' : `${own.some((file) => file.path === TEMPLATES[label]) ? '还没有写' : '缺'}${label}`}</p>)}
              </div>
            )
          })}
          {more ? <p>文件太多，没有全部列出，其余的请打开目录查看。</p> : null}
        </nav>
        {selected === undefined ? <p className="aho-hint">目录中还没有文件。</p> : (
          <FileView key={selected} path={selected} problem={problem} state={state} active={active} disabled={props.disabled} run={props.run} />
        )}
      </div>
    </section>
  )
}

/** Content of one file. Markdown is shown rendered first. */
function FileView(props: {
  readonly path: string
  readonly problem: ProblemEntry
  readonly state: WorkbenchState
  readonly active: boolean
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement {
  const { path, problem, state, active } = props
  const dir = problem.path
  const markdown = /\.md$/i.test(path)
  const [raw, setRaw] = useState(!markdown)
  const [result, setResult] = useState<ApiResult<ProblemFileText> | null>(null)
  const [copied, setCopied] = useState<{ readonly text: string; readonly ok: boolean } | null>(null)
  // The statement has its own preview, which also applies the parts that are left out.
  const statement = path === STATEMENT && !raw

  useEffect(() => {
    if (!active || statement) return undefined
    let current = true
    void fetchFileText(dir, path).then((next) => { if (current) setResult(next) })
    return () => { current = false }
  }, [dir, path, state, active, statement])

  const file = result?.ok === true ? result.value : null
  const text = file?.text ?? null
  const copy = async (): Promise<void> => {
    if (text === null) return
    // There is no clipboard when the panel is opened over plain HTTP from another machine.
    const ok = await Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).catch(() => false) === true
    setCopied({ text, ok })
  }

  let body: ReactNode
  if (statement) body = <StatementPreview problem={problem} state={state} disabled={props.disabled} run={props.run} />
  else if (result === null) body = <p className="aho-hint">正在读取…</p>
  else if (!result.ok) body = <p className="aho-form-error">{result.error}</p>
  else if (text === null) body = <p className="aho-hint">这不是文本文件，请打开目录查看。</p>
  else if (text === '') body = <p className="aho-hint">空文件</p>
  else if (!raw && file?.html !== undefined) {
    body = (
      <>
        <link rel="stylesheet" href={KATEX_STYLESHEET} />
        <div className="aho-statement" dangerouslySetInnerHTML={{ __html: file.html }} />
      </>
    )
  } else body = <CodeText className="aho-files-text" text={text} language={languageOf(path)} />

  return (
    <div className="aho-files-view">
      <header>
        <strong>{path}</strong>
        {file === null || statement ? null : <span className="aho-hint">{sizeText(file.size)}</span>}
        {markdown ? (
          <div className="aho-files-mode" role="group" aria-label="显示方式">
            <button type="button" aria-pressed={!raw} onClick={() => setRaw(false)}>预览</button>
            <button type="button" aria-pressed={raw} onClick={() => setRaw(true)}>原文</button>
          </div>
        ) : null}
        {languageOf(path) === undefined || statement ? null : <ThemePicker />}
        {statement || text === null || text === '' || file?.truncated === true ? null : (
          <button type="button" className="aho-btn small" onClick={() => void copy()}>
            {copied?.text !== text ? '复制' : copied.ok ? '已复制' : '无法复制，请手动选择'}
          </button>
        )}
      </header>
      {!statement && file?.truncated === true ? <p className="aho-warn">文件较大，只显示开头一部分，完整内容请打开目录查看。</p> : null}
      <div className="aho-files-body">{body}</div>
    </div>
  )
}
