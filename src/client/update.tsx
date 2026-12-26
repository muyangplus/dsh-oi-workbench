/**
 * Update page: self-update, release notes, and the source and proxy settings.
 *
 * @module @muyangplus/algohone/client/update
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { ReleaseNote, UpdateSettings, UpdateState, WorkbenchState } from '../api/contract.js'
import { RefreshIcon } from './icons.js'
import { formatTime } from './shared.js'
import type { RunAction } from './shared.js'

/** Where the package was published, in display order. */
const SOURCE_LABELS: Readonly<Record<UpdateSettings['source'], string>> = { auto: '自动', npm: 'npm', github: 'GitHub' }

const MIRROR_PLACEHOLDERS: Readonly<Record<'npm' | 'github', string>> = { npm: 'https://npm.example.com/', github: 'https://mirror.example.com/' }

/** What the chosen source and mirror mean for the user. */
function routeHint(source: UpdateSettings['source'], mirror: string): string {
  if (source === 'auto') return '自动选择最快的线路。安装包都要核对 npm 官方的校验值。'
  const name = SOURCE_LABELS[source]
  if (mirror === 'auto') return `只从 ${name} 下载，自动选择直连和镜像中最快的。`
  if (mirror === 'direct') return `直接从 ${name} 下载，不使用镜像。`
  if (source === 'npm' && (mirror === 'npm-config' || !/^[a-z0-9.-]+$/.test(mirror))) return '只使用这个 npm 源，请确认它可信。'
  return '只使用这个镜像，失效时请改回自动。镜像由第三方运营，安装包必须通过 npm 官方的校验才会安装。'
}

/** Self-update tab: status, release notes, and the source and proxy settings. */
export function UpdateTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
  /** Opens the window that confirms the update or the restart. */
  readonly onUpdate: () => void
}): ReactElement {
  const { update } = props.state
  const disabled = props.busy !== null || update.active !== undefined
  const save = (settings: Partial<UpdateSettings>): void => {
    void props.run('update', '保存更新设置', { kind: 'update-settings', settings })
  }
  const status = update.restart
    ? `已更新到 v${props.state.version}，重新启动后生效（正在运行 v${update.running}）`
    : update.available
      ? `有新版本 v${update.latest}`
      : update.latest === undefined ? '还没有检查过更新' : '已是最新版本'
  return (
    <div className="aho-stack">
      <section className="aho-card">
        <h2 className="aho-card-title">版本</h2>
        <dl className="aho-kv">
          <dt>当前版本</dt>
          <dd>v{props.state.version}</dd>
          <dt>状态</dt>
          <dd>{update.active === undefined ? status : update.active === 'check' ? '正在检查更新…' : '正在安装更新…'}</dd>
          <dt>上次检查</dt>
          <dd>{update.checkedAt === undefined ? '无' : formatTime(update.checkedAt)}</dd>
          {update.via === undefined ? null : (
            <>
              <dt>来源</dt>
              <dd>{update.via}（{update.verified === true ? '已通过 npm 官方签名校验' : '该来源没有提供 npm 官方签名'}）</dd>
            </>
          )}
        </dl>
        {update.error === undefined ? null : <div className="aho-form-error">{update.error}</div>}
        <div className="aho-row">
          <button type="button" className="aho-btn" disabled={disabled} onClick={() => void props.run('update', '检查更新', { kind: 'update-check' })}>
            <RefreshIcon size={13} />检查更新
          </button>
          {update.installable ? (
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={props.onUpdate}>
              更新到 v{update.latest}
            </button>
          ) : update.restart && update.restartable ? (
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={props.onUpdate}>重启面板</button>
          ) : null}
        </div>
        {update.manual.length === 0 ? null : (
          <>
            <p className="aho-hint">以下部分不能从这里更新，请在终端运行：</p>
            {update.manual.map((command) => <div key={command}><code className="aho-code">{command}</code></div>)}
          </>
        )}
      </section>
      {update.notes.length === 0 ? null : (
        <section className="aho-card">
          <h2 className="aho-card-title">新版本的更新日志</h2>
          <ReleaseNotes notes={update.notes} />
        </section>
      )}
      <UpdateSource key={`${update.settings.source} ${update.settings.mirror} ${update.settings.proxy}`} settings={update.settings} mirrors={update.mirrors} disabled={disabled} onSave={save} />
      {update.last === undefined ? null : (
        <section className="aho-card">
          <h2 className="aho-card-title">最近一次更新</h2>
          <p className="aho-hint">v{update.last.from} → v{update.last.to}，{formatTime(update.last.at)}</p>
          <ReleaseNotes notes={update.last.notes} />
        </section>
      )}
    </div>
  )
}

