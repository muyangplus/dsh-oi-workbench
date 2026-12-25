/**
 * 自动更新的端到端测试：真实的 npm 命令，加本机的模拟 npm 源与 GitHub 镜像。
 *
 * 每个用例使用独立的临时主目录，不访问外部网络，也不触碰真实配置。
 * 用法：node --test scripts/test_update.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { releaseNotes } from '../tools/release_notes.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLI = join(ROOT, 'lib', 'cli.js')
const NAME = '@muyangplus/algohone'
const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const windows = process.platform === 'win32'
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const listen = (server) => new Promise((done) => server.listen(0, '127.0.0.1', () => done(server.address().port)))

const BETA = '99.2.0-beta.20270101000000'
let work
let registry
let proxy
let base
let proxyUrl
let proxied = 0
let preload
let published
let broken = false
/** 临时替换模拟镜像返回的附件；键是文件名。 */
let replaced = {}
let downloads = []
const signing = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const signature = (version, integrity) => ({ keyid: 'test', sig: sign('sha256', Buffer.from(`${NAME}@${version}:${integrity}`), signing.privateKey).toString('base64') })

/** 用当前构建产物做出一个更高版本的安装包。 */
function pack(version) {
  const dir = join(work, version)
  for (const path of ['lib', 'skills', 'panels']) cpSync(join(ROOT, path), join(dir, path), { recursive: true })
  const { devDependencies: _dev, scripts: _scripts, ...published } = manifest
  const next = { ...published, version, releaseNotes: `# v${version}\n\n- 说明 ${version}` }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(next))
  execFileSync('npm', ['pack', '--pack-destination', work], { cwd: dir, shell: windows, stdio: 'ignore' })
  const file = join(work, `muyangplus-algohone-${version}.tgz`)
  const data = readFileSync(file)
  const integrity = `sha512-${createHash('sha512').update(data).digest('base64')}`
  return { data, manifest: { ...next, _id: `${NAME}@${version}`, dist: { integrity, signatures: [signature(version, integrity)], tarball: `${base}${version}.tgz` } } }
}

/** Release 附件 algohone-update.tgz；`dist` 可以换成伪造的内容。 */
function updateAsset(version, dist, notes = []) {
  const dir = mkdtempSync(join(work, 'asset-'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'algohone-update', version, release: { version, dist }, notes }))
  execFileSync('npm', ['pack', '--pack-destination', dir], { cwd: dir, shell: windows, stdio: 'ignore' })
  return readFileSync(join(dir, `algohone-update-${version}.tgz`))
}

