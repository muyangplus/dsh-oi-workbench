/**
 * 系统主体的端到端测试：`algohone` 命令、MCP 服务与独立面板服务。
 *
 * 每个用例在独立的临时主目录里运行构建产物，不触碰真实配置。
 * 用法：node --test scripts/test_system.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

// 其他检查可能同时运行，不让机器正忙影响验题的结论。
process.env.AHO_IGNORE_BUSY = '1'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLI = join(ROOT, 'lib', 'cli.js')
const DEMO = join(ROOT, 'skills', 'algohone', 'examples', 'demo')
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const posix = { skip: process.platform === 'win32' ? '依赖 POSIX 脚本' : false }

const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text) }

function sandbox(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'aho-test-')))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const bin = join(home, 'bin')
  mkdirSync(bin)
  const env = { ...process.env, HOME: home, USERPROFILE: home, PATH: `${bin}${delimiter}${process.env.PATH}` }
  for (const name of ['HOME', 'ROOT', 'PYTHON']) for (const prefix of ['AHO_', 'OIWB_']) delete env[prefix + name] // 含旧名称
  delete env.CLAUDE_PROJECT_DIR
  delete env.DSH_HOME
  // 假的 claude 命令只记录参数，避免测试改动真实的 Claude Code 配置。
  writeFileSync(join(bin, 'claude'), '#!/bin/sh\necho "$@" >> "$HOME/claude.log"\n')
  chmodSync(join(bin, 'claude'), 0o755)
  const run = (...args) => {
    const result = spawnSync(process.execPath, [CLI, ...args], { cwd: home, encoding: 'utf8', env })
    return { code: result.status, out: result.stdout, err: result.stderr }
  }
  return {
    home, env, run,
    claude: join(home, '.claude/skills/algohone'),
    shared: join(home, '.agents/skills/algohone'),
    app: join(home, '.algohone/app'),
  }
}

test('all 接入全部环境：技能、系统副本与各家格式的 MCP 配置', posix, (t) => {
  const { home, run, claude, shared, app } = sandbox(t)
  const { code, err } = run('install', '--agent', 'all')
  assert.equal(code, 0, err)
  for (const path of [claude, shared]) {
    assert.ok(existsSync(join(path, 'generator/testlib/testlib.h')))
    assert.ok(existsSync(join(path, 'examples/demo/data/1.in')))
    assert.ok(!existsSync(join(path, 'reference/entry/max-number/data')))
  }
  const cli = join(app, 'lib/cli.js')
  assert.ok(existsSync(cli))
  const plain = { command: 'node', args: [cli, 'mcp'] }
  assert.deepEqual(json(join(home, '.cursor/mcp.json')).mcpServers['algohone'], plain)
  assert.deepEqual(json(join(home, '.gemini/settings.json')).mcpServers['algohone'], plain)
  assert.deepEqual(json(join(home, '.copilot/mcp-config.json')).mcpServers['algohone'], { type: 'local', ...plain, tools: ['*'] })
  assert.deepEqual(json(join(home, '.config/opencode/opencode.json')).mcp['algohone'].command, ['node', cli, 'mcp'])
  assert.match(readFileSync(join(home, '.codex/config.toml'), 'utf8'), /\[mcp_servers\.algohone\]\ncommand = "node"/)
  assert.equal(readFileSync(join(home, 'claude.log'), 'utf8'), `mcp add --scope user algohone -- node ${cli} mcp\n`)
  const copy = spawnSync(process.execPath, [cli, '--version'], { encoding: 'utf8' })
  assert.equal(copy.stdout.trim(), version, '系统副本应能独立运行')
})

test('题目命令：进度、检查、评测与打包，--json 供其他程序读取', (t) => {
  const { home, run } = sandbox(t)
  cpSync(DEMO, join(home, 'set/demo'), { recursive: true })
  put(join(home, 'set/demo/solution/solution.md'), '# 题解\n')
  const status = () => JSON.parse(run('status', '--json').out)
  const before = status()
  assert.equal(before.root, home)
  assert.equal(before.version, version)
  assert.deepEqual(before.problems.map((problem) => [problem.dir, problem.next]), [['set/demo', '打包']])
  assert.match(run('status').out, /set\/demo .*5\/6 {2}待完成：打包/)

  for (const args of [['check'], ['judge'], ['build', '--target', 'hydro']]) {
    const { code, out, err } = run(...args, 'set/demo', '--json')
    assert.equal(code, 0, err)
    const result = JSON.parse(out)
    assert.deepEqual(Object.keys(result), ['ok', 'message', 'stdout', 'stderr'])
    assert.equal(result.ok, true, result.stderr)
  }
  assert.ok(existsSync(join(home, 'set/demo.zip')))
  assert.equal(status().problems[0].next, null)

  rmSync(join(home, 'set/demo/std/std.cpp'))
  const failed = run('judge', 'set/demo', '--json')
  assert.equal(failed.code, 1)
  assert.equal(JSON.parse(failed.out).ok, false)
  for (const args of [['check'], ['check', '..'], ['build', 'set/demo', '--target', 'nope'], ['check', 'set/demo', 'extra']]) {
    const { code, out, err } = run(...args, '--json')
    assert.equal(code, 2, args.join(' '))
    assert.equal(out, '')
    assert.match(err, /^\[ERROR\]/)
  }
})

test('环境体检：逐项实际运行，缺少程序时给出修复方法', posix, (t) => {
  const { home, env, run } = sandbox(t)
  const healthy = run('doctor')
  assert.equal(healthy.code, 0, healthy.out + healthy.err)
  for (const name of ['Python', 'g++', '静态编译', 'testlib', '解法语言']) assert.ok(healthy.out.includes(`[ok] ${name}`), healthy.out)
  const doctor = (path) => {
    const script = join(ROOT, 'skills/algohone/tools/doctor.py')
    const python = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim()
    const result = spawnSync(python, [script, '--json'], { encoding: 'utf8', env: { ...env, PATH: path } })
    const report = JSON.parse(result.stdout)
    return { code: result.status, ok: report.ok, of: Object.fromEntries(report.checks.map((check) => [check.name, check])) }
  }
  const empty = doctor(join(home, 'nothing'))
  assert.deepEqual([empty.code, empty.ok], [1, false])
  assert.deepEqual(['Python', 'g++', '静态编译', 'testlib', 'XeLaTeX'].map((name) => empty.of[name].status), ['ok', 'error', 'skip', 'skip', 'warn'])
  assert.ok(empty.of['g++'].fix !== '' && empty.of.XeLaTeX.fix !== '')
  // 能编译但不能静态链接，是 macOS 与缺少静态库的 Linux 上的情况。
  const real = spawnSync('which', ['g++'], { encoding: 'utf8' }).stdout.trim()
  put(join(home, 'partial/g++'), `#!/bin/sh\nfor a in "$@"; do [ "$a" = -static ] && { echo "ld: cannot find -lc" >&2; exit 1; }; done\nexec ${real} "$@"\n`)
  chmodSync(join(home, 'partial/g++'), 0o755)
  const partial = doctor(`${join(home, 'partial')}${delimiter}${env.PATH}`)
  assert.equal(partial.code, 1)
  assert.deepEqual(['g++', '静态编译', 'testlib'].map((name) => partial.of[name].status), ['ok', 'error', 'ok'])
  assert.match(partial.of['静态编译'].detail, /cannot find -lc/)

  env.AHO_PYTHON = join(home, 'no-python')
  const missing = run('doctor')
  assert.equal(missing.code, 1)
  assert.match(missing.out, /不能运行 Python.*AHO_PYTHON/)
})

test('引导与速度比对：只在第一次显示，给出倍数的建议', posix, async (t) => {
  const { home, run } = sandbox(t)
  const [{ WorkbenchService }, { speedAdvice }] = await Promise.all([import(pathToFileURL(join(ROOT, 'lib/api/service.js'))), import(pathToFileURL(join(ROOT, 'lib/api/speed.js')))])
  const make = (rootDir) => new WorkbenchService({ rootDir, homeDir: join(home, '.algohone'), python: 'python3', host: 'standalone' })
  const root = join(home, 'empty')
  mkdirSync(root)
  const service = make(root)
  assert.deepEqual((await service.state()).guide, { status: 'new' })
  cpSync(DEMO, join(home, 'set/demo'), { recursive: true })
  assert.equal((await make(join(home, 'set')).state()).guide.status, 'news', '已经有题目时只提示')

  const { ok, checks } = await service.act({ kind: 'doctor' })
  assert.equal(ok, true)
  assert.deepEqual(checks.map((check) => check.name), ['Python', 'g++', '静态编译', 'testlib', '解法语言', 'XeLaTeX'])

  const measured = JSON.parse(run('speed', '--json').out)
  assert.equal(measured.ok, true, measured.message)
  assert.deepEqual(measured.speed.parts.map((part) => part.name), ['compute', 'memory', 'containers', 'transfer'])
  assert.ok(measured.speed.low <= measured.speed.ratio && measured.speed.ratio <= measured.speed.high)
  assert.deepEqual((await service.state()).guide, { status: 'new', speed: measured.speed }, '测速不算走完引导')
  assert.equal((await service.act({ kind: 'guide-done' })).state.guide.status, 'done')
  assert.deepEqual((await make(join(home, 'set')).state()).guide, { status: 'done', speed: measured.speed })

  for (const name of ['benchmark.cpp', 'speed_check.cpp']) assert.equal(await service.program(name), readFileSync(join(ROOT, 'skills/algohone/generator', name), 'utf8'))
  for (const name of ['benchmark.py', '../SKILL.md', null]) await assert.rejects(service.program(name), /没有这个程序/)

  const speed = (ratio, busy = null) => ({ ratio, low: ratio, high: ratio, parts: [], busy, standard: '' })
  const advise = (ratio, rule = {}, busy = null) => speedAdvice(speed(ratio, busy), { limitFactor: 1.2, onTimeout: 'strict', wideFactor: 3, standardMs: null, ...rule })
  const wide = (ratio, wideFactor = 3) => advise(ratio, { onTimeout: 'wide', wideFactor })
  assert.deepEqual([0.6, 0.7, 1, 1.2, 2.3, 3, 3.1].map((ratio) => advise(ratio).tone), ['warn', 'ok', 'ok', 'ok', 'ok', 'ok', 'warn'])
  assert.deepEqual([0.6, 1, 2.3].map((ratio) => advise(ratio).change), [undefined, undefined, undefined])
  assert.match(advise(2.3).text, /约 43%/)
  assert.deepEqual([advise(4.5), advise(9), advise(60)].map(({ change }) => change.settings), [3, 3.6, 10].map((wideFactor) => ({ onTimeout: 'wide', wideFactor })), '只放宽不该超时的解法')
  assert.deepEqual(advise(4.5, { onTimeout: 'accept' }).change.settings, { onTimeout: 'wide', wideFactor: 3 })
  assert.deepEqual([wide(4.5).tone, wide(12).tone, wide(12, 4.8).tone], ['ok', 'warn', 'ok'], '按建议调整后不再提醒')
  assert.deepEqual([wide(60, 10).tone, wide(60, 10).change], ['warn', undefined], '已经放宽到上限')
  assert.equal(advise(9, { standardMs: 1450 }).tone, 'ok')
  assert.deepEqual([advise(9, {}, '忙').tone, advise(9, {}, '忙').change], ['warn', undefined])
})

test('代码模板与题解模板：设置、编译检查、状态中返回位置与清除', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  const saved = join(home, '.algohone/templates/solution.cpp')
  assert.match(run('template').out, /code +代码模板 +没有设置\neditorial +题解模板 +内置 /)
  assert.equal(run('template', 'mine.cpp').code, 2, '必须写明是哪一份模板')
  const text = '#include<bits/stdc++.h>\n#define int long long\nusing namespace std;\n\nvoid solve()\n{\n}\n\nsigned main()\n{\n    solve();\n    return 0;\n}\n'
  put(join(home, 'mine.cpp'), text.replaceAll('\n', '\r\n'))
  const set = run('template', 'code', 'mine.cpp')
  assert.equal(set.code, 0, set.err)
  assert.match(set.out, /编译检查通过/)
  assert.equal(readFileSync(saved, 'utf8'), text)
  assert.equal(run('template', 'code').out, text)
  const shown = JSON.parse(run('template', '--json').out)
  assert.deepEqual([shown.code.path, shown.code.text], [saved, text])
  assert.ok(shown.code.example.includes('main') && shown.editorial.text.includes('## 关键观察'))
  put(join(home, 'mine.md'), '# {{题名}}\n\n## 思路\n')
  assert.match(run('template', 'editorial', 'mine.md').out, /已保存「我的预设」的题解模板/)

  mkdirSync(join(home, 'work'))
  const client = mcpClient(t, { cwd: join(home, 'work'), env })
  await client.open()
  const status = JSON.parse((await client.call('algohone_status')).text)
  assert.deepEqual([status.codeTemplate, status.editorialTemplate], [saved, join(home, '.algohone/templates/solution.md')])

  // 编译不通过也保存，但要说明；空文件不能当作清除。
  put(join(home, 'bad.cpp'), 'int main() { return x; }\n')
  const bad = run('template', 'code', 'bad.cpp')
  assert.equal(bad.code, 0)
  assert.match(bad.out + bad.err, /不能按 C\+\+14 编译/)
  assert.match(readFileSync(saved, 'utf8'), /return x/)
  put(join(home, 'empty.cpp'), '\n')
  assert.equal(run('template', 'code', 'empty.cpp').code, 2)
  assert.equal(run('template', 'code', 'missing.cpp').code, 2)
  assert.ok(existsSync(saved))

  assert.equal(run('template', 'code', 'none').code, 0)
  assert.ok(!existsSync(saved))
  assert.ok(!('codeTemplate' in JSON.parse((await client.call('algohone_status')).text)))
  client.child.stdin.end()
  await new Promise((done) => client.child.once('exit', done))
})

test('模板预设：复制、切换、沿用内置、改名与删除，内置的不能修改', posix, (t) => {
  const { home, env, run } = sandbox(t)
  const data = join(home, '.algohone')
  const list = () => JSON.parse(run('preset', '--json').out)
  const python = (...args) => {
    const { status, stdout, stderr } = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), ...args], { encoding: 'utf8', env })
    assert.equal(stderr, '')
    assert.equal(status, 0)
    return JSON.parse(stdout)
  }
  // 预设出现之前保存的模板就是「我的预设」的一部分。
  put(join(data, 'templates/solution.md'), '# {{题名}}\n\n## 思路\n')
  assert.deepEqual([list().current, list().list.map(({ id }) => id)], ['mine', ['mine', 'noi', 'xcpc', 'ioi']])
  assert.deepEqual(list().list[0].changed, ['editorial'])

  assert.equal(run('preset', 'copy', 'XCPC', '校赛').code, 0)
  assert.equal(run('preset', 'copy', '我的预设', '周赛').code, 0)
  assert.deepEqual(list().list.map(({ id, base, changed }) => [id, base, changed]).slice(1, 3), [['preset-1', 'xcpc', []], ['preset-2', 'noi', ['editorial']]])
  assert.equal(run('preset', 'use', '校赛').code, 0)
  put(join(home, 'rules.md'), '- 每题 20 个测试点\n')
  assert.equal(run('template', 'requirements', 'rules.md').code, 0)
  assert.match(run('template', 'requirements').out, /20 个测试点/)
  assert.ok(!run('template', 'editorial').out.includes('部分分'), '没有改过的项目沿用 XCPC')

  // 脚本读到的与系统一致。
  for (const { id, name, rules, parts, cover, levels } of list().list) {
    const seen = python('--preset', id, '--json')
    assert.deepEqual([seen.name, seen.rules, seen.parts, seen.cover, seen.levels], [name, rules, parts, cover, levels])
  }
  assert.deepEqual(python('--preset', 'xcpc', '--json').specFields, { compile: { cpp: '-O2 -std=c++20 -static' }, timeFactors: { java: 1, kotlin: 1, python: 1 }, statement: { hide: ['bigSamples', 'table'] } })
  const files = python('--json').files
  const texts = JSON.parse(run('template', '--json').out)
  for (const [kind, { path, text }] of Object.entries(texts)) assert.equal(files[kind], text === '' ? null : path)

  for (const args of [['use', 'nope'], ['copy', 'noi'], ['copy', 'noi', '周赛'], ['rename', 'noi', 'x'], ['delete', 'xcpc'], ['delete', '我的预设'], ['bogus', 'noi']]) {
    assert.equal(run('preset', ...args).code, 2, args.join(' '))
  }
  put(join(home, 'statement.md'), '## 题目描述\n\n## 输入\n\n## 输出格式\n\n## 数据范围\n')
  assert.match(run('template', 'statement', 'statement.md').err, /缺少小节「输入格式」/)
  put(join(home, 'contest.md'), '{{开始时间}} {{密码}}\n')
  assert.match(run('template', 'contest', 'contest.md').err, /不能使用 \{\{密码\}\}/)

  assert.equal(run('preset', 'rename', '校赛', '校内选拔').code, 0)
  assert.equal(run('preset', 'delete', '校内选拔').code, 0)
  assert.deepEqual([list().current, existsSync(join(data, 'presets/preset-1'))], ['mine', false])
  assert.equal(run('preset', 'use', 'noi').code, 0)
  assert.match(run('template', 'requirements', 'rules.md').err, /内置预设不能修改/)

  // 损坏的配置按没有处理，下次保存前留一份。
  put(join(data, 'presets.json'), '{')
  assert.equal(list().current, 'mine')
  assert.equal(run('preset', 'use', 'xcpc').code, 0)
  assert.equal(readFileSync(join(data, 'presets.json.bak'), 'utf8'), '{')
})

test('赛事系列：默认值跟着换，改过的保留，已有的题目不变', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  const [{ presetSummary, WorkbenchService }, { SERIES }] = await Promise.all([import(pathToFileURL(join(ROOT, 'lib/api/service.js'))), import(pathToFileURL(join(ROOT, 'lib/api/contract.js')))])
  const data = join(home, '.algohone')
  const service = new WorkbenchService({ rootDir: join(home, 'bank'), homeDir: data, python: 'python3', env, host: 'standalone' })
  bankProblem(home, 'a', {})
  const spec = readFileSync(join(home, 'bank/a/spec.json'), 'utf8')
  const use = async (series, preview) => (await service.act({ kind: 'series-use', series, ...(preview ? { preview } : {}) })).seriesPlan
  const python = (...args) => JSON.parse(spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), '--json', ...args], { encoding: 'utf8', env: { ...env, AHO_HOME: data } }).stdout)
  const noi = await service.preset()
  assert.deepEqual([noi.series, (await service.state()).machines.current], ['noi', 'csp-2025'])

  // 0.8.0 之前保存的是全部字段，只有与内置不同的才算改过；与内置相同的文字也不算。
  const { languages, timeMs, memoryMb, hours, ...old } = noi.rules
  put(join(data, 'templates/preset.json'), JSON.stringify({ rules: { ...old, cppStandard: 'c++17' }, parts: noi.parts }))
  put(join(data, 'templates/statement.md'), noi.texts.statement.text)
  put(join(data, 'templates/requirements.md'), '- 我的要求\n')
  const planned = await use('xcpc', true)
  assert.deepEqual(planned.kept, ['赛制与评测', '出题要求'])
  assert.ok(['计分', '读写方式', '可用语言', '参考环境'].every((label) => planned.changes.some((change) => change.label === label)))
  assert.ok(!planned.changes.some((change) => change.label === 'C++ 编译选项'))
  assert.equal((await service.preset()).series, 'noi', '只预览时不改变')
  assert.ok(existsSync(join(data, 'templates/statement.md')))

  assert.deepEqual(await use('xcpc'), planned)
  const xcpc = await service.preset()
  assert.deepEqual([xcpc.id, xcpc.series, xcpc.rules.scoring, xcpc.rules.cppStandard, xcpc.changed], ['mine', 'xcpc', 'all', 'c++17', ['rules', 'requirements']])
  assert.match(xcpc.texts.requirements.text, /我的要求/)
  assert.ok(!xcpc.texts.statement.text.includes('测试点'))
  assert.equal(presetSummary(xcpc).preset.languages, 'C++、C、Java、Kotlin、Python')
  assert.equal((await service.state()).machines.current, 'builtin')

  // 停用的知识点来自系列，可以单独启用；脚本与系统一致。
  await use('ioi')
  const included = async (name) => (await service.preset()).topics.find((topic) => topic.id === name).included
  assert.equal(await included('KMP'), false)
  await service.act({ kind: 'topics-include', preset: 'mine', topics: ['KMP'], included: true })
  await service.act({ kind: 'topics-include', preset: 'mine', topics: ['贪心'], included: false })
  assert.deepEqual([await included('KMP'), await included('贪心')], [true, false])
  const ioi = await service.preset()
  const names = ioi.topics.filter((topic) => topic.included).map((topic) => topic.name)
  assert.deepEqual(python('--topics').map((topic) => topic.name), names)
  assert.deepEqual([python().series, python().rules], ['ioi', ioi.rules])
  await service.act({ kind: 'topics-include', preset: 'mine', topics: ['KMP'], included: false })
  assert.equal(await included('KMP'), false)

  // 自定义不改默认值，参考环境用自己的 OJ。
  const custom = await use('custom')
  assert.deepEqual(custom.changes.map((change) => change.label), ['参考环境'])
  assert.deepEqual([(await service.preset()).rules, (await service.preset()).series, python().series], [ioi.rules, 'custom', 'custom'])
  await use('noi')
  assert.deepEqual([(await service.preset()).rules, (await service.preset()).series], [{ ...noi.rules, cppStandard: 'c++17' }, 'noi'])

  // 内置预设不能修改，换成对应的一套。
  await service.act({ kind: 'preset-use', id: 'noi' })
  await use('ioi')
  assert.equal((await service.state()).presets.current, 'ioi')
  assert.equal((await service.act({ kind: 'problem-create', dir: 'b', title: 'B', type: 'traditional', tags: [], timeMs: 1000, memoryMb: 512 })).ok, true)
  assert.deepEqual(JSON.parse(readFileSync(join(home, 'bank/b/spec.json'), 'utf8')).judge, { mode: 'subtask' })
  assert.equal(readFileSync(join(home, 'bank/a/spec.json'), 'utf8'), spec)

  await assert.rejects(service.act({ kind: 'series-use', series: 'nope' }), /赛事系列应为/)
  assert.equal(run('series', 'nope').code, 2)
  assert.deepEqual(Object.keys(JSON.parse(run('series', '--json').out).list), Object.keys(SERIES))
  const cli = run('series', 'xcpc', '--dry-run')
  assert.match(cli.out, /计分：按子任务给分 -> 全部通过才算通过/)
  assert.equal(JSON.parse(run('series', '--json').out).current, 'ioi')
})

test('参考环境：估计值写明范围，实测结果可以由别人发来', posix, async (t) => {
  const { home, run } = sandbox(t)
  const [{ WorkbenchService }, { compareWith }] = await Promise.all([import(pathToFileURL(join(ROOT, 'lib/api/service.js'))), import(pathToFileURL(join(ROOT, 'lib/api/speed.js')))])
  const service = new WorkbenchService({ rootDir: home, homeDir: join(home, '.algohone'), python: 'python3', host: 'standalone' })
  const { list } = (await service.state()).machines
  for (const machine of list) {
    assert.equal(machine.kind === 'estimate', machine.ratio !== undefined, machine.id)
    if (machine.kind === 'estimate') assert.ok(machine.low < machine.ratio && machine.ratio < machine.high && machine.source.startsWith('https://') && machine.note !== '')
  }
  const speed = { ratio: 3, low: 2, high: 4, parts: [{ name: 'compute', label: '整数运算', ratio: 2 }], busy: null, standard: '' }
  const against = compareWith(speed, { id: 'x', name: '甲', kind: 'estimate', ratio: 1.5, low: 1.2, high: 2, detail: '', note: '' })
  assert.deepEqual([against.ratio, against.low, against.high, against.parts[0].ratio, against.estimate, against.machine], [2, 1.33, 2.67, 1.33, { low: 1.5, high: 2.5 }, '甲'])
  assert.deepEqual([compareWith(speed, list.find((machine) => machine.id === 'ioi-2026')).ratio, compareWith(speed, undefined).machine], [3, '内置标准环境'])

  // 本机输出的一行，与直接运行源码输出的一行，都能读回来。
  const line = run('speed', '--share').out.trim()
  assert.match(line, /^aho-speed\/1 compute=\S+ memory=\S+ containers=\S+ transfer=\S+/)
  const exe = join(home, 'speed')
  assert.equal(spawnSync('g++', ['-O2', '-std=c++14', join(ROOT, 'skills/algohone/generator/speed_check.cpp'), '-o', exe]).status, 0)
  const printed = spawnSync(exe, { encoding: 'utf8' })
  assert.equal(printed.status, 0)
  const add = (name, result) => service.act({ kind: 'machine-add', name, result })
  const { id, state } = await add('云端', `他发来的：\n${line}`)
  assert.deepEqual([state.machines.current, state.machines.list[0].kind, state.machines.list[0].name], [id, 'measured', '云端'])
  await add('OJ', printed.stdout)
  await assert.rejects(add('OJ', printed.stdout), /已经有/)
  for (const [bad, reason] of [['你好', /没有找到/], ['aho-speed/9 compute=1', /另一个版本/], ['aho-speed/1 compute=27', /不完整/], ['aho-speed/1 compute=x memory=1 containers=1', /不完整/], ['aho-speed/1 compute=0 memory=1 containers=1', /不完整/]]) await assert.rejects(add('坏', bad), reason)
  await assert.rejects(add(' ', line), /名称/)
  const partial = await add('没有文件', 'aho-speed/1 compute=55.6 memory=71.6 containers=64.4 busy=1 cpu=X')
  assert.deepEqual([partial.state.machines.list[2].ratio, partial.state.machines.list[2].detail], [2, 'X'])
  assert.equal((await service.act({ kind: 'machine-remove', id: partial.id })).state.machines.current, 'csp-2025')
  await assert.rejects(service.act({ kind: 'machine-remove', id: 'luogu' }), /不能删除/)
  await assert.rejects(service.act({ kind: 'machine-use', id: 'nope' }), /没有这台/)
  assert.equal((await service.act({ kind: 'machine-use', id: 'luogu' })).state.machines.current, 'luogu')
})

test('改写 spec.json：只改对应的字段，其余的换行、缩进与空格不变', async () => {
  const { replaceDifficulty, replaceStatement, replaceTags } = await import(pathToFileURL(join(ROOT, 'lib/api/spec-text.js')))
  const doc = { title: '带 "引号]}" 的题名', tags: ['a', 'b'], difficulty: 3, statement: { hide: ['notes', '来源'], trap: 'w.cpp' }, cases: [{ tags: ['x'], difficulty: 1 }] }
  const plain = JSON.stringify(doc, null, 2)
  const layouts = {
    两格缩进: plain, 四格: JSON.stringify(doc, null, 4), 制表符: JSON.stringify(doc, null, '\t'), CRLF: `${plain}\n`.replaceAll('\n', '\r\n'),
    BOM: `\uFEFF${plain}\n`, 紧凑: JSON.stringify(doc),
  }
  for (const [name, text] of Object.entries(layouts)) {
    const edit = (from, to) => { assert.ok(text.includes(from), `${name}：${from}`); return text.replace(from, to) }
    assert.equal(replaceTags(text, ['a', 'c']), edit('"b"', '"c"'), name)
    assert.equal(replaceDifficulty(text, 7), text.replace(/("difficulty":\s*)3/, '$17'), name)
    assert.equal(replaceStatement(text, ['notes', '背景'], false), edit('来源', '背景'), name)
    for (const same of [replaceTags(text, doc.tags), replaceDifficulty(text, 3), replaceStatement(text, doc.statement.hide, false)]) assert.equal(same, text, `${name}：没有变化时原样返回`)
    // 加上再去掉后与原来相同。
    assert.equal(replaceStatement(replaceStatement(text, doc.statement.hide, true), doc.statement.hide, false), text, name)
    assert.equal(replaceTags(replaceTags(text, ['a', 'b', 'c']), ['a', 'b']), text, name)
  }
  // 与整份按同样缩进写出的结果相同。
  const written = (next) => JSON.stringify({ ...doc, ...next }, null, 2)
  assert.equal(replaceTags(plain, ['a', 'b', 'c']), written({ tags: ['a', 'b', 'c'] }))
  assert.equal(replaceStatement(plain, ['notes', '来源'], true), written({ statement: { ...doc.statement, misleading: true } }))
  assert.equal(replaceStatement(plain, [], false), written({ statement: { trap: 'w.cpp' } }))

  // 原来没有这个字段时加在末尾，换行方式跟随文件；字段在开头时也能去掉。
  assert.equal(replaceTags('{\r\n\t"title": "t"\r\n}\r\n', ['a', 'b']), '{\r\n\t"title": "t",\r\n\t"tags": ["a", "b"]\r\n}\r\n')
  assert.equal(replaceDifficulty('{"title": "t"}', 4), '{"title": "t", "difficulty": 4}')
  assert.equal(replaceDifficulty('{"title":"t","pid":"1"}', 4), '{"title":"t","pid":"1","difficulty":4}')
  assert.equal(replaceStatement('{ "statement": { "hide": ["notes"] }, "title": "t" }', [], false), '{ "title": "t" }')
  assert.equal(replaceTags('{ "tags": [ "a" , "b" ] }', ['a', 'b', 'c']), '{ "tags": [ "a" , "b" , "c" ] }')
  assert.equal(replaceTags('{ "tags": [] }', ['a', 'b']), '{ "tags": ["a", "b"] }')
  assert.deepEqual(JSON.parse(replaceTags('{}', ['a'])), { tags: ['a'] })
  assert.throws(() => replaceTags('{ "tags": [', ['a']))
})

test('题面包含的部分：预设决定新题，单题可以单独选择，不改 problem.md', posix, async (t) => {
  const { home, env } = sandbox(t)
  const root = join(home, 'bank')
  const { presetSummary, WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const { STATEMENT_PARTS } = await import(pathToFileURL(join(ROOT, 'lib/api/contract.js')))
  const text = '# T\n\n## 题目描述\n\nD\n\n## 样例解释 1\n\nE\n\n## 来源\n\nS\n'
  bankProblem(home, 'a', {})
  put(join(root, 'a/problem.md'), text)
  const spec = '{\n  "title": "a",\n  "cases": [\n    { "input": "1.in", "output": "1.out" }\n  ]\n}\n'
  put(join(root, 'a/spec.json'), spec)
  const service = new WorkbenchService({ rootDir: root, skillsDir: join(ROOT, 'skills/algohone'), homeDir: join(home, '.algohone'), python: 'python3', env })
  const read = () => readFileSync(join(root, 'a/spec.json'), 'utf8')
  const save = (hide, misleading = false) => service.act({ kind: 'statement-save', dir: 'a', hide, misleading })

  const before = await service.statement('a')
  assert.deepEqual(before.parts.filter((part) => part.present).map(({ key, shown }) => [key, shown]), [['explanation', true], ['来源', true]])
  assert.deepEqual(before.parts.slice(0, 6).map(({ key, label }) => [key, label]), Object.entries(STATEMENT_PARTS), '脚本与面板的清单一致')
  await save(['explanation', '来源'])
  assert.equal(read(), spec.replace('  ]\n}', '  ],\n  "statement": { "hide": ["explanation", "来源"] }\n}'), '其余内容的格式不变')
  const hidden = await service.statement('a')
  assert.ok(hidden.html.includes('D') && !hidden.html.includes('<p>E</p>') && !hidden.html.includes('<p>S</p>'))
  await save([], true)
  assert.ok(read().includes('"statement": { "misleading": true }'))
  const misled = await service.statement('a')
  assert.deepEqual([misled.misleading, misled.trap.status], [true, 'unset'])
  put(join(root, 'a/spec.json'), read().replace('"misleading": true', '"misleading": true, "trap": "wrong.cpp"'))
  await save([], false)
  assert.ok(read().includes('"statement": { "trap": "wrong.cpp" }'), '关闭后仍记得错解')
  put(join(root, 'a/spec.json'), spec)
  await save(['explanation'])
  await save([])
  assert.equal(read(), spec)
  assert.equal(readFileSync(join(root, 'a/problem.md'), 'utf8'), text)
  await assert.rejects(service.act({ kind: 'statement-save', dir: 'a', hide: 'explanation', misleading: false }), /hide/)

  // 预设：复制时带上部分的选择与提示词。
  const act = (item, value, id = 'mine') => service.act({ kind: 'preset-save', id, item, value })
  await act('parts', { hide: ['notes', 'background'], misleading: true })
  await act('misleading', '按贪心讲')
  const { id } = await service.act({ kind: 'preset-copy', id: 'mine', name: '周赛' })
  const copy = await service.preset(id)
  assert.deepEqual([copy.parts, copy.texts.misleading.text.trim(), copy.changed], [{ hide: ['background', 'notes'], misleading: true }, '按贪心讲', ['parts', 'misleading']])
  assert.deepEqual(presetSummary(copy).newProblem.statement, { hide: ['background', 'notes'], misleading: true })
  await act('parts', null, id)
  assert.deepEqual((await service.preset(id)).parts, { hide: [], misleading: false })
  for (const value of [{ hide: ['输入格式'], misleading: false }, { hide: ['explanation'], misleading: true }, { hide: [] }]) await assert.rejects(act('parts', value), /题面|样例解释/)
})

test('模板预览：标出填写说明，代码块高亮，不执行原始 HTML', async () => {
  const { renderTemplate, renderStatement } = await import('../lib/api/statement.js')
  const { html, warnings } = await renderTemplate([
    '{{外层 {{内层}} 与 $n$}}，$1\\le n\\le {{上限}}$，$O({{10^2}})$，没有结束的 {{ 括号', '', '<script>x</script>', '', '![图](pic.png)', '',
    '```cpp', 'int a[2][2] = {{1, 2}}; // {{说明}}', '```', '', '```', '{{小样例}} <1', '```',
  ].join('\n'))
  assert.match(html, /^<p><span class="aho-slot">外层 <span class="aho-slot">内层<\/span> 与 <span class="katex">/)
  assert.equal(html.match(/class="enclosing aho-slot"/g)?.length, 2, '公式中的填写说明')
  assert.ok(html.includes('没有结束的 {{ 括号') && !html.includes('<script') && !html.includes('katex-error'))
  assert.ok(html.includes('<span class="aho-hl-type">int</span>') && html.includes('}}; <span class="aho-hl-comment">'))
  assert.ok(html.includes('<span class="aho-slot">小样例</span> &lt;1'))
  assert.deepEqual(warnings, ['图片没有显示：pic.png'])
  const plain = (await renderStatement('{{x}} $\\htmlClass{a}{x}$', ROOT)).html
  assert.ok(plain.includes('{{x}}') && !plain.includes('class="enclosing a"'), '题面不受影响')
  for (const kind of ['solution', 'statement']) assert.deepEqual((await renderTemplate(readFileSync(join(ROOT, `skills/algohone/templates/${kind}.md`), 'utf8'))).warnings, [], kind)
})

test('代码配色：默认蓝色，选择后保存，文件损坏时回到默认', async (t) => {
  const { home } = sandbox(t)
  const { WorkbenchService } = await import('../lib/api/service.js')
  const service = new WorkbenchService({ rootDir: join(home, 'bank'), homeDir: join(home, 'data') })
  const theme = async () => (await service.state()).codeTheme
  assert.equal(await theme(), 'blue')
  await service.act({ kind: 'code-theme', theme: 'purple' })
  assert.equal(await theme(), 'purple')
  await assert.rejects(service.act({ kind: 'code-theme', theme: 'toString' }), /没有这种代码配色/)
  put(join(home, 'data/appearance.json'), 'null')
  assert.equal(await theme(), 'blue')
})

test('题目文件：按用途列出，只读取题目目录中的文本，大文件只给开头', posix, async (t) => {
  const { home } = sandbox(t)
  const root = join(home, 'bank')
  bankProblem(home, 'a', { solutions: [{ source: 'greedy.cpp', expect: 'WA' }, { source: 'alt.cpp', expect: 'AC' }] })
  bankProblem(home, 'b', {})
  const texts = {
    'greedy.cpp': 'g', 'alt.cpp': 'a', 'brute.cpp': 'b', 'wrong_int.cpp': 'w', 'validator.cpp': 'v', 'generator/gen.py': 'p', 'solution/solution.md': '# 题解\n\n$x$\n',
    'sample/1.in': '1', 'data/10.in': '1', 'data/2.in': '1', '.aho/x.json': '{}', '__pycache__/x.pyc': 'x', 'big.txt': '汉'.repeat(30000), 'image.bin': 'a\0b', 'long.md': '字'.repeat(400000),
  }
  for (const [name, text] of Object.entries(texts)) put(join(root, 'a', name), text)
  symlinkSync(join(root, 'b/spec.json'), join(root, 'a/link.json'))
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data') })

  const { files, more } = await service.files('a')
  assert.equal(more, false)
  assert.deepEqual(files.map(({ path, note }) => (note === undefined ? path : `${path} ${note}`)), [
    'problem.md', 'std/std.cpp 标程', 'brute.cpp 暴力', 'alt.cpp 解法', 'greedy.cpp 错解', 'wrong_int.cpp 错解',
    'sample/1.in', 'data/1.in', 'data/1.out', 'data/2.in', 'data/10.in', 'validator.cpp', 'generator/gen.py',
    'solution/solution.md 题解', 'spec.json 配置', 'big.txt', 'image.bin', 'long.md',
  ])
  assert.deepEqual([...new Set(files.map((file) => file.folder))], [undefined, 'sample', 'data'])

  assert.deepEqual(await service.fileText('a', 'brute.cpp'), { size: 1, text: 'b', truncated: false })
  assert.match((await service.fileText('a', 'solution/solution.md')).html, /<h1>题解<\/h1>[\s\S]*katex/)
  const big = await service.fileText('a', 'big.txt')
  assert.deepEqual([big.size, big.truncated, /^汉+$/.test(big.text)], [90000, true, true], '截断处不出现乱码')
  const long = await service.fileText('a', 'long.md')
  assert.deepEqual([long.truncated, long.html], [true, undefined])
  assert.equal((await service.fileText('a', 'image.bin')).text, null)
  for (const name of ['link.json', '../b/spec.json', join(root, 'b/spec.json'), 'data', 'none', '']) await assert.rejects(service.fileText('a', name), /不是题目目录中的文件|文件不存在|path/, name)
})

test('知识点：改名与合并后组卷两种写法都认得，题目标签只改选中的', posix, async (t) => {
  const { home, env } = sandbox(t)
  const root = join(home, 'bank')
  for (const name of ['a', 'b', 'c']) bankProblem(home, name, { difficulty: 6, tags: name === 'c' ? ['线段树'] : ['BIT', '贪心'] })
  const compact = '{"title":"b","difficulty":6,"solutions":[{"tags":[1]}],"tags":["BIT","贪心","树状数组"],"cases":[{"input":"1.in"}]}\n'
  put(join(root, 'b/spec.json'), compact)
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data') })
  const act = (action) => service.act(action)
  const pick = async (...tags) => (await act({ kind: 'contest-pick', groups: [{ count: 3, tags }] })).picked[0].problems.toSorted()
  const topic = async (name, preset) => (await service.preset(preset)).topics.find((entry) => entry.name === name)

  assert.deepEqual(await pick('树状数组'), ['a', 'b'], '内置别名')
  const fenwick = await topic('树状数组')
  const change = { kind: 'topic-save', preset: 'mine', topic: fenwick.id, name: 'Fenwick 树', aliases: fenwick.aliases, difficulty: 7 }
  const renamed = await act({ ...change, retag: ['b'] })
  assert.match(renamed.message, /改了 1 道题的标签/)
  assert.equal(readFileSync(join(root, 'b/spec.json'), 'utf8'), compact.replace('["BIT","贪心","树状数组"]', '["Fenwick 树","贪心"]'), '只改标签，其余原样')
  assert.deepEqual(json(join(root, 'a/spec.json')).tags, ['BIT', '贪心'])
  for (const name of ['fenwick树', 'bit', '树状数组']) assert.deepEqual(await pick(name), ['a', 'b'], name)
  assert.deepEqual([(await topic('Fenwick 树')).difficulty, (await topic('Fenwick 树', 'xcpc')).difficulty], [7, 6], '难度只属于一套预设')

  const merged = await act({ kind: 'topic-merge', from: [(await topic('线段树')).id], into: fenwick.id })
  assert.equal(merged.id, fenwick.id)
  assert.deepEqual(await pick('线段树'), ['a', 'b', 'c'])
  assert.equal(await topic('线段树'), undefined)
  const kept = await topic('Fenwick 树')
  await act({ ...change, aliases: kept.aliases.filter((alias) => alias !== '线段树') })
  assert.equal((await topic('线段树')).difficulty, 6, '去掉别名就恢复')

  await act({ kind: 'topic-save', preset: 'mine', name: '倍增优化', aliases: [], difficulty: 8 })
  await act({ ...change, aliases: [], included: false })
  assert.equal((await topic('Fenwick 树')).included, false)
  assert.deepEqual(await pick('Fenwick 树'), ['b'], '停用后仍能组卷')
  const script = JSON.parse(spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), '--topics', '--json'], { encoding: 'utf8', env: { ...env, AHO_HOME: join(home, 'data') } }).stdout)
  assert.deepEqual(script, (await service.preset()).topics.filter((entry) => entry.included).map(({ name, aliases, group, difficulty }) => ({ name, aliases, group, difficulty })))

  for (const action of [
    { ...change, name: '线段树' }, { ...change, preset: 'noi', difficulty: 9 }, { ...change, difficulty: 11 }, { ...change, name: ' ' },
    { kind: 'topic-delete', topic: fenwick.id }, { kind: 'topic-merge', from: [fenwick.id], into: fenwick.id },
  ]) await assert.rejects(act(action), { name: 'BadRequestError' }, JSON.stringify(action))
  await act({ kind: 'topic-delete', topic: '倍增优化' })
  assert.equal(await topic('倍增优化'), undefined)

  // 等级只是区间的名字，调整后组卷立即使用新的范围。
  const level = async (name) => (await act({ kind: 'contest-pick', groups: [{ count: 3, level: name }] })).picked[0].problems.length
  assert.deepEqual([await level('提高级'), await level('入门级')], [3, 0])
  const levels = [{ name: '难', min: 7, max: 10 }, { name: '易', min: 0, max: 6 }]
  await act({ kind: 'preset-save', id: 'mine', item: 'levels', value: levels })
  const { rules } = await service.preset('mine')
  assert.deepEqual([rules.cppStandard, rules.optimize, rules.timeFactors], ['c++14', 'O2', { java: 2, kotlin: 2, python: 2 }])
  await act({ kind: 'preset-save', id: 'mine', item: 'rules', value: { ...rules, cppStandard: 'c++17', timeFactors: { java: 1.5, kotlin: 2, python: 4 } } })
  assert.deepEqual((await service.preset('mine')).rules.timeFactors, { java: 1.5, kotlin: 2, python: 4 })
  for (const wrong of [{ cppStandard: 'c++11' }, { optimize: 'Ofast' }, { timeFactors: { java: 0, kotlin: 2, python: 2 } }]) {
    await assert.rejects(act({ kind: 'preset-save', id: 'mine', item: 'rules', value: { ...rules, ...wrong } }), /标准|优化级别|时限倍数/)
  }
  await act({ kind: 'preset-save', id: 'mine', item: 'rules', value: null })
  assert.equal(await level('易'), 3)
  await assert.rejects(level('提高级'), /可选 易、难/)
  await assert.rejects(act({ kind: 'preset-save', id: 'mine', item: 'levels', value: [...levels, { name: '中', min: 5, max: 7 }] }), /重叠/)
})

test('知识点大类：新增、改名、换颜色、归类、删除与恢复默认，所有预设共用', posix, async (t) => {
  const { home, env } = sandbox(t)
  const data = join(home, 'data')
  bankProblem(home, 'a', { difficulty: 6, tags: ['线段树'] })
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const service = new WorkbenchService({ rootDir: join(home, 'bank'), homeDir: data })
  const act = (action) => service.act(action)
  const group = async (id, preset) => (await service.preset(preset)).groups.find((entry) => entry.id === id)
  const groupOf = async (name, preset) => (await service.preset(preset)).topics.find((topic) => topic.name === name).group
  // 脚本与面板读到的归类要一致。
  const agree = async () => {
    const script = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/presets.py'), '--topics', '--json'], { encoding: 'utf8', env: { ...env, AHO_HOME: data } })
    assert.deepEqual(JSON.parse(script.stdout).map(({ name, group: own }) => [name, own]), (await service.preset()).topics.filter((topic) => topic.included).map((topic) => [topic.name, topic.group]))
  }
  const move = async (name, to) => {
    const { id, aliases, difficulty } = (await service.preset('noi')).topics.find((topic) => topic.name === name)
    return act({ kind: 'topic-save', preset: 'noi', topic: id, name, aliases, difficulty, group: to })
  }
  const standard = (await service.preset()).groups

  await act({ kind: 'topic-group-save', group: '数据结构', name: '树状结构', color: 'rose' })
  assert.deepEqual([await groupOf('线段树'), (await group('数据结构', 'xcpc')).color], ['树状结构', 'rose'], '改名后知识点跟着走')
  const { id } = await act({ kind: 'topic-group-save', name: '区间问题', color: 'sky' })
  await move('线段树', id)
  assert.deepEqual([await groupOf('线段树'), await groupOf('线段树', 'xcpc')], ['区间问题', '区间问题'])
  await act({ kind: 'topic-save', preset: 'mine', name: '倍增优化', aliases: [], difficulty: 8 })
  assert.equal(await groupOf('倍增优化'), '自己添加')
  await move('倍增优化', id)
  await agree()
  // 不写大类时保持原来的归类，合并后也保持。
  const { aliases, difficulty } = (await service.preset()).topics.find((topic) => topic.name === '线段树')
  await act({ kind: 'topic-save', preset: 'mine', topic: '线段树', name: '线段树', aliases, difficulty })
  await act({ kind: 'topic-merge', from: ['树状数组'], into: '线段树' })
  assert.equal(await groupOf('线段树'), '区间问题')

  await act({ kind: 'topic-group-delete', group: id })
  assert.deepEqual([await groupOf('线段树'), await groupOf('倍增优化')], ['树状结构', '自己添加'], '回到原来的大类')
  await act({ kind: 'topic-group-save', name: '区间问题', color: 'sky' })
  assert.equal(await groupOf('线段树'), '树状结构', '同名的新大类不带回旧的归类')
  await act({ kind: 'topic-group-delete', group: '数据结构' })
  assert.equal(await groupOf('线段树'), '其他')
  const again = await act({ kind: 'topic-group-save', name: '数据结构', color: 'blue' })
  assert.notEqual(again.id, '数据结构')
  assert.equal(await groupOf('线段树'), '其他', '与删除的内置大类同名也不带回')
  await agree()

  for (const action of [
    { kind: 'topic-group-save', name: '树与图', color: 'blue' }, { kind: 'topic-group-save', name: '新的', color: 'url(x)' },
    { kind: 'topic-group-save', name: ' ', color: 'blue' }, { kind: 'topic-group-save', group: 'constructor', name: '新的', color: 'blue' },
    { kind: 'topic-group-delete', group: '其他' }, { kind: 'topic-group-delete', group: '没有' },
  ]) await assert.rejects(act(action), { name: 'BadRequestError' }, JSON.stringify(action))
  await assert.rejects(move('线段树', '没有'), /没有找到这个大类/)

  await move('线段树', '搜索')
  await act({ kind: 'topic-group-reset' })
  assert.deepEqual((await service.preset()).groups, standard)
  assert.equal(await groupOf('线段树'), '数据结构')
  assert.equal(await groupOf('倍增优化'), '自己添加', '自己的知识点还在')
  await agree()
})

test('内置知识点表：名称与别名不重复，参考题的标签都能找到', () => {
  const skill = join(ROOT, 'skills/algohone')
  const fold = (text) => text.replace(/\s+/g, '').toLowerCase()
  const topics = json(join(skill, 'knowledge-base/topics.json'))
  const names = topics.flatMap(({ name, aliases }) => [name, ...aliases]).map(fold)
  assert.equal(new Set(names).size, names.length)
  const groups = json(join(skill, 'knowledge-base/topic-groups.json'))
  assert.equal(new Set(groups.map(({ color }) => color)).size, groups.length, '每个内置大类一种颜色')
  for (const { name, group } of topics) assert.ok(groups.some((entry) => entry.name === group), name)
  for (const { name, difficulty } of topics) assert.ok(Number.isInteger(difficulty) && difficulty >= 1 && difficulty <= 10, name)
  for (const level of ['entry', 'intermediate']) {
    for (const name of readdirSync(join(skill, 'reference', level))) {
      for (const tag of json(join(skill, 'reference', level, name, 'spec.json')).tags ?? []) assert.ok(names.includes(fold(tag)), `${name}: ${tag}`)
    }
  }
})

test('在面板新建题目：按预设生成初始文件，没有改过的模板不算完成', async (t) => {
  const { home } = sandbox(t)
  const root = join(home, 'bank')
  mkdirSync(root)
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data') })
  const create = (dir, rest = {}) => service.act({ kind: 'problem-create', dir, title: '末班地铁 $&', type: 'traditional', difficulty: 6, tags: ['最短路', '最短路', '二分'], timeMs: 1500, memoryMb: 512, ...rest })
  const stages = async (name) => Object.fromEntries((await service.problems()).find((problem) => problem.name === name).stages.map(({ label, done }) => [label, done]))

  // 内置的 NOI 预设：逐点计分，文件读写。
  const made = await create('graph/Last-Metro')
  assert.equal(made.id, 'graph/Last-Metro')
  assert.equal(made.state.problems.length, 1)
  const dir = join(root, 'graph/Last-Metro')
  const spec = json(join(dir, 'spec.json'))
  assert.deepEqual([spec.title, spec.time, spec.memory, spec.difficulty, spec.tags], ['末班地铁 $&', '1500ms', '512m', 6, ['最短路', '二分']])
  assert.deepEqual(spec.io, { type: 'file', input: 'last-metro.in', output: 'last-metro.out' })
  assert.deepEqual([spec.judge, spec.compile.cpp, spec.timeFactors.python], [undefined, '-O2 -std=c++14 -static', 2])
  const statement = readFileSync(join(dir, 'problem.md'), 'utf8')
  assert.match(statement, /^# 末班地铁 \$&$/m)
  assert.match(statement, /时间限制：1\.5s；空间限制：512MB。/)
  assert.deepEqual(readdirSync(join(root, 'graph')), ['Last-Metro'])
  assert.equal(readFileSync(join(dir, '.aho/.gitignore'), 'utf8'), '*\n')

  assert.deepEqual(await stages('graph/Last-Metro'), { 题面: false, 标程: false, 数据: false, 样例: false, 题解: false, 打包: false })
  writeFileSync(join(dir, 'problem.md'), '# 末班地铁\n')
  writeFileSync(join(dir, 'std/std.cpp'), 'int main() { return 0; }\n')
  const written = await stages('graph/Last-Metro')
  assert.deepEqual([written.题面, written.标程, written.题解], [true, true, false])

  // ACM 预设：全部通过才得分，标准读写；交互题始终用标准读写。
  await create('p-interactive', { type: 'interactive', difficulty: undefined })
  const interactive = json(join(root, 'p-interactive/spec.json'))
  assert.deepEqual([interactive.io, interactive.judge, 'difficulty' in interactive], [undefined, { interactor: 'interactor.cpp' }, false])
  await service.act({ kind: 'preset-use', id: 'xcpc' })
  await create('p-spj', { type: 'spj' })
  const spj = json(join(root, 'p-spj/spec.json'))
  assert.deepEqual([spj.io, spj.judge], [undefined, { mode: 'acm', spj: true, checker: 'checker.cpp' }])

  put(join(root, 'plain/notes.txt'), 'x')
  symlinkSync(home, join(root, 'out'), 'dir')
  for (const [bad, reason] of [
    ['graph/Last-Metro', /已经有/], ['plain', /已经有/], ['p-spj/inner', /是一道题目/], ['../escape', /根目录/], ['out/escape', /根目录/], ['.', /英文名/],
    ['graph/末班地铁', /英文名/], ['.hidden/p', /以点开头/], ['a/b/c/d/e', /最多 4 层/], ['plain/notes.txt/p', /不是目录/], ['a?/p', /不能使用的字符/],
  ]) await assert.rejects(create(bad), reason, bad)
  for (const [fields, reason] of [
    [{ title: ' ' }, /题名/], [{ type: 'other' }, /类型/], [{ difficulty: 11 }, /难度/], [{ timeMs: 0 }, /时限/], [{ memoryMb: Number.NaN }, /空间/], [{ tags: 'dp' }, /知识点/],
  ]) await assert.rejects(create('bad', fields), reason)
  assert.deepEqual(readdirSync(root).sort(), ['graph', 'out', 'p-interactive', 'p-spj', 'plain'])
  assert.ok(!existsSync(join(home, 'escape')))
})

test('同时保存多场比赛与多个 OJ 连接，一个也不丢', async (t) => {
  const { home } = sandbox(t)
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  // MCP 服务每次调用都新建一个实例。
  const act = (action) => new WorkbenchService({ rootDir: home, homeDir: join(home, 'data') }).act(action)
  const ids = Array.from({ length: 12 }, (_, index) => `c${index}`)
  await Promise.all(ids.flatMap((id) => [
    act({ kind: 'contest-save', contest: { id, title: id, problems: [] } }),
    act({ kind: 'oj-save', profile: { id, kind: 'hydro', name: id, base: 'https://hydro.example.com', user: 'u', credentialEnv: 'HYDRO_X' } }),
  ]))
  await Promise.all([act({ kind: 'contest-delete', id: 'c0' }), act({ kind: 'oj-delete', id: 'c0' }), act({ kind: 'contest-delete', id: 'c1' })])
  const state = await new WorkbenchService({ rootDir: home, homeDir: join(home, 'data') }).state()
  assert.deepEqual(state.contests.map((contest) => contest.id), ids.slice(2))
  assert.deepEqual(state.oj.profiles.map((profile) => profile.id), ids.slice(1))
  assert.deepEqual(readdirSync(join(home, 'data')).filter((name) => name.endsWith('.tmp')), [])
})

test('比赛采用的预设：封面、发布说明与默认值，删除预设后跟随正在使用的', posix, async (t) => {
  const { home } = sandbox(t)
  const root = join(home, 'bank')
  bankProblem(home, 'oi', { difficulty: 5 })
  bankProblem(home, 'acm', { difficulty: 5, judge: { mode: 'acm' } })
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data') })
  assert.deepEqual((await service.problems()).map((problem) => [problem.name, problem.badges.partial]), [['acm', false], ['oi', true]])
  assert.equal((await service.problems())[0].badges.title, JSON.parse(readFileSync(join(root, 'acm/spec.json'), 'utf8')).title)
  const { id: preset } = await service.act({ kind: 'preset-copy', id: 'xcpc', name: '校赛' })
  await service.act({ kind: 'preset-save', id: preset, item: 'contest', value: '{{比赛名称}}：{{赛制}}，{{题数}} 题，{{开始时间}} 至 {{结束时间}}，{{时长}}' })
  const plan = { id: 'spring', title: '春季赛', problems: ['acm', 'oi'] }
  await service.act({ kind: 'contest-save', contest: { ...plan, preset, subtitle: '三人组队', level: '校级' } })
  const saved = async () => { const { updatedAt: _, ...entry } = (await service.state()).contests[0]; return entry }
  await service.act({ kind: 'contest-save', contest: { ...plan, level: '' } })
  assert.deepEqual(await saved(), { ...plan, preset, subtitle: '三人组队' }, '没有给出的保持不变，空的清除')
  await assert.rejects(service.act({ kind: 'contest-save', contest: { ...plan, preset: 'nope' } }), /没有这个模板预设/)

  await service.act({ kind: 'oj-save', profile: { id: 'h', kind: 'hydro', name: 'H', base: 'https://hydro.example.com', user: 'u', credentialEnv: 'HYDRO_X' } })
  const dry = await service.act({ kind: 'contest-publish', id: 'spring', profileId: 'h', start: '2026-12-31T22:30', durationHours: 2.5, rule: 'acm', pids: ['A1', 'A2'] })
  assert.match(dry.command.stdout, /说明: 春季赛：ACM，2 题，2026-12-31 22:30 至 2027-01-01 01:00，2 小时 30 分钟/)

  const removed = await service.act({ kind: 'preset-delete', id: preset })
  assert.match(removed.message, /有 1 场比赛用过它/)
  assert.deepEqual(await saved(), { ...plan, subtitle: '三人组队' })
})

test('题解检查：小节、分档、证明、占位、空话、参考代码与代码模板', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'apple')
  cpSync(join(ROOT, 'skills/algohone/reference/intermediate/inversion-count'), dir, { recursive: true })
  const file = join(dir, 'solution/solution.md')
  const good = readFileSync(file, 'utf8')
  const check = (text, ...args) => {
    put(file, text)
    const { status, stdout, stderr } = spawnSync('python3', [join(ROOT, 'skills/algohone/tools/check_solution.py'), dir, ...args], { encoding: 'utf8', env })
    assert.equal(stderr, '')
    return { code: status, out: stdout }
  }
  const passed = check(good)
  assert.deepEqual([passed.code, /\nOK\n/.test(passed.out)], [0, true], passed.out)
  const swap = (from, to) => { assert.ok(good.includes(from), from); return good.replace(from, to) }
  for (const [text, reason] of [
    [swap('## 易错点', '## 注意'), /缺少「易错点」，多出「注意」/],
    [swap('- 性质 B：', '- 另一档：'), /没有说明测试点 9~11/],
    [swap('时间复杂度为 $O(nk^2)$', '很快'), /没有写时间复杂度：性质 A/],
    [swap('**证明。** 把', '把'), /没有紧接.*证明/],
    [swap('### 观察 2：', '### 观察 3：'), /标题应为「观察 2：结论」/],
    [swap('空间复杂度为', '空间为'), /没有写空间复杂度/],
    [swap('枚举全部排列', '显然可以枚举全部排列'), /空话.*显然/],
    [swap('枚举全部排列', '枚举全部排列（共 $n!$ 个）'), /中文括号/],
    [swap('枚举全部排列', '{{做法}}'), /没有填写的占位/],
    [swap('$O(n!\\cdot n^2)$', '$O({{代价}})$'), /没有填写的占位/],
    [swap('$O(n!\\cdot n^2)$', '$O(<>)$'), /没有填写的占位/],
    [swap('## 正解\n', '## 正解\n\n```cpp\nint x;\n```\n'), /代码只能放在参考代码一节/],
  ]) {
    const { code, out } = check(text)
    assert.equal(code, 1, out)
    assert.match(out, reason)
  }
  // 公式中的小于号与成对的花括号不是占位。
  assert.equal(check(swap('枚举全部排列', '对 $a<b$ 且 $c>d$ 的 ${{n}\\choose{k}}$ 枚举全部排列')).code, 0)
  const stale = swap('dp[0] = 1;', 'dp[0] = 2;')
  assert.match(check(stale).out, /参考代码与 std\/std\.cpp 不完全相同/)
  assert.equal(check(stale, '--write-code').code, 0)
  assert.equal(readFileSync(file, 'utf8'), good)
  // 内置模板原样提交时，每处占位都要报出来。
  const blank = check(readFileSync(join(ROOT, 'skills/algohone/templates/solution.md'), 'utf8'))
  assert.ok((blank.out.match(/没有填写的占位/g) ?? []).length >= 14, blank.out)
  // 要不要「部分分」取决于题目的计分方式，与采用哪套预设无关。
  const spec = json(join(dir, 'spec.json'))
  assert.equal(check(good, '--preset', 'xcpc').code, 0)
  const whole = good.replace(/## 部分分\n[^]*?(?=## 关键观察)/, '')
  assert.match(check(whole).out, /缺少「部分分」/)
  put(join(dir, 'spec.json'), JSON.stringify({ ...spec, judge: { mode: 'acm' } }))
  for (const preset of ['noi', 'xcpc', 'ioi']) assert.equal(check(whole, '--preset', preset).code, 0, preset)
  assert.match(check(good).out, /按题通过，没有部分分/)
  put(join(dir, 'spec.json'), JSON.stringify(spec))
  // 用户的模板代替内置模板；代码模板用来核对标程。
  put(join(home, '.algohone/templates/solution.md'), '# {{题名}} 题解\n\n## 思路\n')
  assert.equal(check('# 逆序对计数 题解\n\n## 思路\n\n逐个插入。\n').code, 0)
  assert.match(check(good).out, /缺少「思路」/)
  put(join(home, '.algohone/templates/solution.cpp'), '#include <bits/stdc++.h>\n#define int long long\n')
  assert.match(check('# 逆序对计数 题解\n\n## 思路\n\n逐个插入。\n').out, /没有使用你设置的代码模板.*#defineintlonglong/)
})

test('原题查重：带出题面的文字不能提交，通过后才列出网站', (t) => {
  const { home, run } = sandbox(t)
  const dir = join(home, 'orchard')
  cpSync(DEMO, dir, { recursive: true })
  const check = (text) => {
    if (text !== undefined) put(join(dir, 'similar.txt'), text)
    const { code, out, err } = run('similar', 'orchard', '--json')
    assert.equal(err, '')
    return { code, ...JSON.parse(out) }
  }
  assert.match(check().errors[0], /还没有写/)
  const clean = '给定 n 个正整数，每次选两个数合并成它们的和，代价为和的大小。求合并成一个数的最小总代价。'
  const passed = check(clean)
  assert.deepEqual([passed.code, passed.ok, passed.text, passed.errors], [0, true, clean, []])
  assert.deepEqual(passed.sites.map((site) => new URL(site.url).protocol), ['https:', 'https:'])
  for (const [text, reason] of [
    [`${clean}出自果园分装。`, /题名「果园分装」/],
    [`${clean} See orchard.`, /题目目录名「orchard」/],
    // 改动标点与空格不能绕过。
    [`${clean}每次可以把 任意两堆，合并成一堆 消耗的体力，等于两堆果子数量之和`, /与题面原文连续相同：「每次可以把 任意两堆/],
    [`${clean} https://example.com/a`, /链接/],
    ['求最小代价', /太短/],
    [clean.repeat(20), /超过/],
  ]) {
    const result = check(text)
    assert.deepEqual([result.code, result.ok], [1, false], text)
    assert.match(result.errors.join('\n'), reason)
  }
  const plain = run('similar', 'orchard')
  assert.ok(plain.code === 1 && !plain.out.includes('cpret'), '没有通过时不给出网站')
  assert.equal(run('similar').code, 2)
})

test('题目审查：给出所选各项的要求，保存后按项合并，错解的结论取自验题', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  const dir = join(home, tiny(home))
  put(join(dir, 'problem.md'), '# T\n')
  const before = readFileSync(join(dir, 'spec.json'), 'utf8')
  const client = mcpClient(t, { cwd: home, env: { ...env, AHO_ROOT: home } })
  await client.open()
  const call = (args) => client.call('algohone_review', { dir: 'tiny', ...args })
  const state = () => Object.fromEntries(JSON.parse(run('review', 'tiny', '--json').out).items.map((item) => [item.key, item]))
  assert.deepEqual(Object.values(state()).filter((item) => item.default).map((item) => item.key), ['statement', 'difficulty', 'mistakes'])
  assert.match((await call({})).text, /还没有审查过/)

  const plan = await call({ items: ['difficulty', 'limits'] })
  assert.ok(!plan.isError && plan.text.startsWith('# 审查要求：tiny'), '要求应完整，不能截去开头')
  assert.match(plan.text, /## 难度评估[^]*## 时限与数据范围[^]*请先运行一键验题[^]*报告是一个 JSON 对象/)
  assert.doesNotMatch(plan.text, /## 题面打磨/)
  const all = await call({ items: ['statement', 'difficulty', 'mistakes', 'idea', 'scores', 'limits'] })
  assert.ok(!all.isError && all.text.startsWith('# 审查要求'), all.text)

  const bad = await call({ report: { difficulty: { summary: 'x', difficulty: 11, reasons: [] }, mistakes: { summary: 'x', mistakes: [{ layer: '思路', idea: 'x', source: '../a.cpp' }] } } })
  assert.equal(bad.isError, true)
  assert.match(bad.text, /1 到 10 的整数[^]*至少写一条理由[^]*不在题目目录内/)
  assert.ok(!existsSync(join(dir, '.aho/review.json')), '报告有误时不保存')

  const finding = { level: 'must', where: '数据范围', issue: '没有下界', suggestion: '补上' }
  assert.ok(!(await call({ report: { statement: { summary: '有一处歧义', findings: [finding] } } })).isError)
  const mistakes = ['wrong.cpp', 'std/std.cpp', ''].map((source) => ({ layer: '思路', idea: `错解 ${source}`, source }))
  assert.ok(!(await call({ report: { mistakes: { summary: '三种', mistakes }, difficulty: { summary: '简单', difficulty: 2, reasons: ['思维：一步'] } } })).isError)
  const statuses = () => state().mistakes.result.mistakes.map((entry) => entry.status)
  assert.deepEqual(state().statement.result.findings, [finding], '没有重新审查的项保留')
  assert.deepEqual(statuses(), ['unknown', 'unknown', 'missing'])
  python('verify_solutions.py', [dir], env)
  assert.deepEqual(statuses(), ['killed', 'alive', 'missing'])
  assert.match(run('review', 'tiny').out, /有一处歧义[^]*估计难度 2[^]*已被卡住，wrong\.cpp/)

  // 只标记受影响的项；审查不改动题目，过期也不进入题目检查的提醒。
  assert.equal(readFileSync(join(dir, 'spec.json'), 'utf8'), before)
  put(join(dir, 'spec.json'), JSON.stringify({ ...JSON.parse(before), difficulty: 9 }))
  assert.deepEqual(Object.values(state()).map((item) => item.changed), [[], ['spec.json'], [], undefined, undefined, undefined, undefined])
  assert.equal(state().difficulty.result.current, 9)
  assert.doesNotMatch(python('../tools/check_problem.py', [dir], env).out, /审查/)
  put(join(dir, '.aho/review.json'), '{"format": 1, "items": {"statement": {}}}')
  assert.equal(state().statement.result, undefined, '损坏的记录当作没有')
  assert.equal(run('review').code, 2)
})

test('盲审：导出的内容不含结论，报告要对应最近一次导出，保存后才给出对照', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  const dir = join(home, tiny(home))
  const spec = { ...JSON.parse(readFileSync(join(dir, 'spec.json'), 'utf8')), difficulty: 9, tags: ['网络流', '广度优先搜索'], time: '1500ms' }
  put(join(dir, 'spec.json'), JSON.stringify(spec))
  put(join(dir, 'problem.md'), '# T\n<!-- 秘密提示 -->\n\n难度：9\n\n![图](pic.png) [样例](file://big.zip) [越界](std/std.cpp) [上级](../other.png)\n\n```text\n<!-- 样例内容 -->\n```\n')
  for (const file of ['pic.png', 'additional_file/big.zip', 'additional_file/hidden.txt', 'sample/1.in', 'sample/note.md', 'solution/solution.md', '../other.png']) put(join(dir, file), file)
  const client = mcpClient(t, { cwd: home, env: { ...env, AHO_ROOT: home } })
  await client.open()
  const call = (args) => client.call('algohone_review', { dir: 'tiny', ...args })
  const blind = () => JSON.parse(run('review', 'tiny', '--json').out).items.find((item) => item.key === 'blind')
  const report = (id, more = {}) => ({ blind: { id, solved: true, summary: '读得懂', solution: '直接输出', difficulty: 3, reasons: ['思维：一步'], tags: ['BFS', '二分'], mistakes: [{ layer: '实现', idea: '溢出' }], ...more } })

  const normal = await call({ items: ['difficulty'] })
  assert.doesNotMatch(normal.text, /现有难度系数/)
  assert.match((await call({ report: report('x') })).text, /还没有导出过题面/)

  const plan = await call({ items: ['difficulty', 'blind'] })
  assert.ok(!plan.isError, plan.text)
  assert.match(plan.text, /可能透露结论[^]*难度：9[^]*hidden\.txt[^]*难度评估）等盲审结果保存以后/)
  assert.doesNotMatch(plan.text, /网络流|## 难度评估/)
  const folder = /题面目录：(.+)/.exec(plan.text)[1]
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  assert.deepEqual(readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name).sort(), ['1.in', 'README.md', 'attachment-2.zip', 'image-1.png', 'problem.md'])
  const [statement, guide] = ['problem.md', 'README.md'].map((name) => readFileSync(join(folder, name), 'utf8'))
  assert.doesNotMatch(statement, /秘密提示/)
  assert.match(statement, /样例内容/, '代码块中的内容原样保留')
  assert.match(guide, /时限：1500ms/)
  assert.ok(!guide.includes(home) && !guide.includes('tiny') && !guide.includes('wrong.cpp'), '说明中不出现题目目录与代码')

  const id = /"id": "(\w+)"/.exec(guide)[1]
  assert.match((await call({ report: report('x') })).text, /id 与最近一次导出不符/)
  assert.match((await call({ report: report(id, { solved: '是', mistakes: [] }) })).text, /solved 应为 true 或 false[^]*blind\.mistakes 至少写一种/)
  assert.equal(blind().result, undefined)
  const saved = await call({ report: report(id) })
  assert.ok(!saved.isError, saved.text)
  const { result, changed } = blind()
  assert.deepEqual([result.difficulty, result.current, result.tagsMissed, result.tagsAdded, changed], [3, 9, ['网络流'], ['二分'], []])
  assert.equal(result.mistakes[0].status, undefined, '审题者没有看过代码，不判断是否卡住')
  put(join(dir, 'problem.md'), '# 改过\n')
  assert.deepEqual(blind().changed, ['problem.md'])
  assert.ok(!(await call({ report: report(id) })).isError)
  assert.deepEqual(blind().changed, ['problem.md'], '与导出时的题面比较')

  const review = (...args) => python('review_problem.py', [dir, '--plan', ...args], env)
  assert.match(review('--items', 'blind', '--out', join(dir, 'out')).out, /不能放在题目目录中/)
  assert.match(review('--items', 'blind', '--out', home).out, /不为空/)
  assert.match(review('--out', join(home, 'x')).out, /只能与/)
})

test('写入与卸载都保留用户已有的配置', (t) => {
  const { home, run, app } = sandbox(t)
  const cursor = join(home, '.cursor/mcp.json')
  const codex = join(home, '.codex/config.toml')
  put(cursor, '{\n    "other": 1,\n    "mcpServers": {\n        "mine": { "command": "x" }\n    }\n}\n')
  put(codex, '# note\nmodel = "m"\n\n[mcp_servers.mine]\ncommand = "x"\n')
  const before = readFileSync(codex, 'utf8')
  assert.equal(run('install', '-a', 'cursor,codex').code, 0)
  assert.equal(run('install', '-a', 'cursor,codex').code, 0, '重复安装应成功')
  assert.deepEqual(Object.keys(json(cursor).mcpServers), ['mine', 'algohone'])
  assert.match(readFileSync(cursor, 'utf8'), /^ {4}"other"/m, '应保留缩进')
  assert.equal(readFileSync(codex, 'utf8').match(/\[mcp_servers\.algohone\]/g).length, 1)
  assert.equal(run('uninstall', '-a', 'cursor,codex').code, 0)
  assert.deepEqual(json(cursor), { other: 1, mcpServers: { mine: { command: 'x' } } })
  assert.equal(readFileSync(codex, 'utf8'), before)
  assert.ok(!existsSync(app), '没有环境使用时应移除系统副本')
})

test('配置文件是符号链接时写入链接目标', posix, (t) => {
  const { home, run } = sandbox(t)
  put(join(home, 'dotfiles/mcp.json'), '{}')
  mkdirSync(join(home, '.cursor'))
  symlinkSync(join(home, 'dotfiles/mcp.json'), join(home, '.cursor/mcp.json'))
  assert.equal(run('install', '-a', 'cursor').code, 0)
  assert.ok(lstatSync(join(home, '.cursor/mcp.json')).isSymbolicLink())
  assert.ok(json(join(home, 'dotfiles/mcp.json')).mcpServers['algohone'])
})

test('无法解析的配置与来源不明的内容都不改动', (t) => {
  const { home, run, claude, shared } = sandbox(t)
  const settings = join(home, '.gemini/settings.json')
  put(settings, '{ // comment\n}')
  const commented = run('install', '-a', 'gemini')
  assert.equal(commented.code, 2)
  assert.match(commented.err, /手工加入/)
  assert.equal(readFileSync(settings, 'utf8'), '{ // comment\n}')
  assert.ok(!existsSync(shared), '被拒绝时不应写入任何内容')
  assert.equal(run('install', '-a', 'gemini', '--skill-only').code, 0)

  put(join(home, '.cursor/mcp.json'), '{"mcpServers":{"algohone":{"command":"mine"}}}')
  assert.equal(run('install', '-a', 'cursor').code, 2)
  run('uninstall', '-a', 'cursor')
  assert.equal(json(join(home, '.cursor/mcp.json')).mcpServers['algohone'].command, 'mine')
  put(join(home, '.codex/config.toml'), '[mcp_servers.algohone]\ncommand = "mine"\n')
  assert.equal(run('install', '-a', 'codex').code, 2)

  put(join(claude, 'SKILL.md'), 'mine')
  assert.equal(run('install', '-a', 'claude', '--skill-only').code, 2)
  run('uninstall', '-a', 'claude')
  assert.equal(readFileSync(join(claude, 'SKILL.md'), 'utf8'), 'mine')
  assert.equal(run('install', '-a', 'claude', '--skill-only', '--force').code, 0)
  assert.notEqual(readFileSync(join(claude, 'SKILL.md'), 'utf8'), 'mine')
})

test('Claude Code 内置面板：随接入安装、更新与卸载，不带技能', posix, (t) => {
  const { home, run, app } = sandbox(t)
  const panel = join(home, '.claude/skills/algohone-panel')
  const cliModule = join(panel, 'hooks/cli.js')
  assert.equal(run('install', '-a', 'claude', '--skill-only').code, 0)
  assert.equal(run('install', '-a', 'claude', '-p', '.').code, 0)
  assert.ok(!existsSync(panel), '只装技能与项目级接入都不带面板')

  assert.equal(run('install', '-a', 'claude').code, 0)
  assert.deepEqual([json(join(panel, '.claude-plugin/plugin.json')).name, json(join(panel, '.claude-plugin/plugin.json')).version], ['algohone-panel', version])
  assert.ok(!existsSync(join(panel, 'SKILL.md')) && !existsSync(join(panel, 'skills')))
  assert.equal(readFileSync(cliModule, 'utf8'), `export const AHO = ${JSON.stringify(['node', join(app, 'lib/cli.js')])}\n`)
  assert.match(run('list').out, /面板 {2}已安装/)

  put(join(panel, '.aho-install.json'), '{"version":"0.0.1"}')
  put(join(panel, 'hooks/old.js'), '')
  assert.match(run('update', '--local').out, /面板 → /)
  assert.ok(!existsSync(join(panel, 'hooks/old.js')))
  run('install', '-a', 'claude', '--link')
  // 假的 claude 命令不写配置，这里补上它本应登记的 MCP 服务。
  put(join(home, '.claude.json'), JSON.stringify({ mcpServers: { 'algohone': { command: 'node', args: [CLI, 'mcp'] } } }))
  put(join(panel, '.aho-install.json'), '{"version":"0.0.1"}')
  run('update', '--local')
  assert.match(readFileSync(cliModule, 'utf8'), new RegExp(CLI), '更新后仍运行原来指向的程序')

  assert.match(run('uninstall', '-a', 'claude').out, /移除面板/)
  assert.ok(!existsSync(panel))
  put(join(panel, 'hooks/mine.js'), '')
  assert.equal(run('install', '-a', 'claude').code, 2)
  run('uninstall', '-a', 'claude')
  assert.ok(existsSync(join(panel, 'hooks/mine.js')), '来源不明的同名目录不动')
})

/** 代替 Claude Code 运行内置面板：`$` 只提供面板用到的方法，命令真实执行。 */
async function mountPanel(t, dir, cwd, env) {
  const { register } = await import(pathToFileURL(join(dir, 'hooks/register.js')))
  const hooks = {}
  register((name, ...rest) => { hooks[name] = rest.at(-1) })
  const calls = []
  const element = (type) => (props) => ({ type, ...props })
  const $ = {
    ui: {
      invalidate() {},
      open: async (pane) => { calls.push(pane) },
      resolve: () => ({ Box: element('Box'), Text: element('Text'), Button: element('Button'), Link: element('Link'), Progress: element('Progress') }),
    },
    command: { register: async (command) => { calls.push(command) } },
    process: {
      hookEnv: async () => ({ CLAUDE_PLUGIN_ROOT: dir }),
      run: async ([file, ...args]) => {
        calls.push(args.slice(1))
        const child = spawn(file, args, { cwd, env })
        const output = { stdout: '', stderr: '' }
        for (const name of ['stdout', 'stderr']) child[name].setEncoding('utf8').on('data', (piece) => { output[name] += piece })
        const exitCode = await new Promise((done) => child.on('close', done))
        return { exitCode, ...output }
      },
      async* spawn({ argv: [file, ...args] }) {
        const child = spawn(file, [...args, '--no-open'], { cwd, env })
        t.after(() => child.kill())
        for await (const text of child.stdout) yield { stream: 'stdout', text: String(text) }
      },
    },
  }
  const next = async () => ({})
  const view = { surface: 'terminal', placement: 'dock', bodyColumns: 44, scroll: { offset: 0, bodyRows: 40 } }
  const nodes = async () => {
    const flat = (node) => (typeof node === 'object' ? [node, ...(node.children ?? []).flatMap(flat)] : [])
    const { surface, ...props } = view
    return flat(await hooks['ui.render']($, { component: 'Pane', requestId: 'algohone', surface, props }, next))
  }
  const text = async () => (await nodes()).flatMap((node) => (node.type === 'Text' ? node.children : node.label ?? [])).join('\n')
  const settle = async () => {
    for (let left = 300; /中…/.test(await text()); left -= 1) {
      assert.ok(left > 0, '操作没有结束')
      await new Promise((done) => setTimeout(done, 100))
    }
  }
  return {
    calls, view, nodes, text, settle,
    start: () => hooks['session.start']($, {}, next),
    open: () => hooks['command.run']($, { command: 'algohone-panel' }, next),
    turn: () => hooks['turn.complete']($, {}, next),
    other: () => hooks['ui.render']($, { component: 'Pane', requestId: 'x' }, async () => 'theirs'),
    press: async (key) => { await (await nodes()).find((node) => node.type === 'Button' && node.key === key).onPress() },
  }
}

