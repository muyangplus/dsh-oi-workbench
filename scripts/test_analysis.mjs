/**
 * 赛后分析测试：真实运行分析与读取脚本，对端是按 Hydro、HOJ 源码行为编写的模拟服务。
 *
 * 用法：node --test scripts/test_analysis.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { levelRows, pickGroupFor, studentRows, topicRows } from '../lib/api/multi.js'
import { parseCsv } from '../lib/api/scores.js'
import { ProcessCredentials } from '../lib/api/credentials.js'
import { WorkbenchService } from '../lib/api/service.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SKILL = join(ROOT, 'skills', 'algohone')
const PYTHON = process.env.AHO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const SECRET = 'S3cret-密码'
const TID = '65f0c0ffee65f0c0ffee65f0'

const cases = (...names) => names.map((name) => ({ input: `${name}.in`, output: `${name}.out` }))

/** 工作台，含一道逐点计分题与一道捆绑计分题，组成比赛 spring。 */
async function workbench(t) {
  const home = mkdtempSync(join(tmpdir(), 'aho-analysis-test-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const problem = (name, spec) => {
    mkdirSync(join(home, 'ws', name), { recursive: true })
    writeFileSync(join(home, 'ws', name, 'spec.json'), JSON.stringify(spec))
  }
  problem('pear', { title: '摘梨', pid: 'T1', cases: cases('1', '2', '10') })
  problem('fig', { title: '无花果', pid: 'T2', subtasks: [{ score: 40, cases: cases('a1', 'a2') }, { score: 60, cases: cases('b1') }] })
  const service = new WorkbenchService({
    rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON, host: 'standalone', credentials: new ProcessCredentials({}),
  })
  await service.act({ kind: 'contest-save', contest: { id: 'spring', title: '春季赛', problems: ['pear', 'fig'] } })
  const connect = async (kind, base) => {
    await service.act({ kind: 'oj-save', profile: { id: 'oj', kind, name: '测试站', base, user: 'root', credentialEnv: `${kind.toUpperCase()}_PASSWORD` } })
    await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  }
  const table = (text, name = '成绩.csv') => service.act({ kind: 'contest-analyze', id: 'spring', table: { name, data: Buffer.from(text).toString('base64') } })
  const report = async () => (await service.analysis('spring')).last.report
  return { home, service, connect, table, report }
}

async function serve(t, handler) {
  const requests = []
  const server = createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk)).on('end', () => {
      requests.push(req.url)
      const reply = (value, status = 200, headers = {}) => {
        res.writeHead(status, { 'content-type': 'application/json', ...headers })
        res.end(JSON.stringify(value))
      }
      handler(req, reply, Buffer.concat(chunks).toString())
    })
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  return { base: `http://127.0.0.1:${server.address().port}`, requests }
}

test('成绩表：平均分、分布、缺席与逐点结果', async (t) => {
  const { home, service, table, report } = await workbench(t)
  const result = await table([
    '名次,用户名,总分,T1,T2,T1#1,T1#2,T1#3', '1,甲,190,100,90,1,1,1', '2,乙,60,60,0,AC,1,0', '3,丙,30,30,,1,0,0', '4,丁,0,,,,,'].join('\r\n'))
  assert.equal(result.ok, true, result.command?.stderr)
  const { contestants, absent, total, problems } = await report()
  assert.deepEqual([contestants, absent, total.full, total.mean, total.median], [3, 1, 200, 93.33, 60])
  const [pear, fig] = problems
  assert.deepEqual([pear.title, pear.mean, pear.median, pear.max, pear.stdev, pear.submitted], ['摘梨', 63.33, 60, 100, 28.67, 3])
  assert.deepEqual(pear.histogram, [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1])
  assert.deepEqual(pear.cases.map(({ name, passed, ran }) => [name, passed, ran]), [['1', 3, 3], ['2', 2, 3], ['10', 1, 3]])
  assert.deepEqual([fig.mean, fig.submitted, fig.histogram[0], fig.cases], [30, 2, 2, []])
  assert.deepEqual(pear.findings, [], '人数太少时不下结论')
  assert.match((await report()).warnings.join(), /只有 3 人/)

  // 结果重启后仍在，不含选手；临时文件已删除
  const [saved] = readdirSync(join(home, 'data/analysis'))
  assert.doesNotMatch(readFileSync(join(home, 'data/analysis', saved), 'utf8'), /甲|乙|丙/)
  const again = new WorkbenchService({ rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON })
  assert.equal((await again.analysis('spring')).last.source, '成绩.csv')
  assert.equal(await again.analysis('other'), null)
  assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.startsWith('aho-analysis-') && !name.startsWith('aho-analysis-test-')), [])

  // 失败的分析保留上一次的结果
  const failed = await table('用户名,T1,T2\n甲,abc,1')
  assert.deepEqual([failed.ok, failed.message], [false, '第 2 行 T1 的内容「abc」不是得分'])
  const job = await service.analysis('spring')
  assert.deepEqual([job.status, job.last.report.contestants], ['failed', 3])
  await service.act({ kind: 'contest-delete', id: 'spring' })
  assert.equal(existsSync(join(home, 'data/analysis', saved)), false)
})

