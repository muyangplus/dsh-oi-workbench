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
import { connect, createServer as createTcpServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bestLines, chooseWays, fetchBytes, measureAll, orderWays, readLines, RULES, waysOf } from '../lib/api/lines.js'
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
/** 官网清单的内容与被读取的次数；内容为 undefined 时返回 404。 */
let siteLines
let linesRead = 0
const signing = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const signature = (version, integrity) => ({ keyid: 'test', sig: sign('sha256', Buffer.from(`${NAME}@${version}:${integrity}`), signing.privateKey).toString('base64') })

/** 用当前构建产物做出一个更高版本的安装包。 */
function pack(version) {
  const dir = join(work, version)
  for (const path of ['lib', 'skills', 'panels', 'lines.json']) cpSync(join(ROOT, path), join(dir, path), { recursive: true })
  const { devDependencies: _dev, scripts: _scripts, ...published } = manifest
  const next = { ...published, version, releaseNotes: `# v${version}\n\n- 说明 ${version}` }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(next))
  execFileSync('npm', ['pack', '--pack-destination', work], { cwd: dir, shell: windows, stdio: 'ignore' })
  const file = join(work, `muyangplus-algohone-${version}.tgz`)
  const data = readFileSync(file)
  const integrity = `sha512-${createHash('sha512').update(data).digest('base64')}`
  return { data, manifest: { ...next, _id: `${NAME}@${version}`, dist: { integrity, signatures: [signature(version, integrity), signature(version, integrity)], tarball: `${base}${version}.tgz` } } }
}

/** Release 附件 algohone-update.tgz；`dist` 可以换成伪造的内容。 */
function updateAsset(version, dist, notes = []) {
  const dir = mkdtempSync(join(work, 'asset-'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'algohone-update', version, release: { version, dist }, notes }))
  execFileSync('npm', ['pack', '--pack-destination', dir], { cwd: dir, shell: windows, stdio: 'ignore' })
  return readFileSync(join(dir, `algohone-update-${version}.tgz`))
}

/** 模拟的镜像清单。直连都不可用，每个来源有一个可用的镜像；`npm` 是另外加入的 npm 镜像。 */
function linesText(version = 1001, npm = []) {
  const mirror = (id, kind, url) => ({ id, name: id, urls: { [kind]: url } })
  return JSON.stringify({ schema: 1, version, sources: [
    { id: 'github', name: 'GitHub', bases: { release: `${base}down/` }, mirrors: [mirror('gh-proxy.com', 'release', `${base}gh/{url}`)] },
    { id: 'npm', name: 'npm', bases: { package: `${base}down/` }, mirrors: [...npm.map(([id, path]) => mirror(id, 'package', `${base}${path}{path}`)), mirror('registry.npmmirror.com', 'package', `${base}{path}`)] },
  ] })
}