/** The mirror of one source: a select of named values, with a text field for any other URL. */
function MirrorSelect(props: {
  readonly source: 'npm' | 'github'
  readonly mirrors: UpdateState['mirrors']
  readonly value: string
  readonly disabled: boolean
  readonly onChange: (value: string) => void
}): ReactElement {
  const names: Record<string, string> = {
    auto: '自动', direct: '直连', ...Object.fromEntries(props.mirrors[props.source].map(({ id, name }) => [id, name])),
    ...(props.source === 'npm' ? { 'npm-config': '沿用 npm 配置' } : {}),
  }
  // A saved mirror that left the shared list stays visible, so the user can see what to change.
  if (/^[a-z0-9][a-z0-9.-]*$/.test(props.value) && !Object.hasOwn(names, props.value)) names[props.value] = `${props.value}（已失效）`
  const [custom, setCustom] = useState(!Object.hasOwn(names, props.value))
  return (
    <>
      <label className="aho-field">
        <span>镜像</span>
        <select
          className="aho-select"
          value={custom ? 'custom' : props.value}
          disabled={props.disabled}
          onChange={(event) => {
            const other = event.target.value === 'custom'
            setCustom(other)
            props.onChange(other ? '' : event.target.value)
          }}
        >
          {Object.entries(names).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          <option value="custom">自定义</option>
        </select>
      </label>
      {custom ? (
        <label className="aho-field">
          <span>镜像地址</span>
          <input className="aho-input" value={props.value} disabled={props.disabled} placeholder={MIRROR_PLACEHOLDERS[props.source]} onChange={(event) => props.onChange(event.target.value)} />
        </label>
      ) : null}
    </>
  )
}

/** Settings card: switches apply at once, the source, mirror, and proxy after saving. */
function UpdateSource(props: {
  readonly mirrors: UpdateState['mirrors']
  readonly settings: UpdateSettings
  readonly disabled: boolean
  readonly onSave: (settings: Partial<UpdateSettings>) => void
}): ReactElement {
  const { settings, disabled } = props
  const [source, setSource] = useState(settings.source)
  const [mirror, setMirror] = useState(settings.mirror)
  const [proxy, setProxy] = useState(settings.proxy)
  const changed = source !== settings.source || mirror.trim() !== settings.mirror || proxy.trim() !== settings.proxy
  return (
    <section className="aho-form">
      <h2 className="aho-card-title">更新设置</h2>
      <div className="aho-row">
        <label className="aho-check">
          <input type="checkbox" checked={settings.check} disabled={disabled} onChange={(event) => props.onSave({ check: event.target.checked })} />
          每天检查更新
        </label>
        <label className="aho-check">
          <input type="checkbox" checked={settings.check && settings.auto} disabled={disabled || !settings.check} onChange={(event) => props.onSave({ auto: event.target.checked })} />
          自动安装新版本
        </label>
        <label className="aho-check">
          <input type="checkbox" checked={settings.channel === 'beta'} disabled={disabled} onChange={(event) => props.onSave({ channel: event.target.checked ? 'beta' : 'stable' })} />
          接收测试版
        </label>
      </div>
      {settings.check && settings.auto ? <p className="aho-hint">面板打开时，安装前会先询问；没有打开时在后台安装。有任务运行时会等它结束。</p> : null}
      {settings.channel === 'beta' ? <p className="aho-hint">测试版可能不稳定。取消后不会退回旧版本，会停在当前版本，直到有更新的正式版。</p> : null}
      <div className="aho-form-grid">
        <label className="aho-field">
          <span>下载来源</span>
          <select
            className="aho-select"
            value={source}
            disabled={disabled}
            onChange={(event) => {
              setSource(event.target.value as UpdateSettings['source'])
              setMirror('auto')
            }}
          >
            {Object.entries(SOURCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {source === 'auto' ? null : <MirrorSelect key={source} source={source} mirrors={props.mirrors} value={mirror} disabled={disabled} onChange={setMirror} />}
      </div>
      <p className="aho-hint">{routeHint(source, mirror)}</p>
      <details className="aho-notes" open={settings.proxy !== ''}>
        <summary>网络代理</summary>
        <label className="aho-field">
          <span>代理地址</span>
          <input className="aho-input" value={proxy} disabled={disabled} placeholder="例如 http://127.0.0.1:7890，留空则沿用 npm 配置与环境变量" onChange={(event) => setProxy(event.target.value)} />
        </label>
      </details>
      <div className="aho-form-actions">
        <button
          type="button"
          className="aho-btn primary"
          disabled={disabled || mirror.trim() === '' || !changed}
          onClick={() => props.onSave({ source, mirror, proxy })}
        >
          保存更新设置
        </button>
      </div>
    </section>
  )
}

/** Chinese names of the changelog sections. */
const CHANGE_KINDS: Readonly<Record<string, string>> = {
  Added: '新增', Changed: '变更', Fixed: '修复', Performance: '性能', Removed: '移除', Deprecated: '弃用', Security: '安全',
}

/** How many entries each kind of change has, such as `新增 3 · 修复 1`. */
function changeCounts(text: string): string {
  return text.split(/^## /m).slice(1).flatMap((section) => {
    const kind = CHANGE_KINDS[/^\w+/.exec(section)?.[0] ?? '']
    const count = section.match(/^[-*] /gm)?.length ?? 0
    return kind === undefined || count === 0 ? [] : [`${kind} ${count}`]
  }).join(' · ')
}

/** Release notes of several versions; only the newest starts expanded. */
export function ReleaseNotes(props: { readonly notes: readonly ReleaseNote[] }): ReactElement {
  if (props.notes.length === 0) return <p className="aho-hint">没有取得更新日志。</p>
  return (
    <>
      {props.notes.map((note, index) => (
        <details className="aho-notes" key={note.version} open={index === 0}>
          <summary>v{note.version} <span className="aho-hint">{changeCounts(note.text)}</span></summary>
          {note.text.trim() === '' ? <p className="aho-hint">该版本没有附带更新日志。</p> : <Markdown text={note.text} />}
        </details>
      ))}
    </>
  )
}

/** Inline code and bold text; everything else stays plain, links included. */
function inlineMarkdown(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, index) => {
    if (/^`.+`$/.test(part)) return <code key={index} className="aho-code">{part.slice(1, -1)}</code>
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>
    return part
  })
}

