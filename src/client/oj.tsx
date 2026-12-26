/**
 * OJ page: connections, credentials, and the sign-in check.
 *
 * @module @muyangplus/algohone/client/oj
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { OJ_LABELS, choosesIds } from '../api/contract.js'
import type { CredentialStatus, OjKind, OjProfile, WorkbenchState } from '../api/contract.js'
import { DEFAULT_RULE, ID_VARIABLES, assignIds, ruleProblem } from '../api/numbering.js'
import { CredentialForm, PASTE_LABEL, RememberCheck, SecretField, SignInModes, signIn, signInHint, usualCredentialName } from './credential.js'
import type { SignInMode } from './credential.js'
import { CheckIcon, PlugIcon, PlusIcon, TrashIcon } from './icons.js'
import { LanguageMap } from './languages.js'
import { DetailHead, Dot, SplitView } from './layout.js'
import type { RunAction } from './shared.js'

/** The account each OJ needs for managing problems. */
const ACCOUNT_HINTS: Readonly<Partial<Record<OjKind, string>>> = { syncoj: '管理员', domjudge: '有 admin 角色的账号', qduoj: '能管理题目的管理员', uoj: '超级管理员' }

/** Form draft of an OJ connection. */
interface OjDraft {
  id: string
  kind: OjKind
  name: string
  base: string
  mode: SignInMode
  user: string
  credentialEnv: string
  /** Password, cookie or token typed into the form. */
  secret: string
  remember: boolean
  route: '' | 'direct' | 'proxy'
  proxy: string
  idRule: string
}

/** First of `base-1`, `base-2`… that no connection uses. */
function nextProfileId(kind: OjKind, profiles: readonly OjProfile[]): string {
  let index = 1
  while (profiles.some((profile) => profile.id === `${kind}-${index}`)) index += 1
  return `${kind}-${index}`
}

/** Credential name of a connection: the usual environment variable, numbered when another connection has it. */
function nextCredentialName({ id, kind, mode }: Pick<OjDraft, 'id' | 'kind' | 'mode'>, profiles: readonly OjProfile[]): string {
  const usual = usualCredentialName(kind, mode)
  let name = usual
  for (let index = 2; profiles.some((profile) => profile.id !== id && profile.credentialEnv === name); index += 1) name = `${usual}_${index}`
  return name
}

/** Whether a connection is signed in, and by what. */
function credentialLabel(status: CredentialStatus | undefined, name: string): string {
  if (status?.configured !== true) return '尚未登录'
  const kept = status.source === 'memory' ? '，关闭面板后需要重新登录' : ''
  if (status.remembered === true) return '已记住密码，失效后自动重新登录'
  if (status.signedIn === true) return `已登录${kept}`
  return status.source === 'env' ? `使用环境变量 ${name}` : `已保存密码${kept}`
}

const EMPTY_DRAFT: OjDraft = { id: '', kind: 'hydro', name: '', base: '', mode: 'password', user: '', credentialEnv: '', secret: '', remember: false, route: '', proxy: '', idRule: '' }

/** Two problems by the rule being typed, or how to write one. */
function IdRuleHint({ kind, rule }: { readonly kind: OjKind; readonly rule: string }): ReactElement {
  if (rule === '') return <span className="aho-hint">留空则接着 OJ 上已有的编号。可以填写起始编号，例如 {DEFAULT_RULE}，也可以使用 {[...ID_VARIABLES, '编号'].map((name) => `{{${name}}}`).join(' ')}</span>
  const problem = ruleProblem(kind, rule)
  if (problem !== undefined) return <span className="aho-hint aho-warn">{problem}</span>
  const ids = assignIds(kind, rule, [{ path: 'week1/apple', difficulty: 2 }, { path: 'week1/pear', difficulty: 3 }], []).items.map(({ id }) => id)
  return <span className="aho-hint">例如 week1/apple（难度 2）与 week1/pear（难度 3）的编号是 {ids.join('、')}</span>
}

