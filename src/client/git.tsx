/**
 * Versions of the problems, kept with git: unsaved changes, history, restoring and pushing.
 *
 * @module @muyangplus/algohone/client/git
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { GitChange, GitDiff, GitPushPlan, GitRemoteCheck, GitState, GitVersion, ProblemEntry } from '../api/contract.ts'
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

/** The versions were moved to a directory that cannot be read now. */
function LostRecords(props: { readonly lost: string; readonly reason: string | undefined; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const [path, setPath] = useState(props.lost)
  return (
    <section className="aho-section">
      <h3>找不到版本记录</h3>
      <p className="aho-hint aho-warn">{props.reason}</p>
      <label className="aho-field">
        <span>位置有变化时，填写它现在所在的文件夹</span>
        <input className="aho-input" value={path} spellCheck={false} onChange={(event) => setPath(event.target.value)} />
      </label>
      <div className="aho-form-actions">
        <button type="button" className="aho-btn primary" disabled={props.disabled || path.trim() === ''} onClick={() => void props.run('git-move', '重新连接版本记录', { kind: 'git-move', path })}>重新连接</button>
      </div>
    </section>
  )
}

/** Shown in place of the tools while the workbench has no usable repository. */
function GitSetup(props: { readonly git: GitState | null; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { git } = props
  if (git?.lost !== undefined) return <LostRecords lost={git.lost} reason={git.reason} disabled={props.disabled} run={props.run} />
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
        <p className="aho-hint">还没有设置远程仓库。先建一个<strong>私有</strong>仓库，再在上面的「远程仓库」中填写它的地址。</p>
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

const PLACES = {
  records: { label: '只搬版本记录', use: '题目留在原处，历史版本放到另一个文件夹', field: '版本记录保存到', example: '/mnt/d/题库版本', button: '搬到这里' },
  copy: { label: '原位不动，另存一份', use: '每次保存版本后，自动同步一份到另一个文件夹', field: '另存到', example: '/mnt/d/备份/题库.git', button: '开始另存' },
  all: { label: '整个题库一起搬', use: '题目和历史版本都换到新目录', field: '新的题库目录', example: '/mnt/d/题库', button: '搬到新目录' },
} as const

type Place = keyof typeof PLACES

/** Choose where the versions are kept. */
function PlaceForm(props: { readonly git: GitState; readonly disabled: boolean; readonly run: RunAction; readonly onClose: () => void }): ReactElement {
  const { git, disabled, run, onClose } = props
  const [place, setPlace] = useState<Place>('records')
  const [path, setPath] = useState('')
  const chosen = PLACES[place]
  const submit = (target: string): void => {
    const kind = ({ records: 'git-move', copy: 'git-copy', all: 'git-relocate' } as const)[place]
    void run(kind, chosen.label, { kind, path: target }).then((ok) => { if (ok) onClose() })
  }
  return (
    <div className="aho-inline-form">
      <div className="aho-choices" role="radiogroup" aria-label="保存位置">
        {(Object.keys(PLACES) as Place[]).map((key) => (
          <label key={key} className={key === place ? 'is-chosen' : undefined}>
            <input type="radio" name="aho-git-place" checked={key === place} disabled={disabled} onChange={() => setPlace(key)} />
            <strong>{PLACES[key].label}</strong>
            <span className="aho-hint">{PLACES[key].use}</span>
          </label>
        ))}
      </div>
      <label className="aho-field">
        <span>{chosen.field}</span>
        <input className="aho-input" value={path} spellCheck={false} placeholder={`例如 ${chosen.example}`} onChange={(event) => setPath(event.target.value)} />
      </label>
      {place === 'records' ? <p className="aho-hint">已有的版本先复制并核对，确认完整后才切换。文件夹所在的硬盘没有接上时，看不到历史，也不能保存版本。</p>
        : place === 'copy' ? <p className="aho-hint">包含已保存的全部版本，不含没有保存过的测试数据。不会联网，也不影响推送。</p>
          : <p className="aho-hint aho-warn">搬完要在新目录重新打开面板与 agent，正在进行的对话还指向旧目录。原目录会保留，确认没有问题后由你自己删除。</p>}
      <div className="aho-form-actions">
        {place === 'records' && git.moved === true ? <button type="button" className="aho-btn" disabled={disabled} onClick={() => submit('')}>搬回默认位置</button> : null}
        <button type="button" className="aho-btn" onClick={onClose}>取消</button>
        <button type="button" className="aho-btn primary" disabled={disabled || path.trim() === ''} onClick={() => submit(path)}>{chosen.button}</button>
      </div>
    </div>
  )
}

/** What the check of a new address found, in words. */
function RemoteNote(props: { readonly check: GitRemoteCheck }): ReactElement {
  const { check } = props
  const content = {
    new: '会在这个文件夹中创建一个接收推送的仓库。',
    empty: '可以访问，仓库是空的。',
    related: '可以访问，里面已有这个题库的版本。',
    other: '可以访问，但里面有本机没有的内容，直接推送会被拒绝。请换一个空仓库，或让 agent 先合并。',
    unreachable: `现在不能访问：${check.reason ?? ''}。仍然可以保存这个地址，推送前要先解决。`,
  }[check.content]
  return (
    <>
      <p className={check.content === 'other' || check.content === 'unreachable' ? 'aho-hint aho-warn' : 'aho-hint'}>{content}</p>
      {check.visibility === 'public' ? <p className="aho-form-error">这个仓库是公开的，推送后任何人都能看到题面、标程与数据。</p>
        : check.visibility === 'unknown' ? <p className="aho-hint aho-warn">无法确认这个仓库是否公开。请先在网页上确认它是私有的。</p>
          : check.visibility === 'private' ? <p className="aho-hint">这个仓库没有公开，不登录无法访问。</p> : null}
    </>
  )
}

/** Set or change the remote address: check it, then confirm. */
function RemoteForm(props: { readonly git: GitState; readonly disabled: boolean; readonly run: RunAction; readonly onClose: () => void }): ReactElement {
  const { git, disabled, run, onClose } = props
  const [url, setUrl] = useState('')
  const [check, setCheck] = useState<GitRemoteCheck | null>(null)
  const [stopping, setStopping] = useState(false)
  const apply = (address: string, title: string): void => {
    void run('git-remote', title, { kind: 'git-remote', url: address, confirm: true }).then((ok) => { if (ok) onClose() })
  }
  return (
    <div className="aho-inline-form">
      <label className="aho-field">
        <span>{git.remote === undefined ? '远程仓库地址' : '新的远程仓库地址'}</span>
        <input
          className="aho-input"
          value={url}
          spellCheck={false}
          placeholder="例如 git@github.com:用户名/仓库.git"
          onChange={(event) => { setUrl(event.target.value); setCheck(null) }}
        />
      </label>
      {check === null
        ? <p className="aho-hint">请使用<strong>私有</strong>仓库，也可以填本机文件夹的完整路径。登录交给本机的 git，带账号或密码的地址不会保存。</p>
        : <RemoteNote check={check} />}
      <div className="aho-form-actions">
        {git.remote === undefined ? null : (
          <button type="button" className={stopping ? 'aho-btn danger is-confirm' : 'aho-btn'} disabled={disabled} onClick={() => { if (stopping) apply('', '停用远程仓库'); else setStopping(true) }}>
            {stopping ? '确认停用？' : '停用远程仓库'}
          </button>
        )}
        <button type="button" className="aho-btn" onClick={onClose}>取消</button>
        {check === null ? (
          <button
            type="button"
            className="aho-btn primary"
            disabled={disabled || url.trim() === ''}
            onClick={() => void run('git-remote', '检查远程仓库', { kind: 'git-remote', url }, (outcome) => { if (outcome.remote !== undefined) setCheck(outcome.remote) })}
          >
            检查地址
          </button>
        ) : (
          <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => apply(url, git.remote === undefined ? '设置远程仓库' : '更换远程仓库')}>
            {git.remote === undefined ? '使用这个地址' : '更换'}
          </button>
        )}
      </div>
    </div>
  )
}

/** Where the versions are kept and pushed to, with the forms to change both. */
function RepositorySection(props: { readonly git: GitState; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { git, disabled, run } = props
  const [open, setOpen] = useState<'place' | 'remote' | null>(null)
  const { copy } = git
  /** The other form may have been opened while an action ran. */
  const close = (form: 'place' | 'remote'): void => setOpen((now) => (now === form ? null : now))
  const toggle = (form: 'place' | 'remote'): void => setOpen(open === form ? null : form)
  return (
    <section className="aho-section">
      <h3>仓库</h3>
      {git.blocked === undefined ? null : <p className="aho-hint aho-warn">{git.blocked}</p>}
      {git.successor === undefined ? null : <p className="aho-hint aho-warn">这个题库已经搬到 {git.successor}，这里是保留的旧目录。请在新目录打开面板，以免两边各改各的。</p>}
      <dl className="aho-kv">
        <dt>{git.moved === true ? '题目目录' : '位置'}</dt>
        <dd className="is-editable">
          <code className="aho-code">{git.top}</code>
          {git.records === undefined || git.moved === true ? null : <button type="button" className="aho-btn small" aria-expanded={open === 'place'} onClick={() => toggle('place')}>更改</button>}
        </dd>
        {git.moved !== true ? null : (
          <>
            <dt>版本记录</dt>
            <dd className="is-editable">
              <code className="aho-code">{git.records}</code>
              <button type="button" className="aho-btn small" aria-expanded={open === 'place'} onClick={() => toggle('place')}>更改</button>
            </dd>
          </>
        )}
        {copy === undefined ? null : (
          <>
            <dt>另存一份</dt>
            <dd className="is-editable">
              <code className="aho-code">{copy.path}</code>
              <span className={copy.status === 'current' ? 'aho-hint' : 'aho-hint aho-warn'}>
                {{ current: '已同步', behind: '有版本还没有同步', missing: '现在读不到，请检查硬盘是否接上' }[copy.status]}
              </span>
              {copy.status !== 'behind' ? null : <button type="button" className="aho-btn small" disabled={disabled} onClick={() => void run('git-copy', '同步另存的一份', { kind: 'git-copy', path: copy.path })}>立即同步</button>}
              <button type="button" className="aho-btn small" title="已经另存的内容会保留" disabled={disabled} onClick={() => void run('git-copy', '停止另存', { kind: 'git-copy', path: '' })}>停止</button>
            </dd>
          </>
        )}
        <dt>分支</dt>
        <dd>{git.branch ?? '无'}</dd>
        <dt>远程仓库</dt>
        <dd className="is-editable">
          {git.remote === undefined ? '没有设置，版本只保存在本机' : <code className="aho-code">{git.remote.url}</code>}
          <button type="button" className="aho-btn small" aria-expanded={open === 'remote'} onClick={() => toggle('remote')}>{git.remote === undefined ? '设置' : '更换'}</button>
        </dd>
      </dl>
      {open === 'place' ? <PlaceForm git={git} disabled={disabled} run={run} onClose={() => close('place')} /> : null}
      {open === 'remote' ? <RemoteForm git={git} disabled={disabled} run={run} onClose={() => close('remote')} /> : null}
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
      <RepositorySection git={git} disabled={props.disabled} run={run} />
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
