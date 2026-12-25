/**
 * 线路清单：每个来源有哪些镜像、怎样测速。清单在官网统一维护，程序内置同样格式的一份。
 *
 * 清单只决定从哪里下载。安装包的校验值不从清单读取，下载后照旧核对 npm 官方的签名与摘要。
 *
 * @module @muyangplus/algohone/api/lines
 */
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { connect } from 'node:net'
import type { Socket } from 'node:net'
import { connect as connectTls } from 'node:tls'
import { isObject } from './environments.js'

/** 正式的清单地址。 */
export const LINES = { url: 'https://www.muyangplus.top/dl/lines.json' }

const FRONT = 'https://([^/?#@:]+)/(?:[A-Za-z0-9._~%/-]{0,200}/)?'
/** 清单中地址的写法：https、正经域名，不带账号、端口与参数；镜像地址以占位符结尾。 */
export const RULES = {
  base: new RegExp(`^${FRONT}$`),
  mirror: new RegExp(`^${FRONT}(?:\\{url\\}|\\{path\\})$`),
  host: /^(?=.{4,100}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/,
  protocols: ['https:'],
}
const CODE = /^[a-z0-9][a-z0-9.-]{0,79}$/
const MAX_BYTES = 64 * 1024
const MAX_MIRRORS = 20

/** 测速参数：默认值、下限、上限。超出范围时用默认值。 */
const PROBE = {
  bytes: [262_144, 65_536, 1_048_576],
  timeout_ms: [5_000, 1_000, 20_000],
  ttl_hours: [24, 1, 168],
  min_bytes_per_second: [20_480, 1_024, 1_048_576],
  slow_seconds: [15, 5, 60],
  rest_minutes: [60, 5, 1_440],
} as const

export type Probe = Readonly<Record<keyof typeof PROBE, number>>

interface Mirror {
  readonly id: string
  readonly name: string
  /** 每种类型的地址写法，`{url}` 换成整个原地址，`{path}` 换成原地址去掉开头后剩下的部分。 */
  readonly urls: Readonly<Record<string, string>>
}

interface Source {
  readonly id: string
  readonly name: string
  /** 每种类型的原地址开头。 */
  readonly bases: Readonly<Record<string, string>>
  readonly mirrors: readonly Mirror[]
}

export interface Lines {
  readonly version: number
  readonly sources: readonly Source[]
  readonly probe: Probe
}

/** 一条线路。直连的编号是来源的代号，镜像的编号是“来源/镜像”。 */
export interface Way {
  readonly id: string
  readonly name: string
  readonly url: string
}

export function isMirrorCode(value: string): boolean {
  return CODE.test(value)
}

function addresses(value: unknown, shape: RegExp): Record<string, string> {
  if (!isObject(value)) return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => {
    const host = typeof entry[1] === 'string' ? shape.exec(entry[1])?.[1] : undefined
    return host !== undefined && RULES.host.test(host)
  }))
}

const nameOf = (item: Record<string, unknown>): string => (typeof item.name === 'string' && item.name !== '' ? item.name : String(item.id)).slice(0, 40)

