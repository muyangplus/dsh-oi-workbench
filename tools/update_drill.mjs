/**
 * 发布前的更新演练：让已经发布的旧版本把自己更新到当前代码，再让当前代码更新到更高的版本。
 *
 * 自动更新一旦出错，用户就收不到后续的修复，所以两步都要通过才能发布：
 *   1. 旧版本（npm 上最近几个带自动更新的正式版）→ 待发布的版本
 *   2. 待发布的版本 → 用同一份代码做出的更高版本
 * 每一步都由 MCP 服务在后台完成，与用户那里发生的一样，之后检查命令、MCP 服务、面板与设置。
 *
 * 旧版本从 npm 下载；新版本由本机的临时 npm 源提供。使用临时主目录，不触碰真实配置。
 * 用法：node tools/update_drill.mjs [旧版本数量，默认 2]
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareVersions } from '../lib/api/environments.js'

/** 从这个版本起才有自动更新。 */
const FIRST = '0.5.0'
const NEXT = '999.0.0'
const TIMEOUT_MS = 120_000

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const { name, version: candidate } = manifest
const count = Number(process.argv[2] ?? 2)
const work = realpathSync(mkdtempSync(join(tmpdir(), 'aho-drill-')))
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const npm = (args, options = {}) => execFileSync('npm', args, { encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'ignore'], ...options })

/** 用当前代码做出指定版本的安装包。 */
function pack(version) {
  const dir = join(work, `package-${version}`)
  mkdirSync(dir)
  const { devDependencies: _dev, scripts: _scripts, ...published } = manifest
  for (const path of ['lib', 'skills', 'panels', 'cordis.patch.yml', '.claude-plugin', 'gemini-extension.json']) cpSync(join(root, path), join(dir, path), { recursive: true })
  const next = { ...published, version, releaseNotes: `# v${version}` }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(next))
  npm(['pack', '--pack-destination', work], { cwd: dir })
  const data = readFileSync(join(work, `muyangplus-algohone-${version}.tgz`))
  return { data, manifest: { ...next, _id: `${name}@${version}`, dist: { integrity: `sha512-${createHash('sha512').update(data).digest('base64')}` } } }
}

/** 等待条件成立，超时则报错。 */
async function until(condition, what) {
  for (const end = Date.now() + TIMEOUT_MS; Date.now() < end;) {
    if (condition()) return
    await new Promise((done) => setTimeout(done, 200))
  }
  throw new Error(`等待超时：${what}`)
}