test('成绩表：各 OJ 导出的格式与无法使用的内容', async (t) => {
  const { service, table, report } = await workbench(t)
  const good = async (text, expected) => {
    const result = await table(text)
    assert.equal(result.ok, true, `${result.message}\n${text}`)
    assert.deepEqual((await report()).problems.map(({ label, mean, count }) => [label, mean, count]), expected)
  }
  // Hydro：序号加标题，「-」表示没有提交
  await good('\ufeff#,用户,电子邮件,学校,名称,学号,总分数,#1 摘梨,#2 无花果\n1,甲,a@b.c,一中,甲,7,140,100,40\n2,乙,,,,,50,50,-\n', [['#1 摘梨', 75, 2], ['#2 无花果', 20, 2]])
  assert.deepEqual((await report()).problems.map(({ title }) => title), ['摘梨', '无花果'])
  // SyncOJ：「待评测」不当作 0 分；列的顺序与计划不同时按名称对应
  await good('选手编号,姓名,总分,无花果(fig),摘梨(pear)\nS1,甲,100,待评测,100\nS2,乙,40,40,\n', [['无花果(fig)', 40, 1], ['摘梨(pear)', 50, 2]])
  assert.match((await report()).warnings.join(), /无花果\(fig\) 有 1 人没有成绩/)
  assert.doesNotMatch((await report()).warnings.join(), /对不上/)
  await good('Rank\tUsername\tTotal Score\tA\tB\n1\tx\t100\t100\t0', [['A', 100, 1], ['B', 0, 1]])
  assert.match((await report()).warnings.join(), /对不上/)

  const bad = async (text, message, name) => {
    const result = await table(text, name)
    assert.equal(result.ok, false, text)
    assert.match(result.message, message)
  }
  await bad('用户名,A,B,C\n甲,1,2,3', /成绩中有 3 道题，比赛计划中有 2 道题/)
  await bad('用户名,A,B\n甲,1,2,3', /第 2 行有 4 列，列名有 3 列/)
  await bad('Rank,Username,AC,Total Submission,Total Penalty Time,A,B\n1,x,2,2,30,+(1),+(1)', /ACM/)
  await bad('用户名,A,B\n甲,200,2', /超过满分 100/)
  await bad('用户名,A,B,A#1\n甲,20,2,7', /A#1 的内容「7」无法识别/)
  await bad('用户名,A,B,C#1\n甲,20,2,1', /没有「C」的得分列/)
  await bad('用户名,A,B\n甲,,', /没有人提交/)
  await bad('不是表格', /无法读取这个 xlsx/, 'x.xlsx')
  await assert.rejects(table('x', 'x.xls'), /另存为/)
  await assert.rejects(service.act({ kind: 'contest-analyze', id: 'spring' }), /缺少字段/)
})

test('xlsx：共享字符串、内嵌字符串与空单元格', async (t) => {
  const { home, service, report } = await workbench(t)
  const file = join(home, 'rank.xlsx')
  const code = `
import sys, zipfile
main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
with zipfile.ZipFile(sys.argv[1], "w") as z:
    z.writestr("xl/workbook.xml", f'<workbook {main} xmlns:r="{rel}"><sheets><sheet name="rank" sheetId="1" r:id="rId3"/></sheets></workbook>')
    z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Target="worksheets/sheet1.xml"/></Relationships>')
    z.writestr("xl/sharedStrings.xml", f'<sst {main}><si><t>Username</t></si><si><r><t>Total </t></r><r><t>Score</t></r></si></sst>')
    z.writestr("xl/worksheets/sheet1.xml", f'''<worksheet {main}><sheetData>
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>A</t></is></c><c r="D1" t="inlineStr"><is><t>B</t></is></c></row>
<row r="2"><c r="A2" t="inlineStr"><is><t>x</t></is></c><c r="B2"><v>140</v></c><c r="C2"><v>100</v></c><c r="D2"><v>40</v></c></row>
<row r="3"><c r="A3" t="inlineStr"><is><t>y</t></is></c><c r="D3"><v>20</v></c></row></sheetData></worksheet>''')
`
  assert.equal(spawnSync(PYTHON, ['-c', code, file], { encoding: 'utf8' }).stderr, '')
  const result = await service.act({ kind: 'contest-analyze', id: 'spring', table: { name: 'rank.xlsx', data: readFileSync(file).toString('base64') } })
  assert.equal(result.ok, true, result.message)
  assert.deepEqual((await report()).problems.map(({ mean, submitted }) => [mean, submitted]), [[50, 1], [30, 2]])
})

test('人数足够时指出偏难与没有区分度的地方', async (t) => {
  const { home } = await workbench(t)
  // 20 人：T1 人人满分；T2 两个子任务都只有前 3 人通过
  const contestants = Array.from({ length: 20 }, (_, i) => ({
    scores: [100, i < 3 ? 100 : 0], cases: [{ 1: 1, 2: 1, 3: 1 }, i < 3 ? { 1: 1, 2: 1, 3: 1 } : { 1: 0, 2: -1, 3: 0 }],
  }))
  const ids = [{ id: '1' }, { id: '2' }, { id: '3' }]
  const file = join(home, 'results.json')
  writeFileSync(file, JSON.stringify({ problems: [{ label: 'A', full: 100, cases: ids }, { label: 'B', full: 100, cases: ids }], contestants }))
  const run = spawnSync(PYTHON, [join(SKILL, 'generator/analyze_contest.py'), file, '--problems', join(home, 'ws/pear'), join(home, 'ws/fig'), '--json', join(home, 'r.json')],
    { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  assert.equal(run.status, 0, run.stderr)
  const [pear, fig] = JSON.parse(readFileSync(join(home, 'r.json'), 'utf8')).problems
  assert.deepEqual(pear.findings, ['偏易：平均得到满分的 100%', '没有区分度：所有人得分相同', '没有区分度，全部通过：测试点 1、2、10'])
  assert.deepEqual(fig.findings, ['偏难：平均只得到满分的 15%', '子任务 1 与子任务 2 的通过者完全相同，没有拉开差距'])
  assert.deepEqual(fig.groups.map(({ passed, ran, score }) => [passed, ran, score]), [[3, 20, 40], [3, 20, 60]])
  // 没有运行的测试点不算没有通过
  assert.deepEqual(fig.cases.map(({ name, passed, ran }) => [name, passed, ran]), [['a1', 3, 20], ['a2', 3, 3], ['b1', 3, 20]])
})

test('Hydro：读取计入成绩的提交与逐点结果', async (t) => {
  const { service, connect, report } = await workbench(t)
  const record = (score, status, testCases) => ({ rdoc: { score, status, testCases, code: 'int main(){}' } })
  const point = (id, status, subtaskId = 1) => ({ id, subtaskId, status, score: 0 })
  const records = {
    r1: record(100, 1, [point(2, 1), point(1, 1), point(3, 1)]),
    r2: record(40, 2, [point(1, 1), point(2, 1), point(1, 2, 2)]),
    r3: record(0, 7, []),
    r4: record(0, 2, [point(1, 2), point(2, 9), point(1, 9, 2)]),
  }
  let throttled = 0
  const cell = (raw, score) => ({ type: 'record', value: score === undefined ? '-' : String(score), raw, score })
  const oj = await serve(t, (req, reply) => {
    const path = req.url.replace('/d/system', '')
    if (path === '/login') return reply({ url: '/' }, 200, { 'set-cookie': ['sid=abc; path=/'] })
    if (req.headers.cookie !== 'sid=abc') return reply({ url: '/login' })
    if (path === `/contest/${TID}`) return reply({ tdoc: { title: '春季赛', rule: 'oi' } })
    if (path === `/contest/${TID}/scoreboard`) {
      return reply({
        tdoc: { title: '春季赛', beginAt: '2026-03-01T04:00:00.000Z', pids: [11, 22], score: { 22: 50 } }, pdict: { 11: { title: '摘梨' }, 22: { title: '无花果' } },
        rows: [
          [{ type: 'rank', value: '#' }, { type: 'user', value: '用户' }, { type: 'total_score', value: '总分数' }, { type: 'problem', value: 'A', raw: 11 }, { type: 'problem', value: 'B', raw: 22 }],
          // 赛后又提交过：第一条是比赛中的
          [{ type: 'rank', value: '1' }, { type: 'user', value: 'alice', raw: 2 }, { type: 'total_score', value: '120' }, cell('r1', 100), { type: 'records', value: '', raw: [{ raw: 'r2', score: 40 }, { raw: 'late', score: 100 }] }],
          [{ type: 'rank', value: '2' }, { type: 'user', value: 'bob', raw: 3 }, { type: 'total_score', value: '0' }, cell('r3', 0), cell('r4', 0)],
          [{ type: 'rank', value: '2' }, { type: 'user', value: 'carol', raw: 4 }, { type: 'total_score', value: '0' }, cell(null), cell(null)],
        ],
      })
    }
    const rid = /^\/record\/(\w+)$/.exec(path)?.[1]
    if (rid === 'r2' && throttled++ === 0) return reply({ error: { name: 'OpcountExceededError', message: 'Too frequent operations of {0}', params: ['global'] } }, 403)
    return rid in records ? reply(records[rid]) : reply({ error: { message: 'NotFound' } }, 404)
  })
  await connect('hydro', oj.base)
  const result = await service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'oj', contest: `${oj.base}/d/system/contest/${TID}/scoreboard` })
  assert.equal(result.ok, true, `${result.message}\n${result.command?.stderr}`)
  const { contestants, absent, problems: [pear, fig] } = await report()
  assert.deepEqual([contestants, absent, pear.mean, fig.full, fig.mean], [2, 1, 50, 50, 10])
  // 编译失败算全部没有通过
  assert.deepEqual(pear.cases.map(({ name, passed, ran }) => [name, passed, ran]), [['1', 1, 2], ['2', 1, 2], ['10', 1, 2]])
  assert.deepEqual(fig.cases.map(({ name, passed, ran }) => [name, passed, ran]), [['a1', 1, 2], ['a2', 1, 1], ['b1', 0, 1]])
  assert.deepEqual(fig.groups.map(({ passed, ran }) => [passed, ran]), [[1, 2], [0, 2]])
  assert.equal(throttled, 2)
  assert.ok(!oj.requests.some((url) => url.includes('late')))
  assert.deepEqual((await service.scores()).contests, [], '没有要求时不保存每个人的成绩')
  await service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'oj', contest: TID, keep: {} })
  const { contests: [kept], people } = await service.scores()
  assert.deepEqual([kept.source, kept.date, people.map(({ name }) => name)], ['oj', '2026-03-01', ['alice', 'bob']])
  assert.deepEqual(kept.rows.map(({ rates }) => rates), [[1, 0.4], [0, 0]])
  const wrong = await service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'oj', contest: '春季赛' })
  assert.match(wrong.message, /24 位的比赛 id/)
})