test('Claude Code 内置面板：显示进度与下一步，运行检查、评测与打包，打开完整面板', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  assert.equal(run('install', '-a', 'claude').code, 0)
  const root = join(home, 'work')
  cpSync(DEMO, join(root, 'demo'), { recursive: true })
  put(join(root, 'demo/solution/solution.md'), '# 题解\n')
  put(join(root, 'empty/spec.json'), '{"title":"空题"}')
  const panel = await mountPanel(t, join(home, '.claude/skills/algohone-panel'), root, env)
  await panel.start()
  await panel.turn()
  assert.deepEqual(panel.calls.map((call) => call.name ?? call), ['algohone-panel'], '没打开面板时不读取进度')
  assert.equal(await panel.other(), 'theirs', '不画其他插件的面板')

  await panel.open()
  await panel.settle()
  assert.match(await panel.text(), /题目 2 道，0 道已完成\n› ■■■■■□ demo 打包\n[^]*✓ 题解\n○ 打包\n检查\n/)
  await panel.press('judge')
  assert.match(await panel.text(), /评测标程中…/, '按键不等评测结束')
  await panel.settle()
  assert.match(await panel.text(), /✓ 本地评测完成：demo，得分 100\/100\n展开输出/)
  await panel.press('output')
  assert.match(await panel.text(), /-o program1\n[^]*\[result\] 100\/100\n[^]*收起输出/, '输出中的绝对路径只留文件名')
  await panel.press('build')
  assert.match(await panel.text(), /再按一次打包/)
  await panel.press('build')
  await panel.press('check')
  await panel.settle()
  assert.deepEqual(panel.calls.filter(Array.isArray).map(([kind]) => kind), ['status', 'judge', 'status', 'build', 'status'], '同一时间只运行一个操作')
  assert.match(await panel.text(), /› ■■■■■■ demo 完成\n[^]*构建完成/)

  await panel.press('problem:empty')
  assert.match(await panel.text(), /› □□□□□□ empty 题面/)
  assert.doesNotMatch(await panel.text(), /构建完成/, '只显示当前题目的结果')
  await panel.press('check')
  await panel.settle()
  assert.match(await panel.text(), /✗ 题目检查失败：empty.*\n[^]*缺少 problem\.md/)

  await panel.press('full')
  for (let left = 50; left > 0 && !/http:/.test(await panel.text()); left -= 1) await new Promise((done) => setTimeout(done, 100))
  const url = /http:\S+/.exec(await panel.text())[0]
  assert.equal((await fetch(url, { redirect: 'manual' })).status < 400, true)
})

