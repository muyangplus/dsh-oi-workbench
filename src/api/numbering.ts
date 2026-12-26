/**
 * Ids of new problems. A rule is either the first id, such as `P1001`, or text
 * with variables, such as `{{英文名}}` or `W{{难度}}{{编号:01}}`. A counted id is
 * the first one from its start that the OJ does not have.
 *
 * @module @muyangplus/algohone/api/numbering
 */
import type { OjKind } from './contract.js'

/** Used when neither the connection nor the OJ says otherwise. */
export const DEFAULT_RULE = 'P1001'

/** What a rule can take from a problem, besides the counter `编号`. */
export const ID_VARIABLES = ['英文名', '难度', '目录'] as const

const COUNTER = '编号'
const COUNT_FROM = '1001'

/** What the rule needs to know about a problem. */
export interface NumberedProblem {
  /** Path relative to the root; its last part is the English name. */
  readonly path: string
  readonly difficulty?: number | undefined
}

export interface NumberedId {
  readonly id: string
  /** The id has no counter and is taken, maybe by this very problem. */
  readonly exists: boolean
  /** Why the id cannot be used. */
  readonly problem?: string
}

type Part = { readonly text: string } | { readonly variable: typeof ID_VARIABLES[number] } | { readonly from: string }

/** A rule without variables: letters, digits, `_` and `-`, ending in the number to count from. */
const FIRST_ID = /^((?:[A-Za-z0-9][A-Za-z0-9_-]*?)??)(\d{1,9})$/

/** Shorter numbers are more likely part of a name (`T1`, `day2`) than a series. */
const SERIES = /^((?:[A-Za-z0-9][A-Za-z0-9_-]*?)??)(\d{3,9})$/

/** OJs differ in whether ids are case sensitive, so ids that differ only in case count as the same. */
const fold = (id: string): string => id.toLowerCase()

/** The parts of a rule, or what is wrong with it. */
function parse(rule: string): readonly Part[] | string {
  if (!rule.includes('{{')) {
    const match = FIRST_ID.exec(rule)
    if (match === null) return `规则要以数字结尾，例如 ${DEFAULT_RULE}，或者使用变量，例如 {{英文名}}`
    return [{ text: match[1]! }, { from: match[2]! }]
  }
  const parts: Part[] = []
  let at = 0
  for (const match of rule.matchAll(/\{\{\s*([^{}:：]*?)\s*(?:[:：]\s*([^{}]*?)\s*)?\}\}/g)) {
    parts.push({ text: rule.slice(at, match.index) })
    at = match.index + match[0].length
    const [, name, from] = match
    const variable = ID_VARIABLES.find((known) => known === name)
    if (name === COUNTER) {
      if (from !== undefined && !/^\d{1,9}$/.test(from)) return '起始的数字写在冒号后面，例如 {{编号:01}}'
      parts.push({ from: from ?? COUNT_FROM })
    } else if (variable !== undefined && from === undefined) parts.push({ variable })
    else return `不能使用 ${match[0]}，可以使用 ${[...ID_VARIABLES, COUNTER].map((known) => `{{${known}}}`).join('、')}`
  }
  parts.push({ text: rule.slice(at) })
  if (parts.filter((part) => 'from' in part).length > 1) return `{{${COUNTER}}} 只能使用一次`
  return parts.some((part) => 'text' in part && /[^A-Za-z0-9_-]/.test(part.text)) ? '编号只能用字母、数字、_ 与 -' : parts
}

/** Why an OJ or the workbench does not take an id, if so. */
function idProblem(kind: OjKind, id: string): string | undefined {
  if (id.length > 32) return `编号 ${id} 超过 32 个字符`
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) return `编号 ${id} 要以字母或数字开头，只用字母、数字、_ 与 -`
  // Hydro silently numbers problems itself when an id is not like this.
  if (kind === 'hydro' && !/^(?:[A-Za-z0-9]{1,10}-)?[A-Za-z][A-Za-z0-9]*$/.test(id)) return `编号 ${id} 不符合 Hydro 的要求：以字母开头，只用字母与数字`
  return undefined
}

