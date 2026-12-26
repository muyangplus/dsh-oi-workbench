/**
 * OJ 登录与发布测试：真实运行发布脚本，对端是按各 OJ 源码行为编写的模拟服务。
 *
 * 用法：node --test scripts/test_publish.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { execFile, spawnSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, utimesSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { ProcessCredentials } from '../lib/api/credentials.js'
import { readLogin } from '../lib/api/login-text.js'
import { suggestLanguages } from '../lib/api/languages.js'
import { assignIds, detectRule } from '../lib/api/numbering.js'
import { verifiedState } from '../lib/api/flow.js'
import { WorkbenchService } from '../lib/api/service.js'

// 其他检查可能同时运行，不让机器正忙影响验题的结论。
process.env.AHO_IGNORE_BUSY = '1'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DEMO = join(ROOT, 'skills', 'algohone', 'examples', 'demo')
const PYTHON = process.env.AHO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const SECRET = 'S3cret-密码'
const TOKEN = `syncoj_${'a1'.repeat(21)}b`
const HOJ_TOKEN = `h.${Buffer.from('{"sub":"u1"}').toString('base64url')}.s`

async function serve(t, handler) {
  const requests = []
  const server = createServer((req, res) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk)).on('end', async () => {
      const body = Buffer.concat(chunks)
      requests.push(`${req.method} ${req.url}`)
      await handler(req, res, body)
    })
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  return { base: `http://127.0.0.1:${server.address().port}`, requests }
}

const reply = (res, status, value, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(JSON.stringify(value))
}

/** 取出 multipart 中的文件，并用 Python 读出题目包的 problem.yaml 与文件名。 */
function unpack(dir, body) {
  const start = body.indexOf('\r\n\r\n', body.indexOf('filename=')) + 4
  const file = join(dir, 'uploaded.zip')
  writeFileSync(file, body.subarray(start, body.lastIndexOf('\r\n--')))
  const code = 'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); n=z.namelist(); print(json.dumps({"manifest": json.loads(z.read("syncoj-problems.json")) if "syncoj-problems.json" in n else None, "names": n, "yaml": z.read("problem.yaml").decode() if "problem.yaml" in n else ""}))'
  return JSON.parse(spawnSync(PYTHON, ['-c', code, file], { encoding: 'utf8' }).stdout)
}

/** 解开 zip，返回 {包内路径: 内容}。 */
function unzip(content) {
  const dir = mkdtempSync(join(tmpdir(), 'aho-unzip-'))
  try {
    writeFileSync(join(dir, 'in.zip'), content)
    assert.equal(spawnSync(PYTHON, ['-m', 'zipfile', '-e', join(dir, 'in.zip'), join(dir, 'out')]).status, 0)
    const files = readdirSync(join(dir, 'out'), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    return Object.fromEntries(files.map((entry) => {
      const path = join(entry.parentPath, entry.name)
      return [path.slice(join(dir, 'out').length + 1).replace(/\\/g, '/'), readFileSync(path)]
    }))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** 把 {文件名: 内容} 打成 zip。 */
function zip(files) {
  const code = 'import base64,io,json,sys,zipfile\nb=io.BytesIO()\nwith zipfile.ZipFile(b,"w") as z:\n for n,c in json.load(sys.stdin).items(): z.writestr(n,base64.b64decode(c))\nsys.stdout.buffer.write(b.getvalue())'
  const input = JSON.stringify(Object.fromEntries(Object.entries(files).map(([name, content]) => [name, Buffer.from(content).toString('base64')])))
  return spawnSync(PYTHON, ['-c', code], { input, maxBuffer: 1 << 28 }).stdout
}

/** 读出 multipart 的字段与文件。 */
function multipart(req, body) {
  const boundary = `--${/boundary=(.+)$/.exec(req.headers['content-type'])[1]}`
  const parts = {}
  for (let at = body.indexOf(boundary); ;) {
    const next = body.indexOf(boundary, at + 1)
    if (next < 0) return parts
    const start = body.indexOf('\r\n\r\n', at)
    const head = body.subarray(at, start).toString()
    const content = body.subarray(start + 4, next - 2)
    parts[/ name="(.+?)"/.exec(head)[1]] = head.includes('filename=') ? { filename: /filename="(.+?)"/.exec(head)[1], content } : content.toString()
    at = next
  }
}

const listed = (files) => Object.entries(files).map(([name, content]) => ({ name, size: content.length }))

function hydro(t, home, { importFails = false } = {}) {
  const state = { problems: new Map(), importFails, contests: [], languages: { 'C(c)': 'gcc foo.c', 'C++(cc)': 'g++', 'C++14(cc.cc14)': 'g++ -std=c++14', 'C++14(O2)(cc.cc14o2)': 'g++ -std=c++14 -O2', 'C++17(O2)(cc.cc17o2)': 'g++ -std=c++17 -O2', 'Python 2(py.py2)': 'python', 'PyPy 3.10(py.pypy310)': 'pypy3' } }
  const cookie = 'sid=abc; sid.sig=def'
  return serve(t, (req, res, body) => {
    const json = (req.headers.accept ?? '').includes('application/json')
    const path = req.url.replace('/d/system', '')
    if (path === '/login') {
      const form = new URLSearchParams(body.toString())
      if (form.get('password') !== SECRET) return reply(res, 403, { error: { message: 'Invalid password for user {0}.', name: 'LoginError', params: [form.get('uname')] } })
      // 与 Hydro 一致：不声明 JSON 时以 302 跳转，登录 Cookie 只出现在这一个响应里。
      return reply(res, json ? 200 : 302, { url: '/' }, { 'set-cookie': ['sid=abc; path=/; httponly', 'sid.sig=def; path=/'], ...(json ? {} : { location: '/' }) })
    }
    const link = /^\/link\/(\w+)\/(\w+)\/(.+)$/.exec(req.url)
    if (link !== null) {
      assert.equal(req.headers.cookie, undefined, '下载地址自带签名，不应发送 Cookie')
      const problem = state.problems.get(link[1])
      res.writeHead(200)
      return res.end((link[2] === 'testdata' ? problem.data : problem.extra)[decodeURIComponent(link[3])])
    }
    if (req.headers.cookie !== cookie) return reply(res, 200, { url: '/login?redirect=x' })
    if (path === '/problem/import/hydro') {
      if (req.method === 'POST' && !state.importFails) {
        // 与 Hydro 4 一致：只导入放在一层目录中的题目，不理会表单里的 hidden。
        const pack = Object.fromEntries(Object.entries(unzip(multipart(req, body).file.content)).filter(([name]) => name.includes('/')).map(([name, content]) => [name.slice(name.indexOf('/') + 1), content]))
        const yaml = pack['problem.yaml'].toString()
        const inside = (...folders) => Object.fromEntries(folders.flatMap((folder) => Object.entries(pack).filter(([name]) => name.startsWith(folder)).map(([name, content]) => [name.slice(folder.length), content])))
        state.problems.set(/^pid: "?(\w+)/m.exec(yaml)[1], {
          docId: 7, title: /^title: "?(.+?)"?$/m.exec(yaml)[1], hidden: /^hidden: true$/m.test(yaml), difficulty: Number(/^difficulty: (\d+)/m.exec(yaml)?.[1]) || undefined, tag: [...yaml.matchAll(/^\s*- "?(.+?)"?$/gm)].map((match) => match[1]),
          statements: [{ name: 'problem_zh.md', lang: 'zh', content: pack['problem.md'].toString() }],
          // data/sample 也写进测试数据，会覆盖同名的测试点。
          data: inside('testdata/', 'data/sample/'), extra: inside('additional_file/'),
        })
      }
      return reply(res, 200, req.method === 'POST' ? { url: '/p' } : {})
    }
    if (path === '/status') return reply(res, 200, { stats: [], languages: state.languages })
    if (path === '/contest/create') {
      if (req.method === 'GET') return reply(res, 200, {})
      const form = Object.fromEntries(new URLSearchParams(body.toString()))
      if (!form.content) return reply(res, 400, { error: { message: 'ValidationError', params: ['content'] } })
      // 与 Hydro 一致：pids 只认数字 docId，其余静默丢弃。
      state.contests.push({ ...form, pids: form.pids.split(',').map(Number).filter(Boolean) })
      return reply(res, 200, { tid: `c${state.contests.length}` })
    }
    const tid = /^\/contest\/c(\d+)$/.exec(path)?.[1]
    if (tid !== undefined) return reply(res, 200, { tdoc: state.contests[tid - 1] })
    const listPage = /^\/p\?page=(\d+)$/.exec(path)?.[1]
    if (listPage !== undefined) {
      // 每页两道，没有自定义编号的题目不带 pid。
      const rows = [...state.problems].map(([pid, { docId, title }]) => ({ docId, title, ...(/^\d/.test(pid) ? {} : { pid }) }))
      return reply(res, 200, { page: Number(listPage), ppcount: Math.ceil(rows.length / 2), pcount: rows.length, pdocs: rows.slice(listPage * 2 - 2, listPage * 2) })
    }
    const [, id, page] = /^\/p\/(\w+)(?:\/(\w+))?/.exec(path) ?? []
    const pid = state.problems.has(id) ? id : [...state.problems.keys()].find((key) => String(state.problems.get(key).docId) === id)
    const problem = state.problems.get(pid)
    if (problem !== undefined && page === undefined) {
      const { docId, title, hidden, tag, difficulty, statements, data = {}, extra = {} } = problem
      return reply(res, 200, { pdoc: { docId, pid, title, hidden, tag, difficulty, content: '', data: listed(data), additional_file: listed(extra) }, statements: statements ?? [], ctdocs: problem.ctdocs ?? [] })
    }
    if (problem !== undefined && page === 'files') {
      const input = req.headers['content-type'].includes('json') ? JSON.parse(body) : multipart(req, body)
      const files = input.type === 'testdata' ? problem.data : problem.extra
      if (input.operation === 'get_links') return reply(res, 200, { links: Object.fromEntries(input.files.map((name) => [name, `/link/${pid}/${input.type}/${encodeURIComponent(name)}`])) })
      if (state.refuseWrites) return reply(res, 403, { error: { message: 'PermissionError' } })
      if (input.operation === 'delete_files') for (const name of input.files) delete files[name]
      else if (input.type === 'testdata' && input.file.filename.endsWith('.zip')) Object.assign(files, unzip(input.file.content))
      else files[input.filename || input.file.filename] = input.file.content
      return reply(res, 200, {})
    }
    if (problem !== undefined && page === 'edit') {
      // 与 Hydro 一致：没有提交的字段会被清空。
      const form = Object.fromEntries(new URLSearchParams(body.toString()))
      state.problems.delete(pid)
      state.problems.set(form.pid ?? String(problem.docId), { ...problem, title: form.title, hidden: form.hidden === '1', tag: form.tag ? form.tag.split(',') : [], difficulty: form.difficulty, statements: JSON.parse(form.content) })
      return reply(res, 200, { url: `/p/${pid}` })
    }
    return reply(res, 404, { error: { message: 'ProblemNotFoundError' } })
  }).then((server) => Object.assign(state, server, { cookie }))
}

async function hoj(t) {
  const state = { problems: [], listed: [], contests: [], entries: [], refuse: new Set(), languages: [], account: { siteAdmin: true, auth: 5 } }
  const TEAM = { id: 7, name: '高一信息班', shortName: 'CLASS1', memberCount: 30 }
  let uploaded = {}
  /** 保存题目。带数据目录时整套替换测试数据，只留下测试点用到的文件。 */
  const save = (entry, input) => {
    Object.assign(entry, input, { problem: { ...input.problem, id: entry.id } })
    if (!input.uploadTestcaseDir) return
    const used = new Set(input.samples.flatMap((sample) => [sample.input, sample.output]))
    entry.cases = input.samples
    entry.files = Object.fromEntries(Object.entries(uploaded).filter(([name]) => used.has(name)))
    entry.problem.caseVersion = String(Date.now())
  }
  const ok = (res, data, headers) => reply(res, 200, { status: 200, msg: 'success', data }, headers)
  const server = await serve(t, (req, res, body) => {
    const path = req.url.split('?')[0]
    if (path === '/api/admin/login' || path === '/api/login') {
      if (path === '/api/admin/login' && !state.account.siteAdmin) return reply(res, 200, { status: 401, msg: '该账号并非管理员账号，无权登录！', data: null })
      if (JSON.parse(body).password !== SECRET) return reply(res, 200, { status: 400, msg: '用户名或密码错误', data: null })
      return ok(res, { uid: 'u1', username: 'root' }, { Authorization: HOJ_TOKEN })
    }
    if (req.headers.authorization !== HOJ_TOKEN) return reply(res, 401, { status: 401, msg: '请您先登录！' })
    if (path === '/api/get-user-auth-info') return ok(res, { roles: [state.account.siteAdmin ? 'root' : 'default_user'], permissions: null })
    if (path === '/api/get-user-home-info') return ok(res, { uid: 'u1', username: 'root' })
    if (path === '/api/file/upload-testcase-zip') {
      uploaded = unzip(multipart(req, body).file.content)
      return ok(res, { fileList: Object.keys(uploaded).filter((name) => name.endsWith('.in')).map((name) => ({ input: name, output: name.replace('.in', '.out') })), fileListDir: '/tmp/x' })
    }
    // 总表里有其他 OJ 的同名语言。
    if (path === '/api/languages') return ok(res, [{ id: 59, name: 'C++', oj: 'POJ' }, { id: 1, name: 'C++', oj: 'ME' }, ...state.languages])
    if (path === '/api/get-all-problem-tags') return ok(res, [])
    if (path === '/api/admin/problem' && req.method === 'POST') {
      const input = JSON.parse(body)
      if (state.problems.some((entry) => entry.problem.problemId === input.problem.problemId)) return reply(res, 200, { status: 400, msg: '该题目的Problem ID已存在，请更换！', data: null })
      const entry = { id: 1000 + state.problems.length }
      save(entry, input)
      state.problems.push(entry)
      return ok(res, null)
    }
    const query = new URL(req.url, 'http://x').searchParams
    const entry = state.problems.find((candidate) => String(candidate.id) === query.get('pid'))
    if (path === '/api/admin/problem' && req.method === 'PUT') {
      const input = JSON.parse(body)
      save(state.problems.find((candidate) => candidate.id === input.problem.id), input)
      return ok(res, null)
    }
    if (entry !== undefined && path === '/api/admin/problem') return ok(res, entry.problem)
    if (entry !== undefined && path === '/api/admin/problem/get-problem-cases') return ok(res, entry.cases)
    if (entry !== undefined && path === '/api/get-problem-tags') return ok(res, entry.tags)
    if (entry !== undefined && path === '/api/get-problem-languages') return ok(res, entry.languages)
    if (entry !== undefined && path === '/api/get-problem-code-template') return ok(res, entry.codeTemplates)
    if (entry !== undefined && path === '/api/file/download-testcase') {
      res.writeHead(200)
      return res.end(zip({ ...entry.files, info: JSON.stringify({ version: entry.problem.caseVersion }) }))
    }
    if (path === '/api/admin/problem/get-problem-list') {
      const found = [...state.listed, ...state.problems.map((candidate) => candidate.problem)].filter((entry) => entry.problemId.includes(query.get('keyword') ?? ''))
      const from = (query.get('currentPage') - 1) * query.get('limit')
      return ok(res, { records: found.slice(from, from + Number(query.get('limit'))), total: found.length })
    }
    // 团队：新建与更新都会在编号前加简称，权限按团队判断，与网站的管理员无关。
    if (path === '/api/get-group-list') return ok(res, { records: [TEAM, { ...TEAM, id: 8, name: '只是成员' }] })
    if (path === '/api/get-group-auth') return ok(res, query.get('gid') === '7' ? state.account.auth : 3)
    if (path === '/api/get-group-detail') return ok(res, TEAM)
    if (path.startsWith('/api/group/') && state.account.auth < 4) return reply(res, 200, { status: 403, msg: '对不起，您无权限操作！', data: null })
    if (path === '/api/group/get-admin-problem-list') return ok(res, { records: state.problems.map((candidate) => candidate.problem).filter((problem) => problem.gid === 7) })
    if (path === '/api/group/get-all-problem-tags') return ok(res, [])
    if (path === '/api/group/problem' && req.method !== 'GET') {
      const input = JSON.parse(body)
      input.problem.problemId = `${TEAM.shortName}${input.problem.problemId}`.toUpperCase()
      if (req.method === 'PUT') save(state.problems.find((candidate) => candidate.id === input.problem.id), input)
      else {
        const created = { id: 1000 + state.problems.length }
        save(created, input)
        state.problems.push(created)
      }
      return ok(res, null)
    }
    if (entry !== undefined && path === '/api/group/problem') return ok(res, entry.problem)
    if (entry !== undefined && path === '/api/group/get-problem-cases') return ok(res, entry.cases)
    if (path === '/api/get-problem-list') return ok(res, { records: state.listed.filter(({ problemId }) => problemId.includes(query.get('keyword'))).map(({ id, problemId }) => ({ pid: id, problemId })) })
    if (path === '/api/group/get-admin-contest-list') return ok(res, { records: state.contests.filter((contest) => contest.gid === 7) })
    if (path === '/api/group/contest') {
      state.contests.push({ ...JSON.parse(body), id: 100 + state.contests.length })
      return ok(res, null)
    }
    if (path === '/api/group/add-contest-problem-from-group') {
      state.entries.push({ from: 'team', ...Object.fromEntries(query) })
      return ok(res, null)
    }
    if (path === '/api/group/add-contest-problem-from-public') {
      state.entries.push({ from: 'public', ...JSON.parse(body) })
      return ok(res, null)
    }
    if (path === '/api/admin/contest/get-contest-list') return ok(res, { records: state.contests.filter((entry) => entry.title.includes(query.get('keyword'))) })
    if (path === '/api/admin/contest' && req.method === 'POST') {
      state.contests.push({ ...JSON.parse(body), id: 100 + state.contests.length })
      return ok(res, null)
    }
    if (path === '/api/admin/contest/add-problem-from-public') {
      const entry = JSON.parse(body)
      if (state.refuse.has(entry.pid)) return reply(res, 200, { status: 400, msg: '添加失败', data: null })
      state.entries.push(entry)
      return ok(res, null)
    }
    return reply(res, 404, { status: 404, msg: path })
  })
  return { ...server, ...state }
}

/** SyncOJ 的对外接口，行为与它的 docs/reference/integration-api.md 一致。 */
async function syncoj(t, home) {
  const state = { api: 1, applied: [], issued: [], failApply: undefined,
    contests: [{ id: 3, name: '春季赛', status: 'draft' }, { id: 4, name: '期中', status: 'running' }, { id: 5, name: '期末', status: 'draft', inWindow: true }],
    problems: new Map([[3, new Set()], [4, new Set()], [5, new Set()]]) }
  const refuse = (res, status, code, details) => reply(res, status, { detail: code, code, details })
  const server = await serve(t, (req, res, body) => {
    const { pathname: path, searchParams: query } = new URL(req.url, 'http://x')
    if (path === '/healthz') {
      assert.equal(req.headers.authorization, undefined, '确认版本前不应发送令牌')
      return reply(res, 200, { ok: true, version: '0.7.0', ...(state.api === undefined ? {} : { integration_api: state.api }) })
    }
    if (path === '/api/v1/admin/login') {
      const good = JSON.parse(body).username === 'root' && JSON.parse(body).password === SECRET
      return good ? reply(res, 200, { token: 'session1', username: 'root' }) : refuse(res, 401, 'bad_credentials')
    }
    if (req.headers.authorization === 'Bearer session1') {
      if (path === '/api/v1/admin/access-tokens') {
        state.issued.push(JSON.parse(body))
        return reply(res, 200, { token: TOKEN })
      }
      if (path === '/api/v1/admin/logout') return reply(res, 200, { ok: true })
    }
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return refuse(res, 401, 'access_token_invalid')
    if (path === '/api/v1/admin/contests') {
      // 每页只给一场，检查脚本会翻页
      const offset = Number(query.get('offset'))
      return reply(res, 200, { items: state.contests.slice(offset, offset + 1), total: state.contests.length })
    }
    const [, id, step] = /^\/api\/v1\/admin\/contests\/(\d+)\/judge-import\/(\w+)$/.exec(path) ?? []
    const contest = state.contests.find((entry) => entry.id === Number(id))
    const existing = state.problems.get(Number(id))
    const inProgress = contest?.status === 'running' || contest?.inWindow === true
    if (step === 'preview') {
      const problems = unpack(home, body).manifest.problems.map((entry, index) => ({ key: `problems[${index}]`, ident: entry.ident, title: entry.title, problem_type: 'traditional', time_limit_ms: entry.time_limit_ms, memory_limit_mb: entry.memory_limit_mb, cases: 25, total_score: 100, warnings: [], errors: [] }))
      return reply(res, 200, { token: 't1', format: 'syncoj', problems, warnings: [], existing_idents: [...existing], contest_in_progress: inProgress && state.failApply !== 'started' })
    }
    if (step === 'apply') {
      if (state.failApply === 'drop') return req.socket.destroy()
      const { items, confirm_overwrite: confirmed } = JSON.parse(body)
      const idents = items.filter((item) => item.action === 'update').map((item) => item.ident)
      if (inProgress && idents.length > 0 && !confirmed) return refuse(res, 409, 'contest_in_progress', { idents })
      state.applied.push({ contest: contest.id, items, confirmed })
      for (const item of items) existing.add(item.ident)
      return reply(res, 200, { created: items.length - idents.length, updated: idents.length, skipped: 0, problems: [] })
    }
    return refuse(res, 403, 'forbidden')
  })
  return Object.assign(state, server)
}

/** DOMjudge：题库只能从网页读到，导入失败的原因是一段 JSON。 */
function domjudge(t) {
  const state = { problems: new Map(), contests: new Map(), roles: ['admin'], uploads: [] }
  const redirect = (res, location, headers = {}) => { res.writeHead(302, { location, ...headers }); res.end() }
  return serve(t, (req, res, body) => {
    const page = (html) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html) }
    const url = new URL(req.url, 'http://x')
    const path = `${req.method} ${url.pathname}`
    // 网页不接受 API 的认证方式，已经登录时登录页会跳走
    const signedIn = (req.headers.cookie ?? '').includes('PHPSESSID=p1')
    if (path === 'GET /login') return signedIn ? redirect(res, '/') : page('<input type="hidden" name="_csrf_token" value="tok&amp;1" />')
    if (path === 'POST /login') {
      const form = new URLSearchParams(body.toString())
      const good = form.get('_csrf_token') === 'tok&1' && form.get('_username') === 'root' && form.get('_password') === SECRET
      return redirect(res, good ? '/jury' : '/login', good ? { 'set-cookie': 'PHPSESSID=p1; path=/' } : {})
    }
    if (url.pathname.startsWith('/jury/')) {
      if (!signedIn) return redirect(res, '/login')
      const number = /^\/jury\/problems\/(\d+)\/export$/.exec(url.pathname)?.[1]
      if (number === undefined) {
        const rows = [...state.problems].map(([id, entry]) => `<tr><td><a href="/jury/problems/${entry.number}">${entry.name}</a></td>\n<td><a href="/jury/problems/${entry.number}"> ${id} </a></td></tr>`)
        return page(`<table><tr><th class="x">name</th><th>External ID</th></tr>${rows.join('')}</table>`)
      }
      res.writeHead(200)
      return res.end(zip([...state.problems.values()].find((entry) => entry.number === Number(number)).files))
    }
    // 与 DOMjudge 一致：API 也认网页的会话
    if (!signedIn && req.headers.authorization !== `Basic ${Buffer.from(`root:${SECRET}`).toString('base64')}`) return reply(res, 401, { code: 401, message: '' })
    if (path === 'GET /api/v4/user') return reply(res, 200, { username: 'root', roles: state.roles })
    if (path === 'GET /api/v4/contests') {
      // 不写明时只返回已经激活的比赛
      return reply(res, 200, url.searchParams.get('onlyActive') === 'false' ? [...state.contests].map(([id, entry]) => ({ ...entry, id })) : [])
    }
    if (path === 'POST /api/v4/contests') {
      const settings = JSON.parse(multipart(req, body).json.content)
      if (state.contests.has(settings.id)) return reply(res, 400, { code: 400, message: 'Error: externalid: This value is already used.\nshortname: This value is already used.' })
      state.contests.set(settings.id, { ...settings, problems: [] })
      return reply(res, 200, settings.id)
    }
    const [, cid, , pid] = /^\/api\/v4\/contests\/([^/]+)\/problems(\/([^/]+))?$/.exec(url.pathname) ?? []
    if (cid !== undefined) {
      const { problems } = state.contests.get(cid)
      if (req.method === 'GET') return reply(res, 200, problems)
      problems.push({ id: pid, label: JSON.parse(body).label })
      return reply(res, 200, problems.at(-1))
    }
    if (path !== 'POST /api/v4/problems') return reply(res, 404, {})
    const { zip: file, problem } = multipart(req, body)
    const code = file.filename.replace('.zip', '')
    if (problem === undefined && state.problems.has(code)) return reply(res, 400, { code: 400, message: JSON.stringify({ danger: ['Error: problem.externalid: This value is already used.'], info: [] }) })
    if (problem !== undefined && !state.problems.has(problem)) return reply(res, 400, { code: 400, message: "Specified 'problem' does not exist." })
    const files = unzip(file.content)
    state.uploads.push(files)
    state.problems.set(code, {
      number: state.problems.get(code)?.number ?? state.problems.size + 1,
      name: JSON.parse(/^name: (.+)$/m.exec(files['problem.yaml'].toString())[1]),
      files,
    })
    return reply(res, 200, { problem_id: code, messages: { info: ['Added'], warning: ['No jury solutions added: problem is not linked to a contest (yet).'], danger: [] } })
  }).then((server) => Object.assign(state, server))
}

