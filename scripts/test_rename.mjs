/**
 * 改名前的安装换成新名：技能、MCP 配置、面板、数据目录与命令。
 *
 * 旧状态按 0.5.1 实际写入的内容构造。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLI = join(ROOT, 'lib/cli.js')
const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const { version } = manifest
const posix = { skip: process.platform === 'win32' ? '依赖 POSIX 脚本' : false }
/** 旧名称：0.6.4 及更早的版本标记与检查结果目录。 */
const [OLD_MARKER, OLD_STATE] = ['.oiwb-install.json', '.oiwb'] // 旧名称
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text)) }

function sandbox(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'aho-rename-')))
  t.after(() => rmSync(home, { recursive: true, force: true, maxRetries: 3 }))
  const bin = join(home, 'bin')
  mkdirSync(bin)
  const env = { ...process.env, HOME: home, USERPROFILE: home, npm_config_cache: join(home, '.npm'), PATH: `${bin}${delimiter}${process.env.PATH}` }
  for (const name of Object.keys(env)) if (/^(?:(?:AHO|OIWB)_.*|CI|CLAUDE_PROJECT_DIR|npm_config_registry)$/i.test(name)) delete env[name] // 含旧名称
  /** 假的 claude 命令：记录参数，并像真的一样增删用户级 MCP 服务。 */
  const claude = (body = `
    const { appendFileSync, existsSync, readFileSync, writeFileSync } = require('node:fs')
    const file = process.env.HOME + '/.claude.json'
    const args = process.argv.slice(2)
    appendFileSync(process.env.HOME + '/claude.log', args.join(' ') + '\\n')
    const config = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
    config.mcpServers ??= {}
    if (args[1] === 'remove') delete config.mcpServers[args[4]]
    else config.mcpServers[args[4]] = { command: args[6], args: args.slice(7) }
    writeFileSync(file, JSON.stringify(config))`) => {
    writeFileSync(join(bin, 'claude'), `#!/usr/bin/env node\n${body}\n`)
    chmodSync(join(bin, 'claude'), 0o755)
  }
  claude()
  const run = (...args) => {
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd: home, encoding: 'utf8', env })
    return { code: result.status, out: result.stdout, err: result.stderr }
  }
  const data = join(home, '.oi-workbench')
  const plain = { command: 'node', args: [join(data, 'app/lib/cli.js'), 'mcp'] }
  const marker = { package: '@muyangplus/oi-workbench', version: '0.5.1' }
  /** 0.5.1 用 `install --agent all` 写入的内容。 */
  const old = () => {
    for (const dir of [join(data, 'app'), ...['.claude/skills/oi-workbench', '.claude/skills/oi-workbench-panel', '.agents/skills/oi-workbench', '.config/opencode/plugins/oi-workbench'].map((path) => join(home, path))]) {
      put(join(dir, OLD_MARKER), marker)
    }
    put(join(data, 'oj.json'), { profiles: [], activeProfileId: '' })
    put(join(home, '.claude.json'), { theme: 'dark', mcpServers: { 'oi-workbench': plain } })
    put(join(home, '.cursor/mcp.json'), { mcpServers: { mine: { command: 'x' }, 'oi-workbench': plain } })
    put(join(home, '.gemini/settings.json'), { mcpServers: { 'oi-workbench': plain } })
    put(join(home, '.copilot/mcp-config.json'), { mcpServers: { 'oi-workbench': { type: 'local', ...plain, tools: ['*'] } } })
    put(join(home, '.config/opencode/opencode.json'), { mcp: { 'oi-workbench': { type: 'local', command: ['node', ...plain.args], enabled: true } } })
    put(join(home, '.codex/config.toml'), `model = "x"\n\n# >>> oi-workbench\n[mcp_servers.oi-workbench]\ncommand = "node"\nargs = ${JSON.stringify(plain.args)}\ntool_timeout_sec = 1860\n# <<< oi-workbench\n`)
  }
  return { home, env, run, old, claude, data, plain, marker }
}

const LEFTOVERS = ['.claude/skills/oi-workbench', '.claude/skills/oi-workbench-panel', '.agents/skills/oi-workbench', '.config/opencode/plugins/oi-workbench']