test('HOJ：按计分规则选出提交，题目关闭逐点结果时只用得分', async (t) => {
  const { service, connect, report } = await workbench(t)
  const row = (uid, submissionInfo) => ({ uid, username: `name-${uid}`, submissionInfo })
  const listed = [
    { submitId: 9, uid: 'u1', displayId: 'A', status: 5, score: null },
    { submitId: 8, uid: 'u1', displayId: 'A', status: -1, score: 60 },
    { submitId: 7, uid: 'u1', displayId: 'A', status: 0, score: 100 },
    { submitId: 6, uid: 'u2', displayId: 'A', status: -2, score: null },
    { submitId: 5, uid: 'u1', displayId: 'B', status: 0, score: 100 },
    // 凑满一页，确认会继续翻页
    ...Array.from({ length: 100 }, (_, i) => ({ submitId: 1000 + i, uid: 'x', displayId: 'A', status: 0, score: 100 })),
    { submitId: 4, uid: 'u3', displayId: 'A', status: -1, score: 30 },
  ]
  const point = (seq, name, status) => ({ seq, inputData: `${name}.in`, status, score: 0 })
  const oj = await serve(t, (req, reply, body) => {
    const { pathname: path, searchParams: query } = new URL(req.url, 'http://x')
    const ok = (data, headers) => reply({ status: 200, msg: 'success', data }, 200, headers)
    if (path === '/api/admin/login') return ok({ uid: 'root', username: 'root' }, { Authorization: 'jwt-1' })
    if (req.headers.authorization !== 'jwt-1') return reply({ status: 401, msg: '请您先登录！' }, 401)
    if (path === '/api/get-user-auth-info') return ok({ roles: ['root'], permissions: null })
    if (path === '/api/get-contest-info') return ok({ title: '春季赛', startTime: '2026-03-01T04:00:00.000+0000', type: 1, oiRankScoreType: 'Recent' })
    if (path === '/api/get-contest-problem') return ok([{ displayId: 'A', displayTitle: '摘梨' }, { displayId: 'B', displayTitle: '无花果' }])
    if (path === '/api/get-contest-rank') {
      assert.equal(JSON.parse(body).forceRefresh, true)
      return ok({ total: 4, records: [row('u3', { A: 30 }), row('u1', { A: 60, B: 100 }), row('u2', { A: null }), row('u3', { A: 30 })] })
    }
    if (path === '/api/contest-submissions') {
      // 真实的后端缺少 onlyMine 时报 500
      if (!query.has('onlyMine')) return reply({ status: 500, data: null, msg: 'Server Error!' }, 500)
      const from = (query.get('currentPage') - 1) * query.get('limit')
      return ok({ total: listed.length, records: listed.slice(from, from + Number(query.get('limit'))) })
    }
    if (path === '/api/get-all-case-result') {
      const id = Number(query.get('submitId'))
      if (id === 5) return ok(null)
      // HOJ 按数据文件名排序，顺序与本地不同时按文件名对应
      return ok({ judgeCaseMode: 'default', judgeCaseList: [point(1, '10', id === 8 ? 0 : -1), point(2, '1', 0), point(3, '2', 1)] })
    }
    return reply({ status: 404, msg: path }, 404)
  })
  await connect('hoj', oj.base)
  const result = await service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'oj', contest: `${oj.base}/contest/1001` })
  assert.equal(result.ok, true, `${result.message}\n${result.command?.stderr}`)
  const { contestants, warnings, problems: [pear, fig] } = await report()
  assert.deepEqual([contestants, pear.mean, pear.submitted, fig.mean, fig.submitted], [3, 30, 3, 33.33, 1])
  assert.deepEqual(pear.cases.map(({ name, passed, ran }) => [name, passed, ran]), [['1', 2, 3], ['2', 0, 3], ['10', 1, 3]])
  assert.deepEqual(fig.cases, [])
  assert.match(warnings.join(), /B 关闭了/)
  assert.ok(!oj.requests.some((url) => /submitId=(?:7|9|6)$/.test(url)), '只读取计入成绩的提交')
  await service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'oj', contest: '1001', keep: {} })
  const book = await service.scores()
  assert.equal(book.contests[0].date, '2026-03-01')
  assert.deepEqual(book.contests[0].rows.map(({ person, rates }) => [book.people.find(({ id }) => id === person).name, rates]),
    [['name-u3', [0.3, 0]], ['name-u1', [0.6, 1]], ['name-u2', [0, 0]]])
  await service.act({ kind: 'oj-save', profile: { id: 'sync', kind: 'syncoj', name: 's', base: oj.base, user: '', credentialEnv: 'SYNCOJ_TOKEN' } })
  await assert.rejects(service.act({ kind: 'contest-analyze', id: 'spring', profileId: 'sync', contest: '1' }), /导出 CSV/)
})