/** QDUOJ：失败时也返回 200，写操作需要 CSRF 令牌。 */
function qduoj(t) {
  const state = { problems: [], contests: [], languages: [], cases: new Map(), admin: 'Super Admin', tfa: false }
  return serve(t, (req, res, body) => {
    const good = (data) => reply(res, 200, { error: null, data })
    const bad = (data, error = 'error') => reply(res, 200, { error, data })
    const signedIn = (req.headers.cookie ?? '').includes('sessionid=s1')
    if (req.method !== 'GET' && req.headers['x-csrftoken'] !== 'c1') return reply(res, 403, {})
    const url = new URL(req.url, 'http://x')
    const path = `${req.method} ${url.pathname}`
    if (path === 'GET /api/profile') {
      return reply(res, 200, { error: null, data: signedIn ? { user: { admin_type: state.admin, problem_permission: 'All' } } : null }, { 'set-cookie': 'csrftoken=c1; Path=/' })
    }
    if (path === 'POST /api/login') {
      if (JSON.parse(body).password !== SECRET) return bad('Invalid username or password')
      if (state.tfa) return bad('tfa_required')
      return reply(res, 200, { error: null, data: 'Succeeded' }, { 'set-cookie': 'sessionid=s1; Path=/; HttpOnly' })
    }
    if (path === 'GET /api/languages') return good({ languages: ['C', 'C++', ...state.languages].map((name) => ({ name })) })
    if (!signedIn) return bad('Please login first', 'permission-denied')
    if (path === 'GET /api/admin/problem') {
      const found = state.problems.filter((entry) => entry._id.includes(url.searchParams.get('keyword') ?? ''))
      return good({ results: found, total: found.length })
    }
    if (path === 'POST /api/admin/test_case') {
      const files = unzip(multipart(req, body).file.content)
      const id = `case${state.cases.size}`
      state.cases.set(id, files)
      return good({ id, info: Object.keys(files).filter((name) => name.endsWith('.in')), spj: false })
    }
    if (path === 'GET /api/admin/test_case') {
      res.writeHead(200)
      return res.end(zip({ ...state.cases.get(state.problems.find((entry) => String(entry.id) === url.searchParams.get('problem_id')).test_case_id), info: '{}' }))
    }
    const paged = (rows) => good({ results: rows.slice(Number(url.searchParams.get('offset'))), total: rows.length })
    if (path === 'GET /api/admin/contest') return paged(state.contests)
    if (path === 'GET /api/admin/contest/problem') return paged(state.contests.find((entry) => String(entry.id) === url.searchParams.get('contest_id')).problems)
    if (path === 'POST /api/admin/contest') {
      state.contests.push({ ...JSON.parse(body), id: state.contests.length + 1, status: '1', problems: [] })
      return good(state.contests.at(-1))
    }
    if (path === 'POST /api/admin/contest/add_problem_from_public') {
      const { contest_id: cid, problem_id: id, display_id: label } = JSON.parse(body)
      // 比赛中的题目是一份副本
      state.contests.find((entry) => entry.id === cid).problems.push({ ...state.problems.find((entry) => entry.id === id), id: 100 + id, _id: label })
      return good(null)
    }
    if (url.pathname !== '/api/admin/problem') return reply(res, 404, {})
    const data = JSON.parse(body)
    for (const key of ['description', 'input_description', 'output_description']) if (!data[key]) return bad(`${key}: This field may not be blank.`, `invalid-${key}`)
    // 保存时会去掉段落之间的换行
    for (const key of ['description', 'input_description', 'output_description', 'hint']) data[key] = data[key].replace(/>\n+</g, '><')
    if (req.method === 'POST') state.problems.push({ ...data, id: state.problems.length + 1 })
    else Object.assign(state.problems.find((entry) => entry.id === data.id), data)
    return good(null)
  }).then((server) => Object.assign(state, server))
}