before(async () => {
  work = realpathSync(mkdtempSync(join(tmpdir(), 'aho-registry-')))
  const packages = new Map()
  const assets = new Map()
  registry = createServer((req, res) => {
    if (broken) return res.writeHead(500).end()
    const asset = /^\/gh\/https:\/\/github\.com\/muyangplus\/algohone\/releases\/(?:latest\/download|download\/(?:v[\d.]+|beta))\/(.+)$/.exec(req.url)?.[1]
    if (asset !== undefined) {
      // 与 GitHub 一样，latest 会跳转到具体的版本。
      if (req.url.includes('/latest/')) return res.writeHead(302, { location: req.url.replace('latest/download', 'download/v99.1.0') }).end()
      downloads.push(asset)
      const data = replaced[asset] ?? assets.get(req.url.includes('/download/beta/') ? `beta/${asset}` : asset)
      return data === undefined ? res.writeHead(404).end() : res.end(data)
    }
    if (req.url.startsWith('/down/')) return res.writeHead(503).end()
    if (/\.tgz$/.test(req.url)) downloads.push(req.url)
    const tarball = packages.get(/(\d+\.\d+\.\d+(?:-beta\.\d+)?)\.tgz$/.exec(req.url)?.[1])
    if (tarball !== undefined) return res.end(tarball.data)
    if (!decodeURIComponent(req.url).startsWith(`/${NAME}`)) return res.writeHead(404).end('{}')
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ name: NAME, 'dist-tags': { latest: '99.1.0', beta: BETA }, versions: Object.fromEntries([...packages].map(([version, item]) => [version, item.manifest])) }))
  })
  base = `http://127.0.0.1:${await listen(registry)}/`
  for (const version of ['99.0.0', '99.1.0', BETA]) packages.set(version, pack(version))
  const { data, manifest: { dist } } = packages.get('99.1.0')
  published = dist
  assets.set('algohone-99.1.0.tgz', data)
  assets.set('algohone-update.tgz', updateAsset('99.1.0', dist, ['99.1.0', '99.0.0', '0.1.0'].map((version) => ({ version, text: `# v${version}\n\n- 说明 ${version}` }))))
  assets.set(`beta/algohone-${BETA}.tgz`, packages.get(BETA).data)
  assets.set('beta/algohone-update.tgz', updateAsset(BETA, packages.get(BETA).manifest.dist, [BETA, '99.1.0'].map((version) => ({ version, text: `# v${version}\n\n- 说明 ${version}` }))))
  // 换掉内置的公钥与源地址，测试不访问外部网络。
  preload = join(work, 'preload.mjs')
  writeFileSync(preload, `
    import { existsSync } from 'node:fs'
    import { dirname, join } from 'node:path'
    import { pathToFileURL } from 'node:url'
    const file = join(dirname(process.argv[1] ?? '.'), 'api/update-source.js')
    if (existsSync(file)) {
      const { GITHUB_MIRRORS, NPM_KEYS, NPM_SOURCES } = await import(pathToFileURL(file))
      NPM_KEYS.push({ keyid: 'test', key: '${signing.publicKey.export({ format: 'der', type: 'spki' }).toString('base64')}' })
      NPM_SOURCES.npm.registry = '${base}down/'
      NPM_SOURCES.npmmirror.registry = '${base}'
      GITHUB_MIRRORS['gh-proxy.com'] = '${base}gh/'
    }`)
  proxy = createServer((req, res) => {
    proxied += 1
    req.pipe(request(req.url, { method: req.method, headers: req.headers }, (reply) => { res.writeHead(reply.statusCode, reply.headers); reply.pipe(res) }))
  })
  proxyUrl = `http://127.0.0.1:${await listen(proxy)}`
})

after(() => {
  for (const server of [registry, proxy]) { server?.close(); server?.closeAllConnections() }
  rmSync(work, { recursive: true, force: true })
})

function sandbox(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'aho-update-')))
  t.after(() => rmSync(home, { recursive: true, force: true, maxRetries: 3 }))
  const env = { ...process.env, HOME: home, USERPROFILE: home, npm_config_cache: join(home, '.npm'), NODE_OPTIONS: `--import=${pathToFileURL(preload)}` }
  for (const name of Object.keys(env)) {
    if (/^(?:(?:AHO|OIWB)_.*|CI|CLAUDE_PROJECT_DIR|(?:https?|all|no)_proxy|npm_config_(?:registry|userconfig|.*proxy))$/i.test(name)) delete env[name] // 含旧名称
  }
  // 异步运行：模拟的 npm 源就在本进程里，不能阻塞。
  const exec = (cli, ...args) => new Promise((done) => {
    const child = spawn(process.execPath, [cli, ...args], { cwd: home, env })
    let out = ''
    let err = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('close', (code) => done({ code, out, err }))
  })
  const app = join(home, '.algohone/app')
  return {
    home, env, app,
    run: (...args) => exec(CLI, ...args),
    runApp: (...args) => exec(join(app, 'lib/cli.js'), ...args),
    skill: join(home, '.agents/skills/algohone'),
    version: (path) => json(join(path, '.aho-install.json')).version,
  }
}

/** 等待条件成立；超时返回 false。 */
async function until(condition, timeout = 60_000) {
  for (const end = Date.now() + timeout; Date.now() < end;) {
    if (condition()) return true
    await new Promise((done) => setTimeout(done, 100))
  }
  return false
}