test('Claude Code 内置面板：题目多、窗口窄与桌面应用中的显示，空目录给出引导', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  assert.equal(run('install', '-a', 'claude').code, 0)
  const root = join(home, 'work')
  mkdirSync(root)
  const panel = await mountPanel(t, join(home, '.claude/skills/algohone-panel'), root, env)
  assert.match(await panel.text(), /点击「刷新」读取题目/, '插件重新加载后可以手动读取')
  await panel.open()
  await panel.settle()
  assert.match(await panel.text(), /还没有题目[^]*告诉 Claude/)

  const names = Array.from({ length: 9 }, (_, index) => `2026-noip-simulation/day1-t${index + 1}-segment-tree-lazy`)
  for (const name of names) put(join(root, name, 'spec.json'), '{"title":"题"}')
  await panel.press('refresh')
  await panel.settle()
  const listed = async () => (await panel.nodes()).filter((node) => node.key?.startsWith('problem:'))
  panel.view.scroll.bodyRows = 8
  assert.equal((await listed()).length, 3)
  assert.equal((await listed())[0].label, '› □□□□□□ …on/day1-t1-segment-tree-lazy 题面')
  assert.match(await panel.text(), /另外 6 道/)
  await panel.press('check')
  await panel.settle()
  const lines = (await panel.text()).split('\n')
  assert.deepEqual([(await listed()).length, lines.at(-4), lines.at(-3)], [1, '展开输出', '另外 8 道'], '窗口矮时先保证结论与底部按钮可见')
  panel.view.scroll.bodyRows = 20
  const reasons = (await panel.nodes()).filter((node) => node.type === 'Text' && /\[(warn|error)\]/.test(node.children[0]))
  assert.ok(reasons.length > 0 && reasons.every((node) => node.wrap === 'truncate-end'), '每条失败原因只占一行')
  assert.equal((await listed()).length, 4, '结论换行也计入高度')
  panel.view.scroll.bodyRows = 8
  await panel.press('all')
  assert.equal((await listed()).length, 9)
  await panel.press(`problem:${names[8]}`)
  await panel.press('all')
  assert.equal((await listed()).at(-1).autoFocus, true, '收起后仍能看到当前题目')

  panel.view.surface = 'desktop'
  const bars = (await panel.nodes()).filter((node) => node.type === 'Progress')
  assert.deepEqual([bars.length, bars[0].label, bars[0].valueText], [6, '2026-noip-simulation', '0/6'])
  assert.match(await panel.text(), /\nday1-t9-segment-tree-lazy\n题面\n/)
  panel.view.placement = 'widget'
  assert.equal((await panel.nodes()).some((node) => node.type === 'Button'), false)
})

