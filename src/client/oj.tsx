/**
 * OJ page: connections, credentials, and the sign-in check.
 *
 * @module @muyangplus/algohone/client/oj
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { OJ_LABELS, isBasicOj } from '../api/contract.js'
import type { BasicOjKind, CredentialStatus, OjKind, OjProfile, WorkbenchState } from '../api/contract.js'
import { CredentialForm, saveCredential, secretKind } from './credential.js'
import { CheckIcon, PlugIcon, PlusIcon, TrashIcon } from './icons.js'
import { DetailHead, Dot, SplitView } from './layout.js'
import type { RunAction } from './shared.js'

/** The account each OJ needs for managing problems. */
const ACCOUNT_HINTS: Readonly<Record<BasicOjKind, string>> = { domjudge: '有 admin 角色的账号', qduoj: '能管理题目的管理员', uoj: '超级管理员' }

/** Form draft of an OJ connection. */
interface OjDraft {
  id: string
  kind: OjKind
  name: string
  base: string
  user: string
  credentialEnv: string
  /** Password, cookie or token typed into the form. */
  secret: string
}

/** First of `base-1`, `base-2`… that no connection uses. */
function nextProfileId(kind: OjKind, profiles: readonly OjProfile[]): string {
  let index = 1
  while (profiles.some((profile) => profile.id === `${kind}-${index}`)) index += 1
  return `${kind}-${index}`
}

/** Credential name for a new connection: the usual environment variable, numbered when another connection has it. */
function nextCredentialName({ kind, user }: Pick<OjDraft, 'kind' | 'user'>, profiles: readonly OjProfile[]): string {
  const usual = kind === 'syncoj' ? 'SYNCOJ_TOKEN' : `${kind.toUpperCase()}_${user.trim() !== '' || isBasicOj(kind) ? 'PASSWORD' : kind === 'hydro' ? 'COOKIE' : 'TOKEN'}`
  let name = usual
  for (let index = 2; profiles.some((profile) => profile.credentialEnv === name); index += 1) name = `${usual}_${index}`
  return name
}

/** Where a credential currently comes from. */
function credentialLabel(status: CredentialStatus | undefined): string {
  if (status?.configured !== true) return '尚未填写'
  if (status.source === 'memory') return '已填写，仅本次有效'
  if (status.source === 'file') return '已保存'
  return '已由环境提供'
}

const EMPTY_DRAFT: OjDraft = { id: '', kind: 'hydro', name: '', base: '', user: '', credentialEnv: '', secret: '' }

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
      user: profile.user,
      credentialEnv: profile.credentialEnv,
      secret: '',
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
    if (isBasicOj(draft.kind) && draft.user.trim() === '') {
      setFormError(`请填写 ${OJ_LABELS[draft.kind]} 的管理员用户名`)
      return
    }
    const profile: OjProfile = {
      id,
      kind: draft.kind,
      name,
      base,
      user: draft.kind === 'syncoj' ? '' : draft.user.trim(),
      credentialEnv: draft.credentialEnv.trim() || nextCredentialName(draft, profiles),
    }
    const secret = draft.secret.trim()
    setFormError(null)
    void props.run(`oj-save:${id}`, `保存 OJ 连接 ${name}`, { kind: 'oj-save', profile })
      .then(async (ok) => {
        if (!ok) return
        setDraft(null)
        setEditing(false)
        setProfileId(id)
        // A failed sign-in stays on this page, where the credential can be entered again.
        if ((secret === '' || await saveCredential(props.run, profile, secret)) && !editing) props.onConnected()
      })
  }

  const profile = profiles.find((entry) => entry.id === profileId)
    ?? profiles.find((entry) => entry.id === props.state.oj.activeProfileId) ?? profiles[0]
  const isActive = profile !== undefined && profile.id === props.state.oj.activeProfileId
  const credential = profile === undefined ? undefined : props.state.credentials[profile.credentialEnv]
  const form = draft === null ? null : (
        <section className="aho-form">
          <h2 className="aho-card-title">{editing ? `编辑连接 ${draft.id}` : '新增 OJ 连接'}</h2>
          <div className="aho-form-grid">
            <label className="aho-field">
              <span>OJ 类型</span>
              <select
                className="aho-select"
                value={draft.kind}
                onChange={(event) => setDraft({ ...draft, kind: event.target.value as OjKind })}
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
            {draft.kind === 'syncoj' ? null : (
              <label className="aho-field">
                <span>用户名</span>
                <input
                  className="aho-input"
                  value={draft.user}
                  onChange={(event) => setDraft({ ...draft, user: event.target.value })}
                  placeholder={isBasicOj(draft.kind) ? ACCOUNT_HINTS[draft.kind] : `留空则改用 ${draft.kind === 'hydro' ? 'Cookie' : 'Token'}`}
                />
              </label>
            )}
            <label className="aho-field">
              <span>{secretKind({ kind: draft.kind, user: draft.kind === 'syncoj' ? '' : draft.user })}</span>
              <input
                className="aho-input"
                type="password"
                autoComplete="off"
                value={draft.secret}
                onChange={(event) => setDraft({ ...draft, secret: event.target.value })}
                placeholder={editing ? '留空则不修改' : '可以留空，之后再填'}
              />
              <span className="aho-hint">
                {draft.kind === 'syncoj' ? '在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发。' : ''}
                {props.state.host === 'dsh' ? '由 DeepSeek Harness 的凭据服务保存。' : '只留在内存中，关闭面板后失效。'}
              </span>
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
          </div>
          <details className="aho-notes">
            <summary>高级设置</summary>
            <div className="aho-form-grid">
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
                <span className="aho-hint">已经设置同名环境变量时直接使用它，不需要在上面填写</span>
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
        meta: <><Dot tone={props.state.credentials[entry.credentialEnv]?.configured === true ? 'ok' : 'warn'} />{OJ_LABELS[entry.kind]}</>,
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
            <dd>{profile.user === '' ? '（未设置）' : profile.user}</dd>
            <dt>凭据</dt>
            <dd>
              <code className="aho-code">{profile.credentialEnv === '' ? '（未设置）' : profile.credentialEnv}</code>
              {' '}<span className={credential?.configured === true ? 'aho-ok' : 'aho-warn'}>{credentialLabel(credential)}</span>
            </dd>
            <dt>连接 id</dt>
            <dd><code className="aho-code">{profile.id}</code></dd>
          </dl>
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
            <button
              type="button"
              className="aho-btn"
              disabled={disabled || profile.credentialEnv === ''}
              onClick={() => { setSecretFor((current) => (current === profile.id ? null : profile.id)) }}
            >
              填写凭据
            </button>
          </div>
          {secretFor === profile.id ? (
            <CredentialForm profile={profile} disabled={disabled} run={props.run} onSaved={() => setSecretFor(null)}>
              <button
                type="button"
                className="aho-btn"
                disabled={disabled}
                onClick={() => {
                  setSecretFor(null)
                  void props.run(`oj-credential:${profile.id}`, `清除凭据 ${profile.credentialEnv}`, { kind: 'oj-credential-clear', id: profile.id })
                }}
              >
                清除已填写的凭据
              </button>
              <button type="button" className="aho-btn ghost" onClick={() => setSecretFor(null)}>取消</button>
            </CredentialForm>
          ) : null}
          <p className="aho-hint">
            连接只记录凭据名。{props.state.host === 'dsh'
              ? '在这里填写的凭据交给 DeepSeek Harness 的凭据服务保存。'
              : '凭据取自同名环境变量；在这里填写的只留在内存中，关闭面板后失效。'}
          </p>
        </>
      ))}
    </SplitView>
  )
}
