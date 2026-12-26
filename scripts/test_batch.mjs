/**
 * 面板批量操作的测试：真实运行批量检查、打包、整场构建与盲审导出。发布到 OJ 的部分在 test_publish.mjs。
 *
 * 用法：node --test scripts/test_batch.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { WorkbenchService } from '../lib/api/service.js'

// 其他检查可能同时运行，不让机器正忙影响验题的结论。
process.env.AHO_IGNORE_BUSY = '1'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEMO = join(ROOT, 'skills', 'algohone', 'examples', 'demo')
const PYTHON = process.env.AHO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')

function workbench(t, names) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'aho-batch-test-')))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const root = join(home, 'ws')
  for (const name of names) cpSync(DEMO, join(root, name), { recursive: true })
  const service = new WorkbenchService({ rootDir: root, homeDir: join(home, 'data'), python: PYTHON })
  const wait = async (until = () => !service.batch.running) => {
    while (!until()) await new Promise((done) => setTimeout(done, 20))
    return service.batch.job
  }
  return {
    home, root, service, wait,
    spec: (name) => readFileSync(join(root, name, 'spec.json'), 'utf8'),
    batch: async (action) => { assert.equal((await service.act(action)).ok, true); return wait() },
  }
}

const statuses = (job) => Object.fromEntries(job.items.map((item) => [item.name, item.status]))

test('批量检查：各题结果、沿用通过的、只算选中的题', async (t) => {
  const { root, service, batch, wait } = workbench(t, ['set/apple', 'pear', 'plum'])
  writeFileSync(join(root, 'pear/data/3.in'), 'x\n')
  const action = { kind: 'batch-check', dirs: ['set/apple', join(root, 'pear')], steps: ['check', 'validate'] }
  const started = await service.act(action)
  assert.deepEqual([started.batch.status, started.batch.total, started.batch.steps], ['running', 4, ['validate', 'check']])
  await assert.rejects(service.act(action), /还没有完成|请等待完成/)
  await assert.rejects(service.act({ kind: 'verify', dir: 'plum' }), /同时运行会影响计时/)
  const first = await wait()
  assert.equal(first.status, 'done', first.message)
  assert.equal(first.done, 4)
  assert.deepEqual(statuses(first), { 'set/apple': 'ok', pear: 'failed' })
  assert.match(first.items[1].message, /校验数据未通过：/)
  assert.match((await batch(action)).items[0].message, /校验数据通过（没有改动，沿用上次结果）/)
  assert.doesNotMatch((await batch({ ...action, rerun: true })).items[0].message, /沿用/)
  await assert.rejects(service.act({ ...action, steps: ['nope'] }), /请选择要做的检查/)
  await assert.rejects(service.act({ ...action, dirs: [] }), /请选择题目/)
  await assert.rejects(service.act({ ...action, dirs: ['../..'] }), /不在工作台根目录内/)
})

test('批量检查：中途停止后保留做完的，可以再开始', async (t) => {
  const { root, service, wait, batch } = workbench(t, ['a', 'b', 'c'])
  // 去掉要等超时的解法与大部分测试点，这里只关心停止与续跑。
  for (const name of ['a', 'b', 'c']) {
    for (const file of ['brute.cpp', 'wrong_int.cpp', 'wrong_scan.cpp']) rmSync(join(root, name, file))
    const file = join(root, name, 'spec.json')
    const spec = JSON.parse(readFileSync(file, 'utf8'))
    writeFileSync(file, JSON.stringify({ ...spec, solutions: [], cases: spec.cases.slice(0, 3) }))
  }
  await service.act({ kind: 'batch-check', dirs: ['a', 'b', 'c'], steps: ['verify'] })
  await wait(() => service.batch.job.done === 1)
  assert.deepEqual(statuses(service.batch.job).a, 'ok')
  await service.act({ kind: 'batch-stop' })
  const stopped = await wait()
  assert.equal(stopped.status, 'stopped')
  assert.deepEqual(statuses(stopped), { a: 'ok', b: 'skipped', c: 'skipped' })
  assert.match(stopped.items[1].message, /没有做完/)
  const again = await batch({ kind: 'batch-check', dirs: ['a', 'b'], steps: ['verify'] })
  assert.deepEqual(statuses(again), { a: 'ok', b: 'ok' })
  assert.match(again.items[0].message, /沿用上次结果/)
})

test('批量导出：一道失败不影响其余，停止时做完当前这道', async (t) => {
  const { root, batch, service, wait } = workbench(t, ['a', 'b', 'c'])
  rmSync(join(root, 'b/data/3.in'))
  const job = await batch({ kind: 'batch-build', dirs: ['a', 'b', 'c'], target: 'hydro' })
  assert.deepEqual(statuses(job), { a: 'ok', b: 'failed', c: 'ok' })
  assert.ok(existsSync(join(root, 'c.zip')))
  await assert.rejects(service.act({ kind: 'batch-build', dirs: ['a'], target: 'nope' }), /未知的构建目标/)
  await service.act({ kind: 'batch-build', dirs: ['a', 'c'], target: 'hoj' })
  await service.act({ kind: 'batch-stop' })
  assert.deepEqual(statuses(await wait()), { a: 'ok', c: 'skipped' })

  await service.act({ kind: 'contest-save', contest: { id: 'x', title: '春季赛', problems: ['a', 'c'] } })
  await service.act({ kind: 'contest-save', contest: { id: 'y', title: '空', problems: [] } })
  const built = await batch({ kind: 'batch-contest-build', ids: ['x', 'y'] })
  assert.deepEqual(statuses(built), { x: 'ok', y: 'failed' })

  const blind = await service.act({ kind: 'blind-export', dirs: ['a', 'c'] })
  assert.equal(blind.ok, true, blind.message)
  assert.match(blind.message, /导出 2 题/)
})

test('批量改难度与知识点：先预览，只改选中的，保留原来的格式', async (t) => {
  const { service, spec, root } = workbench(t, ['a', 'b', 'c'])
  writeFileSync(join(root, 'b/spec.json'), '{\n    "title": "乙",\n    "tags": ["堆", "DP"],\n    "cases": []\n}\n')
  const before = spec('a')
  const change = { kind: 'problems-edit', dirs: ['a', 'b'], difficulty: 6, add: ['贪心', ' 二分 '], remove: ['堆'] }
  const preview = await service.act(change)
  assert.equal(preview.message, '会改 2 道题')
  assert.equal(spec('a'), before)
  const done = await service.act({ ...change, dryRun: false })
  assert.deepEqual(done.edits, preview.edits)
  const edited = JSON.parse(spec('a'))
  assert.equal(edited.difficulty, 6)
  assert.deepEqual(edited.tags, done.edits[0].after.tags)
  assert.ok(edited.tags.includes('贪心') && !edited.tags.includes('堆') && edited.tags.length === 2, String(edited.tags))
  assert.deepEqual({ ...JSON.parse(before), difficulty: 6, tags: edited.tags }, edited)
  // 除了改动的两行，其余原样保留。
  assert.ok(spec('a').includes('"answer": { "max": "10^5 * 10^9 * 17" }'))
  assert.match(spec('b'), /^\{\n    "title": "乙",\n    "tags": \[.*\],\n    "cases": \[\],\n    "difficulty": 6\n\}\n$/)
  assert.equal(spec('c'), before)
  assert.equal((await service.act({ ...change, dryRun: false })).message, '改了 0 道题')
  await assert.rejects(service.act({ kind: 'problems-edit', dirs: ['a'] }), /请填写/)
  await assert.rejects(service.act({ kind: 'problems-edit', dirs: ['a'], add: ['堆'], remove: ['堆'] }), /不能既添加又去掉/)
  await assert.rejects(service.act({ kind: 'problems-edit', dirs: ['a'], difficulty: 11 }), /难度应为/)
  assert.deepEqual(readdirSync(join(root, 'a')).filter((name) => name.endsWith('.tmp')), [])
})

test('批量停用知识点，记住批量操作与知识点大类的显示位置', async (t) => {
  const { service, home } = workbench(t, ['a'])
  const { id } = await service.act({ kind: 'preset-copy', id: (await service.state()).presets.current, name: '试用' })
  const ids = (await service.preset(id)).topics.slice(0, 3).map((topic) => topic.id)
  const set = (included) => service.act({ kind: 'topics-include', preset: id, topics: ids, included })
  assert.match((await set(false)).message, /已停用 3 个知识点/)
  assert.deepEqual((await service.preset(id)).topics.filter((topic) => !topic.included).map((topic) => topic.id), ids)
  assert.match((await set(true)).message, /已启用 3 个/)
  assert.match((await set(true)).message, /没有需要改的/)

  assert.equal((await service.state()).batchView, 'bar')
  assert.equal((await service.act({ kind: 'batch-view', view: 'page' })).state.batchView, 'page')
  assert.equal((await service.state()).batchJobs, null)
  const chosen = (await service.act({ kind: 'batch-jobs', jobs: 3 })).state
  assert.deepEqual([chosen.batchJobs, chosen.batchView, chosen.topicView], [3, 'page', 'side'])
  const moved = (await service.act({ kind: 'knowledge-view', view: 'top' })).state
  assert.deepEqual([moved.batchJobs, moved.batchView, moved.topicView], [3, 'page', 'top'])
  await assert.rejects(service.act({ kind: 'knowledge-view', view: 'x' }), /view 无效/)
  await assert.rejects(service.act({ kind: 'batch-jobs', jobs: 0 }), /1 到 256/)
  assert.equal((await service.act({ kind: 'batch-jobs', jobs: null })).state.batchJobs, null)
  mkdirSync(join(home, 'data'), { recursive: true })
  writeFileSync(join(home, 'data/panel.json'), '坏')
  const reset = await service.state()
  assert.deepEqual([reset.batchView, reset.topicView], ['bar', 'side'])
  await assert.rejects(service.act({ kind: 'batch-view', view: 'x' }), /view 无效/)
})
