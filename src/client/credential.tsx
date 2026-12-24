/**
 * Entry of the password, cookie or token of one OJ connection, wherever it turns out to be missing.
 *
 * @module @muyangplus/algohone/client/credential
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { isBasicOj } from '../api/contract.js'
import type { OjKind, OjProfile } from '../api/contract.js'
import type { RunAction } from './shared.js'

/** What the credential of a connection is. */
export function secretKind({ kind, user }: { readonly kind: OjKind; readonly user: string }): string {
  if (user.trim() !== '') return `${user.trim()} 的密码`
  if (isBasicOj(kind)) return '密码'
  return kind === 'hydro' ? 'Cookie' : kind === 'hoj' ? 'Token' : '访问令牌'
}

/** Store the credential, then sign in with it. Resolves to whether the sign-in worked. */
export async function saveCredential(run: RunAction, profile: OjProfile, value: string): Promise<boolean> {
  return await run(`oj-credential:${profile.id}`, `保存凭据 ${profile.credentialEnv}`, { kind: 'oj-credential-set', id: profile.id, value })
    && await run(`oj-login:${profile.id}`, `登录检查 ${profile.name}`, { kind: 'oj-login', id: profile.id })
}

export function CredentialForm(props: {
  readonly profile: OjProfile
  readonly disabled: boolean
  readonly run: RunAction
  readonly onSaved?: () => void
  /** More buttons. */
  readonly children?: ReactNode
}): ReactElement {
  const { profile } = props
  const [secret, setSecret] = useState('')
  return (
    <form
      className="aho-fields"
      onSubmit={(event) => {
        event.preventDefault()
        setSecret('')
        props.onSaved?.()
        void saveCredential(props.run, profile, secret)
      }}
    >
      <label className="aho-field">
        <span>{secretKind(profile)}</span>
        <input className="aho-input" type="password" autoComplete="off" value={secret} onChange={(event) => setSecret(event.target.value)} />
      </label>
      <button type="submit" className="aho-btn primary" disabled={props.disabled || secret.trim() === ''}>保存并登录</button>
      {props.children}
    </form>
  )
}