test('全部接入换成新名，沿用旧数据目录，再次更新没有改动', posix, (t) => {
  const { home, env, run, old, data, plain } = sandbox(t)
  old()
  assert.match(run('list').out, /可更新 v0\.5\.1/)
  const { code, err } = run('update', '--local')
  assert.equal(code, 0, err)
  for (const path of LEFTOVERS) {
    assert.ok(!existsSync(join(home, path)), path)
    assert.equal(json(join(home, path.replace('oi-workbench', 'algohone'), '.aho-install.json')).version, version)
  }
  assert.deepEqual(json(join(home, '.cursor/mcp.json')).mcpServers, { mine: { command: 'x' }, algohone: plain })
  assert.deepEqual(Object.keys(json(join(home, '.gemini/settings.json')).mcpServers), ['algohone'])
  assert.deepEqual(json(join(home, '.copilot/mcp-config.json')).mcpServers, { algohone: { type: 'local', ...plain, tools: ['*'] } })
  assert.deepEqual(Object.keys(json(join(home, '.config/opencode/opencode.json')).mcp), ['algohone'])
  assert.deepEqual(json(join(home, '.claude.json')), { theme: 'dark', mcpServers: { algohone: plain } })
  const toml = readFileSync(join(home, '.codex/config.toml'), 'utf8')
  assert.ok(toml.startsWith('model = "x"\n') && toml.includes('[mcp_servers.algohone]') && !toml.includes('[mcp_servers.oi-workbench]') && !toml.includes('>>> oi-workbench'), toml)
  assert.ok(existsSync(join(data, 'oj.json')) && !existsSync(join(home, '.algohone')))
  put(join(data, 'templates/solution.md'), '# 旧模板\n')
  const preset = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), '--json'], { encoding: 'utf8', env })
  assert.equal(JSON.parse(preset.stdout).files.editorial, join(data, 'templates/solution.md'), '脚本与系统使用同一个数据目录')
  assert.doesNotMatch(run('list').out, /可更新/)
  assert.match(run('update', '--local').out, /没有需要更新/)

  assert.equal(run('uninstall', '--agent', 'all').code, 0)
  assert.deepEqual(json(join(home, '.claude.json')).mcpServers, {})
  assert.ok(!existsSync(join(data, 'app')) && existsSync(join(data, 'oj.json')))
})

test('没有更新过的旧接入可以直接卸载或重新安装，不留下旧名', posix, (t) => {
  for (const command of [['uninstall'], ['install']]) {
    const { home, run, old } = sandbox(t)
    old()
    const { code, err } = run(...command, '--agent', 'all')
    assert.equal(code, 0, err)
    for (const path of LEFTOVERS) assert.ok(!existsSync(join(home, path)), path)
    for (const file of ['.claude.json', '.cursor/mcp.json', '.gemini/settings.json', '.copilot/mcp-config.json', '.config/opencode/opencode.json', '.codex/config.toml']) {
      const text = readFileSync(join(home, file), 'utf8')
      assert.ok(!/"oi-workbench"|mcp_servers\.oi-workbench/.test(text), text)
      assert.equal(text.includes('algohone'), command[0] === 'install', file)
    }
  }
})

test('claude 命令不可用时其余部分照常更新，旧名的服务保留', posix, (t) => {
  const { home, run, old, claude, plain } = sandbox(t)
  old()
  claude('process.exit(1)')
  const { code, out, err } = run('update', '--local')
  assert.equal(code, 0, err)
  assert.match(out, /暂时保留旧名/)
  assert.deepEqual(json(join(home, '.claude.json')).mcpServers, { 'oi-workbench': plain })
  assert.ok(existsSync(join(home, '.claude/skills/algohone/SKILL.md')))
  claude()
  rmSync(join(home, '.claude.json'))
  put(join(home, '.claude.json'), { mcpServers: { 'oi-workbench': plain } })
  assert.equal(run('update', '--local').code, 0)
  assert.equal(json(join(home, '.claude.json')).mcpServers['oi-workbench'] === undefined, true)
})

