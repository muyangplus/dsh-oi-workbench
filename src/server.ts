/**
 * 独立管理面板：在没有 DeepSeek Harness 时，用本机 HTTP 服务提供同一个面板。
 *
 * 面板能编译并运行本地代码，因此只监听回环地址，并要求：一次性地址里的随机令牌换取
 * 会话 Cookie；`Host` 必须是本服务地址（防 DNS 重绑定）；写请求必须同源（防跨站请求）。
 *
 * @module @muyangplus/algohone/server
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { openUrl } from './api/desktop.js'
import { createRoutes } from './api/routes.js'
import { WorkbenchService } from './api/service.js'

const PANEL_SCRIPT = fileURLToPath(new URL('./panel.js', import.meta.url))

const PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>算砚 AlgoHone</title>
<link rel="icon" href="data:,">
</head>
<body><div id="root"></div><script src="/panel.js"></script></body>
</html>
`

const REOPEN = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/"><title>算砚 AlgoHone</title></html>'

const SECURITY_HEADERS = {
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
}

export interface PanelOptions {
  readonly root: string
  readonly python: string
  /** 监听端口；0 表示由系统分配。 */
  readonly port: number
  /** 沿用的令牌；缺省时新生成一个。 */
  readonly token?: string
  /** 用户确认重启时调用，此时回复已经发出。缺省时面板不提供重启。 */
  readonly onRestart?: () => void
}

export interface RunningPanel {
  readonly port: number
  readonly token: string
  /** 带令牌的打开地址。 */
  readonly url: string
  readonly server: Server
}

function sameSecret(actual: string | null | undefined, expected: string): boolean {
  const left = Buffer.from(actual ?? '')
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

/** 启动面板服务。 */
export async function startPanel(options: PanelOptions): Promise<RunningPanel> {
  const service = new WorkbenchService({ rootDir: options.root, python: options.python, host: 'standalone', ...(options.onRestart === undefined ? {} : { restart: options.onRestart }) })
  const routes = new Map(createRoutes(service).map((route) => [route.path, route]))
  // 启动时读入：运行期间程序文件可能被自动更新，页面要与正在运行的接口保持同一版本。
  const panelScript = await readFile(PANEL_SCRIPT)
  const token = options.token ?? randomBytes(24).toString('hex')
  let origin = ''
  let cookieName = ''

  const send = (res: ServerResponse, status: number, type: string, body: string | Buffer, headers: Record<string, string> = {}): void => {
    res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': `${type}; charset=utf-8`, ...headers })
    res.end(body)
  }

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (`http://${req.headers.host}` !== origin) return send(res, 403, 'text/plain', '拒绝访问：Host 不匹配')
    const url = new URL(req.url ?? '/', origin)
    if (url.pathname === '/' && sameSecret(url.searchParams.get('token'), token)) {
      return send(res, 303, 'text/plain', '', { location: '/', 'set-cookie': `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/` })
    }
    const cookie = (req.headers.cookie ?? '').split(/;\s*/).find((part) => part.startsWith(`${cookieName}=`))
    if (!sameSecret(cookie?.slice(cookieName.length + 1), token)) {
      // 从别的网站点链接进来时，浏览器不带 SameSite=Strict 的 Cookie。由本页自己再打开一次就会带上。
      if (req.method === 'GET' && url.pathname === '/' && req.headers['sec-fetch-site'] === 'cross-site') return send(res, 200, 'text/html', REOPEN)
      return send(res, 403, 'text/plain', '拒绝访问：请使用 algohone panel 在终端里给出的完整地址打开')
    }
    if (req.method !== 'GET' && req.headers.origin !== origin) return send(res, 403, 'text/plain', '拒绝访问：来源不匹配')
    if (url.pathname === '/') return send(res, 200, 'text/html', PAGE)
    if (url.pathname === '/panel.js') return send(res, 200, 'text/javascript', panelScript)
    const route = routes.get(url.pathname)
    if (route === undefined) return send(res, 404, 'text/plain', '未找到')
    await route.handler(req, res)
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error('[algohone] 请求处理失败', error)
      if (res.headersSent) res.destroy()
      else send(res, 500, 'text/plain', '服务内部错误')
    })
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(options.port, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  origin = `http://127.0.0.1:${port}`
  // Cookie 不区分端口，名字带上端口才能同时打开多个工作台。
  cookieName = `aho_${port}`
  server.once('close', service.updater.start())
  server.once('close', service.openPanel())
  return { url: `${origin}/?token=${token}`, port, token, server }
}

/** 用系统默认浏览器打开地址；打不开时用户仍可手工访问。 */
export function openBrowser(url: string): void {
  openUrl(url).catch(() => undefined)
}