before(async () => {
  work = realpathSync(mkdtempSync(join(tmpdir(), 'aho-registry-')))
  const packages = new Map()
  const assets = new Map()
  registry = createServer((req, res) => {
    if (broken) return res.writeHead(500).end()
    const asset = /^\/gh\/http:\/\/[^/]+\/down\/releases\/(?:latest\/download|download\/(?:v[\d.]+|beta))\/(.+)$/.exec(req.url)?.[1]
    if (asset !== undefined) {
      // 与 GitHub 一样，latest 会跳转到具体的版本。
      if (req.url.includes('/latest/')) return res.writeHead(302, { location: req.url.replace('latest/download', 'download/v99.1.0') }).end()
      downloads.push(asset)
      const data = replaced[asset] ?? assets.get(req.url.includes('/download/beta/') ? `beta/${asset}` : asset)
      return data === undefined ? res.writeHead(404).end() : res.end(data)
    }
    if (req.url === '/lines.json') {
      linesRead += 1
      if (siteLines === undefined) return res.writeHead(404).end()
      if (req.headers['if-none-match'] === '"1"') return res.writeHead(304).end()
      return res.writeHead(200, { etag: '"1"' }).end(siteLines)
    }
    // 能连上、但还没有同步到新版本的镜像。
    if (req.url.startsWith('/late/') && req.url.endsWith('.tgz')) return res.writeHead(404).end()
    // 没有转发签名的镜像。
    const bare = req.url.startsWith('/bare/')
    if (req.url.startsWith('/down/')) return res.writeHead(503).end()
    if (/\.tgz$/.test(req.url)) downloads.push(req.url)
    const tarball = packages.get(/(\d+\.\d+\.\d+(?:-beta\.\d+)?)\.tgz$/.exec(req.url)?.[1])
    if (tarball !== undefined) return res.end(tarball.data)
    if (!decodeURIComponent(req.url).replace(/^\/(?:late|bare)/, '').startsWith(`/${NAME}`)) return res.writeHead(404).end('{}')
    res.setHeader('content-type', 'application/json')
    // 华为云镜像的单个版本地址：下载地址缺少主机名，还多一个空的 versions。整份包信息是正常的，更新不应依赖前者。
    const single = decodeURIComponent(req.url).split(`${NAME}/`)[1]
    if (single !== undefined) {
      const item = packages.get(single === 'latest' ? '99.1.0' : single)
      if (item === undefined) return res.writeHead(404).end('{}')
      return res.end(JSON.stringify({ ...item.manifest, versions: '', dist: { ...item.manifest.dist, tarball: `/${NAME}/-/algohone-${item.manifest.version}.tgz` } }))
    }
    res.end(JSON.stringify({ name: NAME, 'dist-tags': { latest: '99.1.0', beta: BETA }, versions: Object.fromEntries([...packages].map(([version, item]) => [version, bare ? { ...item.manifest, dist: { ...item.manifest.dist, signatures: undefined } } : item.manifest])) }))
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
    const dir = join(dirname(process.argv[1] ?? '.'), 'api')
    if (existsSync(join(dir, 'lines.js'))) {
      const { NPM_KEYS, UPSTREAM } = await import(pathToFileURL(join(dir, 'update-source.js')))
      const { LINES, RULES } = await import(pathToFileURL(join(dir, 'lines.js')))
      NPM_KEYS.push({ keyid: 'test', key: '${signing.publicKey.export({ format: 'der', type: 'spki' }).toString('base64')}' })
      UPSTREAM.npm = '${base}down/'
      UPSTREAM.github = '${base}down/releases/'
      LINES.url = '${base}lines.json'
      RULES.base = /^http:\\/\\/([^/]+)\\/.*$/
      RULES.mirror = /^http:\\/\\/([^/]+)\\/.*\\{(?:url|path)\\}$/
      RULES.host = /./
      RULES.protocols = ['http:']
    }`)
  siteLines = linesText()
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
  // 与取得过清单、但已经过期的状态相同，检查更新时会重新读取。
  mkdirSync(join(home, '.algohone/cache'), { recursive: true })
  writeFileSync(join(home, '.algohone/cache/lines.json'), JSON.stringify({ text: siteLines }))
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
  assert.match((await run('config', 'update-source', 'npm')).out, /update-source\s+npm\nupdate-mirror\s+auto\n/)
  for (const mirror of ['direct', 'registry.npmmirror.com', 'npm-config']) assert.match((await run('config', 'update-mirror', mirror)).out, new RegExp(`update-source\\s+npm\\nupdate-mirror\\s+${mirror}\\n`))
  // 0.7.0 及更早的写法仍然接受。
  assert.match((await run('config', 'update-source', 'npmmirror')).out, /update-source\s+npm\nupdate-mirror\s+registry\.npmmirror\.com\n/)
  assert.match((await run('config', 'update-source', 'https://npm.example.com/repo')).out, /update-source\s+npm\nupdate-mirror\s+https:\/\/npm\.example\.com\/repo\/\n/)
  assert.match((await run('config', 'update-source', 'github')).out, /update-source\s+github\nupdate-mirror\s+auto\n/, '更换来源后镜像恢复为自动')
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
    ['update-source', 'toString'], ['update-source', 'official'], ['update-mirror', 'npm-config'], ['update-mirror', 'gone.example.com'], ['update-mirror', 'http://mirror.example.com'], ['update-mirror', 'https://mirror.example.com/?u='], ['update-proxy', 'http://u:p@127.0.0.1:1'], ['update-proxy', 'ftp://127.0.0.1'], ['auto-update', 'yes'], ['update-channel', 'nightly'], ['nope', 'on'], ['auto-update'],
  ]) {
    const { code, err } = await run('config', ...args)
    assert.equal(code, 2, args.join(' '))
    assert.match(err, /^\[ERROR\]/)
  }
  assert.equal(readFileSync(join(home, '.algohone/update.json'), 'utf8'), before, '被拒绝的设置不应写入')
  await run('config', 'update-source', 'auto')
  const { code, err } = await run('config', 'update-mirror', 'gh-proxy.com')
  assert.equal(code, 2)
  assert.match(err, /请先把来源设为 npm 或 github/)
})

test('设置：旧版本保存的来源换成来源与镜像，下载地址不变', async (t) => {
  const { home, run } = sandbox(t)
  const file = join(home, '.algohone/update.json')
  mkdirSync(dirname(file), { recursive: true })
  const shown = async () => /update-source\s+(\S+)\nupdate-mirror\s+(\S+)\n/.exec((await run('config')).out).slice(1)
  for (const [source, mirror, expected] of [
    ['auto', 'auto', ['auto', 'auto']],
    ['auto', 'gh-proxy.com', ['auto', 'auto']],
    ['npm', 'auto', ['npm', 'direct']],
    ['npmmirror', 'gh-proxy.com', ['npm', 'registry.npmmirror.com']],
    ['npm-config', 'auto', ['npm', 'npm-config']],
    ['https://npm.example.com/', 'auto', ['npm', 'https://npm.example.com/']],
    ['github', 'auto', ['github', 'auto']],
    ['github', 'direct', ['github', 'direct']],
    ['github', 'ghfast.top', ['github', 'ghfast.top']],
    ['github', 'github.ednovas.xyz', ['github', 'https://github.ednovas.xyz/']],
    ['github', '无效', ['github', 'auto']],
    ['无效', 'auto', ['auto', 'auto']],
  ]) {
    writeFileSync(file, JSON.stringify({ check: true, auto: false, channel: 'beta', source, mirror, proxy: '' }))
    assert.deepEqual(await shown(), expected, `${source} ${mirror}`)
    // 改动其他设置后按新格式保存，含义不变。
    assert.match((await run('config', 'check-update', 'off')).out, /auto-update\s+off\nupdate-channel\s+beta\n/)
    assert.equal(json(file).format, 2)
    assert.deepEqual(await shown(), expected, `${source} ${mirror} 保存后`)
  }
  for (const [source, mirror, expected] of [['npm', '无效', ['npm', 'auto']], ['auto', 'gh-proxy.com', ['auto', 'auto']], ['npmmirror', 'auto', ['auto', 'auto']]]) {
    writeFileSync(file, JSON.stringify({ format: 2, source, mirror }))
    assert.deepEqual(await shown(), expected, `新格式 ${source} ${mirror}`)
  }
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
  for (const [source, mirror] of [['npm', 'npmmirror'], ['github', 'gh-proxy.com']]) {
    await run('config', 'update-source', source)
    await run('config', 'update-mirror', mirror)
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

test('镜像清单：通用的例子', () => {
  const cases = json(join(ROOT, 'scripts/lines_cases.json'))
  for (const { list, urls, ways, 说明: name } of cases.ways) {
    assert.deepEqual(waysOf(readLines(JSON.stringify(list)), urls).map(({ id, url }) => ({ id, url })), ways, name)
  }
  const [{ list, urls }] = cases.ways
  const ways = waysOf(readLines(JSON.stringify(list)), urls)
  // 例子用 null 表示报错；这里返回空，由调用方给出说明。
  for (const { source, mirror, ids } of cases.choose) assert.deepEqual(chooseWays(ways, source, mirror).map(({ id }) => id), ids ?? [], `${source} ${mirror}`)
  for (const item of cases.refuse) assert.throws(() => readLines(JSON.stringify(item)))
  for (const { told, ...expected } of cases.probe) {
    const { probe } = readLines(JSON.stringify({ schema: 1, version: 1, sources: [], probe: told }))
    for (const [key, value] of Object.entries(expected)) assert.equal(probe[key], value, key)
  }
  const text = (version) => version === null ? undefined : JSON.stringify({ schema: 1, version, sources: [] })
  for (const item of cases.best) assert.equal(bestLines(text(item.fetched), [text(item.saved), text(item.built_in)]).version, item.version, item.说明)
  for (const { speeds, order, 说明: name } of cases.order) assert.deepEqual(orderWays(ways, speeds).map(({ id }) => id), order, name)
  assert.deepEqual(bestLines('坏的', [undefined, '{}']).sources, [], '全都不能用时只剩直连')
  assert.ok(readLines(readFileSync(join(ROOT, 'lines.json'), 'utf8')).sources.some(({ id }) => id === 'npm'), '内置的清单可以识别')
})

test('镜像清单：只访问 https，经 HTTP 与 SOCKS5 代理访问，测速不采用报错页面', async (t) => {
  await assert.rejects(fetchBytes(base, { limit: 1, timeout: 1_000, proxyFor: () => undefined }), /https/)
  // 代理收到的目标地址；连到哪里都由本机的服务应答。
  const targets = []
  const answer = (socket, reply, first) => {
    socket.write(reply)
    const upstream = connect(Number(new URL(base).port), '127.0.0.1')
    if (first?.length > 0) upstream.write(first)
    socket.pipe(upstream).pipe(socket)
    for (const [one, other] of [[socket, upstream], [upstream, socket]]) one.on('error', () => other.destroy()).on('close', () => other.destroy())
  }
  const http = createServer().on('connect', (req, socket) => { targets.push(req.url); answer(socket, 'HTTP/1.1 200 OK\r\n\r\n') })
  const socks = createTcpServer((socket) => {
    socket.once('data', () => {
      socket.write(Buffer.from([5, 0]))
      socket.once('data', (data) => {
        targets.push(`${data.subarray(5, 5 + data[4])}:${data.readUInt16BE(5 + data[4])}`)
        answer(socket, Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]))
      })
    })
  })
  t.after(() => { http.close(); http.closeAllConnections(); socks.close() })
  const protocols = [...RULES.protocols]
  RULES.protocols.push('http:')
  t.after(() => { RULES.protocols = protocols })
  for (const proxy of [`http://127.0.0.1:${await listen(http)}`, `socks5://127.0.0.1:${await listen(socks)}`]) {
    const { status, body } = await fetchBytes('http://lines.example.com/lines.json', { limit: 20, timeout: 5_000, proxyFor: () => proxy })
    assert.equal(status, 200)
    assert.equal(body.toString(), siteLines.slice(0, 20), proxy)
  }
  assert.deepEqual(targets, ['lines.example.com:80', 'lines.example.com:80'])
  const { probe } = readLines('{"schema":1,"version":1,"sources":[]}')
  const speeds = await measureAll([{ id: 'good', url: `${base}99.1.0.tgz` }, { id: 'page', url: `${base}lines.json` }, { id: 'missing', url: `${base}none` }, { id: 'down', url: `${base}down/` }], probe, () => undefined)
  assert.ok(speeds.good > 0)
  assert.deepEqual([speeds.page, speeds.missing, speeds.down], [0, 0, 0])
  // 到时间没有下完时按已经下到的计算；一个字节都没有或中途断开算不通。
  const slow = createServer((req, res) => {
    if (req.url === '/silent') return
    res.writeHead(200)
    res.write(Buffer.from([0x1f, 0x8b, ...Array(998).fill(0)]))
    if (req.url === '/broken') setTimeout(() => res.destroy(), 100)
  })
  t.after(() => { slow.close(); slow.closeAllConnections() })
  const slowUrl = `http://127.0.0.1:${await listen(slow)}`
  const partial = await measureAll(['slow', 'silent', 'broken'].map((id) => ({ id, url: `${slowUrl}/${id}` })), { ...probe, timeout_ms: 1_000 }, () => undefined)
  assert.ok(partial.slow > 500 && partial.slow <= 1_000, String(partial.slow))
  assert.deepEqual([partial.silent, partial.broken], [0, 0])
})

test('连不上 npm 官方源：镜像没有提供签名时，用 GitHub 附件里的签名核对，不跳过校验', async (t) => {
  t.after(() => { siteLines = linesText() })
  siteLines = linesText(1002, [['bare.example.com', 'bare/']])
  const { run, runApp, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', 'npm')
  await run('config', 'update-mirror', 'bare.example.com')
  const refused = await runApp('update', '--check')
  assert.equal(refused.code, 2)
  assert.match(refused.err, /无法确认安装包来自 npm 官方发布，已拒绝/)
  siteLines = siteLines.replace(/,\{"id":"registry\.npmmirror\.com".*?\}\}/, '')
  assert.doesNotMatch(siteLines, /npmmirror/)
  writeFileSync(join(app, '../cache/lines.json'), JSON.stringify({ text: siteLines }))
  await run('config', 'update-source', 'auto')
  const checked = await runApp('update', '--check')
  assert.match(checked.out, /来源：GitHub 镜像 gh-proxy\.com（已通过 npm 官方签名校验）/, checked.err)
  const { code, err } = await runApp('update')
  assert.equal(code, 0, err)
  assert.equal(version(app), '99.1.0')
})

test('镜像清单：6 小时内只取一次；镜像没有同步新版本时换下一条；所选镜像不在清单中时说明', async (t) => {
  t.after(() => { siteLines = linesText() })
  siteLines = linesText(1002, [['late.example.com', 'late/']])
  const { home, run, runApp, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', 'npm')
  linesRead = 0
  const checked = await runApp('update', '--check')
  assert.equal(checked.code, 0, checked.err)
  assert.match(checked.out, /来源：npm 镜像 late\.example\.com（已通过 npm 官方签名校验）/)
  const { code, err } = await runApp('update')
  assert.equal(code, 0, err)
  assert.equal(version(app), '99.1.0')
  assert.equal(linesRead, 1)
  const { speeds } = json(join(home, '.algohone/cache/line-speeds.json'))
  assert.ok(speeds['npm/registry.npmmirror.com'] > 0)
  assert.equal(speeds['npm/late.example.com'], 0)
  assert.equal((await run('config', 'update-mirror', 'late.example.com')).code, 0)
  // 过期后重新读取；内容没有变化时继续使用保存的一份。
  const file = join(home, '.algohone/cache/lines.json')
  writeFileSync(file, JSON.stringify({ ...json(file), at: '2020-01-01T00:00:00Z' }))
  assert.equal((await run('update', '--check')).code, 0)
  assert.equal(linesRead, 2)
  assert.equal(JSON.parse(json(file).text).version, 1002)
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), text: linesText(1003) }))
  const gone = await run('update', '--check')
  assert.equal(gone.code, 2)
  assert.match(gone.err, /late\.example\.com 已不在镜像清单中/)
  // 不使用镜像时不需要清单。
  rmSync(file)
  await run('config', 'update-mirror', base)
  assert.equal((await run('update', '--check')).code, 0)
  assert.equal(linesRead, 2)
})

