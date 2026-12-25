/**
 * Signing in to one OJ connection, with a password or with a cookie or token, wherever it turns out to be missing.
 *
 * @module @muyangplus/algohone/client/credential
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { OJ_LABELS, TOKEN_LABELS } from '../api/contract.js'
import type { OjKind, OjProfile } from '../api/contract.js'
import type { RunAction } from './shared.js'

/** How to sign in: with a user name and password, or with a cookie or token. */
export type SignInMode = 'password' | 'token'

const COPY_COOKIE = '在浏览器中登录后，打开开发者工具的「网络」，刷新页面，从任一请求的请求头中复制 Cookie 的值。'

const TOKEN_HINTS: Readonly<Record<OjKind, string>> = {
  hydro: COPY_COOKIE,
  hoj: '在浏览器中登录后，打开开发者工具的「网络」，从请求头中复制 Authorization 的值，一天后失效。',
  syncoj: '在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发。',
  domjudge: `${COPY_COOKIE}约半小时不用就会失效，经常使用时建议用账号密码。`,
  qduoj: `${COPY_COOKIE}开启了两步验证的账号只能用这种方式。`,
  uoj: COPY_COOKIE,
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
  return mode === 'password' ? PASSWORD_HINTS[kind] : TOKEN_HINTS[kind]
}

/** Usual environment variable for the credential of a connection. */
export function usualCredentialName(kind: OjKind, mode: SignInMode): string {
  if (kind === 'syncoj') return 'SYNCOJ_TOKEN'
  return `${kind.toUpperCase()}_${mode === 'password' ? 'PASSWORD' : kind === 'hoj' ? 'TOKEN' : 'COOKIE'}`
}

export function SignInModes(props: { readonly kind: OjKind; readonly value: SignInMode; readonly onChange: (mode: SignInMode) => void }): ReactElement {
  return (
    <div className="aho-switch" role="group" aria-label="登录方式">
      {(['password', 'token'] as const).map((mode) => (
        <button key={mode} type="button" aria-pressed={props.value === mode} onClick={() => props.onChange(mode)}>
          {mode === 'password' ? '账号密码' : TOKEN_LABELS[props.kind]}
        </button>
      ))}
    </div>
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
      <SignInModes kind={profile.kind} value={mode} onChange={(next) => { setMode(next); setSecret('') }} />
      <div className="aho-fields">
        {byPassword ? (
          <label className="aho-field">
            <span>用户名</span>
            <input className="aho-input" autoComplete="off" value={user} onChange={(event) => setUser(event.target.value)} />
          </label>
        ) : null}
        <label className="aho-field">
          <span>{byPassword ? '密码' : TOKEN_LABELS[profile.kind]}</span>
          <input className="aho-input" type="password" autoComplete="off" value={secret} onChange={(event) => setSecret(event.target.value)} />
        </label>
        <button type="submit" className="aho-btn primary" disabled={props.disabled || secret.trim() === '' || (byPassword && user.trim() === '')}>登录</button>
        {props.children}
      </div>
      <p className="aho-hint">{signInHint(profile.kind, mode)}</p>
    </form>
  )
}