/** 四场比赛，每场两题：dp 每场都考，另一题是贪心。成绩来自两个 OJ 连接。 */
async function season(t) {
  const { home, service, table } = await workbench(t)
  const save = (id, difficulty, tags) => {
    mkdirSync(join(home, 'ws', id), { recursive: true })
    writeFileSync(join(home, 'ws', id, 'spec.json'), JSON.stringify({ title: id, difficulty, tags, cases: [] }))
  }
  for (const id of ['a', 'b']) {
    await service.act({ kind: 'oj-save', profile: { id, kind: 'hydro', name: `站点 ${id}`, base: 'http://127.0.0.1:1', user: 'root', credentialEnv: 'HYDRO_PASSWORD' } })
  }
  const add = async (index, source, rows, account) => {
    save(`dp${index}`, 4 + index, ['背包 DP'])
    save(`easy${index}`, 2, ['贪心', '排序'])
    await service.act({ kind: 'contest-save', contest: { id: `c${index}`, title: `第 ${index} 场`, problems: [`dp${index}`, `easy${index}`], time: `2026 年 ${index} 月 5 日 13:00` } })
    // 列的次序与计划相反，按名称对应
    const text = [`用户名,姓名,easy${index},dp${index}`, ...rows].join('\n')
    return service.act({ kind: 'contest-analyze', id: `c${index}`, table: { name: 'x.csv', data: Buffer.from(text).toString('base64') }, keep: { source, ...(account ? { account } : {}) } })
  }
  return { home, service, table, add }
}

