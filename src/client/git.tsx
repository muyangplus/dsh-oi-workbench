/**
 * Versions of the problems, kept with git: unsaved changes, history, restoring and pushing.
 *
 * @module @muyangplus/algohone/client/git
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { GitChange, GitDiff, GitPushPlan, GitState, GitVersion, ProblemEntry } from '../api/contract.ts'
import { fetchGit, fetchGitDiff, fetchGitVersions, type ApiResult } from './api.js'
import { localTime } from './checks.js'
import { CodeText } from './code.js'
import { BranchIcon, CheckIcon, RefreshIcon, UploadIcon } from './icons.js'
import type { RunAction } from './shared.js'

const CHANGE_LABELS: Readonly<Record<GitChange['state'], string>> = { new: '新增', modified: '修改', deleted: '删除' }

/** Files listed before the rest is only counted. */
const LISTED = 12

/** Read the repository again whenever the panel state was refreshed or an action finished; `null` before the first answer. */
export function useGit(state: unknown, busy: boolean): GitState | null {
  const [git, setGit] = useState<GitState | null>(null)
  useEffect(() => {
    if (busy || state === null) return
    let stopped = false
    void fetchGit().then((result) => {
      if (!stopped) setGit(result.ok ? result.value : { status: 'unavailable', reason: result.error, problems: [] })
    })
    return () => { stopped = true }
  }, [state, busy])
  return git
}

/** Number of unsaved files of one problem. */
export function changedFiles(git: GitState | null, name: string): number {
  return git?.problems.find((entry) => entry.name === name)?.changed ?? 0
}