test('Codex：工具时限足够验题，0.5.0 写入的配置在更新时补上', (t) => {
  const { home, run } = sandbox(t)
  const file = join(home, '.codex/config.toml')
  run('install', '-a', 'codex')
  const written = readFileSync(file, 'utf8')
  assert.match(written, /^tool_timeout_sec = 1860$/m)
  put(file, `model = "m"\n\n${written.replace(/^tool_timeout_sec.*\n/m, '')}`)
  assert.match(run('list').out, /Codex\n.*\n {2}MCP +可更新/)
  assert.equal(run('update', '--local').code, 0)
  assert.equal(readFileSync(file, 'utf8'), `model = "m"\n\n${written}`)
  put(file, written.replace('1860', '99'))
  run('update', '--local')
  assert.match(readFileSync(file, 'utf8'), /^tool_timeout_sec = 99$/m, '用户改过的时限应保留')
})

test('卸载时保留其他 agent 仍在使用的共用技能', (t) => {
  const { run, shared } = sandbox(t)
  run('install', '-a', 'cursor,codex')
  assert.match(run('uninstall', '-a', 'codex').out, /保留技能：Cursor/)
  assert.ok(existsSync(shared))
  run('uninstall', '-a', 'cursor')
  assert.ok(!existsSync(shared))
})

test('项目级配置不含本机路径', (t) => {
  const { home, run, app } = sandbox(t)
  const project = join(home, 'proj')
  mkdirSync(project)
  assert.equal(run('install', '-a', 'claude,copilot,codex', '-p', 'proj').code, 0)
  assert.deepEqual(json(join(project, '.mcp.json')).mcpServers['algohone'], {
    command: 'npx', args: ['-y', `@muyangplus/algohone@${version}`, 'mcp'],
  })
  assert.ok(!readFileSync(join(project, '.codex/config.toml'), 'utf8').includes(home))
  assert.ok(!existsSync(app))
  assert.match(run('uninstall', '-a', 'copilot', '-p', 'proj').out, /保留 MCP ：Claude Code/)
})

test('update 只更新版本落后的环境', (t) => {
  const { home, run, shared, app } = sandbox(t)
  run('install', '-a', 'cursor')
  assert.match(run('update', '--local').out, /没有需要更新/)
  for (const path of [shared, app]) writeFileSync(join(path, '.aho-install.json'), '{"version":"0.0.1"}')
  assert.match(run('list').out, /可更新 v0\.0\.1/)
  assert.equal(run('update', '--local').code, 0)
  assert.doesNotMatch(run('list').out, /可更新/)
  assert.ok(!existsSync(join(home, '.codex')), '不应接入新的 agent')
})

test('改名前的接入：沿用旧数据目录，update 换成新包', (t) => {
  const { home, run, shared, app } = sandbox(t)
  const legacy = join(home, '.dsh-oi-workbench')
  put(join(legacy, 'oj.json'), '{"profiles":[],"activeProfileId":""}')
  put(join(legacy, 'app/.oiwb-install.json'), '{"package":"@muyangplus/dsh-oi-workbench","version":"0.4.1"}') // 旧名称
  put(join(shared, '.oiwb-install.json'), '{"package":"@muyangplus/dsh-oi-workbench","version":"0.4.1"}') // 旧名称
  const cursor = join(home, '.cursor/mcp.json')
  const cli = join(legacy, 'app/lib/cli.js')
  put(cursor, JSON.stringify({ mcpServers: { 'algohone': { command: 'node', args: [cli, 'mcp'] } } }))
  const project = join(home, 'proj')
  put(join(project, '.mcp.json'), JSON.stringify({ mcpServers: { 'algohone': { command: 'npx', args: ['-y', '@muyangplus/dsh-oi-workbench@0.4.1', 'mcp'] } } }))
  assert.equal(run('update', '--local').code, 0)
  assert.equal(json(join(legacy, 'app/package.json')).name, '@muyangplus/algohone')
  assert.ok(existsSync(join(shared, 'SKILL.md')) && existsSync(join(legacy, 'oj.json')))
  assert.ok(!existsSync(dirname(app)), '不应另建新数据目录')
  assert.equal(run('update', '--local', '-p', 'proj').code, 0)
  assert.deepEqual(json(join(project, '.mcp.json')).mcpServers['algohone'].args, ['-y', `@muyangplus/algohone@${version}`, 'mcp'])

  // 用户自己把数据目录改成新名后，旧路径的 MCP 配置仍能被识别并更新。
  renameSync(legacy, dirname(app))
  assert.equal(run('update', '--local').code, 0)
  assert.equal(json(cursor).mcpServers['algohone'].args[0], join(app, 'lib/cli.js'))
})

test('路径里碰巧含有项目名的 MCP 服务仍视为来源不明', (t) => {
  const { home, run } = sandbox(t)
  const text = '{"mcpServers":{"algohone":{"command":"node","args":["/srv/my-algohone/server.js"]}}}'
  put(join(home, '.cursor/mcp.json'), text)
  run('update', '--local')
  assert.equal(readFileSync(join(home, '.cursor/mcp.json'), 'utf8'), text)
})

test('OpenCode 内置面板随接入安装、更新与卸载', (t) => {
  const { home, run, app } = sandbox(t)
  const panel = join(home, '.config/opencode/plugins/algohone')
  assert.equal(run('install', '-a', 'opencode', '--skill-only').code, 0)
  assert.ok(!existsSync(panel), '--skill-only 不安装面板')
  assert.equal(run('install', '-a', 'opencode').code, 0)
  const manifest = json(join(panel, 'package.json'))
  assert.deepEqual(manifest.aho, ['node', join(app, 'lib/cli.js')])
  assert.ok(existsSync(join(panel, manifest.exports['./tui'])))
  assert.match(run('list').out, /面板 {2}已安装/)

  // 旧版本接入时还没有面板，更新后补上；版本落后时换新。
  rmSync(panel, { recursive: true })
  assert.match(run('update', '--local').out, /面板 →/)
  writeFileSync(join(panel, '.aho-install.json'), '{"version":"0.0.1"}')
  assert.match(run('update', '--local').out, /面板 →/)
  assert.match(run('update', '--local').out, /没有需要更新/)

  assert.equal(run('uninstall', '-a', 'opencode').code, 0)
  assert.ok(!existsSync(panel) && !existsSync(app))
  put(join(panel, 'mine.ts'), '')
  assert.equal(run('install', '-a', 'opencode').code, 2)
  run('uninstall', '-a', 'opencode')
  assert.ok(existsSync(join(panel, 'mine.ts')), '来源不明的插件不改动')

  rmSync(panel, { recursive: true })
  assert.equal(run('install', '-a', 'opencode', '--link').code, 0)
  rmSync(panel, { recursive: true })
  run('update', '--local')
  assert.deepEqual(json(join(panel, 'package.json')).aho, ['node', CLI], '--link 接入后补上的面板仍指向检出目录')

  assert.equal(run('install', '-a', 'opencode', '-p', '.').code, 0)
  const shared = readFileSync(join(home, '.opencode/plugins/algohone/package.json'), 'utf8')
  assert.deepEqual(JSON.parse(shared).aho, ['npx', '-y', `@muyangplus/algohone@${version}`])
  assert.ok(!shared.includes(home), '项目级面板会随仓库共享，不能含本机路径')
})

/** 假的 dsh 命令：像真实的那样改写 profile 的 package.json，并记录收到的参数。 */
const FAKE_DSH = `#!/usr/bin/env node
const { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const [, , , profile, verb, ...rest] = process.argv.slice(1)
appendFileSync(join(process.env.HOME, 'dsh.log'), process.argv.slice(2).join(' ') + '\\n')
if (existsSync(join(process.env.HOME, 'offline'))) { console.error('request failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org'); process.exit(1) }
const dir = join(process.env.HOME, '.dsh/profiles', profile)
const file = join(dir, 'package.json')
const manifest = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { dsh: {} }
manifest.dependencies ??= {}
for (const arg of rest.filter((item) => !item.startsWith('--'))) {
  const at = arg.lastIndexOf('@')
  const [name, version] = verb === 'add' ? [arg.slice(0, at), arg.slice(at + 1)] : [arg]
  const target = join(dir, 'node_modules', name)
  if (verb === 'remove') { delete manifest.dependencies[name]; rmSync(target, { recursive: true, force: true }); continue }
  manifest.dependencies[name] = '^' + version
  mkdirSync(target, { recursive: true })
  writeFileSync(join(target, 'package.json'), JSON.stringify({ name, version }))
}
mkdirSync(dir, { recursive: true })
writeFileSync(file, JSON.stringify(manifest))
`

test('DeepSeek Harness 用 dsh 命令安装、更新与移除插件', posix, (t) => {
  const { home, env, run } = sandbox(t)
  const name = '@muyangplus/algohone'
  const web = join(home, '.dsh/profiles/web')
  const log = () => readFileSync(join(home, 'dsh.log'), 'utf8').trim().split('\n')
  const install = (dir, dependency, installed, spec = `^${installed}`) => {
    const manifest = existsSync(join(dir, 'package.json')) ? json(join(dir, 'package.json')) : { dsh: {}, dependencies: {} }
    manifest.dependencies[dependency] = spec
    put(join(dir, 'package.json'), JSON.stringify(manifest))
    put(join(dir, 'node_modules', dependency, 'package.json'), JSON.stringify({ name: dependency, version: installed }))
  }

  // 找不到命令时给出可以照抄的命令。只保留 node 所在的目录，避免用到这台电脑上真实的 dsh。
  const bare = spawnSync(process.execPath, [CLI, 'install', '-a', 'dsh'], { cwd: home, encoding: 'utf8', env: { ...env, PATH: join(home, 'bin') } })
  assert.equal(bare.status, 2)
  assert.ok(bare.stderr.includes(`没有找到 dsh 命令`) && bare.stderr.includes(`dsh plugin --profile web add ${name}@${version}`), bare.stderr)

  put(join(home, 'bin/dsh'), FAKE_DSH)
  chmodSync(join(home, 'bin/dsh'), 0o755)
  assert.match(run('list').out, /DeepSeek Harness\n {2}插件 {2}未安装/)
  assert.equal(run('install', '-a', 'dsh', '--dry-run').code, 0)
  assert.equal(run('install', '-a', 'all').code, 0)
  assert.ok(!existsSync(join(home, 'dsh.log')), '--dry-run 与 all 都不调用 dsh')
  for (const extra of [['--link'], ['--skill-only'], ['-p', '.']]) assert.equal(run('install', '-a', 'dsh', ...extra).code, 2)

  const added = run('install', '-a', 'dsh')
  assert.equal(added.code, 0, added.err)
  assert.deepEqual(log(), [`plugin --profile web add ${name}@${version}`])
  assert.ok(run('list').out.includes(`插件  已安装 v${version}`))

  // 旧版本可以更新；失败时说明原因。
  install(web, name, '0.0.1')
  assert.match(run('list').out, /插件 {2}可更新 v0\.0\.1/)
  put(join(home, 'offline'), '')
  assert.match(run('install', '-a', 'dsh').err, /域名解析失败/)
  rmSync(join(home, 'offline'))
  // 改名前的插件不能与新的同时存在：装好新的以后移除。
  install(web, '@muyangplus/oi-workbench', '0.5.0') // 旧名称
  assert.equal(run('install', '-a', 'dsh').code, 0)
  assert.deepEqual(log().slice(-2), [`plugin --profile web add ${name}@${version}`, 'plugin --profile web remove @muyangplus/oi-workbench']) // 旧名称
  assert.deepEqual(Object.keys(json(join(web, 'package.json')).dependencies), [name])

  assert.equal(run('uninstall', '-a', 'dsh').code, 0)
  assert.match(run('list').out, /插件 {2}未安装/)
  assert.match(run('uninstall', '-a', 'dsh').out, /没有需要卸载/)

  // 装在其他 profile 时沿用它；从 GitHub 安装的更新时不换来源。
  const custom = join(home, '.dsh/profiles/custom')
  install(custom, name, '0.0.1', 'github:muyangplus/algohone')
  run('install', '-a', 'dsh')
  assert.equal(log().at(-1), 'plugin --profile custom add github:muyangplus/algohone')
  // 链接到本机目录的不提示更新。
  install(custom, name, '0.0.1', 'link:../algohone')
  assert.match(run('list').out, /插件 {2}已安装 v0\.0\.1/)
})

test('--link 与 --dry-run', (t) => {
  const { home, run, shared, app } = sandbox(t)
  assert.equal(run('install', '-a', 'cursor', '--dry-run').code, 0)
  assert.ok(!existsSync(join(home, '.agents')) && !existsSync(join(home, '.cursor')))
  assert.equal(run('install', '-a', 'cursor', '--link').code, 0)
  assert.ok(lstatSync(shared).isSymbolicLink())
  assert.equal(json(join(home, '.cursor/mcp.json')).mcpServers['algohone'].args[0], CLI)
  assert.ok(!existsSync(app))
  run('uninstall', '-a', 'cursor')
  assert.ok(!existsSync(shared) && existsSync(join(ROOT, 'skills/algohone/SKILL.md')))
})

test('已通过插件安装时拒绝重复安装', (t) => {
  const { home, run } = sandbox(t)
  put(join(home, '.claude/plugins/installed_plugins.json'), '{"plugins":{"algohone@x":[{"version":"9.9.9"}]}}')
  const { code, err } = run('install', '-a', 'claude')
  assert.equal(code, 2)
  assert.match(err, /v9\.9\.9/)
})

test('错误输入给出提示并以 2 退出', (t) => {
  const { run } = sandbox(t)
  for (const args of [['install'], ['install', '-a', 'nope'], ['install', '-a', 'toString'], ['bogus'], ['install', '--what'], ['install', '-a', 'codex', '-p', 'missing'], ['panel', '--port', 'x']]) {
    const { code, err } = run(...args)
    assert.equal(code, 2, args.join(' '))
    assert.match(err, /^\[ERROR\]/)
  }
})

/** 不经 SDK 直接按 stdio 协议通信，确认服务端不依赖同一份 SDK 的宽容行为。 */
function mcpClient(t, { cwd, env, args = [], roots, name: clientName = 'test' }) {
  const child = spawn(process.execPath, [CLI, 'mcp', ...args], { cwd, env, stdio: ['pipe', 'pipe', 'inherit'] })
  t.after(() => child.kill())
  const pending = new Map()
  const write = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
  createInterface({ input: child.stdout }).on('line', (line) => {
    const message = JSON.parse(line)
    if (message.method === 'roots/list') write({ id: message.id, result: { roots } })
    else pending.get(message.id)?.(message)
  })
  let next = 0
  const send = (method, params) => new Promise((done) => {
    const id = ++next
    pending.set(id, done)
    write({ id, method, params })
  })
  return {
    child,
    send,
    async open() {
      const reply = await send('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: roots === undefined ? {} : { roots: {} },
        clientInfo: { name: clientName, version: '0' },
      })
      write({ method: 'notifications/initialized' })
      return reply.result
    },
    async call(name, input = {}) {
      const { result, error } = await send('tools/call', { name, arguments: input })
      assert.equal(error, undefined, JSON.stringify(error))
      return { text: result.content[0].text, isError: result.isError === true }
    },
  }
}

test('Codex 已有手写的同名表时，--force 也不会写出重复的表', posix, (t) => {
  const { home, run } = sandbox(t)
  const file = join(home, '.codex/config.toml')
  const original = '[mcp_servers.algohone]\ncommand = "other"\n'
  put(file, original)
  assert.equal(run('install', '--agent', 'codex', '--force').code, 2)
  assert.equal(readFileSync(file, 'utf8'), original)
})

test('读不了的 agent 配置只影响该 agent', posix, (t) => {
  const { home, run } = sandbox(t)
  mkdirSync(join(home, '.codex/config.toml'), { recursive: true })
  const { code, out, err } = run('list')
  assert.equal(code, 0, err)
  assert.match(out, /配置文件无法解析/)
})

test('整场构建接受相对路径', posix, (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const script = join(ROOT, 'skills/algohone/generator/build_contest.py')
  const result = spawnSync('python3', [script, '--contest', 'c', '--problems', 'apple', '--out', 'dist', '--skip-pdf', '--skip-lemon'], { cwd: root, encoding: 'utf8', env })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.ok(existsSync(join(root, 'dist/c-apple.zip')) && existsSync(join(root, 'dist/c-apple-hoj.zip')))
})