/** Join wrapped source lines: Chinese text takes no space, Latin words do. */
function joinLines(lines: readonly string[]): string {
  return lines.reduce((text, line) => `${text}${/[\x21-\x7e]$/.test(text) && /^[\x21-\x7e]/.test(line) ? ' ' : ''}${line}`)
}

/** The Markdown subset the changelogs use: headings, lists, quotes, tables, and code blocks. */
function Markdown(props: { readonly text: string }): ReactElement {
  const lines = props.text.replace(/\r/g, '').split('\n')
  const blocks: ReactElement[] = []
  let index = 0
  /** Take following lines while they match. */
  const take = (matches: (line: string) => boolean): string[] => {
    const taken: string[] = []
    while (index < lines.length && matches(lines[index]!)) taken.push(lines[index++]!)
    return taken
  }
  while (index < lines.length) {
    const line = lines[index]!
    const key = index
    if (line.trim() === '') {
      index += 1
    } else if (/^#{1,6} /.test(line)) {
      index += 1
      const title = line.replace(/^#+ /, '')
      blocks.push(<h3 key={key}>{inlineMarkdown(CHANGE_KINDS[title] ?? title)}</h3>)
    } else if (line.startsWith('```')) {
      index += 1
      const code = take((next) => !next.startsWith('```'))
      index += 1
      blocks.push(<pre key={key} className="aho-pre">{code.join('\n')}</pre>)
    } else if (line.startsWith('|')) {
      const [head = [], , ...rows] = take((next) => next.startsWith('|')).map((row) => row.replace(/^\||\|\s*$/g, '').split('|').map((cell) => cell.trim()))
      blocks.push(
        <table key={key}>
          <thead><tr>{head.map((cell, column) => <th key={column}>{inlineMarkdown(cell)}</th>)}</tr></thead>
          <tbody>{rows.map((row, position) => <tr key={position}>{row.map((cell, column) => <td key={column}>{inlineMarkdown(cell)}</td>)}</tr>)}</tbody>
        </table>,
      )
    } else if (/^\s*[-*] /.test(line)) {
      const items: string[] = []
      for (const next of take((candidate) => /^\s*[-*] |^\s+\S/.test(candidate))) {
        if (/^\s*[-*] /.test(next)) items.push(next.replace(/^\s*[-*] /, ''))
        else items.push(joinLines([items.pop() ?? '', next.trim()]))
      }
      blocks.push(<ul key={key}>{items.map((item, position) => <li key={position}>{inlineMarkdown(item)}</li>)}</ul>)
    } else {
      index += 1
      const rest = take((next) => next.trim() !== '' && !/^(?:#{1,6} |```|\||\s*[-*] )/.test(next))
      blocks.push(<p key={key}>{inlineMarkdown(joinLines([line, ...rest].map((part) => part.replace(/^> ?/, '').trim())))}</p>)
    }
  }
  return <div className="aho-markdown">{blocks}</div>
}