/** UOJ 社区版：只有网页表单，保存成功时跳转回原页面。 */
function uoj(t) {
  const state = { problems: new Map([['1', { title: '旧题', hidden: false, markdown: '旧题面', files: {}, conf: '' }]]), contests: [], batches: 0, super: true, refuse: '' }
  const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  return serve(t, (req, res, body) => {
    const page = (html, status = 200) => { res.writeHead(status, { 'content-type': 'text/html', 'set-cookie': 'UOJSESSID=u1; path=/' }); res.end(html) }
    const back = () => { res.writeHead(302, { location: req.url }); res.end() }
    const form = req.method === 'GET' ? {} : (req.headers['content-type'] ?? '').startsWith('multipart') ? multipart(req, body) : Object.fromEntries(new URLSearchParams(body.toString()))
    if (req.url === '/login' && req.method === 'GET') return page('<script>$.post("/login", { _token : "tok1", login : "", password : md5($("#input-password").val(), "salt1") })</script>')
    if (!(req.headers.cookie ?? '').includes('UOJSESSID=u1') || (req.method === 'POST' && form._token !== 'tok1')) return page('This page has expired.')
    if (req.url === '/login') return page(form.password === createHmac('md5', 'salt1').update(SECRET).digest('hex') ? 'ok' : 'failed')
    if (req.url.startsWith('/problems')) {
      if (req.method === 'GET') return page(`${[...state.problems].filter(([, entry]) => !req.url.includes('search') || entry.title === 'New Problem').map(([id]) => `<td>#${id}</td>`).join('')}${state.super ? '<input type="hidden" name="_token" value="tok1" /><button name="submit-new_problem">' : ''}`)
      state.problems.set(String(state.problems.size + 1), { title: 'New Problem', hidden: true, markdown: '', files: {}, conf: '' })
      return back()
    }
    if (req.url === '/contests') return page(state.contests.map((entry, index) => `<a href="http://x/contest/${index + 1}">${escape(entry.name)}</a>`).join(''))
    if (req.url === '/contest/new') {
      // 服务器在东八区
      if (req.method === 'GET') return page(`<input type="text" name="start_time" value="${new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ')}" />`)
      state.contests.push({ name: form.name, start: form.start_time, minutes: form.last_min, type: 'OI', rated: true, problems: [] })
      return back()
    }
    const contest = state.contests[Number(/^\/contest\/(\d+)\/manage$/.exec(req.url)?.[1]) - 1]
    if (contest !== undefined) {
      if (req.method === 'GET') return page(`${contest.start}<button name="submit-contest_type">${contest.rated ? '设置比赛为unrated' : '设置比赛为rated'}${[...contest.problems].sort((a, b) => a - b).map((pid) => `<tr><td>${pid}</td><td><a href="/problem/${pid}">x</a></td></tr>`).join('')}`)
      if (form['submit-contest_type'] !== undefined) contest.type = form.contest_type
      if (form['submit-rated'] !== undefined) contest.rated = !contest.rated
      if (form['submit-problems'] !== undefined) contest.problems.push(...form.problems_cmds.split('\n').map((line) => line.slice(1)))
      return back()
    }
    const { pathname, searchParams: query } = new URL(req.url, 'http://x')
    const [, id, tab] = /^\/problem\/(\d+)\/manage\/(\w+)$/.exec(pathname) ?? []
    const problem = state.problems.get(id)
    if (problem === undefined) return page('404', 404)
    if (tab === 'statement') {
      if (req.method === 'GET') return page(`<input type="text" name="problem_title" value="${escape(problem.title)}" /><textarea class="x" name="problem_content_md">${escape(problem.markdown)}</textarea><input name="problem_tags" value="${escape(problem.tags ?? '')}" /><input type="checkbox" name="problem_is_hidden" ${problem.hidden ? 'checked="checked" ' : ''}/>`)
      Object.assign(problem, { title: form.problem_title, markdown: form.problem_content_md, tags: form.problem_tags, hidden: form.problem_is_hidden !== undefined })
      return page('[]')
    }
    if (query.has('display_file')) {
      // 只显示每个文件的开头
      const wanted = { tests: /^data/, 'extra tests': /^ex_/, checker: /^chk/ }[query.get('file_name')]
      return page(Object.entries(problem.files).filter(([name]) => wanted.test(name)).map(([name, content]) => {
        const text = content.toString()
        return `<h4>${name}<sub> text/plain</sub></h4><pre>\n${escape(text.length > 1003 ? `${text.slice(0, 1000)}...` : text)}\n</pre>`
      }).join(''))
    }
    if (req.method === 'GET') return page(problem.conf.trim().split('\n').map((line) => `<tr><td>${line.split(' ')[0]}</td><td>${line.split(' ').slice(1).join(' ')}</td></tr>`).join(''))
    if (form.problem_data_file_submit !== undefined) {
      state.batches += 1
      Object.assign(problem.files, unzip(form.problem_data_file.content))
      return page("<script>alert('上传成功！')</script>")
    }
    if (state.refuse !== '') return page(`<body><div class="uoj-content"><div>${state.refuse}</div><a href="/">返回</a></div></body>`)
    problem.conf = problem.files['problem.conf'].toString()
    return back()
  }).then((server) => Object.assign(state, server))
}

function workbench(t) {
  const home = mkdtempSync(join(tmpdir(), 'aho-publish-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  cpSync(DEMO, join(home, 'ws', 'apple'), { recursive: true })
  const credentials = new ProcessCredentials()
  const service = new WorkbenchService({ rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON, credentials })
  return {
    home,
    credentials,
    service,
    connect: (profile) => service.act({ kind: 'oj-save', profile: { id: 'oj', name: '测试站', user: 'root', credentialEnv: 'AHO_TEST_SECRET', ...profile } }),
    async publish(input) {
      const outcome = await service.act({ kind: 'publish', ...(input.kind === undefined ? { dir: 'apple' } : {}), profileId: 'oj', dryRun: false, ...input })
      const seen = new Set()
      while (service.publishJob?.status === 'running') {
        seen.add(service.publishJob.message)
        await new Promise((done) => setTimeout(done, 20))
      }
      return { outcome, job: service.publishJob, seen }
    },
  }
}

/** 数据目录中全部文件的内容，含子目录。 */
function savedTexts(home) {
  return readdirSync(join(home, 'data'), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'))
}

test('Hydro：登录、预演、发布与重复编号', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  const login = () => service.act({ kind: 'oj-login', id: 'oj' })
  await assert.rejects(login, /还没有登录.*AHO_TEST_SECRET/)

  const preview = await service.act({ kind: 'publish', dir: 'apple', profileId: 'oj' })
  assert.equal(preview.ok, true, preview.message)
  assert.match(preview.command.stdout, /果园分装/)
  assert.deepEqual(oj.requests, [], '预演不应发送请求')

  const set = (value) => service.act({ kind: 'oj-credential-set', id: 'oj', value })
  await set('wrong')
  const rejected = await login()
  assert.equal(rejected.ok, false)
  assert.match(rejected.message, /用户名或密码错误/)
  const saved = await set(SECRET)
  assert.deepEqual(saved.state.credentials, { oj: { configured: true, source: 'memory' } })
  assert.ok(!JSON.stringify(saved).includes(SECRET))
  assert.equal((await login()).ok, true)

  const { job, seen } = await publish({ pid: 'T1' })
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.match(job.message, /\/d\/system\/p\/T1 {2}docId=7.*核对通过/, job.command.stdout)
  assert.doesNotMatch(job.command.stdout, /\[compare\]/)
  assert.ok(seen.size > 1, '应回显多个步骤')
  const uploaded = oj.problems.get('T1')
  assert.equal(uploaded.hidden, true, '默认隐藏')
  assert.equal(uploaded.title, '果园分装')
  assert.ok('config.yaml' in uploaded.data)
  assert.deepEqual(uploaded.data['1.in'], readFileSync(join(DEMO, 'data/1.in')), '样例不应覆盖同名的测试点')
  assert.deepEqual(uploaded.extra['1.in'], readFileSync(join(DEMO, 'sample/1.in')))

  const again = await publish({ pid: 'T1' })
  assert.equal(again.job.status, 'failed')
  assert.match(again.job.message, /编号 T1 已存在/)
  assert.equal(oj.requests.filter((line) => line.startsWith('POST') && line.includes('import')).length, 1)

  for (const text of savedTexts(home)) assert.ok(!text.includes(SECRET))
  await service.act({ kind: 'oj-credential-clear', id: 'oj' })
  await assert.rejects(login, /还没有登录/)
})

test('Hydro：没有用户名时凭据是 Cookie，失效时给出原因', async (t) => {
  const { home, service, connect } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: `${oj.base}/d/system`, user: '' })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: oj.cookie })
  assert.equal((await service.act({ kind: 'oj-login', id: 'oj' })).ok, true)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: 'sid=old' })
  assert.match((await service.act({ kind: 'oj-login', id: 'oj' })).message, /Cookie 已失效/)
})

for (const [kind, open, token] of [
  ['hydro', hydro, 'sid=abc; sid.sig=def'], ['hoj', hoj, HOJ_TOKEN], ['syncoj', syncoj, TOKEN],
  ['domjudge', domjudge, 'PHPSESSID=p1'], ['qduoj', qduoj, 'csrftoken=c1; sessionid=s1'], ['uoj', uoj, 'UOJSESSID=u1'],
]) {
  test(`${kind}：用密码换取登录状态，或直接填写，密码不保存`, async (t) => {
    const { home, service, connect, credentials } = workbench(t)
    const oj = await open(t, home)
    const act = (action) => service.act({ id: 'oj', ...action })
    const login = () => act({ kind: 'oj-login' })
    const kept = async () => (await service.state()).credentials.oj
    const stored = []
    const set = credentials.set.bind(credentials)
    credentials.set = (name, value) => { stored.push(value); return set(name, value) }

    await connect({ kind, base: oj.base })
    const refused = await act({ kind: 'oj-sign-in', password: 'wrong' })
    assert.equal(refused.ok, false)
    assert.deepEqual(await kept(), { configured: false }, '登录失败时不应留下凭据')
    const signedIn = await act({ kind: 'oj-sign-in', password: SECRET })
    assert.equal(signedIn.ok, true, signedIn.message)
    assert.deepEqual(stored, kind === 'domjudge' ? [] : [token])
    assert.ok(![SECRET, token].some((text) => JSON.stringify(signedIn).includes(text)), '返回的内容不应包含密码与登录状态')
    assert.deepEqual(await kept(), { configured: true, source: 'memory', signedIn: true })
    const before = oj.requests.length
    assert.equal((await login()).ok, true)
    if (kind !== 'domjudge') assert.ok(!oj.requests.slice(before).some((line) => /login$/.test(line)), '之后不应再用密码登录')
    if (kind === 'syncoj') {
      assert.deepEqual(oj.issued, [{ name: '算砚面板', contest_ids: null, expires_days: 7 }])
      assert.ok(oj.requests.includes('POST /api/v1/admin/logout'))
    }

    // 登录状态属于一个账号，换了账号或地址就不能再用。
    await connect({ kind, base: oj.base, user: 'other' })
    assert.deepEqual(await kept(), { configured: false })
    await connect({ kind, base: oj.base, user: '' })
    await assert.rejects(act({ kind: 'oj-sign-in', password: SECRET }), /用户名/)

    // 整段粘贴浏览器复制的请求。
    const header = kind === 'hoj' ? 'Authorization' : kind === 'syncoj' ? 'Authorization: Bearer' : 'Cookie'
    const request = `curl '${oj.base}/api/x' \\\n  -H 'Accept: */*' \\\n  -H '${header}${header.includes(':') ? '' : ':'} ${token}' \\\n  --compressed`
    await act({ kind: 'oj-credential-set', value: request, token: true })
    assert.equal(stored.at(-1), token, '只应保存登录状态')
    const direct = await login()
    assert.equal(direct.ok, true, direct.message)
    await act({ kind: 'oj-credential-set', value: token.replace(/.$/, 'X'), token: true })
    const expired = await login()
    assert.equal(expired.ok, false)
    assert.match(expired.message, /失效|过期|无效/)
    await act({ kind: 'oj-credential-clear' })
    assert.deepEqual(await kept(), { configured: false })
    for (const text of savedTexts(home)) assert.ok(![SECRET, token].some((secret) => text.includes(secret)))
  })
}

test('粘贴登录信息：从浏览器能复制的各种内容中识别 Cookie 与 Token', () => {
  const cookie = 'sid=abc; sid.sig=d-e_f'
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.s-g_1'
  const url = 'https://oj.example.com/api/x'
  const curl = (...args) => [`curl '${url}'`, "-H 'accept: */*'", ...args, '--compressed'].join(' \\\n  ')
  for (const [name, text] of Object.entries({
    '单独的 Cookie': cookie,
    '带名称': `Cookie: ${cookie}`,
    'cURL 的 -H': curl(`-H 'cookie: ${cookie}'`),
    'cURL 的 -b': curl(`-b '${cookie}'`),
    'cURL 的 $ 引号': curl(`-H $'cookie: ${cookie.replace('=', '\\u003d')}'`),
    'Windows 的 cURL': `curl ^"${url}^" ^\r\n  -H ^"accept: */*^" ^\r\n  -b ^"${cookie}^" ^\r\n  --compressed`,
    fetch: `fetch("${url}", {\n  "headers": {\n    "accept": "*/*",\n    "cookie": "${cookie}"\n  },\n  "method": "GET"\n});`,
    PowerShell: `$session.Cookies.Add((New-Object System.Net.Cookie("sid", "abc", "/", "oj.example.com")))\n$session.Cookies.Add((New-Object System.Net.Cookie("sid.sig", "d-e_f", "/", "oj.example.com")))`,
    '请求头': `GET /api/x HTTP/1.1\r\nHost: oj.example.com\r\nCookie: ${cookie}\r\nAccept: */*`,
    '值在下一行的请求头': `accept\n*/*\ncookie\n${cookie}\nhost\noj.example.com`,
    '响应头': 'Set-Cookie: sid=abc; Path=/; HttpOnly\nSet-Cookie: sid.sig=d-e_f; Path=/',
    'Cookie 表格': 'sid\tabc\toj.example.com\t/\tSession\t6\nsid.sig\td-e_f\toj.example.com\t/\tSession\t12',
    'cookies.txt': '# Netscape HTTP Cookie File\n#HttpOnly_oj.example.com\tFALSE\t/\tTRUE\t0\tsid\tabc\noj.example.com\tFALSE\t/\tTRUE\t0\tsid.sig\td-e_f',
    JSON: JSON.stringify([{ name: 'sid', value: 'abc', path: '/' }, { name: 'sid.sig', value: 'd-e_f' }]),
  })) assert.equal(readLogin('hydro', text), cookie, name)
  assert.equal(readLogin('hydro', 'abc'), 'sid=abc')
  assert.equal(readLogin('qduoj', ' abc\n'), 'sessionid=abc')

  for (const text of [jwt, `Bearer ${jwt}`, `"${jwt}"`, `Authorization: ${jwt}`, `token\t${jwt}`, `{"token":"${jwt}"}`,
    curl(`-H 'Authorization: ${jwt}'`, "-b 'lang=zh'"), `accept: */*\nauthorization: ${jwt}\nhost: oj.example.com`]) assert.equal(readLogin('hoj', text), jwt, text)
  for (const text of [TOKEN, `Bearer ${TOKEN}`, `export SYNCOJ_TOKEN='${TOKEN}'`]) assert.equal(readLogin('syncoj', text), TOKEN, text)

  assert.throws(() => readLogin('hoj', curl(`-b '${cookie}'`)), /不在 Cookie 里/)
  assert.throws(() => readLogin('syncoj', curl("-H 'Authorization: Bearer session-value'")), /syncoj_/)
  for (const text of ['', url, curl(), '你好', `{"a":1}`]) assert.throws(() => readLogin('hydro', text), /没有找到 Cookie/, text)
  assert.throws(() => readLogin('hydro', curl("-H 'x-secret: s3cret'")), (error) => !error.message.includes('s3cret'))
})