test('整场构建：标题可含任意字符，不改写已有的样例 3，重名目录报错', posix, (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const statement = join(root, 'apple/problem.md')
  const build = (...problems) => spawnSync('python3', [join(ROOT, 'skills/algohone/generator/build_contest.py'),
    '--contest', '第 1/2 场: ..', '--problems', ...problems, '--out', 'dist', '--skip-hoj', '--skip-pdf'], { cwd: root, encoding: 'utf8', env })
  const before = readFileSync(statement, 'utf8')
  assert.match(before, /^## 样例 3/m)
  const kept = build('apple')
  assert.equal(kept.status, 0, kept.stdout + kept.stderr)
  assert.equal(readFileSync(statement, 'utf8'), before)
  assert.ok(existsSync(join(root, 'dist/第 1_2 场_-apple.zip')) && existsSync(join(root, 'dist/lemon/第 1_2 场_/第 1_2 场_.cdf')))
  assert.equal(JSON.parse(readFileSync(join(root, 'dist/lemon/第 1_2 场_/第 1_2 场_.cdf'), 'utf8')).contestTitle, '第 1/2 场: ..')
  assert.doesNotMatch(readFileSync(join(root, 'dist/lemon/第 1_2 场_/README.txt'), 'utf8'), /时间：/)

  // 没有样例 3 时补上引用，但不声称它满足哪些测试点；没有 data/6 时不加。
  const without = before.replace(/^## 样例 3[\s\S]*?(?=^## )/m, '')
  writeFileSync(statement, without)
  assert.equal(build('apple').status, 0)
  assert.match(readFileSync(statement, 'utf8'), /## 样例 3\n\n见选手目录下的 apple\/3\.in 与 apple\/3\.out/)
  assert.doesNotMatch(readFileSync(statement, 'utf8'), /该样例满足/)
  writeFileSync(statement, without)
  const samples = join(ROOT, 'skills/algohone/generator/package_samples.py')
  for (const ext of ['in', 'out']) rmSync(join(root, `apple/data/6.${ext}`))
  assert.equal(spawnSync('python3', [samples, '--problems', 'apple'], { cwd: root, env }).status, 0)
  assert.equal(readFileSync(statement, 'utf8'), without)
  assert.notEqual(spawnSync('python3', [samples, '--problems', 'apple', '--big-points', '6'], { cwd: root, env }).status, 0)

  cpSync(join(root, 'apple'), join(root, 'more/apple'), { recursive: true })
  assert.match(build('apple', 'more/apple').stderr, /题目目录重名/)
})

const HAS_XELATEX = spawnSync('xelatex', ['--version']).status === 0

/** 三道题：结构完整的题解、没有题解、用户自己的结构。 */
function editorials(home) {
  const add = (name, title, solution) => {
    put(join(home, name, 'spec.json'), JSON.stringify({ title }))
    if (solution !== undefined) put(join(home, name, 'solution/solution.md'), solution)
  }
  add('a', '合并 $n$ 堆', '\uFEFF# 合并 $n$ 堆 题解\r\n\r\n一句话。\r\n\r\n## 正解\r\n\r\n**当 $n \\le 10$ 时** 用 `a$b`。\r\n\r\n### 证明\r\n\r\n略 ≤\r\n')
  add('b', 'B', ' \n')
  add('c', 'C', '思路\n===\n\n![图](<x y.png>) ![无](no.png) ![网](https://e.com/a.png) `![码](x.png)` ![外](../../secret.png)\n\n# 代码\n\n1. [甲] 项\n   - 子项\n\n| 测试点 | 做法 |\n|---|---|\n| $1|2$ | `x|y` |\n\n```cpp\n# 不是标题\n')
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  writeFileSync(join(home, 'c/solution/x y.png'), png)
  writeFileSync(join(home, 'secret.png'), png)
  return (...args) => spawnSync('python3', [join(ROOT, 'skills/algohone/generator/merge_solutions.py'), '--contest', '第 1/2 场 #_&', '--out', 'dist', ...args], { cwd: home, encoding: 'utf8' })
}

test('合并题解：按比赛顺序成章，标题降级，图片随附，缺题解与缺图片时提示', posix, (t) => {
  const { home } = sandbox(t)
  const merge = editorials(home)
  const { status, stdout, stderr } = merge('--skip-pdf', '--problems', 'c', 'b', 'a')
  assert.equal(status, 0, stderr)
  assert.match(stdout, /\[warn\] 缺少题解：第 2 题 B\n/)
  assert.match(stdout, /第 1 题的图片没有找到：no\.png/)
  assert.match(stdout, /第 1 题的图片没有找到：\.\.\/\.\.\/secret\.png/, '不读取题目目录之外的文件')
  const text = readFileSync(join(home, 'dist/第 1_2 场 #_&-题解.md'), 'utf8')
  assert.deepEqual(text.match(/^#+ .*/gm), ['# 第 1/2 场 #_& 题解', '## 第 1 题 C', '### 思路', '### 代码', '# 不是标题', '## 第 2 题 B', '## 第 3 题 合并 $n$ 堆', '### 正解', '#### 证明'])
  assert.match(text, /# 不是标题\n```\n\n## 第 2 题 B\n\n这道题暂缺题解。/, '没有结束的代码块不影响后面的题')
  assert.ok(text.includes('`![码](x.png)`') && text.includes('![网](https://e.com/a.png)'))
  const image = decodeURIComponent(/!\[图\]\(([^)]+)\)/.exec(text)[1])
  assert.ok(existsSync(join(home, 'dist', image)))

  const none = merge('--problems', 'b')
  assert.notEqual(none.status, 0)
  assert.match(none.stderr, /所有题目都没有题解/)
})

test('合并题解的 PDF：公式、列表、表格、代码与图片都能排版', { skip: !HAS_XELATEX }, (t) => {
  const { home } = sandbox(t)
  const { stdout, stderr } = editorials(home)('--problems', 'a', 'b', 'c')
  assert.match(stdout, /\[ok\] PDF: /, stdout + stderr)
  assert.doesNotMatch(stdout, /字体中没有/)
  assert.ok(existsSync(join(home, 'dist/第 1_2 场 #_&-题解.pdf')))
})

test('整卷 PDF：特殊字符、文件读写与空白的封面字段', { skip: !HAS_XELATEX }, (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const spec = join(root, 'apple/spec.json')
  writeFileSync(spec, JSON.stringify({ ...JSON.parse(readFileSync(spec, 'utf8')), title: 'A_B & {C} 100% ~^\\' }))
  put(join(home, '.algohone/templates/preset.json'), JSON.stringify({ cover: { subtitle: '', level: '', notes: ['含 #pragma 100% $5 {x} ~^\\ 的代码按 0 分处理。'] } }))
  for (const preset of ['mine', 'xcpc', 'ioi']) {
    const result = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/build_statement_pdf.py'), '--contest', '#1_赛 & $5', '--problems', 'apple', '--preset', preset, '--out', `${preset}.pdf`], { cwd: root, encoding: 'utf8', env })
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.ok(existsSync(join(root, `${preset}.pdf`)) && !existsSync(join(root, 'exam.tex')))
  }
  put(join(home, '.algohone/templates/preset.json'), JSON.stringify({ cover: { subtitle: '', level: '', notes: [] } }))
  const bare = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/build_statement_pdf.py'), '--problems', 'apple', '--out', 'bare.pdf'], { cwd: root, encoding: 'utf8', env })
  assert.equal(bare.status, 0, `没有注意事项\n${bare.stdout}${bare.stderr}`)
})

function workspace(home) {
  const root = join(home, 'ws')
  cpSync(DEMO, join(root, 'apple'), { recursive: true })
  return root
}

/** 只有两个测试点的题目，错解在第 2 点答错。 */
function tiny(root) {
  const dir = join(root, 'tiny')
  put(join(dir, 'spec.json'), JSON.stringify({ title: 'T', solutions: [{ source: 'wrong.cpp', expect: 'WA' }] }))
  for (const n of [1, 2]) for (const suffix of ['in', 'out']) put(join(dir, `data/${n}.${suffix}`), `${n}\n`)
  put(join(dir, 'std/std.cpp'), '#include <cstdio>\nint main() { int n; scanf("%d", &n); printf("%d\\n", n); }\n')
  put(join(dir, 'wrong.cpp'), '#include <cstdio>\nint main() { puts("1"); }\n')
  return 'tiny'
}

/** 只有组卷会读取的内容；`missing` 中的文件不写。 */
function bankProblem(home, name, spec, missing = []) {
  const files = { 'spec.json': JSON.stringify({ title: name, ...spec }), 'problem.md': '# T', 'std/std.cpp': '', 'data/1.in': '1', 'data/1.out': '1' }
  for (const [file, text] of Object.entries(files)) if (!missing.includes(file)) put(join(home, 'bank', name, file), text)
  return `bank/${name}`
}

test('按条件组卷：难度、知识点、分组、是否允许重复与保存', (t) => {
  const { home, run } = sandbox(t)
  const pick = (...args) => {
    const { code, out, err } = run('pick', ...args, '--json')
    assert.equal(err, '')
    const result = JSON.parse(out)
    assert.equal(code, result.ok ? 0 : 1)
    return result
  }
  const easy = [1, 2, 3].map((n) => bankProblem(home, `easy${n}`, { difficulty: n, tags: ['模拟'] }))
  const graph = bankProblem(home, 'graph', { difficulty: 5, tags: ['图论', ' DP '] })
  const greedy = bankProblem(home, 'greedy', { difficulty: '5', tags: ['贪心'] })
  bankProblem(home, 'draft', { difficulty: 5, tags: ['图论'] }, ['data/1.out'])
  bankProblem(home, 'unrated', { difficulty: 0, tags: ['图论'] })

  for (let round = 0; round < 8; round += 1) {
    // 第一组条件宽，不能占用第二组唯一可选的题。
    assert.deepEqual(pick('1:5', '1:4-6:图论').problems, [greedy, graph])
  }
  assert.deepEqual(pick('3:-3').problems, easy, '组内按难度从低到高')
  assert.deepEqual(pick('1::dp,字符串').problems, [graph], '知识点不区分大小写，满足一个即可')

  const short = pick('3:5-:图论')
  assert.deepEqual([short.problems, short.groups[0].missing, short.groups[0].skipped], [[graph], 2, { used: 0, unfinished: 1, unrated: 1, taken: 0 }])
  assert.match(short.message, /「3 道，难度 5 以上，知识点 图论」还差 2 道。另有 1 道缺少题面、标程或数据，1 道没有填写难度/)

  const contests = join(home, '.algohone/contests.json')
  assert.equal(pick('9:5', '--save', '不够').ok, false)
  assert.ok(!existsSync(contests), '题目不够时不保存')
  const saved = pick('2:-2', '--save', '第一场')
  assert.equal(saved.id, 'contest-1')
  assert.deepEqual(json(contests).map(({ id, title, problems }) => ({ id, title, problems })), [{ id: 'contest-1', title: '第一场', problems: easy.slice(0, 2) }])

  assert.deepEqual(pick('1:-3').problems, [easy[2]], '缺省不选其他比赛用过的题')
  assert.equal(pick('2:-3').groups[0].skipped.used, 2)
  for (let round = 0; round < 8; round += 1) {
    const { problems } = pick('2:-3', '--repeat')
    assert.ok(problems.includes(easy[2]) && new Set(problems).size === 2, '允许重复时先选没用过的，同一场内仍不重复')
  }
  assert.match(run('pick', '1:-3', '--repeat').out, /easy3（难度 3，模拟）/)
  for (const args of [[], ['x'], ['0'], ['1:9-2'], ['1:11'], ['1', '--save', ' ']]) assert.equal(run('pick', ...args).code, 2, args.join(' '))
})

test('题目列表：按题名、难度与知识点搜索和筛选', async () => {
  const { chosenTopics, countGroups, fittingTags, indexProblems, levelOf, matches, sameName, UNLEVELED, UNRATED } = await import(pathToFileURL(join(ROOT, 'lib/api/filter.js')))
  const levels = [{ name: '入门级', min: 0, max: 5 }, { name: '提高级', min: 6, max: 8 }]
  const known = [{ name: '背包 DP', aliases: ['背包问题', 'knapsack'], group: '动态规划' }, { name: '最短路', aliases: ['Dijkstra'], group: '树与图' }]
  const groups = ['树与图', '搜索', '动态规划'].map((name) => ({ id: name, name, color: 'blue', custom: false, fallback: false }))
  const problem = (name, tags, difficulty, title) => ({ name, badges: { tags, ...(difficulty === undefined ? {} : { difficulty }), ...(title === undefined ? {} : { title }) } })
  const index = indexProblems([
    problem('dp/bags', ['背包问题', '背包 DP'], 5), problem('graph/road', ['最短路'], 7, '末班 地铁'), problem('misc/road-bag', ['自定标签', '背包 DP'], 9), problem('empty', []),
  ], levels, known, groups)
  const find = (query) => index.filter((entry) => matches(entry, { text: '', levels: new Set(), topics: new Set(), ...query })).map((entry) => entry.problem.name)
  const all = ['dp/bags', 'graph/road', 'misc/road-bag', 'empty']

  assert.deepEqual(find({}), all)
  assert.deepEqual(find({ text: '  ' }), all)
  assert.deepEqual(find({ text: 'ROAD' }), ['graph/road', 'misc/road-bag'])
  // 正式名称、别名与题目里的写法都能搜到，不区分大小写与空格。
  for (const text of ['背包dp', '背包 DP', 'Knapsack', '背包问题']) assert.deepEqual(find({ text }), ['dp/bags', 'misc/road-bag'], text)
  assert.deepEqual(find({ text: 'road 背包' }), ['misc/road-bag'])
  assert.deepEqual(find({ text: '提高' }), ['graph/road'])
  assert.deepEqual(find({ text: '动态规划' }), ['dp/bags', 'misc/road-bag'], '大类也能搜到')
  assert.deepEqual(find({ text: '没有这个' }), [])
  for (const text of ['地铁', '末班地铁', '地铁 road']) assert.deepEqual(find({ text }), ['graph/road'], `中文题名：${text}`)

  // 新建时的英文名：同一目录不能用，别处同名只提醒，不区分大小写。
  const same = (dir) => sameName(dir, index.map((entry) => entry.problem))
  assert.deepEqual(same('graph/Road'), { taken: 'graph/road', others: [] })
  assert.deepEqual(same('road'), { taken: undefined, others: ['graph/road'] })
  assert.deepEqual(same('graph'), { taken: undefined, others: [] })
  assert.deepEqual([same(''), same('graph/')], Array(2).fill({ taken: undefined, others: [] }))

  assert.deepEqual(index.map((entry) => entry.level), ['入门级', '提高级', UNLEVELED, UNRATED])
  assert.equal(levelOf(5.5, levels), UNLEVELED)
  assert.deepEqual(find({ levels: new Set(['入门级', UNRATED]) }), ['dp/bags', 'empty'])
  assert.deepEqual(find({ topics: new Set(['背包 DP', '最短路']) }), ['dp/bags', 'graph/road', 'misc/road-bag'])
  assert.deepEqual(find({ text: 'road', levels: new Set([UNLEVELED]), topics: new Set(['背包 DP']) }), ['misc/road-bag'])
  // 同一道题的两种写法只算一次。
  const counts = countGroups(index, groups)
  assert.deepEqual(counts.map(({ key, count, topics }) => [key, count, topics.map((topic) => `${topic.name} ${topic.count}`)]),
    [['树与图', 1, ['最短路 1']], ['动态规划', 2, ['背包 DP 2']], ['', 1, ['自定标签 1']]])
  // 只选大类时算其中全部知识点，再选知识点后只算选中的。
  const chosen = (keys, topics = []) => [...chosenTopics(counts, new Set(keys), new Set(topics))]
  assert.deepEqual(chosen(['树与图', '动态规划']), ['最短路', '背包 DP'])
  assert.deepEqual(chosen([''], ['背包 DP']), ['自定标签'])
  assert.deepEqual(chosen([]), [])

  assert.equal(fittingTags([], 100), 0)
  assert.equal(fittingTags(['贪心', '最短路'], 140), 2)
  assert.equal(fittingTags(['贪心', '最短路', '线段树'], 120), 2)
  assert.equal(fittingTags(['单调队列优化动态规划', '贪心'], 60), 1)
})

test('知识点列表：搜索、筛选、计数、排序与页码', async () => {
  const { findTopics, pageNumbers, UNLEVELED } = await import(pathToFileURL(join(ROOT, 'lib/api/filter.js')))
  const levels = [{ name: '入门级', min: 0, max: 5 }, { name: '提高级', min: 6, max: 8 }]
  const groups = ['图论', '搜索'].map((name) => ({ id: name, name, color: 'blue', custom: false, fallback: false }))
  const topic = (name, group, difficulty, rest = {}) => ({ id: name, name, group, difficulty, aliases: [], included: true, custom: false, ...rest })
  const topics = [
    topic('深搜', '搜索', 3, { aliases: ['DFS'] }), topic('最短路', '图论', 6, { aliases: ['Dijkstra'] }),
    topic('网络流', '图论', 8, { included: false }), topic('双向搜索', '搜索', 6, { custom: true }), topic('带花树', '图论', 9),
  ]
  const find = (query) => findTopics(topics, levels, groups, new Map([['深搜', 4], ['最短路', 9]]), { text: '', levels: new Set(), groups: new Set(), status: 'all', sort: undefined, ...query })
  const names = (query) => find(query).topics.map((entry) => entry.name)

  assert.deepEqual(names({}), ['最短路', '网络流', '带花树', '深搜', '双向搜索'], '默认按大类的顺序')
  assert.deepEqual(names({ text: 'dijk STRA' }), ['最短路'], '别名不区分大小写与空格')
  assert.deepEqual(names({ text: '搜索' }), ['深搜', '双向搜索'], '大类也能搜到')
  assert.deepEqual(names({ status: 'excluded' }), ['网络流'])
  assert.deepEqual(names({ status: 'included', groups: new Set(['图论']) }), ['最短路', '带花树'])
  assert.deepEqual(names({ status: 'custom' }), ['双向搜索'])
  assert.deepEqual(names({ groups: new Set(['图论', '搜索']), levels: new Set(['提高级']) }), ['最短路', '网络流', '双向搜索'], '选了多个大类时符合一个即可')
  assert.deepEqual(names({ sort: { by: 'difficulty', descending: false } }), ['深搜', '最短路', '双向搜索', '网络流', '带花树'], '难度相同的保持原来的顺序')
  assert.deepEqual(names({ sort: { by: 'count', descending: true } }).slice(0, 2), ['最短路', '深搜'])

  // 每个选项后面的数量不受同一类其他选项影响，但受另一类影响。
  const counts = find({ groups: new Set(['图论']), levels: new Set(['提高级']) })
  assert.deepEqual([...counts.byLevel], [['提高级', 2], [UNLEVELED, 1]])
  assert.deepEqual([...counts.byGroup], [['图论', 2], ['搜索', 1]])

  const pages = (page, count) => pageNumbers(page, count).map((at) => (at === null ? '…' : at + 1)).join(' ')
  assert.deepEqual([pages(0, 1), pages(0, 10), pages(4, 10), pages(9, 10)], ['1', '1 2 … 10', '1 … 4 5 6 … 10', '1 … 9 10'])
  assert.equal(pages(2, 5), '1 2 3 4 5')
  assert.equal(pages(3, 6), '1 2 3 4 5 6', '只隔一页时直接写出页码')
})

test('列表里没有的标签：并入、添加、只改题目，确认前看到的与写入的一致', posix, async (t) => {
  const { home } = sandbox(t)
  const root = join(home, 'bank')
  bankProblem(home, 'a', { tags: ['树状 数组优化', 'BIT', '贪心'] })
  bankProblem(home, 'b', { tags: ['树状数组优化'] })
  bankProblem(home, 'c', { tags: ['末日算法', '贪心', '杂题'] })
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')))
  const { planTagChange, unlistedTags } = await import(pathToFileURL(join(ROOT, 'lib/api/tag-change.js')))
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data') })
  const listed = async () => unlistedTags((await service.state()).problems, (await service.preset()).topics).map(({ tag, problems }) => [tag, problems.length])
  const tagsOf = (name) => json(join(root, name, 'spec.json')).tags
  // 写入的结果必须等于面板上显示的改动。
  const settle = async (tag, change) => {
    const plan = planTagChange(tag, change, await service.preset(), (await service.state()).problems)
    const { message } = await service.act({ kind: 'tag-settle', tag, change })
    for (const { name, after } of plan.edits) assert.deepEqual(tagsOf(name), after, name)
    return message
  }

  assert.deepEqual(await listed(), [['树状 数组优化', 2], ['末日算法', 1], ['杂题', 1]], '只差空格的是同一个标签')
  assert.match(await settle('树状数组优化', { how: 'alias', into: 'bit' }), /作为「树状数组」的别名，改了 2 道题的标签/)
  assert.deepEqual([tagsOf('a'), tagsOf('b')], [['BIT', '贪心'], ['树状数组']], '题目已有这个知识点时不重复写')
  assert.ok((await service.preset('xcpc')).topics.find((topic) => topic.name === '树状数组').aliases.includes('树状数组优化'), '别名由所有预设共用')

  assert.match(await settle('末日算法', { how: 'add', name: '蔡勒公式', group: '数论', difficulty: 4, aliases: ['Zeller', '蔡勒公式'] }), /添加知识点「蔡勒公式」/)
  const added = (await service.preset()).topics.find((topic) => topic.name === '蔡勒公式')
  assert.deepEqual([added.aliases, added.group, added.difficulty], [['末日算法', 'Zeller'], '数论', 4])
  await settle('杂题', { how: 'replace', topics: ['模拟', 'BIT'] })
  assert.deepEqual(tagsOf('c'), ['蔡勒公式', '贪心', '模拟', '树状数组'])
  assert.deepEqual(await listed(), [])

  bankProblem(home, 'd', { tags: ['待定', '贪心'] })
  for (const [tag, change, reason] of [
    ['贪心', { how: 'replace', topics: [] }, /已经在知识点列表里/], ['没人用', { how: 'replace', topics: [] }, /没有题目在用/],
    ['待定', { how: 'alias', into: '没有这个' }, /列表里没有知识点/], ['待定', { how: 'add', name: 'BIT', group: '数论', difficulty: 4 }, /已经是知识点/],
    ['待定', { how: 'add', name: '待定', group: '没有', difficulty: 4 }, /没有大类/], ['待定', { how: 'add', name: '待定', group: '数论', difficulty: 11 }, /难度需为/],
    ['待定', { how: 'x' }, /change 无效/],
  ]) await assert.rejects(service.act({ kind: 'tag-settle', tag, change }), reason)
  assert.deepEqual(tagsOf('d'), ['待定', '贪心'])
  await settle('待定', { how: 'replace', topics: [] })
  assert.deepEqual(tagsOf('d'), ['贪心'])

  // agent 的建议：只保存，确认后才写入；几个同义的标签可以一起成为新知识点。
  bankProblem(home, 'e', { tags: ['蔡勒', '日期换算'] })
  bankProblem(home, 'f', { tags: ['日期 换算', '历法', '签到'] })
  const propose = (...items) => service.proposals.add({ kind: 'unlisted-tag', items: items.map((item) => ({ reason: '同义', ...item })) })
  await assert.rejects(propose({ tag: '签到', how: 'replace', topics: [] }, { tag: '蔡勒', how: 'alias', into: '没有这个' }), /第 2 条：列表里没有知识点/)
  assert.deepEqual((await service.state()).proposals, [], '有一条不对时都不保存')
  await propose({ tag: '蔡勒', how: 'alias', into: '蔡勒公式' }, { tag: '日期换算', how: 'add', name: '历法', group: '数论', difficulty: 3 }, { tag: '签到', how: 'replace', topics: ['贪心'] })
  const waiting = async () => (await service.state()).proposals[0]
  const { id, items } = await waiting()
  assert.deepEqual(items.map(({ title, before, details }) => [title, before, details.length]), [['蔡勒', '不在知识点列表中，1 道题在用', 1], ['日期换算', '不在知识点列表中，2 道题在用', 2], ['签到', '不在知识点列表中，1 道题在用', 1]])
  assert.deepEqual(tagsOf('e'), ['蔡勒', '日期换算'], '确认前不改题目')
  await service.act({ kind: 'proposal-edit', id, key: items[2].key, data: { tag: '签到', how: 'replace', topics: ['模拟'] } })
  // 前两条改同一道题，可以一起确认；第三条在用户核对时又改过，与看到的不同，所以不写入。
  const partly = await service.act({ kind: 'proposal-apply', id, items })
  assert.match(partly.message, /重新核对/)
  assert.deepEqual([tagsOf('e'), tagsOf('f')], [['蔡勒公式', '历法'], ['历法', '签到']])
  const rest = await waiting()
  assert.deepEqual(rest.items.map((item) => item.details), [['f：签到 → 模拟']])
  await service.act({ kind: 'proposal-apply', id, items: rest.items })
  assert.deepEqual([tagsOf('e'), tagsOf('f')], [['蔡勒公式', '历法'], ['历法', '模拟']])
  assert.deepEqual((await service.state()).proposals, [])
  assert.deepEqual(await listed(), [])

  // 标签原样成为知识点时不用改题目，但仍有题在用；改写标签时保持 spec.json 原来的排版。
  const specs = Object.fromEntries(['g', 'h'].map((name) => [name, join(home, bankProblem(home, name, { tags: ['圆方树', '仙人掌图'] }), 'spec.json')]))
  const lines = (first, end) => `${JSON.stringify({ ...JSON.parse(readFileSync(specs.g, 'utf8')), tags: [first, '仙人掌图'] }, null, 4)}\n`.replaceAll('\n', end)
  writeFileSync(specs.g, lines('圆方树', '\n'))
  writeFileSync(specs.h, lines('圆方树', '\r\n').replaceAll('    ', '\t'))
  await propose({ tag: '圆方树', how: 'add', name: '圆方树', group: '数论', difficulty: 8 })
  const asIs = await waiting()
  assert.deepEqual([asIs.items[0].before, asIs.items[0].details], ['不在知识点列表中，2 道题在用', []])
  await service.act({ kind: 'proposal-apply', id: asIs.id, items: asIs.items })
  assert.equal(readFileSync(specs.g, 'utf8'), lines('圆方树', '\n'))
  await settle('仙人掌图', { how: 'replace', topics: ['圆方树', '贪心'] })
  assert.equal(readFileSync(specs.g, 'utf8'), lines('圆方树', '\n').replace('仙人掌图', '贪心'))
  assert.equal(readFileSync(specs.h, 'utf8'), lines('圆方树', '\r\n').replaceAll('    ', '\t').replace('仙人掌图', '贪心'))
})

test('MCP：列出、检查、评测、打包与比赛计划', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  // 已安装的技能副本自带示例题，不应出现在用户的题目里。
  cpSync(DEMO, join(root, '.agents/skills/x/demo'), { recursive: true })
  const client = mcpClient(t, { cwd: root, env })
  const info = await client.open()
  assert.equal(info.serverInfo.version, version)
  const { result } = await client.send('tools/list')
  assert.deepEqual(result.tools.map((tool) => tool.name).sort(), [
    'algohone_build', 'algohone_check', 'algohone_contest_build', 'algohone_contest_pick', 'algohone_contest_save', 'algohone_contest_solutions', 'algohone_doctor', 'algohone_generate', 'algohone_import', 'algohone_inbox', 'algohone_inbox_done', 'algohone_judge',
    'algohone_oj_test', 'algohone_preset', 'algohone_propose', 'algohone_review', 'algohone_similar', 'algohone_status', 'algohone_stress', 'algohone_validate', 'algohone_verify',
  ])
  const status = JSON.parse((await client.call('algohone_status')).text)
  assert.equal(status.root, root)
  assert.deepEqual(status.problems.map((problem) => problem.dir), ['apple'])
  assert.equal((await client.call('algohone_check', { dir: 'apple' })).isError, false)
  assert.equal(status.preset.name, '我的预设')
  const preset = await client.call('algohone_preset', { preset: 'xcpc' })
  assert.ok(!preset.isError && preset.text.includes('树状数组 6'), preset.text)
  assert.equal((await client.call('algohone_preset', { preset: 'nope' })).isError, true)
  const judged = await client.call('algohone_judge', { dir: 'apple', timeLimitMs: 5000 })
  assert.match(judged.text, /100\/100/)
  const queued = await Promise.all([1, 2].map(() => client.call('algohone_judge', { dir: 'apple', timeLimitMs: 5000 })))
  assert.ok(queued.every((result) => /100\/100/.test(result.text)), '同时要求的评测依次进行，不拒绝')
  const failed = await client.call('algohone_judge', { dir: 'apple', source: 'missing.cpp' })
  assert.equal(failed.isError, true)
  const small = tiny(root)
  const both = await Promise.all([1, 2].map(() => client.call('algohone_verify', { dir: small })))
  assert.equal(both.filter((result) => result.isError && /正在验题.*请等待完成/.test(result.text)).length, 1, '同一个 MCP 服务一次只验一道题')
  const verified = both.find((result) => !result.isError)
  assert.ok(verified !== undefined, both.map((result) => result.text).join('\n'))
  assert.match(verified.text, /wrong\.cpp[^]*WA 1 个：2[^]*2 份解法全部符合预期/)
  rmSync(join(root, 'tiny'), { recursive: true })
  assert.ok(!failed.text.includes('[timeout]'), '普通失败不应报告为超时')
  const validated = await client.call('algohone_validate', { dir: 'apple' })
  assert.ok(!validated.isError && validated.text.includes('27/27'), validated.text)
  const agreed = await client.call('algohone_stress', { dir: 'apple', rounds: 50 })
  assert.ok(!agreed.isError && agreed.text.includes('没有找到反例'), agreed.text)
  const killed = await client.call('algohone_stress', { dir: 'apple', source: 'wrong_int.cpp', rounds: 2000 })
  assert.ok(!killed.isError && killed.text.includes('找到反例') && !killed.text.includes('Command failed'), killed.text)
  const before = readFileSync(join(root, 'apple/data/1.out'), 'utf8')
  put(join(root, 'apple/data/1.out'), '旧答案\n')
  const answered = await client.call('algohone_generate', { dir: 'apple', answersOnly: true })
  assert.ok(!answered.isError && answered.text.includes('变化 1 组，不变 24 组'), answered.text)
  assert.equal(readFileSync(join(root, 'apple/data/1.out'), 'utf8'), before)
  assert.equal((await client.call('algohone_build', { dir: 'apple' })).isError, false)
  assert.ok(existsSync(join(root, 'apple.zip')) && existsSync(join(root, 'apple-hoj.zip')))
  const taken = await client.call('algohone_import', { file: 'apple.zip' })
  assert.ok(!taken.isError && taken.text.includes('导入 1 道题：'), taken.text)
  const again = await client.call('algohone_import', { file: 'apple.zip' })
  assert.ok(again.isError && again.text.includes('目录已存在') && !again.text.includes('Command failed'), again.text)
  rmSync(join(root, /导入 1 道题：(\S+)/.exec(taken.text)[1]), { recursive: true })
  const luogu = await client.call('algohone_build', { dir: 'apple', target: 'luogu' })
  assert.ok(!luogu.isError && luogu.text.includes('[note]') && existsSync(join(root, 'apple-luogu.zip')))
  await client.call('algohone_contest_save', { id: 'c1', title: '测试赛', problems: ['apple'] })
  assert.equal(JSON.parse((await client.call('algohone_status')).text).contests[0].id, 'c1')
  const exported = await client.call('algohone_contest_solutions', { id: 'c1' })
  assert.ok(exported.isError && exported.text.includes('所有题目都没有题解'), exported.text)
  put(join(root, 'apple/solution/solution.md'), '# 题解\n\n排序。\n')
  const merged = await client.call('algohone_contest_solutions', { id: 'c1' })
  assert.ok(!merged.isError && merged.text.includes('题解已导出：测试赛'), merged.text)
  assert.ok(existsSync(join(root, 'dist/c1/测试赛-题解.md')))
  const usedUp = await client.call('algohone_contest_pick', { groups: [{ count: 1, max: 3, tags: ['堆'] }] })
  assert.ok(usedUp.isError && usedUp.text.includes('1 道在其他比赛中用过'), usedUp.text)
  const repeated = await client.call('algohone_contest_pick', { groups: [{ count: 1, max: 3, tags: ['堆'] }], repeat: true })
  assert.ok(!repeated.isError && /apple（难度 2，贪心、堆，用过：测试赛）/.test(repeated.text), repeated.text)
  const escaped = await client.call('algohone_check', { dir: DEMO })
  assert.equal(escaped.isError, true, '根目录之外的路径应被拒绝')
  client.child.stdin.end()
  await new Promise((done) => client.child.once('exit', done))
})

test('MCP：对话内卡片的声明、页面与数据，文本结果不受影响', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const client = mcpClient(t, { cwd: root, env })
  const info = await client.open()
  assert.deepEqual(info.capabilities.extensions['io.modelcontextprotocol/ui'], { mimeTypes: ['text/html;profile=mcp-app'] })
  const { result: { tools } } = await client.send('tools/list')
  const withCard = tools.filter((tool) => tool._meta?.ui !== undefined)
  assert.deepEqual(withCard.map((tool) => tool.name).sort(), ['algohone_build', 'algohone_check', 'algohone_judge', 'algohone_status'])
  const uri = withCard[0]._meta.ui.resourceUri
  const page = (await client.send('resources/read', { uri })).result.contents[0]
  assert.equal(page.mimeType, 'text/html;profile=mcp-app')
  // 脚本内联在页面里：只有一对 script 标签，也不引用外部资源。
  assert.equal(page.text.match(/<\/script/gi).length, 1)
  assert.doesNotMatch(page.text, /<(?:script|link|img)[^>]*\s(?:src|href)=/i)

  // 卡片从真实输出中取出进度、得分与测试点；输出格式改变时在这里发现。
  const { parseProgress, parseReport } = await import('../lib/card-report.js')
  const status = JSON.parse((await client.call('algohone_status')).text)
  assert.deepEqual(parseProgress(status.problems[0].progress), { name: 'apple', done: [true, true, true, true, false, false], pending: ['题解', '打包'] })
  const { result: judged } = await client.send('tools/call', { name: 'algohone_judge', arguments: { dir: 'apple', timeLimitMs: 5000 } })
  assert.deepEqual(Object.keys(judged).sort(), ['_meta', 'content'])
  assert.equal(judged._meta.progress, status.problems[0].progress)
  const report = parseReport(judged.content[0].text)
  assert.equal(report.score, '100/100')
  assert.deepEqual(report.cases.map((test) => `${test.name} ${test.verdict}`), Array.from({ length: 25 }, (_, index) => `${index + 1}.in AC`))
  const { result: checked } = await client.send('tools/call', { name: 'algohone_check', arguments: { dir: 'apple' } })
  assert.ok(parseReport(checked.content[0].text).notes.some((note) => note.level === 'warn' && note.text.includes('solution/solution.md')))
  const grouped = parseReport('本地评测完成：x，得分 40/100\n\n  [1] 1.in: WA (超过行数 (3))\n  [2] 2.in: AC (1.0ms)\n  [subtask 1] AC +40 (case 依赖: -)\n[result] 40/100')
  assert.deepEqual(grouped.cases.map((test) => test.verdict), ['WA', 'AC'])
  assert.deepEqual(grouped.subtasks, ['子任务 1：AC，40 分'])
})

test('MCP：根目录取自客户端 roots，主目录下启动时要求指定', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const withRoots = mcpClient(t, { cwd: home, env, roots: [{ uri: `file://${root}` }] })
  await withRoots.open()
  assert.equal(JSON.parse((await withRoots.call('algohone_status')).text).root, root)
  const bare = mcpClient(t, { cwd: home, env })
  await bare.open()
  const refused = await bare.call('algohone_status')
  assert.ok(refused.isError && refused.text.includes('AHO_ROOT'))
})

test('独立面板：令牌、Host 与来源校验，以及环境接入', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const child = spawn(process.execPath, [CLI, 'panel', '--no-open', '--root', root], { cwd: home, env, stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => child.kill())
  const url = await new Promise((done) => {
    createInterface({ input: child.stdout }).on('line', (line) => { if (line.includes('http')) done(new URL(/http\S+/.exec(line)[0])) })
  })
  const hit = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: url.port, path, method, headers }, (res) => {
      let text = ''
      res.on('data', (chunk) => { text += chunk }).on('end', () => done({ status: res.statusCode, headers: res.headers, text }))
    })
    req.on('error', fail)
    req.end(body)
  })
  assert.equal((await hit('/')).status, 403)
  assert.equal((await hit('/?token=wrong')).status, 403)
  // 从别的网站点进来时没有 Cookie：只返回一个重新打开自己的空页面，不含面板内容。
  const crossSite = await hit('/', { headers: { 'sec-fetch-site': 'cross-site' } })
  assert.equal(crossSite.status, 200)
  assert.ok(crossSite.text.includes('http-equiv="refresh"') && !crossSite.text.includes('panel.js'))
  assert.equal((await hit('/panel.js', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403)
  assert.equal((await hit('/algohone/api/state')).status, 403)
  const login = await hit(url.pathname + url.search)
  assert.equal(login.status, 303)
  const cookie = login.headers['set-cookie'][0].split(';')[0]
  assert.equal((await hit('/', { headers: { cookie } })).status, 200)
  assert.equal((await hit('/panel.js', { headers: { cookie } })).status, 200)
  assert.equal((await hit('/', { headers: { cookie, host: `evil.example:${url.port}` } })).status, 403)
  const state = JSON.parse((await hit('/algohone/api/state', { headers: { cookie } })).text).value
  assert.equal(state.host, 'standalone')
  assert.equal(state.environments.length, 13)
  const problem = state.problems.find((entry) => entry.badges.hasProblemMd)
  const statement = (headers) => hit(`/algohone/api/statement?dir=${encodeURIComponent(problem.path)}`, { headers })
  assert.equal((await statement({})).status, 403)
  assert.ok(JSON.parse((await statement({ cookie })).text).value.html.includes('<h1>'))
  const spec = (headers) => hit(`/algohone/api/file?${new URLSearchParams({ dir: problem.path, path: 'spec.json' })}`, { headers })
  assert.equal((await spec({})).status, 403)
  assert.equal(JSON.parse((await spec({ cookie })).text).value.text, readFileSync(join(problem.path, 'spec.json'), 'utf8'))
  const css = await hit('/algohone/api/katex/katex.css', { headers: { cookie } })
  assert.match(css.headers['content-type'], /^text\/css/)
  const font = /url\(([^)]+)\)/.exec(css.text)[1]
  assert.equal((await hit(`/algohone/api/katex/${font}`, { headers: { cookie } })).headers['content-type'], 'font/woff2')
  const preview = (body, headers = { cookie, origin: url.origin }) => hit('/algohone/api/preview', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body })
  assert.equal((await preview('{"text":"# x"}', { origin: url.origin })).status, 403)
  assert.equal(JSON.parse((await preview('{"text":"# {{题名}}"}')).text).value.html, '<h1><span class="aho-slot">题名</span></h1>\n')
  assert.deepEqual([(await preview('null')).status, (await preview('{')).status, (await preview('{"text":"x"}', { cookie, origin: url.origin, 'content-type': 'text/plain' })).status], [400, 400, 415])
  const pack = spawnSync(process.execPath, [CLI, 'build', problem.path, '--target', 'hydro', '--root', root], { cwd: root, env, encoding: 'utf8' })
  assert.equal(pack.status, 0, pack.stderr)
  const zip = readFileSync(`${problem.path}.zip`)
  const upload = (headers, body = zip) => hit('/algohone/api/import', { method: 'POST', headers: { 'content-type': 'application/zip', ...headers }, body })
  assert.equal((await upload({ origin: url.origin })).status, 403)
  assert.equal((await upload({ cookie, origin: 'http://127.0.0.1:1' })).status, 403)
  assert.equal((await upload({ cookie, origin: url.origin, 'content-type': 'text/plain' })).status, 415)
  const broken = JSON.parse((await upload({ cookie, origin: url.origin }, 'not a zip')).text).value
  assert.ok(!broken.ok && broken.message.startsWith('导入失败：不是可以读取的 zip 文件'), broken.message)
  const taken = JSON.parse((await upload({ cookie, origin: url.origin })).text).value
  assert.ok(taken.ok && taken.imported.length === 1, taken.message)
  assert.ok(taken.state.problems.some((entry) => entry.dir === taken.imported[0] || entry.name === taken.imported[0]))
  rmSync(join(root, taken.imported[0]), { recursive: true })
  const verify = JSON.stringify({ kind: 'verify', dir: tiny(root) })
  const post = { method: 'POST', headers: { cookie, origin: url.origin, 'content-type': 'application/json' }, body: verify }
  const [first, second] = await Promise.all([hit('/algohone/api/action', post), hit('/algohone/api/action', post)])
  assert.deepEqual([first.status, second.status].sort(), [200, 400], '同一时间只进行一次验题')
  const [job] = JSON.parse((await hit('/algohone/api/verify', { headers: { cookie } })).text).value
  assert.deepEqual([job.problem, job.status, job.step, job.steps], ['tiny', 'ok', 2, 2])
  assert.deepEqual(job.report.solutions.map((entry) => entry.cases['2.in'].verdict), ['AC', 'WA'])
  const group = await hit('/algohone/api/action', { ...post, body: JSON.stringify({ kind: 'topic-group-save', name: '构造技巧', color: 'sky' }) })
  assert.equal(JSON.parse(group.text).value?.ok, true, group.text)
  const body = JSON.stringify({ kind: 'env-install', agent: 'cursor', scope: 'user' })
  const action = (headers) => hit('/algohone/api/action', { method: 'POST', headers: { cookie, ...headers }, body })
  assert.equal((await action({})).status, 403)
  assert.equal((await action({ origin: 'http://127.0.0.1:1' })).status, 403)
  assert.ok(!existsSync(join(home, '.cursor')))
  assert.equal((await action({ origin: url.origin, 'content-type': 'text/plain' })).status, 415)
  assert.ok(!existsSync(join(home, '.cursor')))
  const installed = JSON.parse((await action({ origin: url.origin, 'content-type': 'application/json' })).text).value
  assert.equal(installed.ok, true, installed.message)
  assert.equal(installed.state.environments.find((entry) => entry.agent === 'cursor' && entry.scope === 'user').mcp.state, 'current')
})

