/**
 * Finding the login state in whatever was pasted from the browser: one value, a cookie, request headers, a request
 * copied as cURL, fetch or PowerShell, or cookies exported as a table or as JSON.
 *
 * @module @muyangplus/algohone/api/login-text
 */
import type { OjKind } from './contract.js'

/** Name of the session cookie, for when only its value was pasted. */
const SESSION_COOKIES: Readonly<Partial<Record<OjKind, string>>> = { hydro: 'sid', domjudge: 'PHPSESSID', qduoj: 'sessionid', uoj: 'UOJSESSID' }

const MISSING = {
  cookie: '粘贴的内容里没有找到 Cookie。请在登录后的网页上刷新一次，再复制发往这个 OJ 的请求',
  hoj: '粘贴的内容里没有找到 HOJ 的 Token。它不在 Cookie 里，而在请求头 Authorization 中，请复制网址含 /api/ 的请求',
  syncoj: '粘贴的内容里没有找到 syncoj_ 开头的访问令牌。网页的登录状态不能代替它，也可以改用管理员账号密码登录，会自动签发',
} as const

/**
 * Find the login state of one OJ in pasted text.
 * @param kind - the OJ it is for.
 * @param pasted - text as pasted by the user.
 * @returns the cookie header or the token; an `Error` that never quotes the text when there is none.
 */
export function readLogin(kind: OjKind, pasted: string): string {
  const text = unescapeCmd(pasted.trim())
  const found = kind === 'hoj' ? hojToken(text) : kind === 'syncoj' ? syncojToken(text) : cookies(kind, text)
  if (found === undefined || !/^[\x20-\x7e]+$/.test(found)) throw new Error(MISSING[kind === 'hoj' || kind === 'syncoj' ? kind : 'cookie'])
  return found
}

function hojToken(text: string): string | undefined {
  const header = headerValue(text, 'authorization')?.replace(/^Bearer\s+/i, '')
  return header ?? /eyJ[\w-]+\.[\w-]+\.[\w-]+/.exec(text)?.[0] ?? bareValue(text.replace(/^Bearer\s+/i, ''))
}

function syncojToken(text: string): string | undefined {
  return /syncoj_[\w-]{16,}/.exec(text)?.[0] ?? bareValue(text.replace(/^Bearer\s+/i, ''))
}

function cookies(kind: OjKind, text: string): string | undefined {
  const header = headerValue(text, 'cookie') ?? (isCurl(text) ? curlCookie(text) : undefined)
  if (header !== undefined) return header.includes('=') ? header : undefined
  const pairs = [
    ...matches(text, /System\.Net\.Cookie\("([^"]*)",\s*"([^"]*)"/g),
    ...matches(text, /^\s*set-cookie\s*:\s*([^;=\s]+)=([^;\r\n]*)/gim),
  ]
  const listed = pairs.length > 0 ? pairs : jsonCookies(text) ?? tableCookies(text)
  if (listed.length > 0) return listed.map(([name, value]) => `${name}=${value}`).join('; ')
  if (/^[^\s=;,:{}[\]"']+=[^\r\n]*$/.test(text)) return text
  const value = bareValue(text)
  return value === undefined ? undefined : `${SESSION_COOKIES[kind]}=${value}`
}

/** Text that is a single value rather than a name with a value, an address or structured text. */
function bareValue(text: string): string | undefined {
  const value = text.replace(/^(["'])(.*)\1$/, '$2')
  return /^[^\s=;,{}[\]"'<>]+$/.test(value) && !/^https?:/i.test(value) ? value : undefined
}

/** Value of one request header, in any of the forms browsers copy requests in. */
function headerValue(text: string, name: string): string | undefined {
  if (isCurl(text)) {
    const prefix = new RegExp(`^${name}\\s*:\\s*`, 'i')
    return shellStrings(text).find((entry) => prefix.test(entry))?.replace(prefix, '').trim() || undefined
  }
  const script = new RegExp(`(["'])${name}\\1\\s*[:=]\\s*"((?:[\\\\\`].|[^"\\\\\`])*)"`, 'i').exec(text)?.[2]
  if (script !== undefined) return script.replace(/[\\`](.)/g, '$1').trim() || undefined
  // Some browsers put the value on the line after the name.
  return new RegExp(`^[^\\S\\n]*${name}[^\\S\\n]*(?::[^\\S\\n]*(?:\\r?\\n)?|\\r?\\n)[^\\S\\n]*(\\S.*)$`, 'im').exec(text)?.[1]?.trim()
}

function isCurl(text: string): boolean {
  return /^curl(?:\.exe)?\s/i.test(text)
}

function curlCookie(text: string): string | undefined {
  const at = /\s(?:-b|--cookie)[\s=]*(?=[$'"])/.exec(text)
  return at === null ? undefined : shellStrings(text.slice(at.index))[0]?.trim()
}

/** Quoted arguments of a command line. */
function shellStrings(text: string): string[] {
  return [...text.matchAll(/\$'((?:\\.|[^'\\])*)'|'([^']*)'|"((?:\\.|[^"\\])*)"/gs)].map(([, ansi, single, double]) => single
    ?? (ansi ?? double ?? '').replace(/\\u([\da-f]{4})/gi, (_, code: string) => String.fromCharCode(Number.parseInt(code, 16))).replace(/\\(.)/gs, '$1'))
}

/** Undo the escaping of a request copied as cURL for the Windows command prompt. */
function unescapeCmd(text: string): string {
  return isCurl(text) && text.includes('^"') ? text.replace(/\^\r?\n/g, ' ').replace(/\^(.)/g, '$1') : text
}

function matches(text: string, pattern: RegExp): [string, string][] {
  return [...text.matchAll(pattern)].map((match) => [match[1] ?? '', match[2] ?? ''])
}

/** Cookies exported by a browser extension: a list of names with values. */
function jsonCookies(text: string): [string, string][] | undefined {
  if (!/^[[{]/.test(text)) return undefined
  try {
    const parsed = JSON.parse(text) as unknown
    const list = Array.isArray(parsed) ? parsed : (parsed as { cookies?: unknown }).cookies
    if (!Array.isArray(list)) return undefined
    return list.flatMap((entry: { name?: unknown; value?: unknown } | null) => typeof entry?.name === 'string' && typeof entry.value === 'string' ? [[entry.name, entry.value] as [string, string]] : [])
  } catch {
    return undefined
  }
}

/** Rows copied from the cookie table of the developer tools, or a cookies.txt file. */
function tableCookies(text: string): [string, string][] {
  return text.split(/\r?\n/).flatMap((line): [string, string][] => {
    const cells = line.split('\t').map((cell) => cell.trim())
    const [name, value] = cells.length === 7 && /^(?:TRUE|FALSE)$/.test(cells[1] ?? '') ? cells.slice(5) : cells
    return name && value && /^[^\s=;,]+$/.test(name) && !/[\s;]/.test(value) ? [[name, value]] : []
  })
}