/** Which way the panel reaches an OJ. */
function routeLabel({ route, proxy }: OjProfile): string {
  return route === undefined ? '自动' : route === 'direct' ? '直连' : `走代理 ${proxy ?? '（系统代理）'}`
}

/** OJ tab: profiles, credentials, sign-in check, add/edit form. */
export function OjTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
  /** Opened from another page to add a connection. */
  readonly startNew: boolean
  /** A new connection was saved, and signed in to when a credential was given. */
  readonly onConnected: () => void
}): ReactElement {
  const profiles = props.state.oj?.profiles ?? []
  const [draft, setDraft] = useState<OjDraft | null>(props.startNew ? EMPTY_DRAFT : null)
  const [profileId, setProfileId] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [secretFor, setSecretFor] = useState<string | null>(null)
  const disabled = props.busy !== null

  useEffect(() => {
    if (pendingDelete === null) return undefined
    const timer = setTimeout(() => setPendingDelete(null), 5000)
    return () => clearTimeout(timer)
  }, [pendingDelete])

  const openNew = (): void => {
    setDraft(EMPTY_DRAFT)
    setEditing(false)
    setFormError(null)
    setPendingDelete(null)
  }

  const openEdit = (profile: OjProfile): void => {
    setDraft({
      id: profile.id,
      kind: profile.kind,
      name: profile.name,
      base: profile.base,
      mode: profile.user === '' ? 'token' : 'password',
      user: profile.user,
      credentialEnv: profile.credentialEnv,
      secret: '',
      remember: props.state.credentials[profile.id]?.remembered === true,
      route: profile.route ?? '',
      proxy: profile.proxy ?? '',
      idRule: profile.idRule ?? '',
    })
    setEditing(true)
    setFormError(null)
    setPendingDelete(null)
  }

  const submit = (): void => {
    if (draft === null) return
    const id = draft.id.trim() || nextProfileId(draft.kind, profiles)
    const base = draft.base.trim()
    const name = draft.name.trim() || base.replace(/^https?:\/\//i, '').replace(/\/.*$/, '') || id
    if (/\s/.test(id)) {
      setFormError('连接 id 不能包含空白字符')
      return
    }
    if (base === '') {
      setFormError('请填写实例地址（base）')
      return
    }
    if (!/^https?:\/\//i.test(base)) {
      setFormError('实例地址需以 http:// 或 https:// 开头')
      return
    }
    if (draft.mode === 'password' && draft.user.trim() === '') {
      setFormError(`请填写用户名，或改用「${PASTE_LABEL}」`)
      return
    }
    const idRule = choosesIds(draft.kind) ? draft.idRule.trim() : ''
    const wrongRule = idRule === '' ? undefined : ruleProblem(draft.kind, idRule)
    if (wrongRule !== undefined) {
      setFormError(wrongRule)
      return
    }
    const profile: OjProfile = {
      id,
      kind: draft.kind,
      name,
      base,
      user: draft.mode === 'password' ? draft.user.trim() : '',
      credentialEnv: draft.credentialEnv.trim() || nextCredentialName(draft, profiles),
      ...(draft.route === '' ? {} : { route: draft.route }),
      ...(draft.route === 'proxy' && draft.proxy.trim() !== '' ? { proxy: draft.proxy.trim() } : {}),
      ...(idRule === '' ? {} : { idRule }),
    }
    const { mode, secret } = draft
    const remember = draft.remember && props.state.rememberProblem === null
    setFormError(null)
    void props.run(`oj-save:${id}`, `保存 OJ 连接 ${name}`, { kind: 'oj-save', profile })
      .then(async (ok) => {
        if (!ok) return
        setDraft(null)
        setEditing(false)
        setProfileId(id)
        const given = secret.trim() !== ''
        const signedIn = !given || await signIn(props.run, profile, mode, secret, remember)
        // A failed sign-in stays on this page, where it can be tried again.
        setSecretFor(signedIn ? null : id)
        if (signedIn && !editing) props.onConnected()
      })
  }

  const profile = profiles.find((entry) => entry.id === profileId)
    ?? profiles.find((entry) => entry.id === props.state.oj.activeProfileId) ?? profiles[0]
  const isActive = profile !== undefined && profile.id === props.state.oj.activeProfileId
  const credential = profile === undefined ? undefined : props.state.credentials[profile.id]
  const form = draft === null ? null : (
        <section className="aho-form">
          <h2 className="aho-card-title">{editing ? `编辑连接 ${draft.id}` : '新增 OJ 连接'}</h2>
          <div className="aho-form-grid">
            <label className="aho-field">
              <span>OJ 类型</span>
              <select
                className="aho-select"
                value={draft.kind}
                onChange={(event) => setDraft({ ...draft, kind: event.target.value as OjKind, credentialEnv: '', secret: '' })}
              >
                {Object.entries(OJ_LABELS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
              </select>
            </label>
            <label className="aho-field">
              <span>网址</span>
              <input
                className="aho-input"
                value={draft.base}
                onChange={(event) => setDraft({ ...draft, base: event.target.value })}
                placeholder={draft.kind === 'syncoj' ? 'http://192.168.1.10:8000' : `https://${draft.kind}.example.com`}
              />
              {draft.kind === 'hydro' ? <span className="aho-hint">非默认域写成 https://hydro.example.com/d/域名</span> : null}
            </label>
            <label className="aho-field">
              <span>显示名称</span>
              <input
                className="aho-input"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                placeholder="留空则使用网址"
              />
            </label>
            {!choosesIds(draft.kind) ? null : (
              <label className="aho-field">
                <span>题目编号规则</span>
                <input
                  className="aho-input"
                  value={draft.idRule}
                  onChange={(event) => setDraft({ ...draft, idRule: event.target.value })}
                  placeholder="自动"
                />
                <IdRuleHint kind={draft.kind} rule={draft.idRule.trim()} />
              </label>
            )}
          </div>
          <div className="aho-sign-in">
            <SignInModes value={draft.mode} onChange={(mode) => setDraft({ ...draft, mode, credentialEnv: '', secret: '' })} />
            <div className="aho-form-grid">
              {draft.mode === 'token' ? null : (
                <label className="aho-field">
                  <span>用户名</span>
                  <input
                    className="aho-input"
                    autoComplete="off"
                    value={draft.user}
                    onChange={(event) => setDraft({ ...draft, user: event.target.value })}
                    placeholder={ACCOUNT_HINTS[draft.kind]}
                  />
                </label>
              )}
              <SecretField
                mode={draft.mode}
                value={draft.secret}
                onChange={(secret) => setDraft({ ...draft, secret })}
                placeholder={editing ? '留空则不重新登录' : '可以留空，之后再登录'}
              />
            </div>
            {draft.mode === 'password' ? <RememberCheck checked={draft.remember} onChange={(remember) => setDraft({ ...draft, remember })} /> : null}
            <p className="aho-hint">
              {signInHint(draft.kind, draft.mode, draft.remember && props.state.rememberProblem === null)}
              {draft.mode === 'password' && draft.remember && props.state.rememberProblem === null ? null : props.state.host === 'dsh' && (draft.kind !== 'domjudge' || draft.mode === 'token') ? '登录状态由 DeepSeek Harness 的凭据服务保存。' : '登录状态只留在内存中，关闭面板后需要重新登录。'}
            </p>
          </div>
          <details className="aho-notes">
            <summary>高级设置</summary>
            <div className="aho-form-grid">
              <label className="aho-field">
                <span>网络线路</span>
                <select className="aho-select" value={draft.route} onChange={(event) => setDraft({ ...draft, route: event.target.value as OjDraft['route'] })}>
                  <option value="">自动（按系统代理设置）</option>
                  <option value="proxy">走代理</option>
                  <option value="direct">直连</option>
                </select>
              </label>
              {draft.route !== 'proxy' ? null : (
                <label className="aho-field">
                  <span>代理地址</span>
                  <input className="aho-input" value={draft.proxy} onChange={(event) => setDraft({ ...draft, proxy: event.target.value })} placeholder="http://127.0.0.1:7890" />
                  <span className="aho-hint">留空则使用系统代理。只支持 HTTP 代理</span>
                </label>
              )}
              <label className="aho-field">
                <span>连接 id</span>
                <input
                  className="aho-input"
                  value={draft.id}
                  disabled={editing}
                  onChange={(event) => setDraft({ ...draft, id: event.target.value })}
                  placeholder={nextProfileId(draft.kind, profiles)}
                />
                <span className="aho-hint">{editing ? '保存后不能修改' : '只在本机使用，不能包含空格'}</span>
              </label>
              <label className="aho-field">
                <span>凭据名</span>
                <input
                  className="aho-input"
                  value={draft.credentialEnv}
                  onChange={(event) => setDraft({ ...draft, credentialEnv: event.target.value })}
                  placeholder={nextCredentialName(draft, profiles)}
                />
                <span className="aho-hint">没有在上面登录时，使用同名的环境变量</span>
              </label>
            </div>
          </details>
          {formError === null ? null : <div className="aho-form-error">{formError}</div>}
          <div className="aho-form-actions">
            <button type="button" className="aho-btn ghost" onClick={() => setDraft(null)}>取消</button>
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={submit}>
              {draft.secret.trim() !== '' ? '保存并登录' : editing ? '保存修改' : '保存连接'}
            </button>
          </div>
        </section>
  )

  if (profile === undefined && form === null) {
    return (
      <div className="aho-page">
        <div className="aho-placeholder">
          <h2>还没有 OJ 连接</h2>
          <p>新增 Hydro、HOJ、SyncOJ、DOMjudge、QDUOJ 或 UOJ 连接后，就可以在「题目」页直接发布。</p>
          <button type="button" className="aho-btn primary" onClick={openNew} disabled={disabled}>
            <PlusIcon size={13} />新增连接
          </button>
        </div>
      </div>
    )
  }

  return (
    <SplitView
      label="OJ 连接列表"
      items={profiles.map((entry) => ({
        key: entry.id,
        title: entry.name,
        meta: <><Dot tone={props.state.credentials[entry.id]?.configured === true ? 'ok' : 'warn'} />{OJ_LABELS[entry.kind]}</>,
        extra: <span className="aho-item-note">{entry.base.replace(/^https?:\/\//i, '')}</span>,
      }))}
      selected={draft !== null && !editing ? undefined : profile?.id}
      onSelect={(id) => { setProfileId(id); setDraft(null); setSecretFor(null); setPendingDelete(null) }}
      forceOpen={draft !== null}
      onBack={() => setDraft(null)}
      top={(
        <div className="aho-list-top">
          <button type="button" className="aho-btn" onClick={openNew} disabled={disabled}>
            <PlusIcon size={13} />新增连接
          </button>
        </div>
      )}
      empty={<p className="aho-list-empty">保存后显示在这里</p>}
    >
      {form ?? (profile === undefined ? null : (
        <>
          <DetailHead title={profile.name} note={`${OJ_LABELS[profile.kind]}${isActive ? '，默认连接' : ''}`}>
            {isActive ? null : (
              <button
                type="button"
                className="aho-btn"
                disabled={disabled}
                onClick={() => void props.run(`oj-active:${profile.id}`, `设为默认连接 ${profile.name}`, { kind: 'oj-set-active', id: profile.id })}
              >
                设为默认
              </button>
            )}
            <button type="button" className="aho-btn" disabled={disabled} onClick={() => openEdit(profile)}>编辑</button>
            <button
              type="button"
              className={pendingDelete === profile.id ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
              disabled={disabled}
              onClick={() => {
                if (pendingDelete !== profile.id) {
                  setPendingDelete(profile.id)
                  return
                }
                setPendingDelete(null)
                void props.run(`oj-delete:${profile.id}`, `删除连接 ${profile.name}`, { kind: 'oj-delete', id: profile.id })
              }}
            >
              <TrashIcon size={13} />{pendingDelete === profile.id ? '确认删除？' : '删除'}
            </button>
          </DetailHead>
          <dl className="aho-kv is-roomy">
            <dt>地址</dt>
            <dd>{profile.base}</dd>
            <dt>用户名</dt>
            <dd>{profile.user === '' ? '不需要，使用粘贴的登录信息' : profile.user}</dd>
            <dt>登录</dt>
            <dd className={credential?.configured === true ? 'aho-ok' : 'aho-warn'}>{credentialLabel(credential, profile.credentialEnv)}</dd>
            {!choosesIds(profile.kind) ? null : (
              <>
                <dt>题目编号</dt>
                <dd>{profile.idRule === undefined ? '自动，接着 OJ 上已有的编号' : profile.idRule}</dd>
              </>
            )}
            <dt>网络线路</dt>
            <dd>{routeLabel(profile)}</dd>
            <dt>连接 id</dt>
            <dd><code className="aho-code">{profile.id}</code></dd>
          </dl>
          <LanguageMap profile={profile} configured={credential?.configured === true} disabled={disabled} run={props.run} />
          <div className="aho-row">
            <button
              type="button"
              className="aho-btn primary"
              disabled={disabled || credential?.configured !== true}
              onClick={() => void props.run(`oj-login:${profile.id}`, `登录检查 ${profile.name}`, { kind: 'oj-login', id: profile.id })}
            >
              <CheckIcon size={13} />登录检查
            </button>
            <button
              type="button"
              className="aho-btn"
              disabled={disabled}
              onClick={() => void props.run(`oj-test:${profile.id}`, `连接测试 ${profile.name}`, { kind: 'oj-test', id: profile.id })}
            >
              <PlugIcon size={13} />连接测试
            </button>
            {credential?.configured !== true ? null : (
              <button
                type="button"
                className="aho-btn"
                disabled={disabled}
                onClick={() => { setSecretFor((current) => (current === profile.id ? null : profile.id)) }}
              >
                重新登录
              </button>
            )}
          </div>
          {credential?.configured !== true ? (
            <CredentialForm key={profile.id} profile={profile} disabled={disabled} run={props.run} />
          ) : secretFor === profile.id ? (
            <CredentialForm key={profile.id} profile={profile} disabled={disabled} run={props.run} remembered={credential.remembered === true} onSaved={() => setSecretFor(null)}>
              <button
                type="button"
                className="aho-btn"
                disabled={disabled}
                onClick={() => {
                  setSecretFor(null)
                  void props.run(`oj-credential:${profile.id}`, `清除 ${profile.name} 的登录状态`, { kind: 'oj-credential-clear', id: profile.id })
                }}
              >
                {credential.remembered === true ? '清除登录状态与密码' : '清除登录状态'}
              </button>
              <button type="button" className="aho-btn ghost" onClick={() => setSecretFor(null)}>取消</button>
            </CredentialForm>
          ) : null}
          <p className="aho-hint">
            没有在面板中登录时，使用环境变量 <code className="aho-code">{profile.credentialEnv}</code>。{credential?.remembered === true ? '' : props.state.host === 'dsh'
              ? '面板中的登录状态由 DeepSeek Harness 的凭据服务保存。'
              : '面板中的登录状态只留在内存中，关闭面板后需要重新登录。'}
          </p>
        </>
      ))}
    </SplitView>
  )
}