test('HOJ：密码登录后携带令牌直传，默认私有', async (t) => {
  const { service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const login = await service.act({ kind: 'oj-login', id: 'oj' })
  assert.match(login.message, /已登录 root/)
  const preview = await service.act({ kind: 'publish', dir: 'apple', profileId: 'oj', pid: 'X9' })
  assert.match(preview.command.stdout, /"problemId": "X9"[\s\S]*私有/)
  assert.equal(oj.problems.length, 0)
  const { job } = await publish({ pid: 'X9' })
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.equal(oj.problems[0].problem.problemId, 'X9')
  assert.equal(oj.problems[0].problem.auth, 2)
  assert.equal(oj.problems[0].problem.author, 'root')
  assert.match(job.message, /核对通过/)
  assert.ok(oj.problems[0].languages.every((entry) => entry.id === 1), '不应选中其他 OJ 的同名语言')
  assert.ok(oj.problems[0].codeTemplates.every((entry) => entry.lid === 1))
  const again = await publish({ pid: 'X9' })
  assert.equal(again.job.status, 'failed', 'HTTP 200 中的业务失败也应视为失败')
  assert.match(again.job.message, /已存在/)
})

/** 发布之后修改本地题目：时限、题面、一个答案，并去掉最后一个测试点。 */
function revise(home) {
  const file = (name) => join(home, 'ws/apple', name)
  const spec = JSON.parse(readFileSync(file('spec.json'), 'utf8'))
  const last = spec.cases.pop()
  writeFileSync(file('spec.json'), JSON.stringify({ ...spec, time: '2000ms' }))
  writeFileSync(file('problem.md'), readFileSync(file('problem.md'), 'utf8').replace('最少', '至少'))
  writeFileSync(file('data/1.out'), '77\n')
  for (const name of [last.input, last.output]) rmSync(file(`data/${name}`))
  return [last.input, last.output]
}

test('Hydro：核对线上题目，确认差异后更新，不动没有写在本地的设置', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const compare = () => service.act({ kind: 'oj-compare', dir: 'apple', profileId: 'oj', pid: 'T1' })
  const update = (input) => publish({ kind: 'oj-update', dir: 'apple', pid: 'T1', ...input })
  assert.match((await compare()).message, /没有找到题目 T1/)
  await publish({ pid: 'T1' })
  const problem = () => oj.problems.get('T1')
  assert.equal((await compare()).comparison.same, true)

  // 在网页上添加的内容
  problem().data['config.yaml'] = Buffer.from(`${problem().data['config.yaml']}langs:\n  - cc.cc14\n`)
  problem().statements.push({ name: 'en.md', lang: 'en', content: 'English' })
  problem().ctdocs = [{ title: '春季赛' }]
  assert.equal((await compare()).comparison.same, true)

  const removed = revise(home)
  const { comparison, command } = await compare()
  assert.deepEqual(comparison.changes.map((entry) => entry.name).sort(), ['1.out', '时限', '测试点与分值', '题面'].sort())
  assert.deepEqual([...comparison.extras].sort(), [...removed].sort())
  assert.ok(comparison.warnings.some((text) => text.includes('春季赛')))
  assert.doesNotMatch(command.stdout, /\[compare\]/)
  assert.ok(!JSON.stringify([comparison, command]).includes(SECRET))
  assert.deepEqual(problem().data['1.out'], readFileSync(join(DEMO, 'data/1.out')), '核对不应改动线上内容')

  await assert.rejects(service.act({ kind: 'oj-update', dir: 'apple', profileId: 'oj', pid: 'T1' }), /请先核对/)
  problem().title = '别人刚改的标题'
  assert.match((await update({ expect: comparison.fingerprint })).job.message, /有变化，没有更新/)
  assert.equal(problem().title, '别人刚改的标题')

  const { job, outcome } = await update({ expect: (await compare()).comparison.fingerprint })
  assert.match(outcome.message, /开始更新/)
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.match(job.message, /核对通过/)
  assert.equal(String(problem().data['1.out']), '77\n')
  assert.match(String(problem().data['config.yaml']), /2000ms[\s\S]*cc\.cc14/)
  assert.deepEqual([problem().title, problem().hidden], ['果园分装', true])
  assert.match(problem().statements[0].content, /至少/)
  assert.equal(problem().statements[1].content, 'English')
  assert.ok(removed.every((name) => name in problem().data), '没有勾选时保留多出的文件')

  const [backup] = readdirSync(join(home, 'data/backups'))
  const saved = unzip(readFileSync(join(home, 'data/backups', backup)))
  assert.deepEqual(saved['testdata/1.out'], readFileSync(join(DEMO, 'data/1.out')))
  assert.equal(JSON.parse(saved['problem.json']).title, '别人刚改的标题')

  const rest = (await compare()).comparison
  assert.equal(rest.same, true)
  assert.equal((await update({ expect: rest.fingerprint, deleteExtra: true })).job.status, 'ok')
  assert.ok(removed.every((name) => !(name in problem().data)))

  writeFileSync(join(home, 'ws/apple/data/1.out'), '78\n')
  oj.refuseWrites = true
  const failed = await update({ expect: (await compare()).comparison.fingerprint })
  assert.equal(failed.job.status, 'failed')
  assert.match(failed.job.message, /更新中断.*备份在/)
})

test('批量发布：先核对，只新建与覆盖确认过的，编号重复时不发布', async (t) => {
  const { home, service, connect } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  const spec = (name) => join(home, 'ws', name, 'spec.json')
  for (const [name, pid] of [['pear', 'P2'], ['plum', 'P2'], ['fig', 'P4']]) {
    cpSync(DEMO, join(home, 'ws', name), { recursive: true })
    writeFileSync(spec(name), readFileSync(spec(name), 'utf8').replace('P1001', pid))
  }
  const batch = async (action) => {
    await service.act({ profileId: 'oj', ...action })
    while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
    return service.batch.job
  }
  const dirs = ['apple', 'pear', 'plum', 'fig']
  // 新建的题目不需要凭据就能核对，发布需要。
  assert.equal((await batch({ kind: 'batch-publish-plan', dirs: ['apple'] })).items[0].plan.change, 'create')
  assert.equal(oj.requests.length, 0)
  await assert.rejects(service.act({ kind: 'batch-publish', profileId: 'oj', items: [{ dir: 'apple' }] }), /还没有登录/)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })

  const plan = await batch({ kind: 'batch-publish-plan', dirs })
  assert.deepEqual(plan.items.map((item) => item.status), ['ok', 'ok', 'failed', 'ok'])
  assert.match(plan.items[2].message, /编号 P2 与 pear 相同/)
  const done = await batch({ kind: 'batch-publish', items: [{ dir: 'apple' }, { dir: 'pear' }] })
  assert.deepEqual([done.status, done.done, ...done.items.map((item) => item.status)], ['done', 2, 'ok', 'ok'], JSON.stringify(done))
  assert.deepEqual([...oj.problems.keys()], ['P1001', 'P2'])
  assert.equal(oj.problems.get('P2').hidden, true)

  revise(home)
  const next = await batch({ kind: 'batch-publish-plan', dirs: ['apple', 'pear', 'fig'] })
  assert.deepEqual(next.items.map((item) => item.plan.change), ['update', 'same', 'create'])
  const { pid, expect, changes } = next.items[0].plan
  assert.ok(changes.length > 0)
  // 核对之后线上又变了，不能覆盖。
  oj.problems.get('P1001').title = '别人改的'
  const refused = await batch({ kind: 'batch-publish', items: [{ dir: 'apple', pid, expect }, { dir: 'fig' }] })
  assert.deepEqual(refused.items.map((item) => item.status), ['failed', 'ok'], JSON.stringify(refused.items))
  assert.equal(oj.problems.get('P1001').title, '别人改的')
  const again = (await batch({ kind: 'batch-publish-plan', dirs: ['apple'] })).items[0].plan
  assert.equal((await batch({ kind: 'batch-publish', items: [{ dir: 'apple', pid, expect: again.expect }] })).items[0].status, 'ok')
  assert.equal(oj.problems.get('P1001').title, '果园分装')
  assert.ok(!JSON.stringify(service.batch.job).includes(SECRET))
})

test('编号规则中的变量', () => {
  const ids = (kind, rule, problems, used = []) => assignIds(kind, rule, problems, used).items
  const [apple, metro, chinese] = [{ path: 'w1/apple', difficulty: 2 }, { path: 'w1/last-metro' }, { path: '练习/2048', difficulty: 3 }]
  assert.deepEqual(ids('qduoj', '{{ 英文名 }}', [apple, metro]).map(({ id }) => id), ['apple', 'last-metro'])
  // Hydro 不接受连字符与下划线，HOJ 保存为大写。
  assert.equal(ids('hydro', '{{英文名}}', [metro])[0].id, 'lastmetro')
  assert.equal(ids('hoj', '{{目录}}_{{英文名}}', [apple])[0].id, 'W1_APPLE')
  // 编号按各题填好变量后的样子分别计数。
  assert.deepEqual(ids('hoj', 'D{{难度}}X{{编号:01}}', [apple, chinese, apple], ['d2x01']).map(({ id }) => id), ['D2X02', 'D3X01', 'D2X03'])
  assert.equal(ids('hoj', 'X{{编号}}', [apple])[0].id, 'X1001')
  // 没有编号变量时不自动改名：线上已有的可能就是这道题。
  assert.deepEqual(assignIds('qduoj', '{{英文名}}', [apple], ['Apple', 'apple2']), { items: [{ id: 'apple', exists: true }], next: 'apple3' })
  assert.match(ids('qduoj', '{{英文名}}', [apple, { path: 'w2/apple' }])[1].problem, /与前面的题目相同/)
  assert.match(ids('hoj', '{{难度}}{{编号}}', [metro])[0].problem, /难度不能用在编号中/)
  assert.match(ids('hoj', '{{目录}}{{编号}}', [chinese])[0].problem, /目录不能用在编号中/)
  assert.match(ids('hydro', '{{英文名}}', [chinese])[0].problem, /不符合 Hydro 的要求/)
  assert.match(ids('hoj', '{{英文名}}', [{ path: 'a'.repeat(33) }])[0].problem, /超过 32 个字符/)
  assert.equal(detectRule(['T1', 'T2', 'P1003', 'P1002', 'P20001']), 'P1002')
})

test('编排题目编号：默认接着 OJ 上的编号，填了规则时按规则', async (t) => {
  const { home, service, connect } = workbench(t)
  const oj = await hydro(t, home)
  const profile = { kind: 'hydro', base: oj.base }
  await connect(profile)
  const spec = join(home, 'ws', 'apple', 'spec.json')
  const own = JSON.parse(readFileSync(spec, 'utf8'))
  for (const name of ['pear', 'plum']) {
    cpSync(DEMO, join(home, 'ws', name), { recursive: true })
    writeFileSync(join(home, 'ws', name, 'spec.json'), JSON.stringify({ ...own, pid: undefined }))
  }
  const plan = async () => (await service.act({ kind: 'oj-next-ids', profileId: 'oj', dirs: ['apple', 'pear', 'plum'] })).nextIds
  const ids = ({ items }) => items.map((item) => item.id)
  // 没有登录：不联系 OJ，避开其他题目写明的编号。
  const offline = await plan()
  assert.deepEqual([ids(offline), offline.next, offline.source, offline.checked], [['P1001', 'P1002', 'P1003'], 'P1004', 'default', false])
  assert.equal(oj.requests.length, 0)

  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  for (const [index, pid] of ['T1', 'P1001', 'P1003', 'P1002', '42'].entries()) oj.problems.set(pid, { docId: 38 + index, title: pid })
  const found = await plan()
  assert.deepEqual([ids(found), found.from, found.source, found.checked], [['P1001', 'P1004', 'P1005'], 'P1001', 'detected', true])
  assert.deepEqual(found.items.map((item) => item.exists), [true, false, false])

  await connect({ ...profile, idRule: 'x0998' })
  const ruled = await plan()
  assert.deepEqual([ids(ruled), ruled.next, ruled.source], [['x0998', 'x0999', 'x1000'], 'x1001', 'rule'])
  await service.act({ kind: 'batch-publish-plan', profileId: 'oj', dirs: ['apple', 'pear'] })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  await service.act({ kind: 'batch-publish', profileId: 'oj', items: service.batch.job.items.map(({ name, plan: { pid } }) => ({ dir: name, pid })) })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  assert.deepEqual([...oj.problems.keys()].slice(-2), ['x0998', 'x0999'], JSON.stringify(service.batch.job))
  assert.equal(ids(await plan())[0], 'x1000')

  await connect({ ...profile, idRule: '{{英文名}}' })
  oj.problems.set('pear', { docId: 60, title: 'pear' })
  // 刚读取过的编号会再用一分钟，重新保存连接时读取新的。
  assert.deepEqual((await plan()).items.map(({ id, exists }) => [id, exists]), [['apple', false], ['pear', true], ['plum', false]])
  for (const [idRule, reason] of [['1001', /以字母开头/], ['abc', /以数字结尾/], ['{{题名}}', /不能使用 \{\{题名\}\}/], ['P{{编号}}{{编号}}', /只能使用一次/], ['题{{编号}}', /只能用字母/], ['P{{编号:a}}', /冒号后面/]]) {
    await assert.rejects(connect({ ...profile, idRule }), reason)
  }
})

for (const [kind, start] of [['hoj', hoj], ['domjudge', domjudge], ['qduoj', qduoj]]) {
  test(`编排题目编号：读取 ${kind} 上已有的编号`, async (t) => {
    const { home, service, connect, publish } = workbench(t)
    const oj = await start(t, home)
    await connect({ kind, base: oj.base, idRule: 'P1001' })
    await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
    for (const pid of ['P1001', 'P1002', 'P1004']) await publish({ pid })
    // 只看线上的，不靠本机的发布记录。
    rmSync(join(home, 'ws', 'apple', '.aho'), { recursive: true })
    const { nextIds } = await service.act({ kind: 'oj-next-ids', profileId: 'oj', dirs: ['apple'] })
    assert.deepEqual([nextIds.items[0].id, nextIds.next, nextIds.checked], ['P1003', 'P1005', true], JSON.stringify(nextIds))
  })
}

test('编排题目编号：HOJ 的团队只看团队中的编号，不含团队简称', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  const team = { id: 7, name: '高一信息班' }
  await connect({ kind: 'hoj', base: oj.base, idRule: 'X1001' })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  cpSync(DEMO, join(home, 'ws', 'pear'), { recursive: true })
  const next = async (at) => (await service.act({ kind: 'oj-next-ids', profileId: 'oj', dirs: ['apple'], ...at })).nextIds.items[0].id
  await publish({ pid: 'X1001', team })
  assert.deepEqual([await next({ team }), await next({})], ['X1002', 'X1001'])
  await service.act({ kind: 'batch-publish-plan', profileId: 'oj', team, dirs: ['pear'] })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  const [{ plan }] = service.batch.job.items
  assert.equal(plan?.pid, 'X1002', JSON.stringify(service.batch.job))
  await service.act({ kind: 'batch-publish', profileId: 'oj', team, items: [{ dir: 'pear', pid: plan.pid }] })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  assert.deepEqual(oj.problems.map((entry) => entry.problem.problemId), ['CLASS1X1001', 'CLASS1X1002'])
  assert.deepEqual([await next({ team }), await next({})], ['X1003', 'X1001'])
})