test('用户自己的同名内容不动', posix, (t) => {
  const { home, run, old, plain } = sandbox(t)
  old()
  const mine = { command: 'node', args: ['/srv/my-oi-workbench/server.js'] }
  put(join(home, '.cursor/mcp.json'), { mcpServers: { 'oi-workbench': mine } })
  put(join(home, '.gemini/settings.json'), { mcpServers: { algohone: mine, 'oi-workbench': plain } })
  rmSync(join(home, '.agents/skills/oi-workbench', OLD_MARKER))
  put(join(home, '.agents/skills/oi-workbench/SKILL.md'), 'mine')
  run('update', '--local')
  assert.deepEqual(json(join(home, '.cursor/mcp.json')).mcpServers, { 'oi-workbench': mine })
  assert.deepEqual(json(join(home, '.gemini/settings.json')).mcpServers.algohone, mine)
  assert.equal(readFileSync(join(home, '.agents/skills/oi-workbench/SKILL.md'), 'utf8'), 'mine')
})

test('项目级接入与 --link 接入换名', posix, (t) => {
  const { home, run, marker } = sandbox(t)
  const project = join(home, 'proj')
  put(join(project, '.mcp.json'), { mcpServers: { 'oi-workbench': { command: 'npx', args: ['-y', '@muyangplus/oi-workbench@0.5.1', 'mcp'] } } })
  put(join(project, '.claude/skills/oi-workbench', OLD_MARKER), marker)
  assert.equal(run('update', '--local', '-p', 'proj').code, 0)
  assert.deepEqual(json(join(project, '.mcp.json')).mcpServers, { algohone: { command: 'npx', args: ['-y', `@muyangplus/algohone@${version}`, 'mcp'] } })
  assert.ok(existsSync(join(project, '.claude/skills/algohone/SKILL.md')) && !existsSync(join(project, '.claude/skills/oi-workbench')))

  mkdirSync(join(home, '.agents/skills'), { recursive: true })
  symlinkSync(join(ROOT, 'skills/oi-workbench'), join(home, '.agents/skills/oi-workbench'))
  put(join(home, '.cursor/mcp.json'), { mcpServers: { 'oi-workbench': { command: 'node', args: [CLI, 'mcp'] } } })
  assert.equal(run('update', '--local').code, 0)
  assert.deepEqual(json(join(home, '.cursor/mcp.json')).mcpServers, { algohone: { command: 'node', args: [CLI, 'mcp'] } })
  assert.equal(realpathSync(join(home, '.agents/skills/algohone')), join(ROOT, 'skills/algohone'))
  assert.ok(!existsSync(join(home, '.algohone/app')))
})

test('npm 全局安装：全名与缩写都可用，不再安装更早的命令', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'package')
  mkdirSync(dir)
  for (const path of ['lib', 'cordis.patch.yml', 'package.json']) cpSync(join(ROOT, path), join(dir, path), { recursive: true })
  const { devDependencies: _dev, scripts: _scripts, ...rest } = manifest
  put(join(dir, 'package.json'), rest)
  const prefix = join(home, 'global')
  mkdirSync(prefix)
  Object.assign(env, { npm_config_prefix: prefix })
  const npm = (...args) => assert.equal(spawnSync('npm', args, { cwd: dir, env }).status, 0)
  npm('pack', '--silent', '--pack-destination', home)
  npm('install', '-g', '--silent', join(home, `muyangplus-algohone-${version}.tgz`), '--legacy-peer-deps')
  const run = (name, ...args) => {
    const { status, stdout, stderr } = spawnSync(join(prefix, 'bin', name), args, { cwd: home, env, encoding: 'utf8' })
    return { code: status, out: stdout, err: stderr }
  }
  const listed = run('algohone', 'list')
  assert.deepEqual([listed.code, listed.err], [0, ''])
  assert.deepEqual(run('aho', 'list'), listed, '缩写与全名等价')
  assert.deepEqual(readdirSync(join(prefix, 'bin')).sort(), ['aho', 'algohone'])
})