/** 解析清单。多余的键忽略，写错的镜像只跳过它自己；整份不能识别时抛出错误。 */
export function readLines(text: string): Lines {
  if (text.length > MAX_BYTES) throw new Error('线路清单过大')
  const raw: unknown = JSON.parse(text)
  if (!isObject(raw) || raw.schema !== 1 || !Number.isInteger(raw.version) || !Array.isArray(raw.sources)) throw new Error('无法识别线路清单')
  const seen = new Set(['auto'])
  const fresh = (item: unknown, used: ReadonlySet<string>): item is Record<string, unknown> & { readonly id: string } =>
    isObject(item) && typeof item.id === 'string' && CODE.test(item.id) && !used.has(item.id)
  const sources: Source[] = []
  for (const source of raw.sources as unknown[]) {
    if (!fresh(source, seen)) continue
    const bases = addresses(source.bases, RULES.base)
    if (Object.keys(bases).length === 0) continue
    seen.add(source.id)
    const used = new Set(['auto', 'direct'])
    const mirrors: Mirror[] = []
    for (const mirror of Array.isArray(source.mirrors) ? source.mirrors as unknown[] : []) {
      if (!fresh(mirror, used)) continue
      const urls = Object.fromEntries(Object.entries(addresses(mirror.urls, RULES.mirror)).filter(([kind]) => Object.hasOwn(bases, kind)))
      if (Object.keys(urls).length === 0) continue
      used.add(mirror.id)
      mirrors.push({ id: mirror.id, name: nameOf(mirror), urls })
    }
    sources.push({ id: source.id, name: nameOf(source), bases, mirrors: mirrors.slice(0, MAX_MIRRORS) })
  }
  const told = isObject(raw.probe) ? raw.probe : {}
  const probe = Object.fromEntries(Object.entries(PROBE).map(([key, [usual, least, most]]) => {
    const value = told[key]
    return [key, typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most ? value : usual]
  })) as Probe
  return { version: raw.version as number, sources, probe }
}

/** 选用哪一份清单：刚取得的优先；没有时，在保存的与内置的之间用版本较新的。全都不能用时只剩直连。 */
export function bestLines(fetched: string | undefined, kept: readonly (string | undefined)[]): Lines {
  for (const texts of [[fetched], kept]) {
    const good = texts.flatMap((text) => {
      try {
        return text === undefined ? [] : [readLines(text)]
      } catch {
        return []
      }
    })
    if (good.length > 0) return good.reduce((left, right) => right.version > left.version ? right : left)
  }
  return readLines('{"schema":1,"version":0,"sources":[]}')
}

/** 列出线路，按清单中的先后。`urls` 是同一个文件在各个来源的原地址；清单里没有的来源只有直连。 */
export function waysOf(lines: Lines, urls: Readonly<Record<string, string>>): Way[] {
  const listed = lines.sources.filter(({ id }) => Object.hasOwn(urls, id))
  const missing = Object.keys(urls).filter((id) => !listed.some((source) => source.id === id)).map((id): Source => ({ id, name: id, bases: {}, mirrors: [] }))
  return [...listed, ...missing].flatMap(({ id, name, bases, mirrors }) => {
    const url = urls[id]!
    const [kind, base] = Object.entries(bases).filter(([, start]) => url.startsWith(start)).sort((left, right) => right[1].length - left[1].length)[0] ?? []
    const direct: Way = { id, name, url }
    if (kind === undefined || base === undefined) return [direct]
    return [direct, ...mirrors.flatMap((mirror): Way[] => {
      const shape = mirror.urls[kind]
      return shape === undefined ? [] : [{ id: `${id}/${mirror.id}`, name: mirror.name, url: shape.replace(/\{(url|path)\}$/, (_all, part) => part === 'url' ? url : url.slice(base.length)) }]
    })]
  })
}

/** 按来源与镜像两项设置留下可用的线路。来源为自动或没有镜像的官网时不看镜像；没有符合的线路时为空。 */
export function chooseWays(ways: readonly Way[], source: string, mirror: string): Way[] {
  if (source === 'auto') return [...ways]
  const own = ways.filter(({ id }) => id.split('/')[0] === source)
  if (source === 'site' || mirror === 'auto') return own
  return own.filter(({ id }) => id === (mirror === 'direct' ? source : `${source}/${mirror}`))
}