test('语言映射：按名称与编译命令给出初始对应', () => {
  const list = (...rows) => rows.map(([name, command = '']) => ({ id: name, name, command }))
  const hojLanguages = list(['C', 'gcc -std=c11'], ['C With O2', 'gcc -O2 -std=c11'], ['C++', 'g++ -std=c++14'], ['C++ With O2', 'g++ -O2 -std=c++14'], ['C++ 17 With O2', 'g++ -O2 -std=c++17'], ['Java'], ['Python3'], ['Python2'], ['Golang'], ['C#'], ['PyPy2'], ['PyPy3'], ['JavaScript Node'])
  const found = suggestLanguages('hoj', hojLanguages)
  assert.deepEqual(found, { submit: ['cpp'], ids: { cpp: ['C++ With O2'], c: ['C With O2'], java: ['Java'], kotlin: [], python: ['Python3', 'PyPy3'] } })
  // 其他 OJ 原来允许全部语言；没有编译命令时按名称对应。
  assert.deepEqual(suggestLanguages('qduoj', list(['C'], ['C++'], ['Golang'])), { submit: ['cpp', 'c'], ids: { cpp: ['C++'], c: ['C'], java: [], kotlin: [], python: [] } })
})

/** 连接、登录并读取语言，返回改映射与查看它的办法。 */
async function mapped({ service, connect }, kind, oj) {
  const profile = { kind, base: oj.base }
  await connect(profile)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const read = () => service.act({ kind: 'oj-languages', id: 'oj' })
  const first = await read()
  assert.equal(first.ok, true, first.message)
  const save = (choice) => service.act({ kind: 'oj-languages-save', id: 'oj', choice })
  const languages = async () => (await service.state()).oj.profiles[0].languages
  return { profile, read, save, languages }
}

test('语言映射：HOJ 按映射写入允许的语言，题目自己写明的优先', async (t) => {
  const bench = workbench(t)
  const { home, service, connect, publish } = bench
  const oj = await hoj(t)
  oj.languages.push({ id: 2, name: 'C++ With O2', oj: 'ME', compileCommand: 'g++ -O2 -std=c++14' }, { id: 3, name: 'PyPy3', oj: 'ME' })
  const { profile, read, save, languages } = await mapped(bench, 'hoj', oj)
  const { online, ids, submit } = await languages()
  assert.deepEqual([online.map(({ id }) => id), ids.cpp, submit], [['C++', 'C++ With O2', 'PyPy3'], ['C++ With O2'], ['cpp']])

  const spec = join(home, 'ws/apple/spec.json')
  const write = (named) => writeFileSync(spec, JSON.stringify({ ...JSON.parse(readFileSync(spec, 'utf8')), languages: named }))
  const publishedWith = async (pid) => {
    const { job } = await publish({ pid })
    assert.equal(job.status, 'ok', JSON.stringify(job))
    return oj.problems.at(-1).languages.map((entry) => entry.id)
  }
  await save({ submit: ['cpp', 'python'], ids: { cpp: ['C++ With O2'], python: ['PyPy3'] } })
  write(undefined)
  assert.deepEqual(await publishedWith('X1'), [2, 3])
  write(['C++'])
  assert.deepEqual(await publishedWith('X2'), [2], '与本地语言同名时换成映射中的语言')
  write(['PyPy3'])
  assert.deepEqual(await publishedWith('X3'), [3])
  write(undefined)

  // 编辑连接时保留映射，换成另一台服务器后不再使用。
  await connect({ ...profile, name: '新名称' })
  assert.deepEqual((await languages()).submit, ['cpp', 'python'])
  await connect({ ...profile, base: 'https://hoj.example.com' })
  assert.equal(await languages(), undefined)
  await connect(profile)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  await read()
  await save({ submit: ['cpp'], ids: { cpp: ['C++ With O2'] } })

  // OJ 上去掉这种语言后，发布前停止；重新读取时从映射中去掉。
  oj.languages.length = 0
  const { job } = await publish({ pid: 'X4' })
  assert.match(job.message, /没有这些语言，未创建题目: C\+\+ With O2/)
  assert.match((await read()).message, /没有原来选择的 C\+\+ With O2/)
  assert.deepEqual((await languages()).ids.cpp, [])
  assert.match((await publish({ pid: 'X4' })).job.message, /没有允许提交的语言/)

  await assert.rejects(save({ submit: ['cpp'], ids: { cpp: [] } }), /至少要允许/)
  await assert.rejects(save({ submit: ['go'], ids: {} }), /没有这种本地语言/)
  await assert.rejects(save({ submit: ['cpp'], ids: { cpp: ['Rust'] } }), /OJ 上没有这种语言：Rust/)
  await save(null)
  assert.equal(await languages(), undefined)
  assert.deepEqual(await publishedWith('X4'), [1])
})

test('语言映射：Hydro 写入 langs 与时限倍数，核对时没有差异', async (t) => {
  const bench = workbench(t)
  const { home, service, publish } = bench
  const oj = await hydro(t, home)
  const { save, languages } = await mapped(bench, 'hydro', oj)
  const { online, ids } = await languages()
  assert.ok(!online.some(({ id }) => id === 'cc'), '分类不能提交')
  assert.deepEqual([ids.cpp, ids.python], [['cc.cc14o2'], ['py.pypy310']])
  const preview = await service.act({ kind: 'publish', dir: 'apple', profileId: 'oj' })
  assert.match(preview.command.stdout, /允许提交: cc\.cc14o2、c、py\.pypy310/)
  await save({ submit: ['cpp'], ids: { cpp: ['cc.cc14o2', 'cc.cc17o2'], python: ['py.pypy310'] } })
  const { job } = await publish({})
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.match(job.message, /核对通过/)
  const config = oj.problems.get('P1001').data['config.yaml'].toString()
  assert.match(config, /^langs:\n  - cc\.cc14o2\n  - cc\.cc17o2\nscore/m)
  assert.match(config, /^  py\.pypy310: 2$/m)
  const { comparison } = await comparer(service, publish).compare({ pid: 'P1001' })
  assert.equal(comparison.same, true, JSON.stringify(comparison.changes))

  oj.languages = { 'C(c)': 'gcc foo.c' }
  assert.match((await publish({ pid: 'P7' })).job.message, /没有这些语言，未发布: cc\.cc14o2、cc\.cc17o2/)
  assert.equal(oj.problems.has('P7'), false)
})

test('语言映射：QDUOJ 只写入选中的语言，DOMjudge 不需要映射', async (t) => {
  const bench = workbench(t)
  const { service, connect, publish } = bench
  const oj = await qduoj(t)
  oj.languages = ['Python3', 'Golang']
  const { save, languages } = await mapped(bench, 'qduoj', oj)
  assert.deepEqual((await languages()).submit, ['cpp', 'c', 'python'])
  await save({ submit: ['python'], ids: { cpp: ['C++'], python: ['Python3'] } })
  const { job } = await publish({})
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.deepEqual(oj.problems[0].languages, ['C++', 'Python3'], '标程的语言总是允许')
  await connect({ kind: 'domjudge', base: oj.base })
  assert.equal(await languages(), undefined)
  await assert.rejects(service.act({ kind: 'oj-languages', id: 'oj' }), /不需要映射/)
})

test('批量发布：连续三道失败后不再继续', async (t) => {
  const { home, service, connect } = workbench(t)
  const oj = await hydro(t, home, { importFails: true })
  await connect({ kind: 'hydro', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: 'wrong' })
  const dirs = ['a', 'b', 'c', 'd']
  for (const name of dirs) cpSync(DEMO, join(home, 'ws', name), { recursive: true })
  await service.act({ kind: 'batch-publish', profileId: 'oj', items: dirs.map((dir) => ({ dir })) })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  const { status, message, items } = service.batch.job
  assert.equal(status, 'failed')
  assert.match(message, /连续 3 道失败/)
  assert.deepEqual(items.map((item) => item.status), ['failed', 'failed', 'failed', 'skipped'])
})

test('批量发布：题目自身的问题不影响核对其余题目', async (t) => {
  const { home, service, connect } = workbench(t)
  await connect({ kind: 'hydro', base: 'http://127.0.0.1:9' })
  const dirs = ['a', 'b', 'c', 'd']
  for (const name of dirs) cpSync(DEMO, join(home, 'ws', name), { recursive: true })
  for (const name of dirs.slice(0, 3)) rmSync(join(home, 'ws', name, 'data/3.in'))
  await service.act({ kind: 'batch-publish-plan', profileId: 'oj', dirs })
  while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
  const { status, items } = service.batch.job
  assert.deepEqual([status, ...items.map((item) => item.status)], ['done', 'failed', 'failed', 'failed', 'ok'], JSON.stringify(items))
  assert.ok(items.every((item) => !('local' in item)))
})

test('HOJ：核对线上题目，更新时保留语言、代码模板与可见性', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  await publish({ pid: 'X9' })
  const [entry] = oj.problems
  entry.languages = [{ id: 1, name: 'C++' }, { id: 8, name: 'Python3' }]
  entry.problem.auth = 3
  const compare = async () => (await service.act({ kind: 'oj-compare', dir: 'apple', profileId: 'oj', pid: 'X9' })).comparison
  assert.equal((await compare()).same, true)

  const removed = revise(home)
  const comparison = await compare()
  assert.deepEqual(comparison.changes.map((change) => change.name).sort(), ['1.out', '时限', '测试点与分值', '题目描述'].sort())
  assert.deepEqual([comparison.extrasRemoved, [...comparison.extras].sort()], [true, [...removed].sort()])
  assert.ok(comparison.warnings.some((text) => text.includes('比赛')))
  const templates = entry.codeTemplates
  const { job } = await publish({ kind: 'oj-update', dir: 'apple', pid: 'X9', expect: comparison.fingerprint })
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.match(job.message, /核对通过/)
  assert.deepEqual([entry.problem.timeLimit, entry.problem.auth, String(entry.files['1.out'])], [2000, 3, '77\n'])
  assert.deepEqual(entry.languages.map((language) => language.id), [1, 8])
  assert.deepEqual(entry.codeTemplates, templates)
  assert.ok(!(removed[0] in entry.files))
  assert.equal(readdirSync(join(home, 'data/backups')).length, 1)
})

test('SyncOJ：选场次、预演与发布，覆盖和进行中的场次分别确认', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await syncoj(t, home)
  // SyncOJ 只用令牌，填写的用户名不保存
  const saved = await connect({ kind: 'syncoj', base: oj.base })
  assert.equal(saved.state.oj.profiles[0].user, 'root')
  const login = () => service.act({ kind: 'oj-login', id: 'oj' })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: 'wrong' })
  assert.match((await login()).message, /访问令牌无效或已吊销/)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: TOKEN })
  assert.match((await login()).message, /令牌有效，SyncOJ 0\.7\.0，可以访问 3 个场次/)

  const listed = await service.act({ kind: 'syncoj-contests', id: 'oj' })
  assert.deepEqual(listed.contests.map((entry) => [entry.id, entry.name, entry.status]), [[3, '春季赛', 'draft'], [4, '期中', 'running'], [5, '期末', 'draft']])
  assert.doesNotMatch(listed.command.stdout, /\[contests\]/)

  const single = { kind: 'syncoj-publish', dir: 'apple' }
  const dry = (contestId) => service.act({ ...single, profileId: 'oj', contestId })
  const { preview } = await dry(3)
  assert.ok(preview.reminders.some((text) => text.includes('solution.md')), '预演应带上检查的提醒')
  assert.deepEqual([preview.contest.name, preview.inProgress, preview.problems[0].ident, preview.problems[0].exists], ['春季赛', false, 'apple', false])
  assert.equal((await dry(5)).preview.inProgress, true, '处于考试时间内也算进行中')
  assert.equal(oj.applied.length, 0, '预演不应写入场次')

  const first = await publish({ ...single, contestId: 3 })
  assert.equal(first.job.status, 'ok', JSON.stringify(first.job))
  assert.match(first.job.message, /新建 1 道，覆盖 0 道/)
  assert.ok(first.seen.size > 1, '应回显多个步骤')
  assert.ok(!JSON.stringify([listed, first]).includes(TOKEN))

  assert.match((await publish({ ...single, contestId: 3 })).job.message, /场次中已有题目 apple/)
  assert.equal((await dry(3)).preview.problems[0].exists, true)
  assert.equal((await publish({ ...single, contestId: 3, overwrite: true })).job.status, 'ok')
  assert.deepEqual([oj.applied.at(-1).items[0].action, oj.applied.at(-1).confirmed], ['update', false])
  assert.equal((await publish({ ...single, contestId: 3, ident: 'pear' })).job.status, 'ok')
  assert.deepEqual(oj.applied.at(-1).items[0], { key: 'problems[0]', ident: 'pear', action: 'create' })

  const plan = await contestPlan(home, service)
  const whole = { kind: 'syncoj-publish', plan: plan.id, contestId: 4 }
  assert.match((await publish({ ...whole, overwrite: true })).job.message, /正在进行/)
  assert.equal(oj.applied.length, 3)
  const { job } = await publish({ ...whole, running: true })
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.deepEqual([job.problem, job.contest], ['春季赛', 'spring'])
  assert.deepEqual(oj.applied.at(-1).items.map((item) => item.ident), ['pear', 'fig'])
  assert.equal((await publish({ ...whole, running: true, overwrite: true })).job.status, 'ok')
  assert.equal(oj.applied.at(-1).confirmed, true)
})

test('SyncOJ：服务器太旧、场次不可用、预演后开赛与写入中断', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await syncoj(t, home)
  await connect({ kind: 'syncoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: TOKEN })
  const input = { kind: 'syncoj-publish', dir: 'apple', contestId: 5 }
  oj.api = undefined
  assert.match((await publish(input)).job.message, /版本太旧（0\.7\.0）/)
  assert.ok(oj.requests.every((line) => line.endsWith('/healthz')))
  oj.api = 2
  assert.match((await publish(input)).job.message, /请更新工作台/)
  oj.api = 1
  assert.match((await publish({ ...input, contestId: 9 })).job.message, /没有找到场次 9/)
  oj.problems.get(5).add('apple')
  oj.failApply = 'started'
  assert.match((await publish({ ...input, overwrite: true })).job.message, /场次刚刚开始，没有写入/)
  oj.failApply = 'drop'
  assert.match((await publish({ ...input, overwrite: true, running: true })).job.message, /结果未知/)
  assert.equal(oj.applied.length, 0)

  const act = (change) => service.act({ ...input, profileId: 'oj', ...change })
  await assert.rejects(act({ contestId: 0 }), /请选择场次/)
  await assert.rejects(act({ plan: 'spring' }), /一道题或一个比赛/)
  await assert.rejects(act({ ident: '../x' }), /标识无效/)
  await assert.rejects(service.act({ kind: 'publish', dir: 'apple', profileId: 'oj' }), /先选择场次/)
  await assert.rejects(service.act({ kind: 'oj-compare', dir: 'apple', profileId: 'oj' }), /用「预演」核对/)
})

/** 改写本地的标题。 */
function retitle(home, title) {
  const file = join(home, 'ws/apple/spec.json')
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file)), title }))
}

/** 某道题更新前的备份的内容。 */
function backups(home, name) {
  const dir = join(home, 'data/backups')
  return readdirSync(dir).filter((file) => file.startsWith(`${name}-`)).map((file) => readFileSync(join(dir, file)))
}

/** 在面板里核对与更新 apple 的方法。 */
function comparer(service, publish) {
  const input = { dir: 'apple', profileId: 'oj' }
  return {
    compare: (more) => service.act({ kind: 'oj-compare', ...input, ...more }),
    update: async (more) => (await publish({ kind: 'oj-update', ...input, ...more })).job,
  }
}

const FUTURE = { start: '2035-03-01T08:30', durationHours: 3.5 }