test('以前的检查结果搬到新目录后仍然有效，不必重新验题', posix, async (t) => {
  const { home, env } = sandbox(t)
  const load = (name) => import(pathToFileURL(join(ROOT, 'lib/api', name)).href)
  const [{ verifiedState, publicationsOf }, { WorkbenchService }] = await Promise.all([load('flow.js'), load('service.js')])
  // 其他检查可能同时运行，不让机器正忙影响验题的结论。
  const python = (script, ...args) => spawnSync('python3', [join(ROOT, 'skills/algohone', script), ...args], { encoding: 'utf8', env: { ...env, AHO_IGNORE_BUSY: '1' } })
  const dir = join(home, 'apple')
  cpSync(join(ROOT, 'skills/algohone/examples/demo'), dir, { recursive: true })
  const checked = python('generator/verify_solutions.py', dir)
  assert.equal(checked.status, 0, checked.stdout + checked.stderr)
  const [state, old] = [join(dir, '.aho'), join(dir, OLD_STATE)]
  const data = readdirSync(join(dir, 'data'))
  put(join(state, 'published.json'), { format: 1, targets: { oj: { pid: 'P1', base: '', at: Date.now() + 60_000 } } })
  const record = readFileSync(join(state, 'verify.json'), 'utf8')
  const service = new WorkbenchService({ rootDir: home, homeDir: join(home, '.algohone'), python: 'python3' })
  const saved = await service.savedChecks('apple')
  assert.equal(saved.length, 1)

  // 面板与脚本都可能先读到旧目录。
  const readers = {
    面板: async () => assert.equal(await verifiedState(dir, data), 'ok'),
    发布记录: () => assert.equal(publicationsOf(dir, data)[0].pid, 'P1'),
    已保存的结果: async () => assert.deepEqual(await service.savedChecks('apple'), saved),
    脚本: () => assert.doesNotMatch(python('tools/check_problem.py', dir).stdout, /过期|没有通过/),
  }
  for (const [name, read] of Object.entries(readers)) {
    renameSync(state, old)
    await read()
    assert.ok(!existsSync(old) && readFileSync(join(state, 'verify.json'), 'utf8') === record && existsSync(join(state, 'published.json')), name)
  }

  // 更新后仍在运行的旧程序又写出旧目录：较新的留下，较旧的不覆盖新结果。
  for (const read of [() => verifiedState(dir, data), () => python('generator/check_state.py', dir)]) {
    const failed = JSON.stringify({ ...JSON.parse(record), ok: false })
    put(join(old, 'verify.json'), failed)
    put(join(old, 'stress.json'), '{}')
    utimesSync(join(old, 'verify.json'), new Date(0), new Date(0))
    await read()
    assert.ok(!existsSync(old) && existsSync(join(state, 'stress.json')))
    assert.equal(readFileSync(join(state, 'verify.json'), 'utf8'), record, '较旧的结果不覆盖')
    put(join(old, 'verify.json'), failed)
    const later = new Date(Date.now() + 60_000)
    utimesSync(join(old, 'verify.json'), later, later)
    await read()
    assert.equal(await verifiedState(dir, data), 'failed', '较新的结果留下')
    assert.ok(!existsSync(old))
    put(join(state, 'verify.json'), record)
    rmSync(join(state, 'stress.json'))
  }
})

test('以前的环境变量仍然有效，同时设置时用新的', posix, (t) => {
  const { home, env, run } = sandbox(t)
  const [current, previous] = [join(home, 'current'), join(home, 'previous')]
  const preset = () => JSON.parse(spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), '--json'], { encoding: 'utf8', env }).stdout).files.editorial
  for (const dir of [current, previous]) put(join(dir, 'templates/solution.md'), '# 模板\n')
  env.OIWB_HOME = previous // 旧名称
  assert.equal(preset(), join(previous, 'templates/solution.md'))
  assert.equal(run('install', '-a', 'cursor').code, 0)
  assert.ok(existsSync(join(previous, 'app')) && !existsSync(join(home, '.algohone')))
  assert.equal(run('uninstall', '-a', 'cursor').code, 0)
  env.AHO_HOME = current
  assert.equal(preset(), join(current, 'templates/solution.md'))
  assert.equal(run('install', '-a', 'cursor').code, 0)
  assert.ok(existsSync(join(current, 'app')))
})