test('设置：默认全开，可以更换来源与代理，拒绝不安全的地址', async (t) => {
  const { home, run } = sandbox(t)
  const defaults = (await run('config')).out
  for (const line of [/check-update\s+on/, /auto-update\s+on/, /update-channel\s+stable/, /update-source\s+auto/, /update-mirror\s+auto/, /update-proxy\s+none/]) assert.match(defaults, line)
  assert.match((await run('config', 'update-source', 'npmmirror')).out, /update-source\s+npmmirror/)
  assert.match((await run('config', 'update-source', 'https://npm.example.com/repo')).out, /https:\/\/npm\.example\.com\/repo\/\n/)
  assert.match((await run('config', 'update-source', 'github')).out, /update-source\s+github/)
  assert.match((await run('config', 'update-mirror', 'gh-proxy.com')).out, /update-mirror\s+gh-proxy\.com/)
  assert.match((await run('config', 'update-mirror', 'https://mirror.example.com')).out, /update-mirror\s+https:\/\/mirror\.example\.com\/\n/)
  assert.match((await run('config', 'update-proxy', 'socks5://127.0.0.1:1080')).out, /socks5:\/\/127\.0\.0\.1:1080/)
  assert.match((await run('config', 'update-proxy', 'none')).out, /update-proxy\s+none/)
  assert.match((await run('config', 'auto-update', 'off')).out, /auto-update\s+off/)
  assert.match(defaults, /retest\s+on\nretest-times\s+10\n/)
  assert.match(defaults, /limit-factor\s+1\.2\non-timeout\s+strict\nwide-factor\s+3\nstandard-ms\s+none\n/)
  await run('config', 'limit-factor', '1.5')
  assert.match((await run('config', 'standard-ms', '1450')).out, /limit-factor\s+1\.5\non-timeout\s+strict\nwide-factor\s+3\nstandard-ms\s+1450\n/)
  assert.deepEqual(JSON.parse(readFileSync(join(home, '.algohone/benchmark.json'), 'utf8')), { limitFactor: 1.5, referenceMs: 145, referenceVersion: 2 })
  writeFileSync(join(home, '.algohone/benchmark.json'), JSON.stringify({ limitFactor: 1.5, referenceMs: 72.5 }))
  assert.match((await run('config')).out, /standard-ms\s+none（基准程序已更换/)
  assert.match((await run('config', 'standard-ms', 'none')).out, /limit-factor\s+1\.5\non-timeout\s+strict\nwide-factor\s+3\nstandard-ms\s+none\n/)
  assert.match((await run('config', 'retest', 'off')).out, /retest\s+off/)
  assert.match((await run('config', 'retest-times', '3')).out, /retest\s+off\nretest-times\s+3/)
  assert.deepEqual(JSON.parse(readFileSync(join(home, '.algohone/retest.json'), 'utf8')), { enabled: false, times: 3 })
  const before = readFileSync(join(home, '.algohone/update.json'), 'utf8')
  for (const args of [
    ['retest', 'yes'], ['retest-times', '0'], ['retest-percent', '10'], ['limit-factor', '0.5'], ['on-timeout', 'other'], ['wide-factor', '11'], ['limit-factor', 'none'], ['standard-ms', '5'],
    ['update-source', 'http://npm.example.com'], ['update-source', 'https://u:p@npm.example.com'], ['update-source', 'https://npm.example.com/?a=%PATH%'],
    ['update-source', 'toString'], ['update-mirror', 'http://mirror.example.com'], ['update-mirror', 'https://mirror.example.com/?u='], ['update-proxy', 'http://u:p@127.0.0.1:1'], ['update-proxy', 'ftp://127.0.0.1'], ['auto-update', 'yes'], ['update-channel', 'nightly'], ['nope', 'on'], ['auto-update'],
  ]) {
    const { code, err } = await run('config', ...args)
    assert.equal(code, 2, args.join(' '))
    assert.match(err, /^\[ERROR\]/)
  }
  assert.equal(readFileSync(join(home, '.algohone/update.json'), 'utf8'), before, '被拒绝的设置不应写入')
})