const packages = new Map([[candidate, pack(candidate)], [NEXT, pack(NEXT)]])
let latest
const registry = createServer((request, response) => {
  const version = /\/([^/]+)\.tgz$/.exec(request.url)?.[1]
  if (version !== undefined) return response.end(packages.get(version)?.data)
  if (decodeURIComponent(request.url) !== `/${name}`) return response.writeHead(404).end('{}')
  const versions = Object.fromEntries([...packages].filter(([item]) => compareVersions(item, latest) <= 0)
    .map(([item, { manifest: entry }]) => [item, { ...entry, dist: { ...entry.dist, tarball: `${base}${item}.tgz` } }]))
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ name, 'dist-tags': { latest }, versions }))
})
await new Promise((done) => registry.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${registry.address().port}/`

/** 一个独立的用户环境。 */
function sandbox() {
  const home = mkdtempSync(join(work, 'home-'))
  const env = { ...process.env, HOME: home, USERPROFILE: home }
  // CI 环境变量会关闭后台更新；其余几项会改变数据目录或 npm 的行为。
  for (const key of Object.keys(env)) if (/^(?:CI|(?:AHO|OIWB)_.*|npm_config_(?:registry|cache)|npm_package_.*)$/i.test(key)) delete env[key] // 含旧名称
  // npx 按版本号缓存程序；与别处共用缓存时，会取到同一版本号的旧内容。
  env.npm_config_cache = join(home, '.npm')
  const app = join(home, '.algohone/app')
  const cli = join(app, 'lib/cli.js')
  const start = (...args) => {
    const child = spawn(process.execPath, [cli, ...args], { cwd: home, env, stdio: ['pipe', 'pipe', 'inherit'] })
    child.output = ''
    child.stdout.on('data', (chunk) => { child.output += chunk })
    return child
  }
  const stop = async (child) => {
    if (child.exitCode !== null) return
    const closed = new Promise((done) => child.once('close', done))
    child.kill()
    await closed
  }
  return {
    home, env, start, stop,
    run: (...args) => new Promise((done, reject) => {
      const child = start(...args)
      child.stdin.end()
      child.once('close', (code) => (code === 0 ? done(child.output) : reject(new Error(`algohone ${args.join(' ')} 退出码 ${code}`))))
    }),
    versions: () => [app, join(home, '.agents/skills/algohone')].map((dir) => {
      // 0.6.4 及更早的版本写的是旧名称的标记。
      const file = ['.aho-install.json', '.oiwb-install.json'].map((name) => join(dir, name)).find((path) => existsSync(path)) // 含旧名称
      return file === undefined ? undefined : json(file).version
    }),
  }
}

/** 启动 MCP 服务，等它在后台更新到 `version`，再检查更新后的程序。 */
async function updateTo(box, version) {
  latest = version
  const saved = join(box.home, '.algohone/cache/update.json')
  // 清掉上次检查的时间，否则要等一天才会再次检查。
  rmSync(saved, { force: true })
  const service = box.start('mcp', '--root', box.home)
  try {
    await until(() => existsSync(saved) && (json(saved).last?.to === version || json(saved).error !== undefined), `更新到 v${version}`)
    assert.equal(json(saved).error, undefined, json(saved).error)
    assert.equal(service.output, '', '后台更新向 MCP 的标准输出写了内容')
  } finally {
    await box.stop(service)
  }
  assert.deepEqual(box.versions(), [version, version], '程序副本与技能没有都更新')
  assert.match(readFileSync(join(box.home, '.codex/config.toml'), 'utf8'), /^tool_timeout_sec = /m, 'Codex 的工具时限没有补上')
  assert.equal(json(join(box.home, '.config/opencode/plugins/algohone/.aho-install.json')).version, version, 'OpenCode 内置面板没有装上')

  const list = await box.run('list')
  assert.ok(list.includes(`已安装 v${version}`) && !list.includes('可更新'), list)
  assert.match(await box.run('config'), /check-update\s+on/)
  assert.ok((await box.run('config')).includes(base), '更新后设置丢失')

  const mcp = box.start('mcp', '--root', box.home)
  const send = (message) => mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
  try {
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'drill', version: '1' } } })
    await until(() => mcp.output.includes('"id":1'), 'MCP 服务响应')
    send({ method: 'notifications/initialized' })
    send({ id: 2, method: 'tools/list' })
    await until(() => mcp.output.includes('algohone_status'), 'MCP 工具列表')
  } finally {
    await box.stop(mcp)
  }

  const panel = box.start('panel', '--no-open')
  try {
    await until(() => /http:\/\/\S+/.test(panel.output), '面板启动')
    const url = /http:\/\/\S+/.exec(panel.output)[0]
    const cookie = (await fetch(url, { redirect: 'manual' })).headers.get('set-cookie')?.split(';')[0] ?? ''
    assert.equal((await fetch(new URL('/', url), { headers: { cookie } })).status, 200, '面板无法打开')
  } finally {
    await box.stop(panel)
  }
}

try {
  let published = []
  try {
    published = [JSON.parse(npm(['view', name, 'versions', '--json', '--prefer-online']))].flat()
  } catch (error) {
    // 第一次发布之前，npm 上还没有这个包。
    if (!String(error.stdout).includes('E404')) throw error
  }
  const old = published.filter((version) => /^\d+\.\d+\.\d+$/.test(version) && compareVersions(version, FIRST) >= 0 && compareVersions(version, candidate) < 0)
    .sort(compareVersions).slice(-count)
  if (old.length === 0) console.log(`npm 上没有早于 v${candidate} 且带自动更新的版本，只演练第二步。`)
  for (const [index, from] of (old.length === 0 ? [undefined] : old).entries()) {
    const box = sandbox()
    const install = from === undefined
      ? [process.execPath, [join(root, 'lib/cli.js')]]
      : ['npm', ['exec', '--yes', `--package=${name}@${from}`, '--', 'algohone']]
    execFileSync(install[0], [...install[1], 'install', '-a', 'codex,cursor,opencode'], { cwd: box.home, env: { ...box.env, AHO_NO_UPDATE: '1', OIWB_NO_UPDATE: '1' } /* 含旧名称 */, shell: process.platform === 'win32' && from !== undefined, stdio: ['ignore', 'ignore', 'inherit'] })
    assert.equal(box.versions()[0], from ?? candidate)
    await box.run('config', 'update-source', base)
    if (from !== undefined) {
      await updateTo(box, candidate)
      console.log(`通过：v${from} → v${candidate}`)
    }
    if (index === 0) {
      await updateTo(box, NEXT)
      console.log(`通过：v${candidate} → 更高版本`)
    }
  }
} finally {
  registry.close()
  registry.closeAllConnections()
  rmSync(work, { recursive: true, force: true, maxRetries: 3 })
}