/** 按测得的速度（字节每秒，0 为不通）排列。相差不到两成按清单的先后；没测通的不丢掉，按清单的先后排在最后。 */
export function orderWays<T extends { readonly id: string }>(ways: readonly T[], speeds: Readonly<Record<string, number>>): T[] {
  const speed = ({ id }: T): number => speeds[id] ?? 0
  const left = ways.filter((way) => speed(way) > 0)
  const sorted: T[] = []
  while (left.length > 0) {
    const top = Math.max(...left.map(speed))
    sorted.push(...left.splice(left.findIndex((way) => speed(way) >= top * 0.8), 1))
  }
  return [...sorted, ...ways.filter((way) => speed(way) === 0)]
}

/** 经 HTTP 或 SOCKS5 代理连到目标主机。 */
function tunnel(proxy: URL, host: string, port: number, signal: AbortSignal): Promise<Socket> {
  const proxyPort = Number(proxy.port || (proxy.protocol === 'https:' ? 443 : proxy.protocol === 'http:' ? 80 : 1080))
  if (proxy.protocol !== 'socks5:' && proxy.protocol !== 'socks5h:') {
    return new Promise((done, fail) => {
      const authority = `${host}:${port}`
      const auth = proxy.username === '' ? {} : { 'proxy-authorization': `Basic ${Buffer.from(`${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`).toString('base64')}` }
      const request = proxy.protocol === 'https:' ? httpsRequest : httpRequest
      request({ host: proxy.hostname, port: proxyPort, method: 'CONNECT', path: authority, headers: { host: authority, ...auth }, agent: false, signal })
        .on('connect', (response, socket: Socket) => {
          if (response.statusCode === 200) return done(socket)
          socket.destroy()
          fail(new Error(`代理返回 ${response.statusCode}`))
        })
        .on('response', (response) => { response.destroy(); fail(new Error(`代理返回 ${response.statusCode}`)) })
        .on('error', fail).end()
    })
  }
  return new Promise((done, fail) => {
    const socket = connect({ host: proxy.hostname, port: proxyPort, signal })
    let received = Buffer.alloc(0)
    let greeted = false
    const read = (chunk: Buffer): void => {
      received = Buffer.concat([received, chunk])
      if (!greeted) {
        if (received.length < 2) return
        if (received[0] !== 5 || received[1] !== 0) return void socket.destroy(new Error('代理需要登录或不是 SOCKS5'))
        greeted = true
        received = received.subarray(2)
        const name = Buffer.from(host)
        socket.write(Buffer.from([5, 1, 0, 3, name.length, ...name, port >> 8, port & 255]))
      }
      if (received.length < 5) return
      if (received[1] !== 0) return void socket.destroy(new Error('代理无法连接目标'))
      const length = 6 + (received[3] === 1 ? 4 : received[3] === 4 ? 16 : received[4]! + 1)
      if (received.length < length) return
      // 目标在收到请求之前不会发送数据，不需要暂停。
      socket.off('data', read).off('error', fail)
      done(socket)
    }
    socket.on('data', read).on('error', fail).on('connect', () => socket.write(Buffer.from([5, 1, 0])))
  })
}

export interface Fetched {
  readonly status: number
  readonly etag?: string
  readonly body: Buffer
}

/**
 * 读取一个地址，最多 `limit` 字节，够了就断开。只跟随到 https 的跳转。
 * @param proxyFor - 访问某个地址时使用的代理，不用代理时为 `undefined`。
 * @param partial - 到时间还没有读完时，返回已经读到的部分，而不是报错。
 */
export async function fetchBytes(url: string, options: {
  readonly headers?: Readonly<Record<string, string>>
  readonly limit: number
  readonly timeout: number
  readonly proxyFor: (url: URL) => string | undefined
  readonly partial?: boolean
}): Promise<Fetched> {
  const signal = AbortSignal.timeout(options.timeout)
  let target = new URL(url)
  for (let hop = 0; hop < 6; hop += 1) {
    if (!RULES.protocols.includes(target.protocol)) throw new Error('只能访问 https 地址')
    const secure = target.protocol === 'https:'
    const port = Number(target.port || (secure ? 443 : 80))
    const proxy = options.proxyFor(target)
    const socket = proxy === undefined ? undefined : await tunnel(new URL(proxy), target.hostname, port, signal)
    const result = await new Promise<Fetched | URL>((done, fail) => {
      const chunks: Buffer[] = []
      let size = 0
      let answer: Omit<Fetched, 'body'> | undefined
      const finish = (): void => { if (answer !== undefined) done({ ...answer, body: Buffer.concat(chunks).subarray(0, options.limit) }) }
      // 到时间中止时，请求与响应都会报错，先后不定。
      const stop = (error: Error): void => {
        if (options.partial === true && signal.aborted && size > 0) finish()
        else fail(error)
      }
      const request = (secure ? httpsRequest : httpRequest)(target, {
        signal, headers: { 'accept-encoding': 'identity', 'user-agent': 'algohone', ...options.headers },
        ...(socket === undefined ? { agent: false } : { createConnection: () => secure ? connectTls({ socket, servername: target.hostname }) : socket }),
      }, (response) => {
        const { statusCode: status = 0, headers: { location, etag } } = response
        if ([301, 302, 303, 307, 308].includes(status) && location !== undefined && URL.canParse(location, target)) {
          response.destroy()
          return done(new URL(location, target))
        }
        answer = { status, ...(etag === undefined ? {} : { etag }) }
        response.on('data', (chunk: Buffer) => {
          chunks.push(chunk)
          size += chunk.length
          if (size < options.limit) return
          finish()
          response.destroy()
        }).on('end', finish).on('error', stop)
      })
      request.on('error', stop).end()
    }).finally(() => { if (socket !== undefined && signal.aborted) socket.destroy() })
    if (!(result instanceof URL)) return result
    socket?.destroy()
    target = result
  }
  throw new Error('跳转次数过多')
}

/**
 * 下载安装包开头的一段来测速，返回每秒字节数。到时间没有下完时按已经下到的计算；不通或内容不是压缩包时为 0。
 * 实际下载由 npm 用一条连接完成，所以测速也只用一条。
 */
async function measure(url: string, probe: Probe, proxyFor: (url: URL) => string | undefined): Promise<number> {
  const started = performance.now()
  try {
    const { status, body } = await fetchBytes(url, { headers: { range: `bytes=0-${probe.bytes - 1}` }, limit: probe.bytes, timeout: probe.timeout_ms, proxyFor, partial: true })
    // 事先不知道文件大小，用 gzip 的开头分辨镜像返回的报错页面。
    if ((status !== 200 && status !== 206) || body[0] !== 0x1f || body[1] !== 0x8b) return 0
    return body.length / Math.max((performance.now() - started) / 1_000, 0.001)
  } catch {
    return 0
  }
}

/** 测量各条线路的速度，最多同时 4 条。 */
export async function measureAll(targets: readonly { readonly id: string; readonly url: string }[], probe: Probe, proxyFor: (url: URL) => string | undefined): Promise<Record<string, number>> {
  const speeds: Record<string, number> = {}
  const waiting = [...targets]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) speeds[next.id] = await measure(next.url, probe, proxyFor)
  }))
  return speeds
}

/** 按系统环境变量决定代理，规则与 curl、npm 相同。 */
export function environmentProxy(url: URL): string | undefined {
  const read = (name: string): string | undefined => process.env[name.toLowerCase()] || process.env[name] || undefined
  const skipped = (read('NO_PROXY') ?? '').split(/[\s,]+/).filter(Boolean).some((entry) => {
    const [host = '', port] = entry.replace(/^\*?\./, '').split(':')
    return entry === '*' || ((url.hostname === host || url.hostname.endsWith(`.${host}`)) && (port === undefined || port === url.port))
  })
  return skipped ? undefined : (url.protocol === 'https:' ? read('HTTPS_PROXY') : undefined) ?? read('HTTP_PROXY') ?? read('ALL_PROXY')
}
