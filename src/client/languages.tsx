/**
 * Language map of an OJ connection: which languages of the OJ stand for each
 * local one, and which of them new problems accept. Changes are saved at once.
 *
 * @module @muyangplus/algohone/client/languages
 */
import type { ReactElement } from 'react'

import { CONTEST_LANGUAGES, OJ_LABELS, mapsLanguages } from '../api/contract.js'
import type { ContestLanguage, LanguageChoice, OjProfile } from '../api/contract.js'
import { LOCAL_LANGUAGES } from '../api/languages.js'
import { formatTime } from './shared.js'
import type { RunAction } from './shared.js'

/** Shows nothing for an OJ that does not take languages with a problem. */
export function LanguageMap({ profile, configured, disabled, run }: {
  readonly profile: OjProfile
  readonly configured: boolean
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement | null {
  if (!mapsLanguages(profile.kind)) return null
  const { languages } = profile
  const label = OJ_LABELS[profile.kind]
  const read = (): void => { void run(`oj-languages:${profile.id}`, `读取语言 ${profile.name}`, { kind: 'oj-languages', id: profile.id }) }
  const readButton = (text: string): ReactElement => (
    <button type="button" className="aho-btn" disabled={disabled || !configured} title={configured ? undefined : '登录后才能读取'} onClick={read}>{text}</button>
  )

  if (languages === undefined) {
    return (
      <section className="aho-section">
        <div className="aho-section-head">
          <h3>语言</h3>
          {readButton(`读取 ${label} 上的语言`)}
        </div>
        <p className="aho-hint">
          设置本地语言对应 {label} 上的哪些语言，例如 C++ 对应开启 O2 的版本。
          没有设置时，{profile.kind === 'hoj' ? '新题目只允许提交 C++ 与标程使用的语言。' : '新题目可以用任何语言提交。'}
        </p>
      </section>
    )
  }

  const { submit, ids, online } = languages
  const save = (choice: LanguageChoice | null): void => {
    void run(`oj-languages:${profile.id}`, `${choice === null ? '停用' : '保存'}语言映射 ${profile.name}`, { kind: 'oj-languages-save', id: profile.id, choice })
  }
  const change = (key: ContestLanguage, next: readonly string[]): void => {
    // A language without a counterpart cannot be submitted.
    save({ submit: next.length === 0 ? submit.filter((other) => other !== key) : submit, ids: { ...ids, [key]: next } })
  }

  return (
    <section className="aho-section">
      <div className="aho-section-head">
        <h3>语言</h3>
        <span className="aho-hint">{label} 上有 {online.length} 种，读取于 {formatTime(languages.readAt)}</span>
        <span className="aho-row">
          <button type="button" className="aho-btn ghost" disabled={disabled} onClick={() => save(null)}>停用映射</button>
          {readButton('重新读取')}
        </span>
      </div>
      <table className="aho-language-map">
        <thead>
          <tr><th>本地语言</th><th>允许提交</th><th>对应 {label} 上的语言</th></tr>
        </thead>
        <tbody>
          {LOCAL_LANGUAGES.map((key) => {
            const name = CONTEST_LANGUAGES[key]
            const chosen = ids[key] ?? []
            const allowed = submit.includes(key)
            const rest = online.filter(({ id }) => !chosen.includes(id))
            return (
              <tr key={key} className={allowed ? undefined : 'is-off'}>
                <th scope="row">{name}</th>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`允许提交 ${name}`}
                    checked={allowed}
                    disabled={disabled || (!allowed && chosen.length === 0)}
                    title={chosen.length === 0 ? '先选择对应的语言' : undefined}
                    onChange={() => save({ submit: allowed ? submit.filter((other) => other !== key) : [...submit, key], ids })}
                  />
                </td>
                <td>
                  <div className="aho-language-ids">
                    {chosen.map((id) => {
                      const entry = online.find((other) => other.id === id)
                      const shown = entry?.name ?? id
                      return (
                        <button key={id} type="button" className="aho-tag is-choice" disabled={disabled} aria-label={`${name} 不再对应 ${shown}`} title={entry?.command || id} onClick={() => change(key, chosen.filter((other) => other !== id))}>
                          {shown}<span aria-hidden="true">×</span>
                        </button>
                      )
                    })}
                    {rest.length === 0 ? null : (
                      <select className="aho-select" aria-label={`添加 ${name} 对应的语言`} value="" disabled={disabled} onChange={(event) => change(key, [...chosen, event.target.value])}>
                        <option value="" disabled>添加</option>
                        {rest.map((entry) => <option key={entry.id} value={entry.id}>{entry.name === entry.id ? entry.name : `${entry.name}（${entry.id}）`}</option>)}
                      </select>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="aho-hint">
        发布新题目时只允许提交勾选的语言，标程使用的语言总是允许。已经发布的题目不受影响。
        {profile.kind === 'hydro' ? 'Java、Kotlin 与 Python 的时限倍数也会写到对应的语言上。' : profile.kind === 'hoj' ? '题目在 spec.json 的 languages 中写明语言时，以题目为准。' : ''}
      </p>
    </section>
  )
}
