/**
 * Update page: self-update, release notes, and the source and proxy settings.
 *
 * @module @muyangplus/algohone/client/update
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import type { ReleaseNote, UpdateSettings, WorkbenchState } from '../api/contract.js'
import { RefreshIcon } from './icons.js'
import { formatTime } from './shared.js'
import type { RunAction } from './shared.js'

/** Named update sources, in display order; any other value is a registry URL. */
const UPDATE_SOURCE_LABELS: Readonly<Record<string, string>> = {
  auto: '自动选择',
  github: 'GitHub',
  npm: 'npm 官方源',
  npmmirror: 'npmmirror 镜像源',
  'npm-config': '沿用 npm 配置',
}

/** Ways to reach GitHub, in display order; any other value is a mirror URL. */
const GITHUB_MIRROR_LABELS: Readonly<Record<string, string>> = {
  auto: '自动选择（先直连，再试镜像）',
  direct: '直连 GitHub',
  'gh-proxy.com': 'gh-proxy.com',
  'github.ednovas.xyz': 'github.ednovas.xyz',
  'ghfast.top': 'ghfast.top',
}

/** Self-update tab: status, release notes, and the source and proxy settings. */
export function UpdateTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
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
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void props.run('update', `更新到 v${update.latest}`, { kind: 'update-install' })}>
              更新到 v{update.latest}
            </button>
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
      <UpdateSource key={`${update.settings.source} ${update.settings.mirror} ${update.settings.proxy}`} settings={update.settings} disabled={disabled} onSave={save} />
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

/** A select of named values, with a text field for any other value. */
function NamedOrUrl(props: {
  readonly label: string
  readonly urlLabel: string
  readonly placeholder: string
  readonly names: Readonly<Record<string, string>>
  readonly value: string
  readonly disabled: boolean
  readonly onChange: (value: string) => void
}): ReactElement {
  const [custom, setCustom] = useState(!Object.hasOwn(props.names, props.value))
  return (
    <>
      <label className="aho-field">
        <span>{props.label}</span>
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
          {Object.entries(props.names).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          <option value="custom">自定义</option>
        </select>
      </label>
      {custom ? (
        <label className="aho-field">
          <span>{props.urlLabel}</span>
          <input className="aho-input" value={props.value} disabled={props.disabled} placeholder={props.placeholder} onChange={(event) => props.onChange(event.target.value)} />
        </label>
      ) : null}
    </>
  )
}

/** Settings card: switches apply at once, the source, mirror, and proxy after saving. */
function UpdateSource(props: {
  readonly settings: UpdateSettings
  readonly disabled: boolean
  readonly onSave: (settings: Partial<UpdateSettings>) => void
}): ReactElement {
  const { settings, disabled } = props
  const [source, setSource] = useState(settings.source)
  const [mirror, setMirror] = useState(settings.mirror)
  const [proxy, setProxy] = useState(settings.proxy)
  const changed = source.trim() !== settings.source || mirror.trim() !== settings.mirror || proxy.trim() !== settings.proxy
  const incomplete = source.trim() === '' || (source === 'github' && mirror.trim() === '')
  const hint = source === 'github'
    ? '镜像由第三方运营，可能随时失效。安装包必须通过 npm 官方签名校验才会安装。'
    : source === 'auto'
      ? '依次尝试 npm 配置的源、npm 官方源、npmmirror 与 GitHub，不使用第三方 GitHub 镜像。'
      : '安装包来自所选的源，请只选择可信的源。'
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
      {settings.channel === 'beta' ? <p className="aho-hint">测试版可能不稳定。取消后不会退回旧版本，会停在当前版本，直到有更新的正式版。</p> : null}
      <div className="aho-form-grid">
        <NamedOrUrl label="更新来源" urlLabel="npm 源地址" placeholder="https://npm.example.com/" names={UPDATE_SOURCE_LABELS} value={source} disabled={disabled} onChange={setSource} />
        {source === 'github' ? (
          <NamedOrUrl label="下载线路" urlLabel="镜像地址" placeholder="https://mirror.example.com/" names={GITHUB_MIRROR_LABELS} value={mirror} disabled={disabled} onChange={setMirror} />
        ) : null}
      </div>
      <p className="aho-hint">{hint}</p>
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
          disabled={disabled || incomplete || !changed}
          onClick={() => props.onSave({ source, proxy, ...(mirror.trim() === '' ? {} : { mirror }) })}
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
function ReleaseNotes(props: { readonly notes: readonly ReleaseNote[] }): ReactElement {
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