test('面板发送指令：排队、只被取走一次、报告结果与撤回', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const data = join(home, 'data')
  const { WorkbenchService } = await import('../lib/api/service.js')
  const service = new WorkbenchService({ rootDir: root, homeDir: data, python: 'python3' })
  const act = (action) => service.act(action)
  const send = (extra = {}) => act({ kind: 'inbox-send', label: '检查 apple', text: '检查 $(touch x) 题目', about: 'apple', ...extra })
  const latest = () => service.inbox.state().items[0]

  assert.deepEqual((await service.state()).inbox, { confirm: true, listeners: [], items: [] }, '默认发送前确认')
  assert.equal((await act({ kind: 'inbox-confirm', confirm: false })).inbox.confirm, false)
  assert.equal((await act({ kind: 'inbox-confirm', confirm: true })).inbox.confirm, true)
  for (const bad of [{ text: ' ' }, { text: 'x'.repeat(20_001) }, { label: '' }, { about: 1 }, { to: {} }]) await assert.rejects(send(bad), /指令/)
  await assert.rejects(act({ kind: 'inbox-confirm', confirm: 'no' }), /布尔值/)

  // 同一条指令只交给一个 agent；指定了接收者的，其他 agent 取不到。
  const { id } = await send({ to: 'Codex' })
  assert.equal(latest().status, 'waiting')
  assert.equal(service.inbox.take('Claude Code'), undefined)
  const other = new WorkbenchService({ rootDir: join(root, 'apple'), homeDir: data, python: 'python3' })
  const taken = [service.inbox.take('Codex'), other.inbox.take('Codex')]
  assert.equal(taken.filter((entry) => entry !== undefined).length, 1)
  assert.ok(taken[0].text.startsWith('检查 $(touch x) 题目') && taken[0].text.includes(id))
  assert.deepEqual([latest().status, latest().agent], ['running', 'Codex'])
  const elsewhere = new WorkbenchService({ rootDir: join(home, 'other'), homeDir: data, python: 'python3' })
  assert.deepEqual([elsewhere.inbox.state().items.length, elsewhere.inbox.finish(id, true, '')], [0, false], '其他工作台看不到，也不能改')
  assert.ok(service.inbox.finish(id, false, '缺少标程'))
  assert.deepEqual([latest().status, latest().summary], ['failed', '缺少标程'])
  for (const name of ['../oj', 'x', '']) assert.equal(service.inbox.finish(name, true, ''), false)

  // 撤回以后不会再被取走。
  const second = await send()
  assert.match((await act({ kind: 'inbox-remove', id: second.id })).message, /已撤回/)
  assert.equal(service.inbox.take('Codex'), undefined)
  assert.match((await act({ kind: 'inbox-remove', id })).message, /已移除/)
  assert.match((await act({ kind: 'inbox-remove', id })).message, /不在了/)

  // 直接送进对话的指令不再排队，只等结果。
  const direct = await send({ to: 'DeepSeek Harness', direct: true })
  assert.ok(direct.delivery.includes(direct.id))
  assert.equal(latest().status, 'running')
  assert.equal(service.inbox.take('DeepSeek Harness'), undefined)
  if (process.platform !== 'win32') assert.equal(lstatSync(join(data, 'inbox', `${direct.id}.json`)).mode & 0o077, 0, '只有当前用户能读')

  // 命令行：等待时面板能看到它，收到后结束；--json 供插件读取。
  const cli = (...args) => {
    const child = spawn(process.execPath, [CLI, 'inbox', ...args, '--root', root], { cwd: root, env: { ...env, AHO_HOME: data }, stdio: ['ignore', 'pipe', 'inherit'] })
    t.after(() => child.kill())
    let out = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    return { child, done: new Promise((done) => child.on('close', (code) => done({ code, out }))) }
  }
  const until = async (check) => { for (let left = 100; left > 0 && !check(); left -= 1) await new Promise((done) => setTimeout(done, 100)); assert.ok(check()) }
  const waiting = cli('wait', '--agent', 'OpenCode', '--json')
  await until(() => service.inbox.state().listeners.includes('OpenCode'))
  const third = await send()
  assert.equal(JSON.parse((await waiting.done).out).id, third.id)
  assert.deepEqual(service.inbox.state().listeners, [])
  assert.equal((await cli('done', third.id, '--summary', '通过').done).code, 0)
  assert.deepEqual([latest().status, latest().agent, latest().summary], ['done', 'OpenCode', '通过'])
  assert.deepEqual(JSON.parse((await cli('wait', '--timeout', '0', '--json').done).out), { id: null })
  if (process.platform !== 'win32') {
    const stopped = cli('wait', '--agent', 'OpenCode')
    await until(() => service.inbox.state().listeners.length === 1)
    stopped.child.kill()
    await stopped.done
    assert.deepEqual(service.inbox.state().listeners, [], '停止等待后不再显示为正在接收')
  }
})

test('导入后有需要核对的事项时，提供交给 agent 的指令', async (t) => {
  // 界面源码不单独编译到 lib，这里现场转换；没有安装开发依赖时跳过。
  const typescript = await import('typescript').then((module) => module.default, () => undefined)
  if (typescript === undefined) return t.skip('没有安装 typescript')
  const source = readFileSync(join(ROOT, 'src/client/flow.ts'), 'utf8')
  const { outputText } = typescript.transpileModule(source, { compilerOptions: { module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022 } })
  const { outputPrompt } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  const entry = (stdout) => ({ kind: 'import', title: '导入 a.zip', ok: true, message: '', imported: ['P1'], command: { stdout, stderr: '' } })
  // import_package.py 输出的提醒带缩进。
  const prompt = outputPrompt(entry('[ok] 苹果（Hydro）-> /ws/P1\n     [note] 包里没有可以使用的标程\n[result] 导入 1 道题'))
  assert.match(prompt.text, /核对刚导入的题目 P1/)
  assert.match(prompt.text, /包里没有可以使用的标程/)
  assert.equal(prompt.about, 'P1')
  assert.equal(outputPrompt(entry('[ok] 苹果（Hydro）-> /ws/P1\n[result] 导入 1 道题')), undefined)
})

test('agent 的修改建议：先保存，用户确认后才写入，内容变化时拒绝', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const data = join(home, 'data')
  const { WorkbenchService } = await import('../lib/api/service.js')
  const service = new WorkbenchService({ rootDir: root, homeDir: data, python: 'python3' })
  const file = join(root, 'apple/spec.json')
  const before = readFileSync(file, 'utf8')
  const facts = () => { const { difficulty, tags } = json(file); return { difficulty, tags } }
  const waiting = async () => (await service.state()).proposals
  const pick = ({ key, before: old, after }) => ({ key, before: old, after })
  const client = mcpClient(t, { cwd: root, env: { ...env, AHO_HOME: data }, name: 'codex-mcp-client' })
  await client.open()
  const propose = (...items) => client.call('algohone_propose', { kind: 'problem-facts', items, note: '只看了一道' })

  for (const [item, message] of [
    [{ dir: 'apple', difficulty: 7 }, /第 1 条：缺少 reason/],
    [{ dir: 'apple', reason: 'x' }, /至少写一项/],
    [{ dir: 'apple', difficulty: 11, reason: 'x' }, /难度应为/],
    [{ dir: 'apple', tags: ['没有的知识点'], reason: 'x' }, /列表中没有 没有的知识点/],
    [{ dir: '..', difficulty: 3, reason: 'x' }, /不在工作台根目录内/],
  ]) {
    const refused = await propose({ dir: 'apple', difficulty: 7, reason: '好的一条' }, item)
    const alone = await propose(item)
    assert.ok(refused.isError && alone.isError && message.test(alone.text), alone.text)
  }
  assert.deepEqual(await waiting(), [], '有一条不正确时全部不保存')

  assert.match((await propose({ dir: 'apple', difficulty: 7, tags: ['BIT', '贪心'], reason: '需要数据结构' })).text, /已保存 1 条建议，还没有写入/)
  assert.equal(readFileSync(file, 'utf8'), before, '确认前不改动题目')
  const [first] = await waiting()
  assert.deepEqual([first.agent, first.note, first.items.length, first.items[0].title, first.items[0].reason], ['Codex', '只看了一道', 1, 'apple', '需要数据结构'])
  assert.match(first.items[0].after, /^难度 7，.*贪心$/)

  // 新的建议代替同一道题的旧建议。
  await propose({ dir: 'apple', difficulty: 8, reason: '再看了一遍' })
  const [second, ...rest] = await waiting()
  assert.equal(rest.length, 0)
  const { id, items: [item] } = second
  assert.match((await service.act({ kind: 'proposal-edit', id, key: item.key, data: { dir: 'apple', difficulty: 6 } })).message, /还没有写入/)
  await assert.rejects(service.act({ kind: 'proposal-edit', id, key: item.key, data: { dir: 'apple', difficulty: 99 } }), /难度应为/)
  const stale = await service.act({ kind: 'proposal-apply', id, items: [pick(item)] })
  assert.ok(!stale.ok && /请重新核对/.test(stale.message), '用户看到的内容已经变化')
  assert.equal(readFileSync(file, 'utf8'), before)
  const [{ items: [now] }] = await waiting()
  assert.equal(now.reason, '再看了一遍', '修改后保留理由')
  const applied = await service.act({ kind: 'proposal-apply', id, items: [pick(now)] })
  assert.ok(applied.ok, applied.message)
  assert.deepEqual(facts(), { difficulty: 6, tags: JSON.parse(before).tags }, '没有写的一项不变')
  assert.deepEqual(applied.state.proposals, [])
  await assert.rejects(service.act({ kind: 'proposal-apply', id, items: [pick(now)] }), /已经处理过/)

  assert.match((await propose({ dir: 'apple', difficulty: 6, reason: '不变' })).text, /与现状相同/)
  await propose({ dir: 'apple', difficulty: 9, reason: '更难' })
  if (process.platform !== 'win32') assert.equal(lstatSync(join(data, 'proposals', readdirSync(join(data, 'proposals'))[0])).mode & 0o077, 0, '只有当前用户能读')
  const elsewhere = new WorkbenchService({ rootDir: join(home, 'bin'), homeDir: data, python: 'python3' })
  assert.deepEqual((await elsewhere.state()).proposals, [], '其他工作台看不到')
  assert.deepEqual((await service.act({ kind: 'proposal-dismiss', id: (await waiting())[0].id })).state.proposals, [])
  assert.equal(facts().difficulty, 6)

  // 没有 MCP 工具时用命令提交。
  put(join(home, 'p.json'), JSON.stringify({ kind: 'problem-facts', items: [{ dir: 'apple', difficulty: 5, reason: '偏易' }] }))
  const cli = (...args) => spawnSync(process.execPath, [CLI, 'propose', ...args, '--root', root], { cwd: home, env: { ...env, AHO_HOME: data }, encoding: 'utf8' })
  assert.match(cli(join(home, 'p.json')).stdout, /已保存 1 条建议/)
  assert.equal((await waiting()).length, 1)
  put(join(home, 'bad.json'), '{"kind":"nope","items":[]}')
  assert.match(cli(join(home, 'bad.json')).stderr, /未知的建议类型/)
})

test('MCP：接收面板的指令，Claude Code 改用后台命令等待', async (t) => {
  const { home, env } = sandbox(t)
  const root = workspace(home)
  const data = join(home, "da'ta")
  const { Inbox } = await import('../lib/api/inbox.js')
  const inbox = new Inbox(data, root)
  const open = async (name) => {
    const client = mcpClient(t, { cwd: root, env: { ...env, AHO_HOME: data }, name })
    await client.open()
    return client
  }
  const [codex, claude] = await Promise.all([open('codex-mcp-client'), open('claude-code')])
  assert.match((await codex.call('algohone_inbox', { wait: false })).text, /没有等待处理的指令/)
  const waiting = codex.call('algohone_inbox')
  for (let left = 100; left > 0 && inbox.state().listeners.length === 0; left -= 1) await new Promise((done) => setTimeout(done, 100))
  assert.deepEqual(inbox.state().listeners, ['Codex'])
  const { id } = inbox.send({ label: '检查', text: '检查 apple' })
  const received = await waiting
  assert.ok(received.text.startsWith('检查 apple') && received.text.includes('再次调用 algohone_inbox'), received.text)
  assert.equal((await codex.call('algohone_inbox_done', { id, ok: true, summary: '通过' })).isError, false)
  assert.equal(inbox.state().items[0].status, 'done')
  assert.equal((await codex.call('algohone_inbox_done', { id: 'nope', ok: true, summary: '' })).isError, true)

  // 命令要带上数据目录，后台命令不继承 MCP 配置中的环境变量。
  const { text } = await claude.call('algohone_inbox')
  assert.match(text, /run_in_background/)
  const command = text.split('\n').find((line) => line.includes('inbox wait'))
  if (process.platform === 'win32') return
  const next = inbox.send({ label: '检查', text: '再检查一次' })
  const result = spawnSync('sh', ['-c', command], { cwd: home, env, encoding: 'utf8' })
  assert.ok(result.status === 0 && result.stdout.startsWith('再检查一次') && result.stdout.includes(next.id), result.stdout + result.stderr)
  assert.equal(inbox.state().items[0].agent, 'Claude Code')
})