test('DOMjudge：导入题库，编号重复时停止，核对后更新，创建比赛', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await domjudge(t)
  await connect({ kind: 'domjudge', base: `${oj.base}/` })
  const login = () => service.act({ kind: 'oj-login', id: 'oj' })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: 'wrong' })
  assert.match((await login()).message, /用户名或密码错误/)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  oj.roles = ['jury']
  assert.match((await login()).message, /没有 admin 角色/)
  oj.roles = ['admin']
  assert.match((await login()).message, /可以导入题目/)

  oj.requests.length = 0
  assert.equal((await service.act({ kind: 'publish', dir: 'apple', profileId: 'oj' })).ok, true)
  assert.deepEqual(oj.requests, [], '预演不发送请求')
  const { job } = await publish({})
  assert.equal(job.status, 'ok', job.message)
  assert.match(job.message, /编号 P1001。核对通过/)
  assert.doesNotMatch(job.command.stdout, /\[published\]|No jury solutions/)
  const names = Object.keys(oj.uploads[0]).filter((name) => /^data\/secret\/.+\.in$/.test(name)).sort()
  assert.deepEqual([names.length, names[1]], [25, 'data/secret/02.in'], 'DOMjudge 按文件名的字符顺序评测')
  assert.match((await publish({})).job.message, /P1001 已存在/)

  const { compare, update } = comparer(service, publish)
  assert.equal((await compare()).comparison.same, true)
  retitle(home, '新标题')
  oj.contests.set('demo', { name: '热身赛', start_time: '2020-01-01T08:00:00+08:00', problems: [{ id: 'P1001', label: 'A' }] })
  const { comparison } = await compare()
  assert.deepEqual(comparison.changes.map((change) => change.name), ['标题', '题面'])
  assert.match(comparison.warnings.join(), /热身赛（已开始）.*立即影响比赛/)
  assert.equal(oj.uploads.length, 1, '核对不改动线上')
  assert.equal((await update({ expect: '0'.repeat(16) })).status, 'failed')
  assert.equal(oj.uploads.length, 1)
  assert.match((await update({ expect: comparison.fingerprint })).message, /核对通过/)
  assert.equal(oj.problems.get('P1001').name, '新标题')
  assert.deepEqual(Object.keys(unzip(backups(home, 'domjudge-P1001')[0])), ['P1001.zip'])
  assert.match((await compare({ pid: 'NOPE' })).message, /没有编号为 NOPE 的题目/)

  const plan = { ...await contestPlan(home, service), ...FUTURE, rule: 'acm' }
  await assert.rejects(publish({ ...plan, rule: 'oi' }), /不支持这种赛制/)
  assert.match((await publish(plan)).job.message, /没有这些题目，未创建比赛: T2、T1/)
  assert.equal(oj.contests.size, 1)
  for (const dir of ['pear', 'fig']) assert.equal((await publish({ dir })).job.status, 'ok')
  const created = (await publish(plan)).job
  assert.equal(created.status, 'ok', created.message)
  const contest = oj.contests.get('spring-20350301')
  assert.deepEqual([contest.name, contest.duration, contest.problems], ['春季赛', '3:30:00', [{ id: 'T2', label: 'A' }, { id: 'T1', label: 'B' }]])
  assert.equal(Date.parse(contest.start_time), new Date(2035, 2, 1, 8, 30).getTime())
  assert.match((await publish(plan)).job.message, /已经有标识为 spring-20350301 的比赛/)
})

test('QDUOJ：带 CSRF 令牌发布，更新时保留语言与可见性，创建隐藏的比赛', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await qduoj(t)
  await connect({ kind: 'qduoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const login = () => service.act({ kind: 'oj-login', id: 'oj' })
  oj.tfa = true
  assert.match((await login()).message, /两步验证/)
  oj.tfa = false
  oj.admin = 'Regular User'
  assert.match((await login()).message, /不能管理题目/)
  oj.admin = 'Admin'

  const { job } = await publish({})
  assert.equal(job.status, 'ok', job.message)
  assert.match(job.message, /核对通过/, job.command.stdout)
  const [online] = oj.problems
  assert.deepEqual([online._id, online.visible, online.rule_type, online.languages, online.test_case_score.length], ['P1001', false, 'OI', ['C', 'C++'], 25])
  assert.match((await publish({})).job.message, /P1001 已存在/)
  // 编号只是另一个编号的一部分时不算重复
  assert.equal((await publish({ pid: 'P10', hidden: false })).job.status, 'ok')
  assert.equal(oj.problems[1].visible, true)

  Object.assign(online, { visible: true, languages: ['C++'] })
  retitle(home, '新标题')
  writeFileSync(join(home, 'ws/apple/data/3.out'), '7\n')
  const { compare, update } = comparer(service, publish)
  const { comparison } = await compare({ pid: 'P1001' })
  assert.deepEqual(comparison.changes.map((change) => change.name), ['标题', '3.out'])
  assert.match(JSON.stringify(comparison.facts), /公开/)
  assert.match((await update({ pid: 'P1001', expect: comparison.fingerprint })).message, /核对通过/)
  assert.deepEqual([online.title, online.visible, online.languages, oj.problems.length], ['新标题', true, ['C++'], 2])
  assert.deepEqual(Object.keys(unzip(backups(home, 'qduoj-P1001')[0])).sort(), ['problem.json', 'testcase.zip'])

  const plan = { ...await contestPlan(home, service), ...FUTURE }
  for (const dir of ['pear', 'fig']) assert.equal((await publish({ dir })).job.status, 'ok')
  assert.match((await publish({ ...plan, rule: 'acm' })).job.message, /不是 ACM 赛制，未创建比赛/)
  assert.equal(oj.contests.length, 0)
  const created = (await publish(plan)).job
  assert.equal(created.status, 'ok', created.message)
  const [contest] = oj.contests
  assert.deepEqual([contest.title, contest.visible, contest.rule_type, contest.problems.map((entry) => entry._id)], ['春季赛', false, 'OI', ['A', 'B']])
  assert.equal(Date.parse(contest.end_time) - Date.parse(contest.start_time), 3.5 * 3_600_000)
  assert.match((await compare({ dir: 'pear' })).comparison.warnings.join(), /春季赛 中用的是这道题的副本/)
})

test('UOJ：编号由 UOJ 分配并记住，大数据分批上传，核对后更新，创建不计分的比赛', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await uoj(t)
  await connect({ kind: 'uoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: 'wrong' })
  const login = () => service.act({ kind: 'oj-login', id: 'oj' })
  assert.match((await login()).message, /用户名或密码错误/)
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  oj.super = false
  assert.match((await login()).message, /不是超级管理员/)
  oj.super = true

  const big = randomBytes(1_500_000).toString('base64')
  writeFileSync(join(home, 'ws/apple/data/1.in'), big)
  const { job } = await publish({})
  assert.equal(job.status, 'ok', job.message)
  assert.match(job.message, /编号 2。核对通过/, job.command.stdout)
  const online = oj.problems.get('2')
  assert.deepEqual([online.title, online.hidden, online.tags], ['果园分装', true, '贪心,堆'])
  assert.ok(oj.batches >= 2)
  assert.equal(Object.keys(online.files).filter((name) => /^data\d+\.(?:in|out)$/.test(name)).length, 50)
  const [problem] = (await service.state()).problems
  assert.deepEqual(problem.publications.map((entry) => entry.pid), ['2'])
  assert.match((await publish({ pid: '1' })).job.message, /不要填写编号/)

  const { compare, update } = comparer(service, publish)
  assert.match((await compare()).message, /写明 UOJ 上的题目编号/)
  assert.equal((await compare({ pid: '2' })).comparison.same, true)
  // 改动在页面只显示的开头之外，靠摘要发现
  writeFileSync(join(home, 'ws/apple/data/1.in'), `${big.slice(0, -1)}#`)
  assert.deepEqual((await compare({ pid: '2' })).comparison.changes.map((change) => change.name), ['评测配置'])
  const { comparison } = await compare({ pid: '1' })
  assert.match(comparison.warnings.join(), /备份中没有测试数据/)
  assert.equal(oj.problems.get('1').title, '旧题')
  assert.match((await update({ pid: '1', expect: comparison.fingerprint })).message, /核对通过/)
  assert.deepEqual([oj.problems.get('1').title, oj.problems.get('1').hidden], ['果园分装', false])

  const plan = { ...await contestPlan(home, service), ...FUTURE, rule: 'ioi' }
  await assert.rejects(publish(plan), /没有从这里发布到 测试站/)
  assert.match((await publish({ ...plan, pids: ['1', '99'] })).job.message, /没有这些题目，未创建比赛: 99/)
  for (const dir of ['pear', 'fig']) assert.equal((await publish({ dir })).job.status, 'ok')
  assert.equal(oj.contests.length, 0)
  const created = (await publish(plan)).job
  assert.equal(created.status, 'ok', created.message)
  const start = new Date(new Date(2035, 2, 1, 8, 30).getTime() + 8 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ')
  assert.deepEqual(oj.contests, [{ name: '春季赛', start, minutes: '210', type: 'IOI', rated: false, problems: ['3', '4'] }])

  oj.refuse = '<strong>chk</strong> : compile error'
  assert.match((await publish({})).job.message, /同步数据失败：chk : compile error。已经新建了 #5/)
  assert.equal(oj.problems.get('5').hidden, true)
})

test('检查未通过不发布，同时只允许一次发布，不改写无关凭据', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const input = { kind: 'publish', dir: 'apple', profileId: 'oj', dryRun: false }
  const both = await Promise.allSettled([service.act(input), service.act(input)])
  assert.deepEqual(both.map((result) => result.status).sort(), ['fulfilled', 'rejected'])
  while (service.publishJob.status === 'running') await new Promise((done) => setTimeout(done, 20))

  rmSync(join(home, 'ws/apple/problem.md'))
  oj.requests.length = 0
  assert.equal((await publish({ pid: 'T2' })).job.status, 'failed')
  assert.deepEqual(oj.requests, [])

  await connect({ kind: 'hydro', base: oj.base, credentialEnv: 'DEEPSEEK_API_KEY' })
  await assert.rejects(service.act({ kind: 'oj-credential-set', id: 'oj', value: 'x' }), /只能管理/)
})

test('记住验题与发布的结果，之后有改动时提示重做，核对一致后恢复', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const dir = join(home, 'ws/apple')
  const now = async () => {
    const [{ verified, publications }] = await service.problems()
    return [verified, ...publications.map(({ pid, stale }) => `${pid} ${stale}`)]
  }
  const later = () => new Promise((done) => setTimeout(done, 20))
  const compare = () => service.act({ kind: 'oj-compare', dir: 'apple', profileId: 'oj', pid: 'T1' })
  assert.deepEqual(await now(), ['none'])

  // 只留标程，免得等暴力与错解逐点超时。
  for (const name of readdirSync(dir)) if (/^(?:brute|wrong)/.test(name)) rmSync(join(dir, name))
  const spec = join(dir, 'spec.json')
  const { solutions, ...config } = JSON.parse(readFileSync(spec, 'utf8'))
  writeFileSync(spec, JSON.stringify(config))

  assert.deepEqual((await service.state()).retest, { enabled: true, times: 10 })
  assert.equal((await service.act({ kind: 'retest-save', settings: { enabled: false } })).state.retest.enabled, false)
  assert.equal((await service.act({ kind: 'retest-save', settings: { enabled: true } })).state.retest.enabled, true)
  await assert.rejects(service.act({ kind: 'retest-save', settings: { times: 0 } }), /1 到 100/)
  const rule = { onTimeout: 'strict', wideFactor: 3 }
  assert.deepEqual((await service.state()).judging, { limitFactor: 1.2, ...rule, standardMs: null })
  assert.deepEqual((await service.act({ kind: 'judging-save', settings: { limitFactor: 1.5, standardMs: 1450 } })).state.judging, { limitFactor: 1.5, ...rule, standardMs: 1450 })
  assert.deepEqual((await service.act({ kind: 'judging-save', settings: { standardMs: null } })).state.judging, { limitFactor: 1.5, ...rule, standardMs: null })
  writeFileSync(join(home, 'data', 'benchmark.json'), JSON.stringify({ limitFactor: 1.5, referenceMs: 72.5 }))
  assert.deepEqual((await service.state()).judging, { limitFactor: 1.5, ...rule, standardMs: null, standardOutdated: true })
  assert.deepEqual((await service.act({ kind: 'judging-save', settings: { standardMs: null } })).state.judging, { limitFactor: 1.5, ...rule, standardMs: null })
  await assert.rejects(service.act({ kind: 'judging-save', settings: { wideFactor: 11 } }), /1 到 10/)
  await assert.rejects(service.act({ kind: 'judging-save', settings: { onTimeout: 'other' } }), /处理方式无效/)
  await assert.rejects(service.act({ kind: 'verify', dir: 'sum', onTimeout: { source: 'std/std.cpp', rule: 'other' } }))
  assert.deepEqual((await service.act({ kind: 'judging-save', settings: { onTimeout: 'wide', wideFactor: 4 } })).state.judging, { limitFactor: 1.5, onTimeout: 'wide', wideFactor: 4, standardMs: null })
  await assert.rejects(service.act({ kind: 'judging-save', settings: { limitFactor: 0 } }), /1 到 10/)
  assert.equal((await service.act({ kind: 'verify', dir: 'apple' })).ok, true)
  assert.deepEqual(await now(), ['ok'])
  await compare()
  assert.deepEqual(await now(), ['ok'], '线上没有这道题时不记为已发布')
  await publish({ pid: 'T1' })
  assert.deepEqual(await now(), ['ok', 'T1 false'])

  // 改标题不影响验题结果，与 check_state.py 的规则一致，但线上需要更新。
  await later()
  const original = readFileSync(spec)
  writeFileSync(spec, JSON.stringify({ ...JSON.parse(original), title: '新标题' }))
  assert.deepEqual(await now(), ['ok', 'T1 true'])
  writeFileSync(spec, original)
  assert.equal((await compare()).comparison.same, true)
  assert.deepEqual(await now(), ['ok', 'T1 false'], '内容改回后，核对一次即可恢复')

  const std = join(dir, 'std/std.cpp')
  const source = readFileSync(std)
  await later()
  writeFileSync(std, source)
  assert.deepEqual(await now(), ['ok', 'T1 false'], '只有修改时间变化')
  writeFileSync(std, `${source}\n// 改动\n`)
  assert.equal((await now())[0], 'stale')
  writeFileSync(std, source)
  writeFileSync(join(dir, 'wrong_new.cpp'), 'int main() {}\n')
  assert.equal((await now())[0], 'stale', '新增的错解还没有运行过')
  rmSync(join(dir, 'wrong_new.cpp'))

  // 面板与脚本对同一份记录得出相同的结论。
  assert.deepEqual((await service.savedChecks('apple')).find((entry) => entry.kind === 'verify').changed, [])
  assert.equal((await now())[0], 'ok')

  writeFileSync(join(dir, 'problem.md'), `${readFileSync(join(dir, 'problem.md'), 'utf8')}\n补充。\n`)
  assert.equal((await compare()).comparison.same, false)
  assert.deepEqual(await now(), ['ok', 'T1 true'])
})

test('spec.json 中写成 1.0 的整数不会让验题结果一直显示过期', async (t) => {
  const { home } = workbench(t)
  const dir = join(home, 'ws/apple')
  writeFileSync(join(dir, 'spec.json'), '{"title":"x","time":1.0,"cases":[{"input":"1.in","score":100.0}]}')
  const code = 'import sys; sys.path.insert(0, sys.argv[1]); import check_state; check_state.Recorder(sys.argv[2], "verify").save(True, "")'
  assert.equal(spawnSync('python3', ['-c', code, join(ROOT, 'skills/algohone/generator'), dir]).status, 0)
  assert.equal(await verifiedState(dir, readdirSync(join(dir, 'data'))), 'ok')
})

test('只有修改时间变化的数据核对一次，重新打开面板也不再读取', async (t) => {
  const { home } = workbench(t)
  const dir = join(home, 'ws/apple')
  const code = 'import sys; sys.path.insert(0, sys.argv[1]); import check_state; check_state.Recorder(sys.argv[2], "verify").save(True, "")'
  assert.equal(spawnSync('python3', ['-c', code, join(ROOT, 'skills/algohone/generator'), dir]).status, 0)
  const input = join(dir, 'data/1.in')
  const content = readFileSync(input)
  const touch = (seconds) => utimesSync(input, new Date(seconds * 1000), new Date(seconds * 1000))
  const names = readdirSync(join(dir, 'data'))
  // 每次都重新载入模块，相当于重新打开面板。
  let round = 0
  const reopened = async () => (await import(`../lib/api/flow.js?round=${round += 1}`)).verifiedState(dir, names)

  touch(1_700_000_000)
  assert.equal(await reopened(), 'ok')
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(dir, '.aho/digests.json'), 'utf8')).files), ['data/1.in'])
  // 大小与修改时间都不变时沿用保存的摘要；内容不同却仍为 ok，说明没有再读取。
  const other = Buffer.from(content)
  other[0] ^= 1
  writeFileSync(input, other)
  touch(1_700_000_000)
  assert.equal(await reopened(), 'ok')
  touch(1_700_000_100)
  assert.equal(await reopened(), 'stale', '修改时间又变了，重新核对')
  writeFileSync(input, content)
  touch(1_700_000_200)
  writeFileSync(join(dir, '.aho/digests.json'), '{')
  assert.equal(await reopened(), 'ok', '保存的摘要损坏时重新计算')
})