test('自动选择：前面的来源不可用时换下一个；下载好的安装包使用前重新核对', async (t) => {
  const { home, run, runApp, app, version } = sandbox(t)
  await run('install', '-a', 'cursor')
  writeFileSync(join(home, '.npmrc'), `registry=${base}down/\n`)
  const checked = await runApp('update', '--check')
  assert.equal(checked.code, 0, checked.err)
  assert.match(checked.out, /来源：npm 镜像 registry\.npmmirror\.com（已通过 npm 官方签名校验）/)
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
    if (source === 'github') await run('config', 'update-mirror', 'gh-proxy.com')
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

/** 从已接入的程序副本启动面板，返回访问它的方法。 */
async function openPanel(t, { home, env, app }) {
  const child = spawn(process.execPath, [join(app, 'lib/cli.js'), 'panel', '--no-open', '--root', home], { cwd: home, env, stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => child.kill('SIGKILL'))
  let output = ''
  child.stdout.on('data', (chunk) => { output += chunk })
  assert.ok(await until(() => /http:\/\/\S+/.test(output)))
  const url = new URL(/http:\/\/\S+/.exec(output)[0])
  const cookie = (await fetch(url, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
  const read = async (path, init = {}) => (await fetch(new URL(`/algohone/api/${path}`, url), { ...init, headers: { cookie, origin: url.origin, 'content-type': 'application/json' } })).json()
  return {
    child, url, cookie, output: () => output,
    status: async () => (await read('update')).value,
    act: async (kind) => (await read('action', { method: 'POST', body: JSON.stringify({ kind }) })).value,
  }
}

test('面板打开时先询问再更新，更新后用同一个地址重启', async (t) => {
  const box = sandbox(t)
  const { home, env, run, app, version } = box
  await run('install', '-a', 'cursor')
  await run('config', 'update-source', base)
  const panel = await openPanel(t, box)
  // 面板打开期间，MCP 服务只检查，不替换程序。
  const mcp = spawn(process.execPath, [join(app, 'lib/cli.js'), 'mcp', '--root', home], { cwd: home, env, stdio: ['pipe', 'ignore', 'inherit'] })
  t.after(() => mcp.kill())
  const saved = join(home, '.algohone/cache/update.json')
  const lock = join(home, '.algohone/cache/update.lock')
  assert.ok(await until(() => existsSync(saved) && json(saved).latest === '99.1.0' && !existsSync(lock)))
  await new Promise((done) => setTimeout(done, 2_500))
  assert.equal(version(app), manifest.version)
  const before = await panel.status()
  assert.deepEqual([before.ask, before.replaces, before.restartable, before.restart, before.tasks], [true, true, true, false, []])

  // 选择稍后，一天内不再询问，仍可以手动更新。
  assert.equal((await panel.act('update-later')).state.update.ask, false)
  assert.equal((await panel.status()).installable, true)
  writeFileSync(saved, JSON.stringify({ ...json(saved), later: { ...json(saved).later, until: Date.now() - 1 } }))
  assert.equal((await panel.status()).ask, true)

  // 任何进程有任务在运行时都不更新；已经结束的进程留下的登记不算。
  const running = join(home, '.algohone/cache/running')
  const task = join(running, `${process.pid}.json`)
  writeFileSync(task, JSON.stringify({ panel: false, work: ['批量检查'] }))
  writeFileSync(join(running, '999999999.json'), JSON.stringify({ panel: true, work: ['遗留的任务'] }))
  assert.deepEqual((await panel.status()).tasks, ['批量检查'])
  const refused = await panel.act('update-install')
  assert.deepEqual([refused.ok, refused.message], [false, '正在进行：批量检查。完成后才能更新'])
  assert.match((await box.runApp('update')).err, /正在进行：批量检查/)
  assert.equal(version(app), manifest.version)
  rmSync(task)

  const installed = await panel.act('update-install')
  assert.ok(installed.ok, installed.message)
  assert.deepEqual([version(app), installed.state.update.restart, installed.state.update.running, installed.state.update.ask], ['99.1.0', true, manifest.version, true])
  assert.equal((await panel.act('update-restart')).ok, true)
  const back = async () => {
    for (const end = Date.now() + 30_000; Date.now() < end;) {
      const status = await panel.status().catch(() => undefined)
      if (status?.running === '99.1.0') return status
      await new Promise((done) => setTimeout(done, 100))
    }
    return undefined
  }
  const after = await back()
  assert.deepEqual([after?.running, after?.restart, after?.ask], ['99.1.0', false, false])
  assert.match(panel.output(), /面板已重新启动，正在运行 v99\.1\.0/)
  assert.equal(panel.child.exitCode, null, '启动面板的进程要留到面板结束')

  // 重启过的面板可以再重启，进程不会越叠越多。
  assert.equal((await panel.act('update-restart')).ok, true)
  assert.ok(await until(() => panel.output().match(/面板已重新启动/g).length === 2))
  assert.ok(await back())

  // 结束原来的进程，新的面板一起退出。
  panel.child.kill('SIGKILL')
  let stopped = false
  for (const end = Date.now() + 10_000; !stopped && Date.now() < end;) {
    stopped = await fetch(panel.url).then(() => false, () => true)
    if (!stopped) await new Promise((done) => setTimeout(done, 100))
  }
  assert.ok(stopped, '面板没有随启动它的进程退出')
  mcp.stdin.end()
})

test('在命令行更新时，打开着的面板提示重启', async (t) => {
  const box = sandbox(t)
  await box.run('install', '-a', 'cursor')
  await box.run('config', 'update-source', base)
  await box.run('config', 'check-update', 'off')
  const panel = await openPanel(t, box)
  const { code, out, err } = await box.run('update')
  assert.equal(code, 0, err)
  assert.match(out, /打开着的面板会提示重启/)
  const status = await panel.status()
  assert.deepEqual([status.restart, status.ask], [true, true])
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