test('多场分析：对照表、统计与组卷条件', async (t) => {
  const { home, service, add } = await season(t)
  for (const [index, source, rows] of [
    [1, 'a', ['amy,,100,20', 'bo,,80,40', 'cy,,,']], [2, 'a', ['amy,,100,20', 'bo,,80,40']],
    [3, 'b', ['Amy,,100,60', 'bob,,60,20']], [4, 'b', ['Amy,,90,60', 'bob,,,20']],
  ]) {
    const result = await add(index, source, rows)
    assert.equal(result.ok, true, `${result.message}\n${result.command?.stderr}`)
    assert.doesNotMatch(JSON.stringify([result.message, result.command]), /amy|bob/i, '运行日志不含用户名')
    assert.ok(result.state.scored.includes(`c${index}`))
  }
  let book = await service.scores()
  assert.deepEqual(book.contests.map(({ id, date, rows }) => [id, date, rows.length]), [['c1', '2026-01-05', 2], ['c2', '2026-02-05', 2], ['c3', '2026-03-05', 2], ['c4', '2026-04-05', 2]])
  assert.deepEqual(book.contests[0].rows.map(({ rates }) => rates), [[0.2, 1], [0.4, 0.8]])

  // 不同 OJ 上用户名相同只提示，不自动合并
  assert.equal(book.people.length, 4)
  const id = (name) => book.people.find((person) => person.name === name).id
  assert.deepEqual(book.suggestions.map(({ ids, reason }) => [new Set(ids), reason]), [[new Set([id('amy'), id('Amy')]), '用户名相同']])
  const change = async (action) => { ({ scores: book } = await service.act(action)) }
  await change({ kind: 'people-distinct', ids: book.suggestions[0].ids })
  assert.deepEqual(book.suggestions, [])
  await change({ kind: 'people-merge', ids: [id('amy'), id('Amy')] })
  await assert.rejects(service.act({ kind: 'people-merge', ids: [id('amy'), id('bo')] }), /同时参加了「第 1 场」/)
  await change({ kind: 'people-rename', id: id('bo'), name: '小波' })
  await change({ kind: 'people-merge', ids: [id('bob'), id('小波')] })
  assert.deepEqual(book.people.map(({ name, accounts }) => [name, accounts.length]).sort(), [['amy', 2], ['小波', 2]])

  const [dp, greedy, sort] = topicRows(book, book.contests)
  assert.deepEqual([dp.name, dp.problems, Math.round(dp.total.rate * 1000), dp.total.difficulty, dp.topics.map(({ name }) => name)], ['动态规划', 4, 350, [5, 8], ['背包 DP']])
  assert.deepEqual([greedy.name, sort.name, greedy.total.rate], ['基础算法', '排序', sort.total.rate], '一道题的每个知识点都计入')
  assert.deepEqual(pickGroupFor(dp), { count: 2, min: 4, max: 8, tags: ['背包 DP'] })
  // 全体平均每场为 30、30、40、40：amy 从低 10 分到高 20 分
  assert.deepEqual(studentRows(book, book.contests, '动态规划').map(({ person, change: moved }) => [person.name, moved]), [['小波', -30], ['amy', 30]])
  assert.deepEqual(studentRows(book, book.contests.slice(0, 3), '动态规划').map(({ change: moved }) => moved), [null, null])
  assert.deepEqual(levelRows(book, book.contests).map(({ name, problems }) => [name, problems]), [['入门级', 5], ['提高级', 3]])
  assert.equal(topicRows(book, book.contests, id('amy')).find(({ name }) => name === '动态规划').total.rate, 0.4)
  // 没有提交的题算 0 分
  assert.equal(book.contests[3].rows[1].rates[1], 0)

  // 只有当前用户能读，不会被 git 提交
  const folder = join(home, 'data/scores')
  assert.equal(readFileSync(join(folder, '.gitignore'), 'utf8'), '*\n')
  if (process.platform !== 'win32') for (const name of readdirSync(folder)) if (name.endsWith('.json')) assert.equal(statSync(join(folder, name)).mode & 0o777, 0o600, name)
  assert.ok(!readdirSync(tmpdir()).some((name) => /^aho-analysis-.*(?:scores|report)/.test(name)))
  assert.doesNotMatch(readdirSync(join(home, 'data/analysis')).map((name) => readFileSync(join(home, 'data/analysis', name), 'utf8')).join(), /amy|bob/i)

  await change({ kind: 'scores-date', id: 'c1', date: '2026-12-31' })
  assert.equal(book.contests.at(-1).id, 'c1')
  await assert.rejects(service.act({ kind: 'scores-date', id: 'c1', date: '2026-02-31' }), /日期应写成/)
  // 删除比赛计划时一并删除成绩；全部删除后不留对照表
  await service.act({ kind: 'contest-delete', id: 'c1' })
  assert.equal((await service.scores()).contests.length, 3)
  await change({ kind: 'people-split', id: id('amy') })
  assert.equal(book.people.length, 3)
  await change({ kind: 'scores-delete' })
  assert.deepEqual([book.contests, book.people, existsSync(folder)], [[], [], false])
})