test('出题进度取自目录内容，打包后修改数据会退回', async (t) => {
  const { home, service } = workbench(t)
  const stage = async (label) => (await service.problems())[0].stages.find((entry) => entry.label === label).done
  assert.equal(await stage('数据'), true)
  assert.equal(await stage('打包'), false)
  await service.act({ kind: 'build', dir: 'apple', target: 'hydro' })
  assert.equal(await stage('打包'), true)
  await new Promise((done) => setTimeout(done, 20))
  writeFileSync(join(home, 'ws/apple/data/1.in'), '1\n')
  assert.equal(await stage('打包'), false)
  rmSync(join(home, 'ws/apple/data/1.out'))
  assert.equal(await stage('数据'), false)
})

/** 两道题的比赛，编号写在 spec.json 里。 */
async function contestPlan(home, service) {
  for (const [name, pid] of [['pear', 'T2'], ['fig', 'T1']]) {
    const dir = join(home, 'ws', name)
    cpSync(DEMO, dir, { recursive: true })
    const spec = JSON.parse(readFileSync(join(dir, 'spec.json'), 'utf8'))
    writeFileSync(join(dir, 'spec.json'), JSON.stringify({ ...spec, pid }))
  }
  await service.act({ kind: 'contest-save', contest: { id: 'spring', title: '春季赛', problems: ['pear', 'fig'] } })
  return { kind: 'contest-publish', id: 'spring', start: '2026-03-01T08:30', durationHours: 3.5, rule: 'oi' }
}

test('Hydro：创建比赛并按顺序加入题目，题目不存在时不创建', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hydro(t, home)
  await connect({ kind: 'hydro', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const plan = await contestPlan(home, service)

  const preview = await service.act({ ...plan, profileId: 'oj' })
  assert.equal(preview.ok, true, preview.message)
  assert.match(preview.command.stdout, /春季赛[\s\S]*2026-03-01 08:30[\s\S]*T2、T1/)
  assert.deepEqual(oj.requests, [], '预演不应发送请求')

  oj.problems.set('T1', { docId: 11 })
  const missing = await publish(plan)
  assert.equal(missing.job.status, 'failed')
  assert.match(missing.job.message, /没有找到这些题目，未创建比赛: T2/)
  assert.equal(oj.contests.length, 0)

  oj.problems.set('T2', { docId: 22 })
  const { job, seen } = await publish(plan)
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.match(job.message, /\/d\/system\/contest\/c1/)
  assert.deepEqual([job.problem, job.contest, job.steps], ['春季赛', 'spring', 4])
  assert.ok(seen.size > 1, '应回显多个步骤')
  const [contest] = oj.contests
  assert.deepEqual(contest.pids, [22, 11])
  assert.deepEqual([contest.title, contest.beginAtDate, contest.beginAtTime, contest.duration, contest.rule], ['春季赛', '2026-03-01', '08:30', '3.5', 'oi'])
})

test('HOJ：创建隐藏的比赛并加题，中途失败时给出比赛 id', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const plan = await contestPlan(home, service)
  // 关键字是模糊匹配，真正的题目排在第二页
  oj.listed.push(...Array.from({ length: 120 }, (_, i) => ({ id: i + 1, problemId: `XT1${i}` })), { id: 501, problemId: 'T1' })
  assert.match((await publish(plan)).job.message, /没有这些题目，未创建比赛: T2/)
  assert.equal(oj.contests.length, 0)

  oj.listed.push({ id: 502, problemId: 'T2' })
  oj.contests.push({ id: 1, title: '春季赛' })
  const { job } = await publish(plan)
  assert.equal(job.status, 'ok', JSON.stringify(job))
  const contest = oj.contests[1]
  assert.deepEqual([contest.type, contest.visible, contest.duration, contest.uid, contest.author], [1, false, 12600, 'u1', 'root'])

  // 用已有的 JWT 时，uid 取自 sub，用户名另外查询
  const args = ['--base', oj.base, '--title', '用令牌创建', '--start', '2026-03-01T08:30', '--duration', '1', '--pids', 'T1']
  const script = join(ROOT, 'skills/algohone/hoj-bridge/publish_contest.py')
  await promisify(execFile)(PYTHON, [script, ...args], { env: { ...process.env, HOJ_TOKEN } })
  assert.deepEqual([oj.contests[2].uid, oj.contests[2].author], ['u1', 'root'])
  oj.contests.pop()
  oj.entries.pop()
  assert.equal(contest.startTime, new Date('2026-03-01T08:30').toISOString())
  assert.equal(Date.parse(contest.endTime) - Date.parse(contest.startTime), 12600_000)
  assert.deepEqual(oj.entries, [{ pid: 502, cid: 101, displayId: 'A' }, { pid: 501, cid: 101, displayId: 'B' }])

  oj.refuse.add(501)
  const partial = await publish({ ...plan, rule: 'acm' })
  assert.equal(partial.job.status, 'failed')
  assert.match(partial.job.message, /比赛已创建（id=102），但加入题目 T1 失败/)
  await assert.rejects(service.act({ ...plan, profileId: 'oj', rule: 'ioi' }), /不支持这种赛制/)
})

test('HOJ：团队管理员在团队内建题、更新与建比赛', async (t) => {
  const { home, service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  // 团队管理员不是网站的管理员，后台不让登录。
  Object.assign(oj.account, { siteAdmin: false, auth: 4 })
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  const listed = await service.act({ kind: 'oj-teams', id: 'oj' })
  assert.deepEqual(listed.teams, [{ id: 7, name: '高一信息班', short: 'CLASS1', members: 30 }], listed.message)
  const team = { id: 7, name: '高一信息班' }
  const plan = await contestPlan(home, service)

  assert.match((await service.act({ kind: 'publish', dir: 'pear', profileId: 'oj', team })).command.stdout, /团队 7/)
  assert.equal(oj.problems.length, 0)
  const { job } = await publish({ kind: 'publish', dir: 'pear', team })
  assert.equal(job.status, 'ok', JSON.stringify(job))
  assert.equal(job.target, '测试站「高一信息班」')
  assert.match(job.message, /\/group\/7\/problem\/CLASS1T2。核对通过/)
  const [{ problem }] = oj.problems
  assert.deepEqual([problem.problemId, problem.gid, problem.auth, problem.author], ['CLASS1T2', 7, 2, 'root'])
  const places = async () => (await service.state()).problems.find((entry) => entry.name === 'pear').publications.map(({ profileId, team: at, pid, stale }) => [profileId, at?.id, pid, stale])
  assert.deepEqual(await places(), [['oj', 7, 'CLASS1T2', false]])
  assert.match((await publish({ kind: 'publish', dir: 'pear', team })).job.message, /已有题目 CLASS1T2/)

  // 更新时不会重复加上简称；不写简称也能找到，确认码相同。
  const file = join(home, 'ws/pear/spec.json')
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), time: '3000ms' }))
  const compare = { kind: 'oj-compare', dir: 'pear', profileId: 'oj', team }
  const { comparison } = await service.act({ ...compare, pid: 'CLASS1T2' })
  assert.equal(comparison.same, false)
  assert.equal((await service.act(compare)).comparison.fingerprint, comparison.fingerprint)
  const updated = await publish({ kind: 'oj-update', dir: 'pear', team, expect: comparison.fingerprint })
  assert.equal(updated.job.status, 'ok', JSON.stringify(updated.job))
  assert.deepEqual([oj.problems[0].problem.problemId, oj.problems[0].problem.timeLimit], ['CLASS1T2', 3000])
  assert.deepEqual(await places(), [['oj', 7, 'CLASS1T2', false]])

  // 比赛的题目来自团队与公开题库。
  assert.match((await publish({ ...plan, team })).job.message, /团队「高一信息班」与公开题库中没有这些题目，未创建比赛: T1/)
  oj.listed.push({ id: 501, problemId: 'T1' })
  const created = await publish({ ...plan, team })
  assert.equal(created.job.status, 'ok', JSON.stringify(created.job))
  assert.deepEqual([oj.contests[0].gid, oj.contests[0].visible, oj.contests[0].uid], [7, false, 'u1'])
  assert.deepEqual(oj.entries, [{ from: 'team', problemId: 'CLASS1T2', cid: '100', displayId: 'A' }, { from: 'public', pid: 501, cid: 100, displayId: 'B' }])

  // 批量发布到团队：已在团队中的核对，其余新建。
  const batch = async (action) => {
    await service.act({ profileId: 'oj', team, ...action })
    while (service.batch.running) await new Promise((done) => setTimeout(done, 20))
    return service.batch.job
  }
  const checked = await batch({ kind: 'batch-publish-plan', dirs: ['pear', 'fig'] })
  assert.deepEqual([checked.team, ...checked.items.map((item) => item.plan?.change)], [team, 'same', 'create'], JSON.stringify(checked))
  assert.equal((await batch({ kind: 'batch-publish', items: [{ dir: 'fig' }] })).items[0].status, 'ok')
  assert.deepEqual(oj.problems.map((entry) => entry.problem.problemId), ['CLASS1T2', 'CLASS1T1'])

  oj.account.auth = 3
  assert.match((await publish({ kind: 'publish', dir: 'apple', team })).job.message, /需要是团队「高一信息班」的管理员/)
  await assert.rejects(service.act({ kind: 'publish', dir: 'apple', profileId: 'oj', team: { id: '7' } }), /请选择团队/)
  await connect({ kind: 'hydro', base: oj.base })
  await assert.rejects(service.act({ kind: 'publish', dir: 'apple', profileId: 'oj', team }), /不支持团队/)
})

test('HOJ：同一道题在全站与团队中分开记录', async (t) => {
  const { service, connect, publish } = workbench(t)
  const oj = await hoj(t)
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })
  await publish({})
  await publish({ team: { id: 7, name: '高一信息班' } })
  const [problem] = (await service.state()).problems
  assert.deepEqual(problem.publications.map(({ profileId, team, pid }) => [profileId, team?.name, pid]), [['oj', undefined, 'P1001'], ['oj', '高一信息班', 'CLASS1P1001']])
})

test('创建比赛前核对填写的内容', async (t) => {
  const { home, service, connect } = workbench(t)
  await connect({ kind: 'hydro', base: 'http://127.0.0.1:1' })
  const plan = { ...await contestPlan(home, service), profileId: 'oj' }
  const rejects = (change, message) => assert.rejects(service.act({ ...plan, ...change }), message)
  await rejects({ start: '明天' }, /开始时间/)
  await rejects({ start: '2026-13-01T08:30' }, /开始时间/)
  await rejects({ durationHours: 0 }, /时长/)
  await rejects({ rule: 'x' }, /赛制/)
  await rejects({ pids: ['T1'] }, /2 道题，填写了 1 个编号/)
  await rejects({ pids: ['T1', 'T1'] }, /重复/)
  await rejects({ pids: ['T1', '--cookie'] }, /编号无效/)
  assert.equal((await service.act({ ...plan, pids: ['A1', 'A2'] })).ok, true)
  await service.act({ kind: 'contest-save', contest: { id: 'spring', title: '--dry-run', problems: ['pear', 'apple'] } })
  assert.match((await service.act({ ...plan, pids: ['A1', 'A2'] })).command.stdout, /比赛: --dry-run/)
  const spec = join(home, 'ws/apple/spec.json')
  writeFileSync(spec, JSON.stringify({ ...JSON.parse(readFileSync(spec, 'utf8')), pid: undefined }))
  await rejects({}, /apple 的 spec\.json 没有 pid/)
})

test('损坏的配置文件在覆盖前留下备份', async (t) => {
  const { home, service, connect } = workbench(t)
  await connect({ kind: 'hydro', base: 'http://127.0.0.1:1' })
  const file = join(home, 'data/oj.json')
  assert.ok(!existsSync(`${file}.bak`))
  writeFileSync(file, '{"profiles": [')
  await connect({ kind: 'hydro', base: 'http://127.0.0.1:1' })
  assert.equal(readFileSync(`${file}.bak`, 'utf8'), '{"profiles": [')
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).profiles.length, 1)
})

/** 用 Python 调用对接脚本的客户端，返回错误信息；没有报错时返回空串。 */
function clientError(bridge, base, call) {
  const [module, client, error] = bridge === 'hydro' ? ['hydro_api', 'HydroClient', 'HydroError'] : ['hoj_api', 'HojClient', 'HojError']
  const code = `import os, sys
sys.path.insert(0, sys.argv[1])
from ${module} import ${client}, ${error}
oj = ${client}(sys.argv[2], cookie="c", timeout=1)
try:
    ${call}
except ${error} as e:
    print(e)`
  return new Promise((done) => {
    execFile(PYTHON, ['-c', code, join(ROOT, 'skills/algohone', `${bridge}-bridge`), base],
      { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8', no_proxy: '*' } }, (_, stdout, stderr) => {
        assert.equal(stderr, '')
        done(stdout)
      })
  })
}