/** Shown in place of the tools while the workbench has no usable repository. */
function GitSetup(props: { readonly git: GitState | null; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { git } = props
  return (
    <section className="aho-section">
      <h3>用 git 保存版本</h3>
      {git === null ? <p className="aho-hint">正在读取…</p> : git.status === 'unavailable' ? <p className="aho-hint aho-warn">{git.reason}</p> : (
        <div className="aho-row">
          <span className="aho-hint">保存后可以查看每次改了什么，也能退回旧版本。会在工作台目录创建 git 仓库，只保存在本机。</span>
          <button type="button" className="aho-btn primary" disabled={props.disabled} onClick={() => void props.run('git-init', '开始记录版本', { kind: 'git-init' })}>
            <BranchIcon size={13} />开始记录版本
          </button>
        </div>
      )}
    </section>
  )
}

function DiffText(props: { readonly result: ApiResult<GitDiff> | undefined }): ReactElement {
  const { result } = props
  if (result === undefined) return <p className="aho-hint">正在读取…</p>
  if (!result.ok) return <p className="aho-form-error">{result.error}</p>
  return (
    <>
      {result.value.text === '' ? <p className="aho-hint">没有文字改动</p> : <CodeText className="aho-pre" text={result.value.text} language="diff" />}
      {result.value.truncated ? <p className="aho-hint">内容过长，只显示开头部分。</p> : null}
    </>
  )
}

/** Changes that are read when opened. */
function Diff(props: { readonly dir: string; readonly version?: string; readonly label: string }): ReactElement {
  const [result, setResult] = useState<ApiResult<GitDiff> | undefined>(undefined)
  return (
    <details
      className="aho-diff"
      onToggle={(event) => {
        if (event.currentTarget.open) void fetchGitDiff(props.dir, props.version).then(setResult)
        else setResult(undefined)
      }}
    >
      <summary>{props.label}</summary>
      <DiffText result={result} />
    </details>
  )
}

/** Files that `.gitignore` excludes. */
function IgnoredFiles(props: { readonly files: readonly string[]; readonly total: number }): ReactElement {
  return (
    <ul className="aho-changes">
      {props.files.map((file) => <li key={file}><span>忽略</span><code>{file}</code></li>)}
      {props.total > props.files.length ? <li>另有 {props.total - props.files.length} 个文件</li> : null}
    </ul>
  )
}

/** Version tools of one problem. */
export function GitSection(props: {
  readonly git: GitState | null
  readonly problem: ProblemEntry
  /** The tools are on screen; the history is only read then. */
  readonly active: boolean
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement {
  const { git, problem, active } = props
  const [message, setMessage] = useState('')
  const [withData, setWithData] = useState(false)
  /** Number of ignored files the user was asked about. */
  const [asked, setAsked] = useState(0)
  const [versions, setVersions] = useState<ApiResult<readonly GitVersion[]> | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const ready = git?.status === 'ready'

  useEffect(() => {
    if (!active || !ready) return
    let stopped = false
    void fetchGitVersions(problem.path).then((result) => { if (!stopped) setVersions(result) })
    return () => { stopped = true }
  }, [active, ready, problem.path, git])

  const entry = git?.problems.find((item) => item.name === problem.name)
  if (git === null || !ready || entry === undefined) return <GitSetup git={git} disabled={props.disabled} run={props.run} />

  const disabled = props.disabled || git.blocked !== undefined
  const ignored = withData ? entry.ignored : 0
  const save = (): void => {
    if (ignored > asked) {
      setAsked(ignored)
      return
    }
    setAsked(0)
    void props.run(`git-save:${problem.path}`, `保存版本 ${problem.name}`, {
      kind: 'git-save', dir: problem.path, data: withData, ignored, ...(message.trim() === '' ? {} : { message: message.trim() }),
    }).then((ok) => {
      if (!ok) return
      setMessage('')
      setWithData(false)
    })
  }
  const restore = (version: GitVersion): void => {
    if (pending !== version.id) {
      setPending(version.id)
      return
    }
    setPending(null)
    void props.run(`git-restore:${problem.path}`, `退回 ${problem.name}`, { kind: 'git-restore', dir: problem.path, version: version.id })
  }

  return (
    <>
      <section className="aho-section">
        <h3>未保存的改动</h3>
        {git.blocked === undefined ? null : <p className="aho-hint aho-warn">{git.blocked}</p>}
        {entry.changed === 0 ? <p className="aho-hint">当前内容已保存。</p> : (
          <>
            <ul className="aho-changes">
              {entry.files.slice(0, LISTED).map((file) => (
                <li key={file.path}><span className={`is-${file.state}`}>{CHANGE_LABELS[file.state]}</span><code>{file.path}</code></li>
              ))}
              {entry.changed > LISTED ? <li>另有 {entry.changed - LISTED} 个文件</li> : null}
            </ul>
            {entry.saved ? <Diff key={JSON.stringify(entry.files)} dir={problem.path} label="查看改动" /> : null}
          </>
        )}
        {entry.data !== 'unsaved' ? null : (
          <p className={entry.generator ? 'aho-hint' : 'aho-hint aho-warn'}>
            {entry.generator
              ? '有测试数据没有保存，需要时用「重造数据」生成。手工编写的输入请放在 generator/manual/。'
              : '这道题没有生成器，又有测试数据没有保存，丢失后无法重造。请勾选「包含测试数据」，或另外备份 data/。'}
          </p>
        )}
        {ignored === 0 ? null : (
          <>
            <p className="aho-hint aho-warn">以下 {ignored} 个文件被 .gitignore 忽略，保存后会随推送上传到远程仓库：</p>
            <IgnoredFiles files={entry.ignoredFiles} total={entry.ignored} />
          </>
        )}
        {entry.changed === 0 && entry.data !== 'unsaved' ? null : (
          <div className="aho-fields">
            <label className="aho-field">
              <span>版本说明</span>
              <input className="aho-input" value={message} maxLength={200} onChange={(event) => setMessage(event.target.value)} placeholder={`更新 ${problem.name.split('/').at(-1)}`} />
            </label>
            {entry.data !== 'unsaved' ? null : (
              <label className="aho-check" title="把 data/ 中还没有保存的文件加入这个版本">
                <input type="checkbox" checked={withData} onChange={(event) => { setWithData(event.target.checked); setAsked(0) }} />
                包含测试数据
              </label>
            )}
            <button
              type="button"
              className={asked > 0 && ignored > 0 ? 'aho-btn danger is-confirm' : 'aho-btn primary'}
              disabled={disabled || (entry.changed === 0 && !withData)}
              onClick={save}
            >
              <CheckIcon size={13} />{asked > 0 && ignored > 0 ? `确认提交 ${ignored} 个被忽略的文件？` : '保存版本'}
            </button>
          </div>
        )}
      </section>

      <section className="aho-section">
        <h3>历史版本</h3>
        {versions === null ? <p className="aho-hint">正在读取…</p> : !versions.ok ? <p className="aho-form-error">{versions.error}</p>
          : versions.value.length === 0 ? <p className="aho-hint">还没有保存过这道题。</p> : (
            <ul className="aho-rows">
              {versions.value.map((version, index) => (
                <li key={version.id}>
                  <strong title={version.message}>{version.message}</strong>
                  <span className="aho-hint">{localTime(version.at)}，{version.author}，{version.short}</span>
                  {index === 0 && entry.changed === 0 ? <span className="aho-hint is-end">当前</span> : (
                    <button
                      type="button"
                      className={pending === version.id ? 'aho-btn small danger is-confirm' : 'aho-btn small'}
                      title="先自动保存当前内容，再退回到这个版本"
                      disabled={disabled}
                      onClick={() => restore(version)}
                    >
                      {pending === version.id ? '确认退回？' : '退回'}
                    </button>
                  )}
                  <Diff dir={problem.path} version={version.id} label="这个版本改了什么" />
                </li>
              ))}
            </ul>
          )}
      </section>
    </>
  )
}

/** Whether a push may go ahead, in words. */
function VisibilityNote(props: { readonly plan: GitPushPlan }): ReactElement {
  switch (props.plan.visibility) {
    case 'public': return <p className="aho-form-error">这个仓库是公开的，推送后任何人都能看到题面、标程与数据。没有公开的题目不要推送。</p>
    case 'unknown': return <p className="aho-hint aho-warn">无法确认这个仓库是否公开。请先在网页上确认它是私有的。</p>
    case 'local': return <p className="aho-hint">远程仓库是本机上的目录。</p>
    case 'private': return <p className="aho-hint">这个仓库没有公开，不登录无法访问。</p>
  }
}

/** Pushing, in two steps: look at the plan, then confirm it. */
function PushSection(props: { readonly git: GitState; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { git, disabled, run } = props
  const [plan, setPlan] = useState<GitPushPlan | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [acceptedIgnored, setAcceptedIgnored] = useState(false)
  const { remote, outgoing = 0 } = git
  // A plan describes one moment; a new version or remote makes it wrong.
  useEffect(() => setPlan(null), [outgoing, remote?.url, git.branch])

  if (remote === undefined) {
    return (
      <section className="aho-section">
        <h3>推送到远程仓库</h3>
        <p className="aho-hint">还没有配置远程仓库。先建一个<strong>私有</strong>仓库，再在工作台目录运行：</p>
        <pre className="aho-pre">git remote add origin &lt;仓库地址&gt;</pre>
      </section>
    )
  }
  const risky = plan !== null && (plan.visibility === 'public' || plan.visibility === 'unknown')
  const check = (): void => {
    setPlan(null)
    setAccepted(false)
    setAcceptedIgnored(false)
    void run('git-push', '核对推送内容', { kind: 'git-push' }, (outcome) => { if (outcome.push !== undefined) setPlan(outcome.push) })
  }
  return (
    <section className="aho-section">
      <h3>推送到远程仓库</h3>
      <div className="aho-row">
        <span className="aho-hint">{outgoing === 0 ? '没有需要推送的版本。' : `有 ${outgoing} 个版本还没有推送。`}推送使用本机 git 的登录，工作台不保存账号和令牌。</span>
        <button type="button" className="aho-btn" disabled={disabled || outgoing === 0} onClick={check}>
          <RefreshIcon size={13} />核对推送内容
        </button>
      </div>
      {plan === null ? null : (
        <>
          <dl className="aho-kv">
            <dt>推送到</dt>
            <dd>{plan.urls.map((url) => <code key={url} className="aho-code">{url}</code>)}</dd>
            <dt>分支</dt>
            <dd>{plan.branch === plan.target ? plan.branch : `${plan.branch} 到远程的 ${plan.target}`}</dd>
            <dt>内容</dt>
            <dd>{plan.versions} 个版本，涉及 {plan.files} 个文件</dd>
          </dl>
          <VisibilityNote plan={plan} />
          {plan.ignored === 0 ? null : (
            <>
              <p className="aho-form-error">
                其中 {plan.ignored} 个文件被 .gitignore 忽略，可能是误提交的测试数据。推送后很难从远程彻底删除；不该提交时，请先让 agent 把它们从还没推送的版本中去掉。
              </p>
              <IgnoredFiles files={plan.ignoredFiles} total={plan.ignored} />
            </>
          )}
          <div className="aho-form-actions">
            {!risky ? null : (
              <label className="aho-check">
                <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
                {plan.visibility === 'public' ? '这些题目可以公开' : '我已确认仓库不公开'}
              </label>
            )}
            {plan.ignored === 0 ? null : (
              <label className="aho-check">
                <input type="checkbox" checked={acceptedIgnored} onChange={(event) => setAcceptedIgnored(event.target.checked)} />
                确实要推送这些文件
              </label>
            )}
            <button
              type="button"
              className={plan.visibility === 'public' ? 'aho-btn danger' : 'aho-btn primary'}
              disabled={disabled || (risky && !accepted) || (plan.ignored > 0 && !acceptedIgnored)}
              onClick={() => void run('git-push', `推送到 ${plan.remote}`, { kind: 'git-push', accept: plan.visibility, ignored: plan.ignored })}
            >
              <UploadIcon size={13} />确认推送
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/** Versions tab: the repository, everything unsaved, and pushing. */
export function GitPage(props: {
  readonly git: GitState | null
  readonly disabled: boolean
  readonly run: RunAction
  readonly onOpenProblem: (name: string) => void
}): ReactElement {
  const { git, run } = props
  if (git === null || git.status !== 'ready') return <div className="aho-stack"><GitSetup git={git} disabled={props.disabled} run={run} /></div>
  const changed = git.problems.filter((entry) => entry.changed > 0)
  const atRisk = git.problems.filter((entry) => entry.data === 'unsaved' && !entry.generator)
  const disabled = props.disabled || git.blocked !== undefined
  return (
    <div className="aho-stack">
      <section className="aho-section">
        <h3>仓库</h3>
        {git.blocked === undefined ? null : <p className="aho-hint aho-warn">{git.blocked}</p>}
        <dl className="aho-kv">
          <dt>位置</dt>
          <dd><code className="aho-code">{git.top}</code></dd>
          <dt>分支</dt>
          <dd>{git.branch ?? '无'}</dd>
          <dt>远程仓库</dt>
          <dd>{git.remote === undefined ? '没有配置，版本只保存在本机' : <code className="aho-code">{git.remote.url}</code>}</dd>
        </dl>
      </section>
      <section className="aho-section">
        <h3>未保存的改动</h3>
        {changed.length === 0 ? <p className="aho-hint">所有题目都已保存。</p> : (
          <>
            <ul className="aho-rows is-long">
              {changed.map((entry) => (
                <li key={entry.name}>
                  <strong>{entry.name}</strong>
                  <span className="aho-hint">{entry.saved ? `${entry.changed} 个文件有改动` : `还没有保存过，${entry.changed} 个文件`}</span>
                  <button type="button" className="aho-btn small" onClick={() => props.onOpenProblem(entry.name)}>查看</button>
                </li>
              ))}
            </ul>
            <div className="aho-form-actions">
              <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void run('git-save', '保存全部题目', { kind: 'git-save' })}>
                <CheckIcon size={13} />全部保存为一个版本
              </button>
            </div>
          </>
        )}
        {atRisk.length === 0 ? null : (
          <p className="aho-hint aho-warn">
            {atRisk.slice(0, 5).map((entry) => entry.name).join('、')}{atRisk.length > 5 ? ` 等 ${atRisk.length} 道题` : ''}没有生成器，又有测试数据没有保存。请在题目的「版本」中勾选「包含测试数据」，或另外备份。
          </p>
        )}
      </section>
      <PushSection git={git} disabled={disabled} run={run} />
    </div>
  )
}