/** Text a variable stands for, or `undefined` when the problem has none that fits in an id. */
function valueOf(variable: typeof ID_VARIABLES[number], { path, difficulty }: NumberedProblem, kind: OjKind): string | undefined {
  const names = path.split('/')
  const value = variable === '难度' ? (difficulty === undefined ? '' : String(Math.round(difficulty))) : names.at(variable === '英文名' ? -1 : -2) ?? ''
  const fitting = kind === 'hydro' ? value.replace(/[_-]/g, '') : value
  return /^[A-Za-z0-9_-]+$/.test(fitting) ? fitting : undefined
}

/** Whether a rule can be used on an OJ; answers with the reason when it cannot. */
export function ruleProblem(kind: OjKind, rule: string): string | undefined {
  const parts = parse(rule)
  if (typeof parts === 'string') return parts
  return assignIds(kind, rule, [{ path: 'week/apple', difficulty: 3 }], []).items[0]!.problem
}

/**
 * Ids for problems by a rule that {@link ruleProblem} accepts. Gaps are filled, and leading zeros are kept.
 * `next` is another free id for the first problem.
 */
export function assignIds(kind: OjKind, rule: string, problems: readonly NumberedProblem[], used: Iterable<string>): { readonly items: readonly NumberedId[]; readonly next: string } {
  const parts = parse(rule)
  if (typeof parts === 'string') throw new RangeError(parts)
  const online = new Set([...used].map(fold))
  const taken = new Set(online)
  const counter = parts.find((part) => 'from' in part)
  const fill = (problem: NumberedProblem, count: string): string => {
    const id = parts.map((part) => ('text' in part ? part.text : 'from' in part ? count : valueOf(part.variable, problem, kind) ?? '')).join('')
    // HOJ stores ids in upper case.
    return kind === 'hoj' ? id.toUpperCase() : id
  }
  const free = (id: (number: number) => string, start: number): string => {
    for (let number = start; ; number += 1) if (!taken.has(fold(id(number)))) return id(number)
  }
  const counted = (problem: NumberedProblem, from: string): string => free((number) => fill(problem, String(number).padStart(from.length, '0')), Number(from))
  const items = problems.map((problem): NumberedId => {
    const missing = parts.find((part) => 'variable' in part && valueOf(part.variable, problem, kind) === undefined)
    const id = counter === undefined ? fill(problem, '') : counted(problem, counter.from)
    const reason = missing !== undefined && 'variable' in missing
      ? `${problem.path} 的${missing.variable}不能用在编号中，它为空或含有字母、数字、_ 与 - 以外的字符`
      : idProblem(kind, id) ?? (taken.has(fold(id)) && !online.has(fold(id)) ? `编号 ${id} 与前面的题目相同，可以在规则中加上 {{${COUNTER}}}` : undefined)
    taken.add(fold(id))
    return { id, exists: online.has(fold(id)), ...(reason === undefined ? {} : { problem: reason }) }
  })
  const first = problems[0]
  if (first === undefined) return { items, next: '' }
  return { items, next: counter === undefined ? free((number) => `${fill(first, '')}${number}`, 2) : counted(first, counter.from) }
}

/** The first id of the series most of the given ids belong to, or `undefined` when no two of them form one. */
export function detectRule(used: Iterable<string>): string | undefined {
  const series = new Map<string, { count: number; first: string; number: number }>()
  for (const id of used) {
    const match = id.length > 32 ? null : SERIES.exec(id)
    if (match === null) continue
    const [, prefix, digits] = match as unknown as [string, string, string]
    const key = `${fold(prefix)} ${digits.length}`
    const known = series.get(key)
    if (known === undefined) series.set(key, { count: 1, first: id, number: Number(digits) })
    else {
      known.count += 1
      if (Number(digits) < known.number) Object.assign(known, { first: id, number: Number(digits) })
    }
  }
  const largest = [...series.values()].reduce<{ count: number; first: string } | undefined>((best, entry) => (best === undefined || entry.count > best.count ? entry : best), undefined)
  return largest !== undefined && largest.count > 1 ? largest.first : undefined
}
