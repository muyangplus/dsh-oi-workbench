/**
 * Signing in to one OJ connection, with a password or with a login copied from the browser, wherever it turns out to be missing.
 *
 * @module @muyangplus/algohone/client/credential
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { OJ_LABELS } from '../api/contract.js'
import type { OjKind, OjProfile } from '../api/contract.js'
import type { RunAction } from './shared.js'

/** How to sign in: with a user name and password, or with a login copied from the browser. */
export type SignInMode = 'password' | 'token'

const COPY_REQUEST = '在浏览器中登录后，按 F12 打开「网络」并刷新页面，右键任一请求，选择「复制为 cURL」，整段粘贴到这里。只复制 Cookie 也可以，会自动识别。'

const PASTE_HINTS: Readonly<Record<OjKind, string>> = {
  hydro: COPY_REQUEST,
  hoj: '在浏览器中登录后，按 F12 打开「网络」并刷新页面，右键网址含 /api/ 的请求，选择「复制为 cURL」，整段粘贴到这里，会自动识别。登录状态一天后失效。',
  syncoj: '在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发，粘贴到这里。',
  domjudge: `${COPY_REQUEST}约半小时不用就会失效，经常使用时建议用账号密码。`,
  qduoj: `${COPY_REQUEST}开启了两步验证的账号只能用这种方式。`,
  uoj: COPY_REQUEST,
}

const ONCE = '密码只用来登录这一次，不保存。'

const PASSWORD_HINTS: Readonly<Record<OjKind, string>> = {
  hydro: ONCE,
  hoj: `${ONCE}HOJ 的登录状态一天后失效，到时需要重新登录。`,
  syncoj: `${ONCE}登录时签发一个 7 天有效、可用于全部场次的访问令牌，可以在 SyncOJ 中吊销。`,
  domjudge: 'DOMjudge 的登录状态很快失效，所以密码会留在内存中，每次使用时重新登录，不写入磁盘。',
  qduoj: ONCE,
  uoj: ONCE,
}

export function signInHint(kind: OjKind, mode: SignInMode): string {
  return mode === 'password' ? PASSWORD_HINTS[kind] : PASTE_HINTS[kind]
}

/** Usual environment variable for the credential of a connection. */
export function usualCredentialName(kind: OjKind, mode: SignInMode): string {
  if (kind === 'syncoj') return 'SYNCOJ_TOKEN'
  return `${kind.toUpperCase()}_${mode === 'password' ? 'PASSWORD' : kind === 'hoj' ? 'TOKEN' : 'COOKIE'}`
}

/** Name of signing in with text copied from the browser. */
export const PASTE_LABEL = '粘贴登录信息'

export function SignInModes(props: { readonly value: SignInMode; readonly onChange: (mode: SignInMode) => void }): ReactElement {
  return (
    <div className="aho-switch" role="group" aria-label="登录方式">
      {(['password', 'token'] as const).map((mode) => (
        <button key={mode} type="button" aria-pressed={props.value === mode} onClick={() => props.onChange(mode)}>
          {mode === 'password' ? '账号密码' : PASTE_LABEL}
        </button>
      ))}
    </div>
  )
}

/** The password, or a masked field that keeps the line breaks of pasted text. */
export function SecretField(props: { readonly mode: SignInMode; readonly value: string; readonly onChange: (value: string) => void; readonly placeholder?: string }): ReactElement {
  const { mode, value, onChange, placeholder } = props
  return (
    <label className="aho-field">
      <span>{mode === 'password' ? '密码' : PASTE_LABEL}</span>
      {mode === 'password'
        ? <input className="aho-input" type="password" autoComplete="off" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
        : <textarea className="aho-input aho-textarea aho-masked" rows={2} autoComplete="off" spellCheck={false} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />}
    </label>
  )
}

/** Sign in to a saved connection. Resolves to whether it worked. */
export async function signIn(run: RunAction, profile: OjProfile, mode: SignInMode, secret: string): Promise<boolean> {
  const title = `登录 ${profile.name || OJ_LABELS[profile.kind]}`
  if (mode === 'password') return run(`oj-login:${profile.id}`, title, { kind: 'oj-sign-in', id: profile.id, password: secret })
  return await run(`oj-credential:${profile.id}`, title, { kind: 'oj-credential-set', id: profile.id, value: secret, token: true })
    && await run(`oj-login:${profile.id}`, title, { kind: 'oj-login', id: profile.id })
}

export function CredentialForm(props: {
  readonly profile: OjProfile
  readonly disabled: boolean
  readonly run: RunAction
  readonly onSaved?: () => void
  /** More buttons. */
  readonly children?: ReactNode
}): ReactElement {
  const { profile, run } = props
  const [mode, setMode] = useState<SignInMode>(profile.user === '' ? 'token' : 'password')
  const [user, setUser] = useState(profile.user)
  const [secret, setSecret] = useState('')
  const byPassword = mode === 'password'

  const submit = async (): Promise<void> => {
    const name = byPassword ? user.trim() : profile.user
    const next = name === profile.user ? profile : {
      ...profile,
      user: name,
      // The variable holds a password once there is a user name.
      credentialEnv: profile.user === '' ? profile.credentialEnv.replace(usualCredentialName(profile.kind, 'token'), usualCredentialName(profile.kind, 'password')) : profile.credentialEnv,
    }
    setSecret('')
    if (next !== profile && !await run(`oj-save:${profile.id}`, `保存 OJ 连接 ${profile.name}`, { kind: 'oj-save', profile: next })) return
    if (await signIn(run, next, mode, secret)) props.onSaved?.()
  }

  return (
    <form
      className="aho-sign-in"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <SignInModes value={mode} onChange={(next) => { setMode(next); setSecret('') }} />
      <div className="aho-fields">
        {byPassword ? (
          <label className="aho-field">
            <span>用户名</span>
            <input className="aho-input" autoComplete="off" value={user} onChange={(event) => setUser(event.target.value)} />
          </label>
        ) : null}
        <SecretField mode={mode} value={secret} onChange={setSecret} />
        <button type="submit" className="aho-btn primary" disabled={props.disabled || secret.trim() === '' || (byPassword && user.trim() === '')}>登录</button>
        {props.children}
      </div>
      <p className="aho-hint">{signInHint(profile.kind, mode)}</p>
    </form>
  )
}
