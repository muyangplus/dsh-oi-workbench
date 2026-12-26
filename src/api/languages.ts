/**
 * Which languages of an OJ stand for the local ones. `generator/oj_languages.py`
 * applies the map when a problem is published.
 *
 * @module @muyangplus/algohone/api/languages
 */
import { CONTEST_LANGUAGES } from './contract.js'
import type { ContestLanguage, LanguageChoice, OjKind, OjLanguage } from './contract.js'

/** Local languages in the order they are shown. */
export const LOCAL_LANGUAGES = Object.keys(CONTEST_LANGUAGES) as readonly ContestLanguage[]

const NAMES: Readonly<Record<ContestLanguage, RegExp>> = {
  cpp: /^[cg]\+\+/i,
  c: /^c(?![+#a-z])/i,
  java: /^java(?!script)/i,
  kotlin: /^kotlin/i,
  // Solutions are Python 3.
  python: /^(?:python|pypy)(?!\s*2)/i,
}

/** What a map starts as: languages with the same name, for C and C++ those compiled like the local ones where the OJ tells. */
export function suggestLanguages(kind: OjKind, online: readonly OjLanguage[]): LanguageChoice {
  const ids = Object.fromEntries(LOCAL_LANGUAGES.map((key) => {
    const named = online.filter(({ name }) => NAMES[key].test(name.trim()))
    const optimized = key === 'cpp' || key === 'c' ? named.filter(({ name, command }) => /\bO2\b/i.test(`${name} ${command}`)) : []
    const usual = key === 'cpp' ? optimized.filter(({ name, command }) => /c\+\+\s*14/i.test(`${name} ${command}`)) : []
    return [key, [usual, optimized, named].find((found) => found.length > 0)?.map(({ id }) => id) ?? []]
  })) as Record<ContestLanguage, string[]>
  // Same as without a map: HOJ takes C++ only, the others everything.
  const submit = LOCAL_LANGUAGES.filter((key) => ids[key].length > 0 && (kind !== 'hoj' || key === 'cpp'))
  return { submit, ids }
}

/** A choice in a uniform shape, or what is wrong with it. */
export function readChoice(value: unknown): LanguageChoice | string {
  const { submit, ids } = (typeof value === 'object' && value !== null ? value : {}) as { readonly submit?: unknown; readonly ids?: unknown }
  if (!Array.isArray(submit) || typeof ids !== 'object' || ids === null) return '语言映射要有 submit 与 ids'
  const unknown = [...submit, ...Object.keys(ids)].find((key) => !LOCAL_LANGUAGES.includes(key as ContestLanguage))
  if (unknown !== undefined) return `没有这种本地语言：${String(unknown)}，可以使用 ${LOCAL_LANGUAGES.join('、')}`
  if (Object.values(ids).some((names) => !Array.isArray(names) || names.some((name) => typeof name !== 'string' || name === ''))) return 'ids 中应为 OJ 上的语言编号'
  const given = ids as Partial<Record<ContestLanguage, readonly string[]>>
  return {
    submit: LOCAL_LANGUAGES.filter((key) => submit.includes(key)),
    ids: Object.fromEntries(LOCAL_LANGUAGES.map((key) => [key, [...new Set(given[key] ?? [])]])),
  }
}

/** Without languages the OJ no longer has. */
export function keepOnline({ submit, ids }: LanguageChoice, online: readonly OjLanguage[]): LanguageChoice {
  const known = new Set(online.map(({ id }) => id))
  return { submit, ids: Object.fromEntries(LOCAL_LANGUAGES.map((key) => [key, (ids[key] ?? []).filter((id) => known.has(id))])) }
}

/** Whether contestants could submit anything. */
export function allowsAny({ submit, ids }: LanguageChoice): boolean {
  return submit.some((key) => (ids[key] ?? []).length > 0)
}