test('检查更新：经代理读取所选的源，显示每个新版本的日志，不安装', async (t) => {
  const { run, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', base)
  await run('config', 'update-proxy', proxyUrl)
  const hits = proxied
  const { code, out, err } = await run('update', '--check')
  assert.equal(code, 0, err)
  assert.ok(proxied > hits, '请求应经过代理')
  assert.match(out, /有新版本 v99\.1\.0/)
  assert.ok(out.indexOf('说明 99.1.0') < out.indexOf('说明 99.0.0') && out.includes('说明 99.0.0'), out)
  assert.equal(version(app), manifest.version)
})

test('更新：技能与程序副本一起换成新版本，并保留更新记录', async (t) => {
  const { home, run, runApp, app, skill, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', base)
  const { code, out, err } = await runApp('update')
  assert.equal(code, 0, err)
  assert.match(out, /已更新到 v99\.1\.0/)
  assert.match(out, /说明 99\.0\.0/)
  assert.deepEqual([version(app), version(skill)], ['99.1.0', '99.1.0'])
  assert.deepEqual(readdirSync(join(home, '.algohone')).filter((name) => name.startsWith('.app')), [], '不应留下临时目录')
  const again = await runApp('update', '--check')
  assert.match(again.out, /已是最新版本/)
  assert.match(again.out, /最近一次更新：v\S+ → v99\.1\.0/)
  assert.match(again.out, /说明 99\.1\.0/)

  // 仍在运行的旧程序不能把新内容换回去。
  assert.match((await run('list')).out, /已安装 v99\.1\.0/)
  assert.match((await run('update', '--local')).out, /没有需要更新/)
  assert.match((await run('install', '-a', 'codex')).out, /保留较新的 v99\.1\.0/)
  assert.deepEqual([version(app), version(skill)], ['99.1.0', '99.1.0'])
})

test('GitHub 源：经镜像更新，安装包与更新日志都来自 Release 附件', async (t) => {
  const { run, runApp, app, skill, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', 'github')
  await run('config', 'update-mirror', 'gh-proxy.com')
  downloads = []
  const checked = await runApp('update', '--check')
  assert.equal(checked.code, 0, checked.err)
  assert.match(checked.out, /来源：GitHub 镜像 gh-proxy\.com（已通过 npm 官方签名校验）/)
  assert.match(checked.out, /说明 99\.0\.0/)
  assert.doesNotMatch(checked.out, /说明 0\.1\.0/)
  const { code, out, err } = await runApp('update')
  assert.equal(code, 0, err)
  assert.match(out, /已更新到 v99\.1\.0/)
  assert.deepEqual([version(app), version(skill)], ['99.1.0', '99.1.0'])
  assert.deepEqual(downloads, ['algohone-update.tgz', 'algohone-update.tgz', 'algohone-99.1.0.tgz'], '不应从 npm 源下载')
})

// 用包装脚本在任意版本的 npm 上重现 npm 12 的两处变化：查询结果总是数组，默认不下载网址形式的安装包。
test('npm 12：从 npm 与 GitHub 都能检查更新', { skip: windows }, async (t) => {
  const { home, env, run } = sandbox(t)
  const real = execFileSync('which', ['npm'], { encoding: 'utf8' }).trim()
  const bin = join(home, 'bin')
  mkdirSync(bin)
  writeFileSync(join(bin, 'npm'), `#!${process.execPath}
    const { spawnSync } = require('node:child_process')
    const args = process.argv.slice(2)
    if (args[0] === 'pack' && /^https?:/.test(args[1]) && !args.includes('--allow-remote=all')) {
      console.error('npm error code EALLOWREMOTE')
      process.exit(1)
    }
    const { status, stdout } = spawnSync(${JSON.stringify(real)}, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
    const wrap = args[0] === 'view' && status === 0 && stdout.trim() !== ''
    process.stdout.write(wrap ? JSON.stringify([JSON.parse(stdout)].flat()) : stdout)
    process.exit(status)
  `, { mode: 0o755 })
  env.PATH = `${bin}:${env.PATH}`
  await run('install', '-a', 'codex')
  await run('config', 'update-mirror', 'gh-proxy.com')
  for (const source of ['npmmirror', 'github']) {
    await run('config', 'update-source', source)
    const { code, out, err } = await run('update', '--check')
    assert.equal(code, 0, `${source}：${err}`)
    assert.match(out, /99\.1\.0/, source)
    assert.match(out, /说明 99\.1\.0/, source)
  }
})

test('GitHub 源：拒绝被篡改、没有签名或签名不符的内容', async (t) => {
  const { home, run, app, version } = sandbox(t)
  t.after(() => { replaced = {} })
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', 'github')
  await run('config', 'update-mirror', 'gh-proxy.com')
  const forged = `sha512-${createHash('sha512').update('x').digest('base64')}`
  for (const [assets, reason] of [
    [{ 'algohone-update.tgz': updateAsset('99.1.0', { ...published, integrity: forged }) }, /签名校验失败/],
    [{ 'algohone-update.tgz': updateAsset('99.2.0', published) }, /签名校验失败/],
    [{ 'algohone-update.tgz': updateAsset('99.1.0', { integrity: published.integrity }) }, /无法确认安装包来自 npm 官方发布/],
    [{ 'algohone-update.tgz': Buffer.from('<html>') }, /检查更新失败/],
    [{ 'algohone-99.1.0.tgz': updateAsset('99.1.0', published) }, /与 npm 上发布的不一致/],
  ]) {
    replaced = assets
    const result = await run('update')
    assert.match(result.err, reason)
    assert.equal(version(app), manifest.version)
  }
  assert.deepEqual(readdirSync(join(home, '.algohone/cache/update')), [], '不应留下没有通过校验的文件')
})

test('自动选择：前面的来源不可用时换下一个；下载好的安装包使用前重新核对', async (t) => {
  const { home, run, runApp, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  writeFileSync(join(home, '.npmrc'), `registry=${base}down/\n`)
  const checked = await runApp('update', '--check')
  assert.equal(checked.code, 0, checked.err)
  assert.match(checked.out, /来源：npmmirror 镜像源（已通过 npm 官方签名校验）/)
  mkdirSync(join(home, '.algohone/cache/update'), { recursive: true })
  writeFileSync(join(home, '.algohone/cache/update/99.1.0.tgz'), 'broken')
  const { code, err } = await runApp('update')
  assert.equal(code, 0, err)
  assert.equal(version(app), '99.1.0')
})

test('测试版通道：默认收不到测试版；开启后从 npm 与 GitHub 都能更新，关闭后不降级', async (t) => {
  for (const source of [base, 'github']) {
    const { run, runApp, app, skill, version } = sandbox(t)
    await run('install', '-a', 'cursor')
    await run('config', 'update-source', source)
    await run('config', 'update-mirror', 'gh-proxy.com')
    assert.match((await runApp('update', '--check')).out, /有新版本 v99\.1\.0/)
    assert.match((await run('config', 'update-channel', 'beta')).out, /update-channel\s+beta/)
    const checked = await runApp('update', '--check')
    assert.ok(checked.out.includes(`有新版本 v${BETA}`), checked.out + checked.err)
    assert.ok(checked.out.indexOf(`说明 ${BETA}`) < checked.out.indexOf('说明 99.1.0'), checked.out)
    const { code, err } = await runApp('update')
    assert.equal(code, 0, err)
    assert.deepEqual([version(app), version(skill)], [BETA, BETA])
    await runApp('config', 'update-channel', 'stable')
    assert.match((await runApp('update', '--check')).out, /已是最新版本/)
    await runApp('update')
    assert.equal(version(app), BETA)
  }
})

test('项目级接入更新为新版本的固定版本号', async (t) => {
  const { home, run, runApp } = sandbox(t)
  mkdirSync(join(home, 'proj'))
  await run('install', '-a', 'cursor')
  await run('install', '-a', 'copilot', '-p', 'proj')
  await run('config', 'update-source', base)
  const { code, err } = await runApp('update', '-p', 'proj')
  assert.equal(code, 0, err)
  assert.equal(json(join(home, 'proj/.mcp.json')).mcpServers['algohone'].args[1], `${NAME}@99.1.0`)
})

test('MCP 服务启动后在后台自动更新；关闭自动更新时只检查', async (t) => {
  for (const auto of [true, false]) {
    const { home, env, run, app, version } = sandbox(t)
    await run('install', '-a', 'cursor')
    await run('config', 'update-source', base)
    if (!auto) await run('config', 'auto-update', 'off')
    // 两个 agent 同时启动，只应由其中一个执行更新。
    const children = [0, 1].map(() => spawn(process.execPath, [join(app, 'lib/cli.js'), 'mcp', '--root', home], { cwd: home, env, stdio: ['pipe', 'pipe', 'inherit'] }))
    let output = ''
    for (const child of children) child.stdout.on('data', (chunk) => { output += chunk })
    t.after(() => { for (const child of children) child.kill() })
    const saved = join(home, '.algohone/cache/update.json')
    const lock = join(home, '.algohone/cache/update.lock')
    assert.ok(await until(() => existsSync(saved) && (auto ? json(saved).last?.to === '99.1.0' : json(saved).latest === '99.1.0') && !existsSync(lock)))
    if (!auto) await new Promise((done) => setTimeout(done, 1_500))
    assert.equal(version(app), auto ? '99.1.0' : manifest.version)
    assert.equal(json(saved).error, undefined)
    assert.equal(output, '', '后台更新不能向 MCP 的标准输出写内容')
    for (const child of children) child.stdin.end()
    await Promise.all(children.map((child) => child.exitCode ?? new Promise((done) => child.once('exit', done))))
  }
})

test('更新来源不可用时保留现有内容，并说明原因', async (t) => {
  const { home, run, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', base)
  writeFileSync(join(home, '.npmrc'), 'fetch-retries=0\n')
  broken = true
  t.after(() => { broken = false })
  const checked = await run('update', '--check')
  assert.equal(checked.code, 2)
  assert.match(checked.err, /检查更新失败：.+/)
  const updated = await run('update')
  assert.equal(updated.code, 0, '应退回用当前版本更新')
  assert.match(updated.err, /\[WARN\]/)
  assert.equal(version(app), manifest.version)
  assert.ok(json(join(home, '.algohone/cache/update.json')).error)
})

test('Release 说明取自更新日志：接回折行，相对链接指向该版本', () => {
  const source = '# v1.0.0 — 标题\n\n> 第一句，\n> 第二句。\n\n## Added\n\n- 使用\n  `spec.json` 的\n  写法，见[说明](../../docs/a.md#b)。\n- 下一条\n\n| 甲 | 乙 |\n|---|---|\n\n```\n一\n二\n```\n'
  assert.equal(releaseNotes(source, 'v1.0.0'), '# v1.0.0 — 标题\n\n> 第一句，第二句。\n\n## Added\n\n- 使用 `spec.json` 的写法，见[说明](https://github.com/muyangplus/algohone/blob/v1.0.0/docs/a.md#b)。\n- 下一条\n\n| 甲 | 乙 |\n|---|---|\n\n```\n一\n二\n```\n')
  const notes = (...args) => execFileSync(process.execPath, [join(ROOT, 'tools', 'release_notes.mjs'), ...args], { encoding: 'utf8' })
  assert.ok(notes().startsWith(`# v${manifest.version} `))
  assert.equal(notes(`${manifest.version}-beta.20270101000000`).split('\n')[0], notes().split('\n')[0])
})
