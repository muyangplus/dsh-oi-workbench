/**
 * Changes of single fields in the text of a `spec.json`. Everything else stays as the user wrote it: line breaks,
 * indentation and spaces, so that a comparison of versions shows only what really changed.
 *
 * @module @muyangplus/algohone/api/spec-text
 */
import { isDeepStrictEqual } from 'node:util'

type JsonRecord = Record<string, unknown>

/** Where one field of an object stands in its text. */
interface Member {
  readonly key: string
  readonly keyStart: number
  readonly keyEnd: number
  readonly valueStart: number
  readonly valueEnd: number
}

const TOKEN = /"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^\s{}[\]:,"]+/g

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The fields of the object that `text` holds, without those of nested objects. `text` must be valid JSON. */
function membersOf(text: string): Member[] {
  const members: Member[] = []
  let depth = 0
  let key: { text: string; start: number; end: number } | undefined
  let value: { start: number; end: number } | undefined
  let inValue = false
  const close = (): void => {
    if (key !== undefined && value !== undefined) members.push({ key: JSON.parse(key.text) as string, keyStart: key.start, keyEnd: key.end, valueStart: value.start, valueEnd: value.end })
    key = value = undefined
    inValue = false
  }
  for (const match of text.matchAll(TOKEN)) {
    const [token] = match
    const [start, end] = [match.index, match.index + token.length]
    if (depth === 1 && (token === ',' || token === '}')) {
      close()
      if (token === '}') break
      continue
    }
    if (depth === 1 && !inValue) {
      if (token === ':') inValue = true
      else key = { text: token, start, end }
      continue
    }
    if (token === '{' || token === '[') depth += 1
    else if (token === '}' || token === ']') depth -= 1
    if (inValue) value = { start: value?.start ?? start, end }
  }
  return members
}

/** A list on one line, or in the layout of the list it replaces. */
function listText(entries: readonly unknown[], before = '[]'): string {
  if (entries.length === 0) return '[]'
  const open = /^\[(\s*)/.exec(before)![1]!
  const end = /(\s*)\]$/.exec(before)![1]!
  const empty = /^\[\s*\]$/.test(before)
  const between = /^\[\s*"(?:[^"\\]|\\.)*"(\s*,\s*)"/.exec(before)?.[1] ?? (open.includes('\n') ? `,${open}` : ', ')
  const texts = entries.map((entry) => JSON.stringify(entry)).join(empty ? ', ' : between)
  return empty ? `[${texts}]` : `[${open}${texts}${end}]`
}

/** A new value on one line. */
function inlineText(value: unknown): string {
  if (Array.isArray(value)) return listText(value)
  if (!isRecord(value)) return JSON.stringify(value)
  return `{ ${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${inlineText(entry)}`).join(', ')} }`
}

/** Remove a field together with its comma. The only field of an object cannot be removed this way. */
function withoutField(text: string, key: string): string {
  const members = membersOf(text)
  const at = members.findLastIndex((member) => member.key === key)
  if (at === -1 || members.length === 1) return text
  const [from, to] = at === 0 ? [members[0]!.keyStart, members[1]!.keyStart] : [members[at - 1]!.valueEnd, members[at]!.valueEnd]
  return text.slice(0, from) + text.slice(to)
}

/** Set a field. A new one goes to the end, spaced like the field before it. */
function withField(text: string, key: string, value: unknown): string {
  const members = membersOf(text)
  const own = members.findLast((member) => member.key === key)
  if (own === undefined) {
    const last = members.at(-1)
    if (last === undefined) return text
    const colon = text.slice(last.keyEnd, last.valueStart)
    // The only field on one line has no comma to copy: `{"a": 1}` still wants a space after it.
    const space = /\s*$/.exec(text.slice(0, last.keyStart))![0] || (members.length === 1 && /\s/.test(colon) ? ' ' : '')
    return `${text.slice(0, last.valueEnd)},${space}${JSON.stringify(key)}${colon}${inlineText(value)}${text.slice(last.valueEnd)}`
  }
  const before = text.slice(own.valueStart, own.valueEnd)
  let after: string
  if (Array.isArray(value) && before.startsWith('[')) after = listText(value, before)
  else if (isRecord(value) && before.startsWith('{') && membersOf(before).length > 0) after = objectText(value, before)
  else after = inlineText(value)
  return text.slice(0, own.valueStart) + after + text.slice(own.valueEnd)
}

/** Turn the object in `text` into `next`, touching only the fields that differ. */
function objectText(next: JsonRecord, text: string): string {
  const now = JSON.parse(text.replace(/^\uFEFF/, '')) as JsonRecord
  let result = text
  // Set first, so that an object does not run empty on the way.
  for (const [key, value] of Object.entries(next)) if (!Object.hasOwn(now, key) || !isDeepStrictEqual(now[key], value)) result = withField(result, key, value)
  for (const key of Object.keys(now)) if (!Object.hasOwn(next, key)) result = withoutField(result, key)
  return result
}

/** Apply a change to the document. Text that cannot be edited in place, such as `{}`, is formatted anew. */
function editSpec(text: string, change: (spec: JsonRecord) => JsonRecord): string {
  const next = change(JSON.parse(text.replace(/^\uFEFF/, '')) as JsonRecord)
  const edited = objectText(next, text)
  return isDeepStrictEqual(JSON.parse(edited.replace(/^\uFEFF/, '')), next) ? edited : `${JSON.stringify(next, null, 2)}\n`
}

/** Replace the tags. */
export function replaceTags(text: string, tags: readonly string[]): string {
  return editSpec(text, (spec) => ({ ...spec, tags }))
}

/** Replace the difficulty. */
export function replaceDifficulty(text: string, difficulty: number): string {
  return editSpec(text, (spec) => ({ ...spec, difficulty }))
}

/** Choose what the statement shows; its fields that are not given here are kept. */
export function replaceStatement(text: string, hide: readonly string[], misleading: boolean): string {
  return editSpec(text, ({ statement: before, ...rest }) => {
    const { hide: _, misleading: __, ...kept } = isRecord(before) ? before : {}
    const statement = { ...(hide.length === 0 ? {} : { hide }), ...(misleading ? { misleading } : {}), ...kept }
    return Object.keys(statement).length === 0 ? rest : { ...rest, statement }
  })
}