test('题面预览：渲染公式与图片，不可信内容只显示为文字', async (t) => {
  const { home } = sandbox(t)
  const root = join(home, 'work')
  const dir = join(root, 'a')
  const png = Buffer.from('iVBORw0KGgo=', 'base64')
  put(join(dir, 'spec.json'), '{}')
  put(join(dir, 'additional_file/pic.png'), png)
  put(join(home, 'secret.png'), png)
  put(join(dir, 'problem.md'), [
    '<!-- 给作者的', '说明 -->', '# 题名', '', '共 $n \\le 10^5$ 个<br>点 <b onclick="x()">粗</b>', '', '<script>alert(1)</script>', '',
    '[包](file://a.zip) [站](https://example.com) [坏](javascript:alert(1))', '', '![图](file://pic.png)', '', '![外](https://example.com/x.png)', '',
    '![越界](../../secret.png)', '', '$\\href{javascript:alert(1)}{x}$ $\\frac{1$', '', '| $1 \\sim 4$ | A |', '|---|---|', '| 1 | 2 |', '', '```text', '1 <2', '```',
  ].join('\n'))
  const { WorkbenchService } = await import('../lib/api/service.js')
  const service = new WorkbenchService({ rootDir: root, homeDir: home })
  const { html, warnings } = await service.statement('a')
  assert.ok(html.includes('class="katex"') && html.includes('<table>') && html.includes('<br>'))
  assert.ok(html.includes('src="data:image/png;base64,'))
  assert.ok(html.includes('1 &lt;2') && !html.includes('给作者的'))
  assert.match(html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">站<\/a>/)
  assert.match(html, /<span class="aho-attachment" title="file:\/\/a\.zip">包<\/span>/)
  assert.doesNotMatch(html, /<script|<b |href="(?:javascript|file)|src="(?!data:image\/png)/i)
  assert.equal(warnings.filter((line) => line.startsWith('图片')).length, 2)
  assert.ok(warnings[0].includes('公式'))
  symlinkSync(join(home, 'secret.png'), join(dir, 'link.png'))
  writeFileSync(join(dir, 'problem.md'), '![x](link.png)')
  assert.equal((await service.statement('a')).warnings.length, 1)
  await assert.rejects(service.statement('../'), /根目录/)
  await assert.rejects(service.statement(null))
  rmSync(join(dir, 'problem.md'))
  await assert.rejects(service.statement('a'), /problem\.md/)
})

test('WSL 中用 Windows 的浏览器打开面板，没有互操作时改用 xdg-open', { skip: process.platform === 'linux' ? false : '只在 Linux 上测试' }, async (t) => {
  const { home } = sandbox(t)
  const bin = join(home, 'fake')
  mkdirSync(bin)
  const install = (name) => {
    writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${home}/opened"\n`)
    chmodSync(join(bin, name), 0o755)
  }
  const open = async (env) => {
    rmSync(join(home, 'opened'), { force: true })
    const script = `import(${JSON.stringify(join(ROOT, 'lib/server.js'))}).then((m) => { m.openBrowser('http://127.0.0.1:1/?token=a'); setTimeout(() => {}, 800) })`
    const result = spawnSync(process.execPath, ['-e', script], { env: { PATH: bin, ...env }, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return readFileSync(join(home, 'opened'), 'utf8').trim()
  }
  install('xdg-open')
  assert.equal(await open({ WSL_DISTRO_NAME: 'Ubuntu' }), 'xdg-open http://127.0.0.1:1/?token=a')
  install('rundll32.exe')
  assert.equal(await open({ WSL_DISTRO_NAME: 'Ubuntu' }), 'rundll32.exe url.dll,FileProtocolHandler http://127.0.0.1:1/?token=a')
  assert.equal(await open({}), 'xdg-open http://127.0.0.1:1/?token=a')
})

test('WSL 中用 Windows 的资源管理器打开目录', { skip: process.platform === 'linux' ? false : '只在 Linux 上测试' }, (t) => {
  const { home } = sandbox(t)
  const bin = join(home, 'fake')
  mkdirSync(bin)
  const install = (name, script) => { writeFileSync(join(bin, name), `#!/bin/sh\n${script}\n`); chmodSync(join(bin, name), 0o755) }
  const record = (name) => install(name, `printf '%s\\n' "${name} $*" >> "${home}/opened"`)
  const open = (env, path = bin) => {
    rmSync(join(home, 'opened'), { force: true })
    const script = `import(${JSON.stringify(join(ROOT, 'lib/api/desktop.js'))}).then((m) => m.openDirectory('/a b')).then(() => setTimeout(() => {}, 500), (error) => { console.log(error.message) })`
    const result = spawnSync(process.execPath, ['-e', script], { env: { PATH: path, ...env }, encoding: 'utf8' })
    return existsSync(join(home, 'opened')) ? readFileSync(join(home, 'opened'), 'utf8').trim() : result.stdout.trim()
  }
  const wsl = { WSL_DISTRO_NAME: 'Ubuntu' }
  record('xdg-open')
  record('explorer.exe')
  assert.equal(open(wsl), 'xdg-open /a b', '路径转换不可用时不启动资源管理器')
  const path = String.raw`\\wsl.localhost\Ubuntu\a b`
  install('wslpath', `printf '%s\\n' '${path}'`)
  assert.equal(open(wsl), `explorer.exe ${path}`)
  assert.equal(open({}), 'xdg-open /a b')
  assert.match(open(wsl, join(home, 'none')), /xdg-open/)
})

test('没有登录保护的平台：只接受用 IP 地址或 localhost 访问的请求', async () => {
  const { isAddressHost, requireAddressHost } = await import('../lib/api/routes.js')
  for (const host of ['127.0.0.1:3080', 'localhost', 'LOCALHOST:3080', 'app.localhost:1', '[::1]:3080', '192.168.1.5:3080']) {
    assert.equal(isAddressHost(host), true, host)
  }
  for (const host of [undefined, '', 'evil.example', 'evil.example:3080', '127.0.0.1.evil.example', 'localhost.evil.example:3080']) {
    assert.equal(isAddressHost(host), false, String(host))
  }
  let reached = 0
  const route = requireAddressHost({ kind: 'exact', path: '/x', handler: () => { reached += 1 } })
  let status = 0
  const res = { writeHead(code) { status = code }, end() {} }
  await route.handler({ headers: { host: 'evil.example' } }, res)
  assert.deepEqual([status, reached], [403, 0])
  await route.handler({ headers: { host: '127.0.0.1:3080' } }, res)
  assert.equal(reached, 1)
})

test('checker 编译结果会复用，任何头文件变化后重新编译', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'spj')
  put(join(dir, 'spec.json'), JSON.stringify({ judge: { spj: true, checker: 'checker.cpp' } }))
  put(join(dir, 'std/std.cpp'), '#include <cstdio>\nint main() { puts("1"); }\n')
  put(join(dir, 'data/1.in'), '1\n')
  put(join(dir, 'data/1.out'), '1\n')
  put(join(dir, 'data/checker.cpp'), '#include "verdict.h"\nint main() { return VERDICT; }\n')
  const judge = (verdict, extra = {}) => {
    put(join(dir, 'data/verdict.h'), `#define VERDICT ${verdict}\n`)
    const result = spawnSync('python3', [join(ROOT, 'skills/algohone/generator/local_judge.py'), dir], { encoding: 'utf8', env: { ...env, ...extra } })
    return { out: result.stdout, code: result.status, compiled: /\[compile\].*checker\.cpp/.test(result.stdout) }
  }
  const first = judge(0)
  assert.match(first.out, /\[result\] 100\/100/)
  assert.ok(first.compiled)
  const second = judge(0)
  assert.match(second.out, /\[result\] 100\/100/)
  assert.ok(!second.compiled, '第二次应使用缓存')
  const changed = judge(1)
  assert.match(changed.out, /\[result\] 0\/100/)
  assert.ok(changed.compiled, '头文件变化后应重新编译')
  // 缓存目录不可用时照常评测。
  const blocked = join(home, 'blocked')
  put(blocked, '')
  assert.match(judge(0, { AHO_HOME: blocked }).out, /\[result\] 100\/100/)
  put(join(dir, 'data/checker.cpp'), 'int main() { broken }\n')
  assert.notEqual(judge(0).code, 0, 'checker 编译失败应报错')
})

const python = (script, args, env) => {
  const { status, stdout, stderr } = spawnSync('python3', [join(ROOT, 'skills/algohone/generator', script), ...args], { encoding: 'utf8', env })
  return { code: status, out: stdout + stderr }
}

test('数据校验：范围、格式与特殊性质，旧题只提示', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'apple')
  cpSync(DEMO, dir, { recursive: true })
  const validate = () => python('validate_data.py', [dir], env)
  assert.equal(validate().code, 0)
  put(join(dir, 'data/1.in'), '11\n1 1 1 1 1 1 1 1 1 1 1\n')
  put(join(dir, 'data/2.in'), '2\n1 2 \n')
  put(join(dir, 'data/6.in'), '2\n1 2\n')
  put(join(dir, 'sample/1.in'), '0\n\n')
  const illegal = validate()
  assert.equal(illegal.code, 1)
  assert.match(illegal.out, /data\/1\.in: 不合法 .*\[1, 10\]/, '应检查该测试点的范围，而不只是总体范围')
  assert.match(illegal.out, /data\/2\.in: 不合法/, '行末多余空格应报错')
  assert.match(illegal.out, /data\/6\.in: 不合法 .*property A/)
  assert.match(illegal.out, /sample\/1\.in: 不合法/)
  assert.match(illegal.out, /\[result\] 23\/27/)

  for (let i = 1; i <= 25; i += 1) put(join(dir, `data/${i}.in`), '2\n5 5\n'.replace('5 5', i >= 12 && i <= 14 ? '5 6' : '5 5'))
  put(join(dir, 'sample/1.in'), '1\n1\n')
  const narrow = validate()
  assert.equal(narrow.code, 0)
  assert.match(narrow.out, /没有取到: a 的最小值、a 的最大值、n 的最小值、n 的最大值/, '样例与各档的上限不算取到')

  rmSync(join(dir, 'validator.cpp'))
  const old = validate()
  assert.equal(old.code, 0)
  assert.match(old.out, /\[note\] 没有校验程序/)
  assert.equal(python('build_package.py', [dir, '--out', join(home, 'apple.zip')], env).code, 0)
})

test('检查：核对题面、配置与数据，题面的问题只提醒', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'apple')
  const check = () => python('../tools/check_problem.py', [dir], env)
  const spec = (change) => put(join(dir, 'spec.json'), JSON.stringify({ ...json(join(DEMO, 'spec.json')), ...change }))
  const statement = (...pairs) => put(join(dir, 'problem.md'), pairs.reduce((text, [from, to]) => {
    assert.ok(text.includes(from), from)
    return text.replace(from, to)
  }, readFileSync(join(DEMO, 'problem.md'), 'utf8')))
  cpSync(DEMO, dir, { recursive: true })
  const clean = check()
  assert.equal(clean.code, 0, clean.out)
  assert.doesNotMatch(clean.out, /题面|分值|spec\.json/, '示例题应当一致')

  statement(['$3\\sim 5$', '$3\\sim 4$'], ['$22\\sim 25$', '$21\\sim 26$'], ['时间限制：1s', '时间限制：2 秒'], ['空间限制：256MB', '空间限制：1GB'])
  const wrong = check()
  assert.equal(wrong.code, 0, '题面的问题不应让检查失败')
  assert.match(wrong.out, /\[warn\] 题面表格缺少测试点 5，评测配置中共有 25 个/)
  assert.match(wrong.out, /\[warn\] 题面表格多出测试点 26/)
  assert.match(wrong.out, /\[warn\] 题面表格中测试点 21 出现了多次/)
  assert.match(wrong.out, /时间限制是 2秒，spec\.json 是 1000ms/)
  assert.match(wrong.out, /空间限制是 1GB，spec\.json 是 256MB/)
  for (const cell of ['3, 4, 5', '第 3 至 5 个', '$3, \\dots, 5$', '3-5', '$3 \\sim 5$', '`3`～`5`']) {
    statement(['$3\\sim 5$', cell])
    assert.doesNotMatch(check().out, /题面表格/, cell)
  }
  statement(['$3\\sim 5$', '若干'])
  assert.match(check().out, /编号无法识别，请人工核对：若干/)
  put(join(dir, 'problem.md'), '# 题\n\n从文件 `a.in` 读入，输出到文件 `a.out`。\n')
  const bare = check().out
  assert.match(bare, /没有找到测试点表，请人工核对/)
  assert.match(bare, /题面要求读写文件 a\.in、a\.out，spec\.json 没有写 io/)
  spec({ io: { type: 'file', input: 'b.in', output: 'a.out' } })
  assert.match(check().out, /题面写的输入文件是 a\.in，spec\.json 是 b\.in/)
  statement()
  put(join(dir, 'sample/1.out'), '-1\n')
  assert.match(check().out, /题面的样例输出 1 与 sample\/1\.out 不同/)

  // 配置与数据对不上时检查失败。
  const cases = json(join(DEMO, 'spec.json')).cases
  spec({ cases: cases.slice(1) })
  const extra = check()
  assert.equal(extra.code, 1)
  assert.match(extra.out, /\[error\] data\/ 中有输入没有写进 spec\.json 的 cases：1\.in/)
  spec({ cases: [...cases, { input: '26.in', output: '26.out' }] })
  assert.match(check().out, /\[error\] cases 中的输入在 data\/ 中不存在：26\.in/)
  spec({ cases: cases.map(({ input, output }, index) => ({ input, output, score: index === 0 ? 5 : 4 })) })
  assert.match(check().out, /\[warn\] 各测试点分值之和为 101，不是 100/)

  // 捆绑计分：编号、分值与每组的测试点都要对上。
  const group = (score, from, to, rest = {}) => ({ score, ...rest, cases: cases.slice(from - 1, to) })
  const table = (...rows) => put(join(dir, 'problem.md'), `# 题\n\n| 子任务 | 测试点 | $|a_i|\\le$ | 分值 |\n|:-:|---|---|---|\n${rows.map((row) => `| ${row.join(' | ')} |`).join('\n')}\n`)
  spec({ cases: undefined, subtasks: [group(40, 1, 10), group(60, 11, 25, { if: [1] })] })
  table(['1', '$1\\sim 10$', '$10$', '40'], ['2', '$11\\sim 25$', '$100$', '60'])
  const bundled = check()
  assert.equal(bundled.code, 0, bundled.out)
  assert.doesNotMatch(bundled.out, /题面|分值|子任务/)
  table(['1', '$1\\sim 9$', '$10$', '30'], ['2', '$10\\sim 25$', '$100$', '70'])
  assert.match(check().out, /子任务 1 在题面中是测试点 1~9，在 spec\.json 中是 1~10[^]*子任务 1 在题面中共 30 分，在 spec\.json 中共 40 分/)
  spec({ cases: undefined, subtasks: [group(40, 1, 10, { if: [3] }), group(50, 11, 25)] })
  const broken = check()
  assert.equal(broken.code, 1)
  assert.match(broken.out, /各子任务分值之和为 90/)
  assert.match(broken.out, /\[error\] 子任务 1 依赖的子任务不存在：3/)
})

/** 一道很小的 A+B，全部步骤几秒内做完。 */
function tinyProblem(dir, { spec = {}, std = 'a + b' } = {}) {
  const program = (expression) => `#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << ${expression} << "\\n"; }\n`
  put(join(dir, 'spec.json'), JSON.stringify({ title: 'A+B', time: '1000ms', memory: '256m', cases: [1, 2].map((i) => ({ input: `${i}.in`, output: `${i}.out`, score: 50 })), ...spec }))
  put(join(dir, 'problem.md'), '# A+B\n')
  put(join(dir, 'std/std.cpp'), program(std))
  put(join(dir, 'brute.cpp'), program('b + a'))
  put(join(dir, 'wrong_minus.cpp'), program('a - b'))
  put(join(dir, 'generator/gen.py'), 'import os, sys\nfor i in (1, 2):\n    open(os.path.join(sys.argv[1], "%d.in" % i), "w").write("%d %d\\n" % (i, i + 1))\n')
  put(join(dir, 'generator/gen_small.py'), 'import random, sys\nrandom.seed(int(sys.argv[1]))\nprint(random.randint(1, 99), random.randint(1, 99))\n')
}

test('检查：题库中英文名相同的题目只提醒，不区分大小写，也核对读写的文件名', posix, (t) => {
  const { home, env, run } = sandbox(t)
  for (const dir of ['new/apple', 'old/Apple', 'old/pear', 'old/plum', '.hidden/apple']) tinyProblem(join(home, dir))
  put(join(home, 'old/plum/spec.json'), JSON.stringify({ title: '李', io: { type: 'file', input: 'pear.in', output: 'pear.out' } }))
  const names = (text) => [...text.matchAll(/\[warn\] 英文名 (\S+) 与 (\S+) 相同/g)].map((match) => match.slice(1))
  assert.deepEqual(names(JSON.parse(run('check', 'new/apple', '--json').out).stdout), [['apple', 'old/Apple']])
  assert.deepEqual(names(run('check', 'old/pear').out), [['pear', 'old/plum']])
  const alone = (...args) => names(python('../tools/check_problem.py', args, env).out)
  assert.deepEqual(alone(join(home, 'new/apple')), [], '没有说明题库时只查同级目录')
  assert.deepEqual(alone(join(home, 'new/apple'), '--root', home), [['apple', 'old/Apple']])
})