test('多场分析：导入对照表与无法保存的成绩', async (t) => {
  const { service, add } = await season(t)
  await add(1, 'a', ['u1,张三,1,1', 'u2,李四,2,2'])
  await add(2, 'b', ['v1,张三,1,1', 'v2,,2,2'])
  let { suggestions } = await service.scores()
  assert.deepEqual(suggestions.map(({ reason }) => reason), ['姓名相同'])
  const load = async (text) => (await service.act({ kind: 'people-import', text })).scores
  const book = await load('\ufeff姓名,站点 a,b\r\n"甲, ""一""",u1,\tv2\r\n乙,,v1|v9\r\n')
  assert.deepEqual(book.people.map(({ name, accounts }) => [name, accounts.map(({ account }) => account)]).sort(), [['乙', ['v1', 'v9']], ['李四', ['u2']], ['甲, "一"', ['u1', 'v2']]].sort())
  // 再次导入以新的为准
  assert.deepEqual((await load('姓名,a\n丙,u1')).people.find(({ name }) => name === '丙').accounts, [{ source: 'a', account: 'u1' }])
  for (const [text, message] of [['姓名,a', /没有内容/], ['名,a\nx,y', /缺少「姓名」/], ['姓名,c\nx,y', /不是已有的 OJ 连接/], ['姓名,a\nx,u1\ny,u1', /第 3 行的用户名与前面重复/],
    ['姓名,a\nx,u1|u2', /同时参加了/], ['姓名,a\n"x,u1', /引号/], ['姓名,a\nx,', /第 2 行缺少用户名/]]) await assert.rejects(load(text), message, text)
  assert.deepEqual(parseCsv('a,\n\n"b\nc",d'), [['a', ''], ['b\nc', 'd']])

  assert.match((await add(3, 'a', ['u1,,1,1', 'u1,,2,2'])).message, /用户名相同/)
  assert.match((await add(3, 'a', [',,1,1'])).message, /没有用户名/)
  assert.match((await add(3, 'a', ['u1,,1,1'], '座位')).message, /没有「座位」这一列/)
  assert.equal((await add(3, 'a', ['u1,张三,1,1', 'u1,李四,2,2'], '姓名')).ok, true)
  assert.ok((await service.scores()).people.some(({ accounts }) => accounts.some(({ account }) => account === '李四')))
})