test('连接测试与登录走同一条线路，失败时说明是代理还是直连', async (t) => {
  const { service, connect } = workbench(t)
  const before = Object.fromEntries(['http_proxy', 'HTTP_PROXY', 'no_proxy', 'NO_PROXY'].map((name) => [name, process.env[name]]))
  t.after(() => { for (const [name, value] of Object.entries(before)) value === undefined ? delete process.env[name] : process.env[name] = value })
  const through = (proxy) => { for (const name of Object.keys(before)) delete process.env[name]; if (proxy) process.env.http_proxy = proxy }
  const proxy = await serve(t, (req, res) => reply(res, 404, {}))
  const { host } = new URL(proxy.base)
  const run = (kind) => service.act({ kind, id: 'oj' })
  await connect({ kind: 'hoj', base: 'http://oj.invalid' })
  await service.act({ kind: 'oj-credential-set', id: 'oj', value: SECRET })

  through(proxy.base.replace('//', '//me:hidden@'))
  const tested = await run('oj-test')
  assert.equal(tested.ok, true, tested.message)
  assert.match(tested.message, new RegExp(`可达：HTTP 404，用时 \\d+ ms，经过代理 ${host}$`))
  assert.deepEqual(proxy.requests, ['GET http://oj.invalid/'])
  through('http://127.0.0.1:1')
  for (const kind of ['oj-test', 'oj-login']) {
    const { ok, message } = await run(kind)
    assert.equal(ok, false)
    assert.match(message, /本次经过代理 127\.0\.0\.1:1/, kind)
  }
  through('')
  for (const kind of ['oj-test', 'oj-login']) assert.match((await run(kind)).message, /本次直连，没有使用代理/, kind)
  assert.match((await run('oj-test')).message, /网络线路改为走代理/)
})

/** 用文件代替 GNOME 钥匙串与 secret-tool。`mode` 可以是 encrypted、plain 或 locked。 */
function keyring(t, home) {
  const [bin, store, data, path, dataHome] = [join(home, 'bin'), join(home, 'keyring'), join(home, 'xdg'), process.env.PATH, process.env.XDG_DATA_HOME]
  for (const dir of [bin, store, join(data, 'keyrings')]) mkdirSync(dir, { recursive: true })
  const setMode = (mode) => writeFileSync(join(home, 'mode'), mode)
  setMode('encrypted')
  writeFileSync(join(bin, 'secret-tool'), `#!/bin/sh
for last; do :; done
mode=$(cat "${home}/mode")
sync() {
  { if [ $mode = plain ]; then echo '[keyring]'; for f in "${store}"/*; do [ -f "$f" ] && printf 'secret=%s\nvalue=%s\n' "$(cat "$f")" "$(basename "$f")"; done
    else printf 'GnomeKeyring\n\r\\000\n'; head -c 16 /dev/urandom; fi; true; } > "${data}/keyrings/test.keyring"
}
case $1 in
  store) [ $mode = locked ] && exit 1; cat > "${store}/$last"; sync ;;
  lookup) [ $mode = locked ] && exit 1; cat "${store}/$last" 2>/dev/null ;;
  clear) [ $mode = locked ] && exit 1; [ -f "${store}/$last" ] || exit 1; rm "${store}/$last"; sync ;;
  search) [ -f "${store}/$last" ] && echo '[/1]'; exit 0 ;;
esac
`, { mode: 0o755 })
  process.env.PATH = `${bin}:${path}`
  process.env.XDG_DATA_HOME = data
  t.after(() => {
    process.env.PATH = path
    dataHome === undefined ? delete process.env.XDG_DATA_HOME : process.env.XDG_DATA_HOME = dataHome
  })
  return Object.assign(() => readdirSync(store), { setMode })
}

test('记住密码：由系统保管，重开面板或登录失效后自动重新登录，被拒绝后不再重试', { skip: process.platform !== 'linux' }, async (t) => {
  const { home, service, connect } = workbench(t)
  const kept = keyring(t, home)
  const oj = await hoj(t)
  const logins = () => oj.requests.filter((line) => line === 'POST /api/admin/login').length
  const open = () => new WorkbenchService({ rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON, credentials: new ProcessCredentials() })
  await connect({ kind: 'hoj', base: oj.base })
  assert.equal((await service.state()).rememberProblem, null)

  await service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET })
  assert.deepEqual(kept(), [], '没有勾选时不应保存')
  const signedIn = await service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET, remember: true })
  assert.equal(signedIn.ok, true, signedIn.message)
  assert.ok(!JSON.stringify(signedIn).includes(SECRET))
  assert.deepEqual(signedIn.state.credentials.oj, { configured: true, signedIn: true, remembered: true })
  assert.equal(kept().length, 1)
  for (const name of readdirSync(join(home, 'data'), { withFileTypes: true })) {
    if (name.isFile()) assert.ok(!readFileSync(join(home, 'data', name.name), 'utf8').includes(SECRET))
  }

  // 重开面板：两个同时进行的操作只登录一次，之后不再登录。
  const next = open()
  const before = logins()
  const login = () => next.act({ kind: 'oj-login', id: 'oj' })
  assert.deepEqual((await Promise.all([login(), login()])).map(({ ok }) => ok), [true, true])
  assert.equal((await login()).ok, true)
  assert.equal(logins(), before + 1)

  // 登录状态失效。
  const stale = new ProcessCredentials()
  const third = new WorkbenchService({ rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON, credentials: stale })
  await stale.set(kept()[0], HOJ_TOKEN.replace(/.$/, 'X'))
  assert.equal((await third.act({ kind: 'oj-login', id: 'oj' })).ok, true)
  assert.equal(logins(), before + 2)

  // 密码在 OJ 上改过：只试一次。
  writeFileSync(join(home, 'keyring', kept()[0]), Buffer.from('changed').toString('base64'))
  const fourth = open()
  for (let round = 0; round < 3; round += 1) await assert.rejects(fourth.act({ kind: 'oj-login', id: 'oj' }), /自动重新登录失败.*用户名或密码错误.*请在 OJ 页重新登录/)
  assert.equal(logins(), before + 3)

  await fourth.act({ kind: 'oj-credential-clear', id: 'oj' })
  assert.deepEqual(kept(), [])
  assert.deepEqual((await fourth.state()).credentials.oj, { configured: false })
})

test('记住密码：DOMjudge 重开后取出密码，换账号或删除连接时清除', { skip: process.platform !== 'linux' }, async (t) => {
  const { home, service, connect } = workbench(t)
  const kept = keyring(t, home)
  const oj = await domjudge(t, home)
  await connect({ kind: 'domjudge', base: oj.base })
  await service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET, remember: true })
  const next = new WorkbenchService({ rootDir: join(home, 'ws'), homeDir: join(home, 'data'), python: PYTHON, credentials: new ProcessCredentials() })
  assert.equal((await next.act({ kind: 'oj-login', id: 'oj' })).ok, true)
  await connect({ kind: 'domjudge', base: oj.base, user: 'other' })
  assert.deepEqual(kept(), [])
})

test('记住密码：钥匙串没有加密时不保存，已经存进去的提醒清除', { skip: process.platform !== 'linux' }, async (t) => {
  const { home, service, connect } = workbench(t)
  const kept = keyring(t, home)
  const oj = await hoj(t)
  const signIn = () => service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET, remember: true })
  await connect({ kind: 'hoj', base: oj.base })
  await signIn()
  const [name] = kept()
  assert.equal((await service.state()).exposedPasswords, 0)

  // 以前的版本不检查，会留下明文；其中一个已经没有记录。
  kept.setMode('plain')
  writeFileSync(join(home, 'keyring', `AHO_LOGIN_${'0'.repeat(24)}`), 'x')
  const refused = await signIn()
  assert.equal(refused.ok, true, '登录本身应当成功')
  assert.match(refused.message, /但没有记住密码：.*没有加密/)
  assert.equal(refused.state.rememberProblem, 'unencrypted', '之后不用登录就应说明不可用')
  assert.equal(refused.state.exposedPasswords, 2)
  assert.equal(kept().length, 2, '试写的随机值应当删除')

  kept.setMode('locked')
  const failed = await service.act({ kind: 'oj-exposed-clear' })
  assert.equal(failed.ok, false)
  assert.match(failed.message, /有 2 个密码没有清除，可以再试一次/)
  assert.equal(failed.state.exposedPasswords, 2)
  kept.setMode('plain')
  const cleared = await service.act({ kind: 'oj-exposed-clear' })
  assert.equal(cleared.ok, true, cleared.message)
  assert.equal(cleared.state.exposedPasswords, 0)
  assert.equal(cleared.state.credentials.oj.remembered, undefined)
  assert.ok(!kept().includes(name))
  assert.match((await signIn()).message, /没有记住密码/)
  assert.deepEqual(kept(), [])

  // 只看默认钥匙串：另一个已加密，换成默认后可以使用；没有 secret-tool 时说明缺少它。
  const keyrings = join(home, 'xdg', 'keyrings')
  const problem = async () => (await service.state()).rememberProblem
  writeFileSync(join(keyrings, 'other.keyring'), 'GnomeKeyring\n\r\0\n')
  writeFileSync(join(keyrings, 'default'), 'test')
  assert.equal(await problem(), 'unencrypted')
  writeFileSync(join(keyrings, 'default'), 'other\n')
  assert.equal(await problem(), null)
  rmSync(join(home, 'bin', 'secret-tool'))
  if (!process.env.PATH.split(':').some((dir) => existsSync(join(dir, 'secret-tool')))) assert.equal(await problem(), 'missing')
})

test('记住密码：钥匙串没有删除时如实报错，解锁后可以再删', { skip: process.platform !== 'linux' }, async (t) => {
  const { home, service, connect } = workbench(t)
  const kept = keyring(t, home)
  const oj = await hoj(t)
  await connect({ kind: 'hoj', base: oj.base })
  await service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET, remember: true })
  kept.setMode('locked')
  const failure = /记住的密码没有清除，可以再试一次.*没有解锁/
  for (const action of [{ kind: 'oj-credential-clear', id: 'oj' }, { kind: 'oj-delete', id: 'oj' }]) await assert.rejects(service.act(action), failure)
  await assert.rejects(connect({ kind: 'hoj', base: oj.base, user: 'other' }), failure)
  const signedIn = await service.act({ kind: 'oj-sign-in', id: 'oj', password: SECRET })
  assert.equal(signedIn.ok, true)
  assert.match(signedIn.message, /以前记住的密码没有清除/)
  const { oj: { profiles }, credentials } = await service.state()
  assert.equal(profiles[0].user, 'root')
  assert.equal(credentials.oj.remembered, true)
  kept.setMode('encrypted')
  assert.match((await service.act({ kind: 'oj-credential-clear', id: 'oj' })).message, /已清除/)
  assert.deepEqual(kept(), [])
  assert.deepEqual((await service.state()).credentials.oj, { configured: false })
})

test('网络线路：直连忽略代理，走代理忽略 NO_PROXY，没有代理时说明', async (t) => {
  const { service, connect } = workbench(t)
  const names = ['http_proxy', 'HTTP_PROXY', 'no_proxy', 'NO_PROXY']
  const before = names.map((name) => process.env[name])
  t.after(() => names.forEach((name, index) => { before[index] === undefined ? delete process.env[name] : process.env[name] = before[index] }))
  const environment = (values) => { for (const name of names) delete process.env[name]; Object.assign(process.env, values) }
  const site = await serve(t, (req, res) => reply(res, 200, {}))
  const proxy = await serve(t, (req, res) => reply(res, 200, {}))
  const run = async (route) => {
    await connect({ kind: 'hoj', base: site.base, ...route })
    return service.act({ kind: 'oj-test', id: 'oj' })
  }

  environment({ http_proxy: 'http://127.0.0.1:1' })
  assert.match((await run({ route: 'direct' })).message, /可达.*直连/)
  assert.equal(site.requests.length, 1)
  assert.match((await run({ route: 'proxy', proxy: proxy.base })).message, /可达.*经过代理/)
  assert.deepEqual((await service.state()).oj.profiles[0].proxy, proxy.base)
  environment({ http_proxy: proxy.base, no_proxy: '*' })
  assert.match((await run({ route: 'proxy' })).message, /可达.*经过代理/)
  assert.equal(proxy.requests.length, 2)
  environment({})
  await assert.rejects(run({ route: 'proxy' }), /没有找到系统代理/)
  await assert.rejects(run({ route: 'proxy', proxy: 'socks5://127.0.0.1:1080' }), /只支持 HTTP 代理/)
  assert.match((await run({})).message, /直连/)
})

test('连接中断、等待超时与下载不完整都给出说明，写入时提醒先核对', async (t) => {
  const { base } = await serve(t, (req, res) => {
    if (req.url.includes('slow')) return
    if (req.url.includes('refused')) return reply(res, 200, { status: 400, msg: '没有权限', data: null })
    if (req.url.includes('part')) {
      res.writeHead(200, { 'content-length': 100 })
      return res.write('half', () => res.destroy())
    }
    req.socket.destroy()
  })
  for (const bridge of ['hydro', 'hoj']) {
    assert.match(await clientError(bridge, base, 'oj._request("GET", "drop")'), /连接中断或等待超时（[^）]+）+\n$/)
    assert.match(await clientError(bridge, base, 'oj._request("GET", "slow")'), /等待超时，本次直连/)
    assert.match(await clientError(bridge, base, 'oj._request("GET", "part")'), /连接中断/)
    assert.match(await clientError(bridge, base, 'oj._request("POST", "drop")'), /请求可能已经生效，重试前请先到/)
  }
  assert.match(await clientError('hydro', base, 'oj.fetch_link("/part", os.devnull)'), /只收到 \d+\/100 字节/)
  assert.match(await clientError('hoj', `${base}/refused`, 'oj.export_problem([1], os.devnull)'), /导出题目失败.*没有权限/)
})

test('发布脚本能读取以系统编码输出的打包日志', () => {
  for (const bridge of ['hydro', 'hoj']) {
    const script = join(ROOT, 'skills/algohone', `${bridge}-bridge`, 'publish_problem.py')
    const result = spawnSync(PYTHON, [script, '--base', 'http://127.0.0.1:1', '--user', 'root', '--password', SECRET, '--problem-dir', DEMO, '--dry-run'],
      { env: { ...process.env, PYTHONIOENCODING: 'gbk' } })
    assert.equal(result.status, 0, new TextDecoder('gbk').decode(result.stderr))
  }
})

test('manage_hoj：不把管理员密码写给其他用户，比赛参数完整发送', () => {
  const dryRun = (...args) => {
    const script = join(ROOT, 'skills/algohone/hoj-bridge/manage_hoj.py')
    const result = spawnSync(PYTHON, [script, ...args, '--base', 'http://127.0.0.1:1', '--user', 'root', '--password', SECRET, '--dry-run'],
      { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    assert.equal(result.status, 0, result.stderr)
    assert.ok(!result.stdout.includes(SECRET))
    return JSON.parse(result.stdout.slice(result.stdout.indexOf('\n')))[0]
  }
  const user = ['user-edit', '--uid', 'u2', '--username', 'bob']
  assert.deepEqual(dryRun(...user, '--realname', 'B'), { uid: 'u2', username: 'bob', realname: 'B' })
  assert.equal(dryRun(...user, '--new-password', 'fresh').password, '***')
  const contest = dryRun('contest-create', '--title', 'T', '--start-time', 'S', '--end-time', 'E', '--duration-hours', '2', '--seal-rank')
  assert.deepEqual(contest, { title: 'T', type: 1, startTime: 'S', endTime: 'E', sealRank: true, duration: 7200 })
  // 更新时只发送给出的字段，否则没写的赛制、标签颜色会被改掉
  assert.deepEqual(dryRun('contest-update', '--id', '3', '--title', 'T'), { id: 3, title: 'T' })
  assert.deepEqual(dryRun('tag-update', '--tid', '3', '--name', 'N'), { id: 3, name: 'N' })
})