test('盲审：附件、压缩包、读写文件名与题面都不露出英文题名', (t) => {
  const { home, env, run } = sandbox(t)
  const pack = (name, spec, statement, files = {}) => {
    const dir = join(home, 'lib', name)
    put(join(dir, 'spec.json'), JSON.stringify({ title: '题', ...spec }))
    put(join(dir, 'problem.md'), statement)
    for (const [file, text] of Object.entries(files)) put(join(dir, file), text)
    return dir
  }
  const dir = pack('p01-segment-tree', { io: { type: 'file', input: 'segtree.in', output: 'segtree.out' } }, [
    '# 维护序列（Segment Tree）', '从文件 segtree.in 读取，输出到 segtree.out。维护 segment_tree 时 $segtree_i$ 不变。',
    '下载 [segtree_samples.zip](file://segtree_samples.zip)，![segtree 示意](file://segtree-fig.png)，再看一次 ![](file://segtree-fig.png)。',
    '见选手目录下的 seg/3.in 与 seg/3.out。', '```text', 'segtree 1', '```', ''].join('\n\n'),
  { 'additional_file/segtree-fig.png': 'x', 'sample/segtree1.in': '1' })
  const zip = (code, ...args) => {
    const result = spawnSync('python3', ['-c', `import sys, zipfile\n${code}`, ...args], { encoding: 'utf8', env })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  zip("z = zipfile.ZipFile(sys.argv[1], 'w'); z.writestr('segtree/3.in', 'abc'); z.writestr('segtree/', ''); z.close()", join(dir, 'additional_file/segtree_samples.zip'))
  // 恰好也是普通单词的题名：公式与正文不动，只换文件名，并提醒出题人。
  pack('max', {}, '# 最大\n\n求 $\\max a_i$，记为 max。见 a/b，见选手目录下的 max/3.in。\n')
  pack('broken', {}, '# 坏包\n\n[样例](file://broken.zip)\n', { 'additional_file/broken.zip': '不是压缩包' })

  const folder = join(home, 'packs')
  const { code, out } = run('blind', 'export', join(home, 'lib'), '--out', folder)
  assert.equal(code, 0, out)
  assert.match(out, /broken：压缩包 broken\.zip 不能改名/)
  assert.match(out, /max：题面正文中还有英文题名 max/)
  assert.doesNotMatch(out, /segment-tree：题面正文/)
  const place = (name) => join(folder, new RegExp(`(\\d+/\\d+) +\\| ${name}`).exec(out)[1])
  const read = (name) => readFileSync(join(place(name), 'problem.md'), 'utf8')

  const text = read('p01-segment-tree')
  assert.match(text, /^# 维护序列（problem）\n\n从文件 problem\.in 读取，输出到 problem\.out。维护 problem 时 \$segtree_i\$ 不变。/)
  assert.match(text, /\[attachment-1\.zip\]\(files\/attachment-1\.zip\)，!\[problem 示意\]\(files\/image-2\.png\)，再看一次 !\[\]\(files\/image-2\.png\)/)
  assert.match(text, /目录下的 problem\/3\.in 与 problem\/3\.out/)
  assert.match(text, /```text\n\nsegtree 1/, '样例数据不改')
  const root = place('p01-segment-tree')
  const names = readdirSync(root, { recursive: true }).map(String)
  assert.ok(names.every((name) => !/seg/i.test(name)), names.join())
  assert.match(readFileSync(join(root, 'README.md'), 'utf8'), /文件 problem\.in 与 problem\.out/)
  assert.equal(zip("z = zipfile.ZipFile(sys.argv[1]); print(z.namelist(), z.read('problem/3.in'))", join(root, 'files/attachment-1.zip')).trim(), "['problem/3.in', 'problem/'] b'abc'")
  assert.equal(read('max'), '# 最大\n\n求 $\\max a_i$，记为 max。见 a/b，见选手目录下的 problem/3.in。\n')
})

test('批量盲审：分组导出不泄露题目，陆续收回报告并汇总', (t) => {
  const { home, run } = sandbox(t)
  const library = join(home, 'lib')
  for (const [name, difficulty] of [['easy/apple', 2], ['easy/pear', 3], ['hard/plum', 9]]) {
    put(join(library, name, 'spec.json'), JSON.stringify({ title: 'T', difficulty, tags: ['贪心'] }))
    put(join(library, name, 'problem.md'), `# 题目 ${difficulty}\n`)
  }
  put(join(library, 'hard/empty/spec.json'), '{}')
  const folder = join(home, 'packs')
  assert.match(run('blind', 'export', library, '--out', join(library, 'packs')).err, /不能放在题库中/)

  const first = run('blind', 'export', library, '--out', folder, '--group', '2')
  assert.equal(first.code, 1)
  assert.match(first.out, /没有导出 hard\/empty：[^]*导出 3 题，分为 2 组，1 题没有导出/)
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
  assert.equal(files.length, 7)
  for (const file of files) assert.doesNotMatch(readFileSync(file, 'utf8').replaceAll(folder, ''), /apple|pear|plum|easy|hard|"难度"|lib\//, file)
  assert.equal(readFileSync(join(folder, 'prompts.md'), 'utf8').match(/你是独立的审题者/g).length, 2)

  const place = (name) => join(folder, new RegExp(`(\\d+/\\d+) +\\| ${name}`).exec(first.out)[1])
  const answer = (name, more = {}) => {
    const id = /"id": "(\w+)"/.exec(readFileSync(join(place(name), 'README.md'), 'utf8'))[1]
    return JSON.stringify({ blind: { id, solved: true, summary: '一步', solution: '排序', difficulty: 3, reasons: ['思维：一步'], tags: ['贪心'], mistakes: [{ layer: '思路', idea: '漏情况' }], ...more } })
  }
  put(join(place('hard/plum'), 'report.json'), answer('hard/plum', { findings: [{ level: 'must', where: '输入', issue: '没有下界' }] }))
  put(join(place('easy/pear'), 'report.json'), answer('easy/pear', { difficulty: 11 }))
  const output = join(home, 'blind.json')
  const second = run('blind', 'save', library, '--json', output)
  assert.equal(second.code, 1)
  assert.match(second.out, /新保存 1 题，1 份报告有误[^]*easy\/pear（[^]*1 到 10 的整数[^]*难度相差 2 以上：\n\n- hard\/plum：估计 3，现有 9[^]*题面需要修改：\n\n- hard\/plum，输入：没有下界/)
  assert.deepEqual(json(output).problems.map((problem) => problem.status), ['等待报告', '等待报告', '没有盲审', '已交回'])
  assert.match(readFileSync(join(library, '.aho/blind.md'), 'utf8'), /1 题已交回，2 题等待报告，1 题没有盲审/)

  // 正在等的不重新导出，否则审题者手里的报告就作废了。
  rmSync(join(library, 'hard/empty'), { recursive: true })
  assert.match(run('blind', 'export', library).out, /跳过 2 题，正在等报告[^]*跳过 1 题，已有结果[^]*没有需要导出的题目/)
  rmSync(join(place('easy/pear'), 'report.json'))
  put(join(home, 'mail/a.json'), answer('easy/pear', { solved: false }))
  const third = run('blind', 'save', library, '--from', join(home, 'mail'))
  assert.equal(third.code, 0, third.out)
  assert.match(third.out, /新保存 1 题\n[^]*没有想出满分做法：\n\n- easy\/pear/)
  put(join(library, 'hard/plum/problem.md'), '# 改过\n')
  assert.match(run('blind', 'summary', library).out, /已过期，需要重新导出：\n\n- hard\/plum，之后改动过 problem\.md/)
  const again = run('blind', 'export', library, '--out', join(home, 'again'))
  assert.match(again.out, /\| hard\/plum[^]*导出 1 题，分为 1 组/)
})

test('批量检查：汇总、续跑与中断', posix, async (t) => {
  const { home, env, run } = sandbox(t)
  const library = join(home, 'lib')
  for (const name of ['apple', 'pear', 'plum']) tinyProblem(join(library, 'set', name))
  tinyProblem(join(library, 'old/apple'), { std: 'a + b + (a > 50)' })
  rmSync(join(library, 'set/plum/brute.cpp'))
  // 数据卡不住的错解，验题会自动对拍找反例。
  put(join(library, 'old/apple/wrong_zero.cpp'), readFileSync(join(library, 'set/apple/std/std.cpp'), 'utf8').replace('a + b', '(a > 20 ? 0 : a + b)'))
  const report = join(home, 'report.json')
  const batch = (...args) => {
    const result = run('batch', library, '--jobs', '2', '--rounds', '30', '--json', report, ...args)
    const { problems, ...rest } = json(report)
    return { ...result, ...rest, of: (dir, step) => problems.find((problem) => problem.dir === dir).results[step], problems }
  }
  const all = ['--steps', 'data,validate,verify,stress,check']
  const first = batch(...all)
  assert.equal(first.code, 1, first.out + first.err)
  assert.deepEqual(first.problems.map((problem) => problem.dir), ['old/apple', 'set/apple', 'set/pear', 'set/plum'])
  for (const step of ['data', 'verify', 'stress']) assert.equal(first.of('set/pear', step).status, '通过', first.out)
  assert.ok(first.of('set/pear', 'verify').std.maxMs > 0)
  assert.match(first.out, /得分过高的解法：\n\n- old\/apple，wrong_zero\.cpp：100 分，上限 75 分。找到反例/)
  assert.equal(first.of('set/pear', 'validate').status, '缺少')
  assert.equal(first.of('set/plum', 'stress').message, '没有暴力解法')
  assert.equal(first.of('old/apple', 'stress').status, '未通过')
  assert.match(first.of('old/apple', 'check').warnings.join(), /英文名 apple 与 set\/apple 相同/)
  assert.match(first.out, /没有通过：\n\n- old\/apple，验题未通过：wrong_zero\.cpp[^\n]*\n- old\/apple，对拍未通过：/)
  assert.match(readFileSync(join(library, '.aho/batch.md'), 'utf8'), /\| set\/pear +\| 通过/)
  assert.match(readFileSync(join(library, 'old/apple/.aho/batch-stress.log'), 'utf8'), /\[result\] .*反例/)

  // 通过且没有改动的沿用，没有通过的与改动过的重做。
  put(join(library, 'set/pear/std/std.cpp'), readFileSync(join(library, 'set/pear/brute.cpp'), 'utf8'))
  const second = batch(...all)
  const redone = (result, step) => result.problems.filter((problem) => ['通过', '未通过'].includes(problem.results[step].status) && problem.results[step].reused !== true).map((problem) => problem.dir)
  assert.deepEqual(redone(second, 'data'), ['set/pear'])
  assert.deepEqual(redone(second, 'verify'), ['old/apple', 'set/pear'])
  assert.deepEqual(redone(second, 'stress'), ['old/apple', 'set/pear'])
  assert.deepEqual(redone(batch('--steps', 'verify', '--rerun'), 'verify'), ['old/apple', 'set/apple', 'set/pear', 'set/plum'])

  // --failed 只重跑没有通过的：换了参数或改动过的通过结果都沿用，改动过的不算“全部通过”。
  put(join(library, 'set/pear/std/std.cpp'), `${readFileSync(join(library, 'set/pear/std/std.cpp'), 'utf8')}// 改动\n`)
  const failed = batch('--failed', '--rounds', '40', '--steps', 'verify,stress')
  assert.deepEqual([redone(failed, 'verify'), redone(failed, 'stress')], [['old/apple'], ['old/apple']])
  assert.match(failed.out, /\| set\/pear +\| 通过，之后有改动/)
  assert.match(failed.message, /^共 4 题：1 题全部通过，1 题没有通过，1 题这次通过，但有以前的结果没有通过或已过期，1 题缺少文件/)
  assert.equal(run('batch', library, '--failed', '--rerun').code, 2)
  // 这次没有验题，但以前的验题没有通过：不能说“全部通过”。
  const partial = batch('--steps', 'check')
  assert.equal(partial.code, 0, partial.out)
  assert.match(partial.message, /^共 4 题：[12] 题全部通过，0 题没有通过，[23] 题这次通过，但有以前的结果没有通过或已过期$/)
  assert.match(partial.out, /这次没有做，但以前的结果需要处理：\n\n[^]*- old\/apple：最近一次验题没有通过/)

  // 机器正忙时留下的测试点：不算失败也不算通过，下次只重跑它们。
  const pear = join(library, 'set/pear/.aho/verify.json')
  batch('--steps', 'verify')
  const record = json(pear)
  const std = record.report.solutions[0]
  Object.assign(std, { pending: ['1.in'], settled: false, score: 50, scoreMax: 100 })
  std.cases['1.in'].verdict = 'TLE'
  put(pear, JSON.stringify({ ...record, ok: false, status: 'pending', unfinished: true, message: '要等机器空闲后复测：std/std.cpp' }))
  assert.match(python('../tools/check_problem.py', [join(library, 'set/pear')], env).out, /\[warn\] 最近一次验题还没有完成：要等机器空闲后复测/)
  assert.match(batch('--steps', 'check').out, /- set\/pear：最近一次验题待复测/)
  const resumedVerify = python('verify_solutions.py', [join(library, 'set/pear')], env)
  assert.equal(resumedVerify.code, 0, resumedVerify.out)
  assert.match(resumedVerify.out, /只重跑 1 份解法的 1 个测试点/)
  assert.doesNotMatch(python('verify_solutions.py', [join(library, 'set/pear')], env).out, /复测/)

  // 第一题做完后中断：不留下进程与临时文件，再次运行时沿用做完的。
  const temporary = join(home, 'tmp')
  mkdirSync(temporary)
  const args = ['--steps', 'stress', '--jobs', '1', '--rounds', '150', '--json', report]
  const child = spawn(process.execPath, [CLI, 'batch', library, ...args], { env: { ...env, TMPDIR: temporary } })
  let output = ''
  const closed = new Promise((done) => child.on('close', done))
  child.stdout.on('data', (chunk) => {
    output += chunk
    if (/\[对拍 2\/4\]/.test(output)) child.kill('SIGTERM')
  })
  assert.equal(await closed, 130, output)
  assert.match(output, /\[result\] 已中断，再次运行同一条命令可以继续/)
  assert.equal(json(report).interrupted, true)
  assert.deepEqual(readdirSync(temporary), [])
  const resumed = json(report).problems.filter((problem) => problem.results.stress?.status === '通过').map((problem) => problem.dir)
  // 中断信号到达之前，第二题在很忙的机器上可能也已做完。
  assert.ok(resumed[0] === 'set/apple' && resumed.length < 4, resumed.join(' '))
  const third = run('batch', library, ...args)
  assert.equal(third.code, 1, third.out)
  assert.deepEqual(json(report).problems.filter((problem) => problem.results.stress.reused).map((problem) => problem.dir), resumed)

  assert.equal(run('batch', join(home, 'bin')).code, 1)
  assert.equal(run('batch', library, '--steps', 'nope').code, 2)
})

test('检查：数据的换行、行末空格与含糊的题面约束只提醒', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'apple')
  cpSync(DEMO, dir, { recursive: true })
  const check = () => python('../tools/check_problem.py', [dir], env)
  assert.doesNotMatch(check().out, /换行|行末空格/, '示例题应当合格')
  put(join(dir, 'data/1.in'), '2\r\n5 5\r\n')
  put(join(dir, 'data/2.in'), '2\n5 5 \n')
  put(join(dir, 'data/3.in'), '2\n5 5')
  put(join(dir, 'data/4.out'), '1 \n')
  // 空格与换行恰好分在两次读取中。
  put(join(dir, 'data/5.in'), `${'1'.repeat((1 << 20) - 1)} \n`)
  const bad = check()
  assert.equal(bad.code, 0, bad.out)
  assert.match(bad.out, /\[warn\] data\/ 中有文件使用了 Windows 换行[^\n]*：1\.in\n/)
  assert.match(bad.out, /\[warn\] data\/ 中有文件有行末空格[^\n]*：2\.in、5\.in\n/)
  assert.match(bad.out, /\[warn\] data\/ 中有文件末尾没有换行[^\n]*：3\.in\n/)

  const style = (text) => {
    put(join(dir, 'problem.md'), `# 题\n\n${text}\n`)
    return python('check_statement_style.py', [dir], env)
  }
  for (const text of ['对于 $30\\%$ 的数据，$n\\le 10$。', '对于百分之三十的数据，$n\\le 10$。', '输出一个实数，保留 3 位小数。', '保证数据随机生成。']) {
    const vague = style(text)
    assert.equal(vague.code, 0, vague.out)
    assert.match(vague.out, /WARN 1 处/, text)
  }
  assert.match(style('对于所有测试数据，$n\\le 10$。绝对误差不超过 $10^{-6}$ 即为正确。小明随机选了一个数。').out, /WARN 0 处/)
})

test('检查结果：改动后提示过期，只改标题或原样重写不算', posix, async (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, tiny(home))
  put(join(dir, 'brute.cpp'), readFileSync(join(dir, 'std/std.cpp'), 'utf8'))
  put(join(dir, 'validator.cpp'), '#include "testlib.h"\nint main(int argc, char *argv[]) { registerValidation(argc, argv); while (!inf.eof()) inf.readChar(); inf.readEof(); }\n')
  put(join(dir, 'generator/gen_small.py'), `import sys\nsys.stdout.write(open(${JSON.stringify(join(dir, 'data/1.in'))}).read())\n`)
  const reminders = () => [...python('../tools/check_problem.py', [dir], env).out.matchAll(/\[warn\] (.*(?:过期|没有通过).*)/g)].map((match) => match[1])
  assert.deepEqual(reminders(), [], '没有运行过的检查不提醒')
  for (const [script, ...args] of [['verify_solutions.py'], ['validate_data.py'], ['stress_test.py', '--rounds', '5']]) {
    const { code, out } = python(script, [dir, ...args], env)
    assert.equal(code, 0, out)
  }
  assert.deepEqual(readdirSync(join(dir, '.aho')).sort(), ['.gitignore', 'stress.json', 'validate.json', 'verify.json'])
  assert.deepEqual(reminders(), [])

  const spec = json(join(dir, 'spec.json'))
  put(join(dir, 'spec.json'), JSON.stringify({ ...spec, title: '新标题' }))
  put(join(dir, 'data/1.in'), readFileSync(join(dir, 'data/1.in')))
  assert.deepEqual(reminders(), [])
  put(join(dir, 'spec.json'), JSON.stringify({ ...spec, time: '3s' }))
  assert.deepEqual(reminders().map((text) => text.replace(/结果.*改动过 /, ' ')), ['验题 spec.json，建议重跑', '对拍 spec.json，建议重跑'])
  put(join(dir, 'spec.json'), JSON.stringify(spec))
  put(join(dir, 'data/3.in'), '1\n')
  assert.deepEqual(reminders().map((text) => text.replace(/结果.*改动过 /, ' ')), ['验题 data/3.in，建议重跑', '数据校验 data/3.in，建议重跑'])
  rmSync(join(dir, 'data/3.in'))
  put(join(dir, 'std/std.cpp'), `${readFileSync(join(dir, 'std/std.cpp'), 'utf8')}// 改动\n`)
  assert.equal(reminders().length, 2)

  // 找错解的反例不代表标程的结论；没有通过的结果也会提醒；损坏的记录当作没有。
  const before = readFileSync(join(dir, '.aho/stress.json'), 'utf8')
  python('stress_test.py', [dir, '--source', 'wrong.cpp', '--rounds', '5'], env)
  assert.equal(readFileSync(join(dir, '.aho/stress.json'), 'utf8'), before)
  put(join(dir, 'wrong.cpp'), readFileSync(join(dir, 'std/std.cpp'), 'utf8'))
  assert.equal(python('verify_solutions.py', [dir], env).code, 1)
  assert.match(reminders()[0], /^最近一次验题没有通过：.*wrong\.cpp/)
  put(join(dir, '.aho/verify.json'), '{"format": 1, "snapshot": []}')
  assert.equal(reminders().length, 1)

  // 面板从题目目录读取，因此重启后仍在。
  const { WorkbenchService } = await import(pathToFileURL(join(ROOT, 'lib/api/service.js')).href)
  const service = new WorkbenchService({ rootDir: home, homeDir: join(home, '.algohone'), python: 'python3' })
  python('verify_solutions.py', [dir], env)
  const saved = await service.savedChecks('tiny')
  assert.deepEqual(saved.map((entry) => [entry.kind, entry.ok, entry.changed.length]), [['verify', false, 0], ['validate', true, 0], ['stress', true, 1]])
  assert.equal(saved[0].report.solutions.length, 3)
  await assert.rejects(service.savedChecks('..'))
  put(join(dir, 'problem.md'), '# T\n')
  assert.match((await service.act({ kind: 'check', dir: 'tiny' })).message, /检查通过：tiny，有 \d+ 条提醒/)
})

test('对拍：保存并重跑反例，拒绝不合法的数据，支持文件读写与 checker', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'sum')
  const saved = () => (existsSync(join(dir, 'stress')) ? readdirSync(join(dir, 'stress')).filter((name) => !name.startsWith('.')).sort() : [])
  const stress = (...args) => python('stress_test.py', [dir, '--rounds', '200', ...args], env)
  const program = (body) => `#include <cstdio>\nint main() { freopen("s.in", "r", stdin); freopen("s.out", "w", stdout); int a, b; scanf("%d%d", &a, &b); ${body} }\n`
  put(join(dir, 'spec.json'), JSON.stringify({ io: { type: 'file', input: 's.in', output: 's.out' } }))
  put(join(dir, 'std/std.cpp'), program('printf("%d\\n", a + b);'))
  put(join(dir, 'brute.cpp'), program('printf("%d \\n\\n", b + a);'))
  put(join(dir, 'generator/gen_small.py'), 'import random, sys\nr = random.Random(int(sys.argv[1]))\nprint(r.randint(1, 9), r.randint(1, 9))\n')
  const missing = stress()
  assert.equal(missing.code, 0, missing.out)
  assert.match(missing.out, /\[note\] 没有校验程序/)
  assert.deepEqual(saved(), [])

  put(join(dir, 'std/std.cpp'), program('printf("%d\\n", a == b ? 0 : a + b);'))
  const wrong = stress()
  assert.equal(wrong.code, 1, wrong.out)
  assert.equal(saved().length, 3)
  const [answer, input] = saved().map((name) => readFileSync(join(dir, 'stress', name), 'utf8'))
  const [a, b] = input.trim().split(' ').map(Number)
  assert.ok(a === b && Number(answer) === a + b)
  const again = stress()
  assert.equal(again.code, 1)
  assert.match(again.out, /\[replay\] .*1 组有分歧/)
  assert.equal(saved().length, 3, '重跑不应再保存一份')
  // git 忽略自动找到的反例，不影响手工数据；不改动用户自己的 .gitignore。
  put(join(dir, 'stress/hand.in'), '1 2\n')
  put(join(dir, 'stress/case-1.in'), '1 2\n')
  rmSync(join(dir, 'stress/.gitignore'))
  stress()
  spawnSync('git', ['init', '-q', dir])
  const visible = () => spawnSync('git', ['-C', dir, 'ls-files', '-o', '--exclude-standard', 'stress'], { encoding: 'utf8' }).stdout.trim().split('\n').sort()
  assert.deepEqual(visible(), ['stress/case-1.in', 'stress/hand.in'])
  put(join(dir, 'stress/.gitignore'), '# 自己写的\n')
  stress()
  assert.equal(readFileSync(join(dir, 'stress/.gitignore'), 'utf8'), '# 自己写的\n')
  for (const name of ['.gitignore', 'hand.in', 'case-1.in']) rmSync(join(dir, 'stress', name))

  put(join(dir, 'std/std.cpp'), program('if (a == b) for (;;); printf("%d\\n", a + b);'))
  assert.match(stress().out, /TLE/)
  put(join(dir, 'std/std.cpp'), program('printf("%d\\n", a + b);'))
  assert.equal(stress().code, 0, '修好后已保存的反例应通过')

  const validator = (top) => `#include "testlib.h"\nint main(int argc, char *argv[]) { registerValidation(argc, argv); inf.readInt(1, ${top}, "a"); inf.readSpace(); inf.readInt(1, ${top}, "b"); inf.readEoln(); inf.readEof(); }\n`
  put(join(dir, 'validator.cpp'), validator(5))
  const illegal = stress()
  assert.equal(illegal.code, 1)
  assert.match(illegal.out, /\[error\] 生成器在种子 \d+ 给出不合法的数据/)
  assert.ok(!illegal.out.includes('[result]'))

  put(join(dir, 'validator.cpp'), validator(9))
  // 时限放宽：机器繁忙时，占满内存的程序可能先超时，看不出内存上限是否有效。
  put(join(dir, 'spec.json'), JSON.stringify({ time: '10s', io: { type: 'file', input: 's.in', output: 's.out' }, judge: { spj: true, checker: 'chk.cpp' } }))
  put(join(dir, 'data/chk.cpp'), '#include "testlib.h"\nint main(int argc, char *argv[]) { registerTestlibCmd(argc, argv); if (abs(ouf.readInt() - ans.readInt()) > 1) quitf(_wa, "far"); quitf(_ok, "ok"); }\n')
  put(join(dir, 'std/std.cpp'), program('printf("%d\\n", a + b + 1);'))
  const near = stress()
  assert.equal(near.code, 0, near.out)
  // 核心很多时也能运行；失控的程序由内存上限终止。
  const many = spawnSync('python3', ['-c', `import os, sys\nsys.path.insert(0, ${JSON.stringify(join(ROOT, 'skills/algohone/generator'))})\nos.cpu_count = lambda: 64\nimport stress_test\nstress_test.main()`, dir, '--rounds', '300'], { encoding: 'utf8', env })
  assert.equal(many.status, 0, many.stdout + many.stderr)
  put(join(dir, 'std/std.cpp'), program('for (;;) { volatile char *p = new char[1 << 26]; for (int i = 0; i < 1 << 26; i += 4096) p[i] = 1; }'))
  assert.match(stress('--rounds', '1').out, /RE \(/)
  put(join(dir, 'std/std.cpp'), program('printf("%d\\n", a + b + 1);'))
  rmSync(join(dir, 'stress'), { recursive: true })
  // 按文件名排在前面的暴力写明会答错时，换用下一份。
  put(join(dir, 'brute.cpp'), program('puts("99");'))
  put(join(dir, 'brute_full.cpp'), program('printf("%d\\n", a + b);'))
  put(join(dir, 'spec.json'), JSON.stringify({ io: { type: 'file', input: 's.in', output: 's.out' }, judge: { spj: true, checker: 'chk.cpp' }, solutions: [{ source: 'brute.cpp', expect: ['AC', 'WA'] }] }))
  const partial = stress()
  assert.ok(partial.code === 0 && partial.out.includes('brute_full'), partial.out)
  put(join(dir, 'spec.json'), JSON.stringify({ judge: { type: 'interactive', interactor: 'x.cpp' } }))
  assert.match(stress().out, /不支持交互题/)
})

test('重造数据：成功才替换并备份，手工数据、旧写法与各种题型', posix, (t) => {
  const { home, env } = sandbox(t)
  const dir = join(home, 'sum')
  const file = (name) => join(dir, name)
  const read = (name) => readFileSync(file(name), 'utf8')
  const make = (...args) => python('make_data.py', [dir, ...args], env)
  const fails = (pattern, ...args) => {
    const names = readdirSync(file('data')).sort()
    const before = names.map((name) => read(`data/${name}`))
    const result = make(...args)
    assert.equal(result.code, 1, result.out)
    assert.match(result.out, pattern)
    assert.ok(!result.out.includes('[result]'))
    assert.deepEqual(readdirSync(file('data')).sort(), names, '失败时不应改动 data/')
    assert.deepEqual(names.map((name) => read(`data/${name}`)), before)
  }
  const spec = (value) => put(file('spec.json'), JSON.stringify(value))
  const sum = (extra) => `#include <cstdio>\nint main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b${extra}); }\n`
  // 不理会参数、写到脚本旁边 data/ 的旧生成器。
  const legacy = (values) => `import os\nout = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')\nfor i, v in enumerate(${JSON.stringify(values)}, 1):\n    open(os.path.join(out, '%d.in' % i), 'w').write(v + '\\n')\n`

  spec({ cases: [{ input: '1.in', output: '1.out' }, { input: '2.in', output: '2.out' }] })
  put(file('std/std.cpp'), sum(''))
  put(file('data/1.in'), '1 1\n')
  put(file('data/1.out'), '2\n')
  put(file('data/2.in'), '5 5\n')
  put(file('data/2.out'), '10\n')
  fails(/没有找到生成器.*generator\/gen\.py/)
  put(file('std/std.cpp'), sum(' + 1'))
  assert.match(make('--dry-run', '--answers').out, /预演.*变化 2 组/)
  assert.equal(read('data/1.out'), '2\n')
  assert.match(make('--answers').out, /变化 2 组/)
  assert.equal(read('data/1.out'), '3\n')
  rmSync(file('data-backup'), { recursive: true })
  put(file('std/std.cpp'), sum(''))
  put(file('data/1.out'), '2\n')
  put(file('data/2.out'), '10\n')

  put(file('generator/gen_sum.py'), legacy(['1 1', '2 3']))
  put(file('generator/gen_small.py'), 'raise SystemExit(1)\n')
  const first = make()
  assert.equal(first.code, 0, first.out)
  assert.match(first.out, /变化 1 组，不变 1 组/)
  assert.equal(read('data/2.in') + read('data/2.out'), '2 3\n5\n')
  const [, stamp] = readdirSync(file('data-backup')).sort()
  assert.deepEqual(readdirSync(file(`data-backup/${stamp}`)).sort(), ['2.in', '2.out'], '只备份有变化的文件')
  assert.equal(read(`data-backup/${stamp}/2.in`), '5 5\n')
  assert.match(make().out, /变化 0 组，不变 2 组/)
  assert.deepEqual(readdirSync(file('data-backup')), ['.gitignore', stamp])
  assert.equal(read('data-backup/.gitignore'), '*\n')

  put(file('data/3.in'), '7 7\n')
  put(file('data/3.out'), '14\n')
  fails(/没有给出的输入: 3\.in/)
  put(file('generator/manual/3.in'), '7 7\n')
  const manual = make()
  assert.equal(manual.code, 0, manual.out)
  assert.match(manual.out, /\[warn\] spec\.json 没有引用: 3\.in/)
  put(file('generator/manual/2.in'), '7 7\n')
  fails(/2\.in 同时来自/)
  rmSync(file('generator/manual/2.in'))

  put(file('generator/gen_sum.py'), legacy(['9 9']))
  fails(/没有生成: 2\.in/)
  put(file('generator/gen_sum.py'), "import os, sys\nfor i in (1, 2):\n    open(os.path.join(sys.argv[1], '%d.in' % i), 'w').write('%d 1\\n' % (int.from_bytes(os.urandom(3), 'big')))\n")
  fails(/结果不同.*固定随机种子/)
  put(file('generator/gen_sum.py'), legacy(['4 4', '99 1']))
  put(file('validator.cpp'), '#include "testlib.h"\nint main(int argc, char *argv[]) { registerValidation(argc, argv); inf.readInt(1, 9, "a"); inf.readSpace(); inf.readInt(1, 9, "b"); inf.readEoln(); inf.readEof(); }\n')
  fails(/1 个输入不合法\n {2}2\.in/)
  put(file('generator/gen_sum.py'), legacy(['4 4', '9 1']))
  put(file('std/std.cpp'), 'int main() { return 3; }\n')
  fails(/标程.*3 个测试点上出错\n.*退出码 3/)
  put(file('generator/gen_more.py'), '')
  fails(/多个生成器/)

  // 逐点命令：testlib 生成器写到标准输出；文件读写题；.ans 答案。
  put(file('std/std.cpp'), '#include <cstdio>\nint main() { freopen("s.in", "r", stdin); freopen("s.out", "w", stdout); int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a * b); }\n')
  put(file('generator/gen_one.cpp'), '#include "testlib.h"\nint main(int argc, char *argv[]) { registerGen(argc, argv, 1); println(atoi(argv[1]), rnd.next(1, 9)); }\n')
  const mixed = [{ run: 'generator/gen_sum.py' }, { run: 'generator/gen_one.cpp 8 7', input: '4.in' }]
  spec({ io: { type: 'file', input: 's.in', output: 's.out' }, generator: mixed, cases: [{ input: '4.in', output: '4.ans' }] })
  const single = make()
  assert.equal(single.code, 0, single.out)
  const [a, b] = read('data/4.in').trim().split(' ').map(Number)
  assert.ok(a === 8 && Number(read('data/4.ans')) === a * b)
  assert.equal(read('data/2.out'), '9\n')
  spec({ generator: [...mixed, { run: 'generator/gen_one.cpp 1', input: '4.in' }] })
  fails(/4\.in 由两条命令生成/)
  spec({ generator: '../x.py' })
  fails(/不在题目目录内/)

  // 交互题的答案由生成器给出。
  rmSync(file('data'), { recursive: true })
  rmSync(file('generator/manual'), { recursive: true })
  put(file('data/interactor.cpp'), '')
  spec({ judge: { type: 'interactive', interactor: 'interactor.cpp' }, generator: 'generator/gen_sum.py' })
  fails(/交互题.*写出 1\.out/)
  put(file('generator/gen_sum.py'), `${legacy(['4 4', '9 1'])}    open(os.path.join(out, '%d.out' % i), 'w').write('ok\\n')\n`)
  assert.equal(make().code, 0)
  assert.equal(read('data/2.out'), 'ok\n')
})

test('整场构建按顺序输出各题结果，任何一题失败都会报错', posix, (t) => {
  const { home, env } = sandbox(t)
  const dirs = ['a', 'b', 'c'].map((name) => join(home, name))
  for (const dir of dirs) cpSync(DEMO, dir, { recursive: true })
  const build = () => spawnSync('python3', [
    join(ROOT, 'skills/algohone/generator/build_contest.py'), '--contest', 'T', '--problems', ...dirs,
    '--out', join(home, 'out'), '--skip-pdf', '--skip-lemon',
  ], { encoding: 'utf8', env })
  const ok = build()
  assert.equal(ok.status, 0, ok.stdout + ok.stderr)
  const order = [...ok.stdout.matchAll(/^>>> .*(?:build_package|build_hoj_package)\.py \S+[\\/](\w) /gm)].map((match) => match[1])
  assert.deepEqual(order, ['a', 'a', 'b', 'b', 'c', 'c'])
  for (const name of ['a', 'b', 'c']) for (const suffix of ['', '-hoj']) assert.ok(existsSync(join(home, 'out', `T-${name}${suffix}.zip`)))
  rmSync(join(dirs[1], 'data/1.out'))
  const failed = build()
  assert.notEqual(failed.status, 0)
  assert.match(failed.stdout + failed.stderr, /build_package\.py 失败/)
  assert.doesNotMatch(failed.stdout, /比赛构建完成/)
})
