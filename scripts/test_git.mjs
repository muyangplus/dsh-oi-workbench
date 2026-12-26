/**
 * 版本功能测试：在临时仓库中真实运行 git，远程仓库为本机目录或模拟的 HTTP 服务。
 *
 * 用法：node --test scripts/test_git.mjs（先执行 npm run build:all）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

// 与本机的 git 配置隔开。服务在同一进程内运行，因此直接改环境变量。
const HOME = realpathSync(mkdtempSync(join(tmpdir(), 'aho-git-test-')))
process.on('exit', () => rmSync(HOME, { recursive: true, force: true }))
const CONFIG = join(HOME, 'gitconfig')
writeFileSync(CONFIG, '[user]\n\tname = 出题人\n\temail = setter@example.com\n')
Object.assign(process.env, { HOME, USERPROFILE: HOME, XDG_CONFIG_HOME: HOME, GIT_CONFIG_GLOBAL: CONFIG, GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: HOME })
for (const name of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL', 'EMAIL']) delete process.env[name]

const { anonymousUrl, visibilityOf } = await import('../lib/api/git.js')
const { WorkbenchService } = await import('../lib/api/service.js')

let count = 0
/** 工作台，含有生成器的题 pear 与没有生成器的题 旧题/fig。 */
function workbench(sub = '') {
  const top = join(HOME, `case-${count += 1}`)
  const root = join(top, sub)
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  for (const name of ['pear', '旧题/fig']) {
    write(`${name}/spec.json`, '{"title":"题"}')
    write(`${name}/problem.md`, `# ${name}\n`)
    write(`${name}/data/1.in`, '1\n')
    write(`${name}/data/1.out`, '1\n')
  }
  write('pear/generator/gen.py', 'print(1)\n')
  const git = (...args) => {
    const { status, stdout, stderr } = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd: top, encoding: 'utf8' })
    assert.equal(status, 0, `git ${args.join(' ')}\n${stderr}`)
    return stdout.trim()
  }
  const service = new WorkbenchService({ rootDir: root, homeDir: join(top, '.home'), host: 'standalone' })
  const act = async (kind, extra = {}, ok = true) => {
    const outcome = await service.act({ kind, ...extra })
    assert.equal(outcome.ok, ok, outcome.message)
    return outcome.message
  }
  const problem = async (name) => (await service.git()).problems.find((entry) => entry.name === name)
  const read = (path) => readFileSync(join(root, path), 'utf8')
  return { top, root, write, read, git, service, act, problem }
}

test('保存：默认不含测试数据，勾选后包含', async () => {
  const { write, git, service, act, problem } = workbench()
  assert.deepEqual(await service.git(), { status: 'none', problems: [] })
  assert.match(await act('git-save', { dir: 'pear' }, false), /还不是 git 仓库/)
  await act('git-init')
  assert.match(await act('git-init', {}, false), /已经在 git 仓库中/)
  assert.deepEqual(git('ls-files').split('\n'), ['.gitattributes', '.gitignore'])

  const fresh = await service.git()
  assert.deepEqual([fresh.status, fresh.branch, fresh.remote], ['ready', 'main', undefined])
  assert.deepEqual(await problem('旧题/fig'), {
    name: '旧题/fig', saved: false, changed: 2, data: 'unsaved', ignored: 2, ignoredFiles: ['data/1.in', 'data/1.out'], generator: false,
    files: [{ path: 'problem.md', state: 'new' }, { path: 'spec.json', state: 'new' }],
  })
  assert.equal((await problem('pear')).generator, true)

  // 可以重新生成的内容不保存
  write('pear/.aho/verify.json', '{}')
  write('pear/data-backup/x/1.in', '0')
  write('pear/std.exe', 'x')
  assert.match(await act('git-save', { dir: 'pear' }), /已保存 pear 的 3 个文件/)
  assert.deepEqual(git('ls-files', 'pear').split('\n'), ['pear/generator/gen.py', 'pear/problem.md', 'pear/spec.json'])
  assert.equal(git('log', '-1', '--format=%an %s'), '出题人 更新 pear')
  assert.equal((await problem('pear')).changed, 0)
  assert.match(await act('git-save', { dir: 'pear' }, false), /没有需要保存的改动/)

  assert.match(await act('git-save', { dir: '旧题/fig', data: true, ignored: 2, message: '-m 加入数据' }), /4 个文件/)
  assert.equal(git('log', '-1', '--format=%s'), '-m 加入数据')
  assert.equal((await problem('旧题/fig')).data, 'saved')
  write('旧题/fig/data/2.in', '2\n') // 被 .gitignore 忽略，不算作改动
  write('旧题/fig/data/1.in', '3\n')
  assert.deepEqual([(await problem('旧题/fig')).changed, (await problem('旧题/fig')).data], [1, 'unsaved'])
  write('pear/problem.md', '# 新\n')
  assert.match(await act('git-save'), /已保存 2 道题的 2 个文件/)
  assert.deepEqual((await service.git()).problems.map((entry) => entry.changed), [0, 0])
})

test('被忽略的测试数据不会顺带提交，确认后才保存，推送前提醒', async () => {
  const { write, git, service, act, problem } = workbench()
  git('init', '-q', '-b', 'main')
  write('.gitignore', '**/data/*\n!**/data/*.cpp\n')
  git('add', '.gitignore')
  git('commit', '-q', '-m', '忽略规则')
  write('pear/data/interactor.cpp', '// 交互器\n')
  write('旧题/fig/data/checker.cpp', '// checker\n')
  const saved = () => git('ls-files').split('\n').filter((path) => /\.(?:in|out)$/.test(path))
  // data/ 里的程序照常保存，不代表要保存数据
  await act('git-save', { dir: 'pear' })
  await act('git-save')
  assert.deepEqual(git('ls-files', '*.cpp').split('\n'), ['pear/data/interactor.cpp', '旧题/fig/data/checker.cpp'])
  assert.deepEqual(saved(), [])
  assert.deepEqual([(await problem('pear')).changed, (await problem('旧题/fig')).changed], [0, 0])
  write('pear/data/interactor.cpp', '// 改过\n')
  write('旧题/fig/problem.md', '改过')
  assert.equal((await problem('pear')).changed, 1)
  assert.match(await act('git-save', { dirs: ['pear', '旧题/fig'] }), /已保存 2 道题的 2 个文件/)
  assert.deepEqual(saved(), [])

  // 要保存被忽略的数据时，先列出来，数量变多也要重新确认
  const { data, ignored, ignoredFiles } = await problem('旧题/fig')
  assert.deepEqual([data, ignored, ignoredFiles], ['unsaved', 2, ['data/1.in', 'data/1.out']])
  for (const extra of [{}, { ignored: 1 }]) {
    assert.match(await act('git-save', { dir: '旧题/fig', data: true, ...extra }, false), /2 个.*忽略.*data\/1\.in/)
  }
  assert.deepEqual(saved(), [])
  await act('git-save', { dir: '旧题/fig', data: true, ignored: 2 })
  assert.deepEqual(saved(), ['旧题/fig/data/1.in', '旧题/fig/data/1.out'])
  write('旧题/fig/data/2.in', '2\n')
  write('旧题/fig/data/1.in', '3\n')
  assert.deepEqual([(await problem('旧题/fig')).changed, (await problem('旧题/fig')).ignored], [1, 1])
  await act('git-save')
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(saved().length, 2)

  // 推送前提醒，即使后来又从版本中移除，历史里仍然有
  const remote = join(HOME, `remote-${count}.git`)
  spawnSync('git', ['init', '-q', '--bare', remote])
  git('remote', 'add', 'origin', remote)
  git('rm', '-q', '--cached', '旧题/fig/data/1.out')
  git('commit', '-q', '-m', '移除')
  const { push } = await service.act({ kind: 'git-push' })
  assert.deepEqual([push.ignored, push.ignoredFiles], [2, ['旧题/fig/data/1.in', '旧题/fig/data/1.out']])
  assert.match(await act('git-push', { accept: 'local' }, false), /2 个.*忽略.*没有推送/)
  assert.equal(git('ls-remote', 'origin'), '')
  await act('git-push', { accept: 'local', ignored: 2 })
  // 从远程移除时只有删除，不再提醒
  git('rm', '-q', '--cached', '旧题/fig/data/1.in')
  git('commit', '-q', '-m', '移除')
  assert.equal((await service.act({ kind: 'git-push' })).push.ignored, 0)
})

test('没有忽略规则时，新的测试数据同样要勾选', async () => {
  const { git, act, problem } = workbench()
  git('init', '-q', '-b', 'main')
  await act('git-save')
  assert.deepEqual([(await problem('旧题/fig')).data, (await problem('旧题/fig')).ignored], ['unsaved', 0])
  await act('git-save', { dir: '旧题/fig', data: true })
  assert.equal((await problem('旧题/fig')).data, 'saved')
})

test('保存只提交这道题，用户暂存的其他内容不受影响', async () => {
  const { top, write, git, act } = workbench('sub/problems')
  git('init', '-q', '-b', 'dev')
  writeFileSync(join(top, 'other.txt'), 'a')
  git('add', 'other.txt')
  await act('git-save', { dir: 'pear' })
  assert.deepEqual(git('show', '--name-only', '--format=').split('\n').every((path) => path.startsWith('sub/problems/pear/')), true)
  assert.equal(git('status', '--porcelain', 'other.txt'), 'A  other.txt')
  // 先暂存又删除的文件、名称含通配符的文件
  write('pear/gone.txt', 'x')
  git('add', 'sub/problems/pear/gone.txt')
  rmSync(join(top, 'sub/problems/pear/gone.txt'))
  write('pear/a[1]*.txt', 'x')
  rmSync(join(top, 'sub/problems/pear/problem.md'))
  assert.match(await act('git-save', { dir: 'pear' }), /已保存/)
  assert.deepEqual(git('show', '--name-status', '--format=').split('\n'), ['A\tsub/problems/pear/a[1]*.txt', 'D\tsub/problems/pear/problem.md'])
  assert.equal(git('status', '--porcelain', 'other.txt'), 'A  other.txt')
})

test('不能保存的情况都说明原因', async () => {
  const { top, root, write, git, service, act } = workbench()
  writeFileSync(CONFIG, '[user]\n\tuseConfigOnly = true\n')
  try {
    assert.match(await act('git-init', {}, false), /git config --global user\.name/)
    assert.equal(existsSync(join(top, '.git')), false)
  } finally {
    writeFileSync(CONFIG, '[user]\n\tname = 出题人\n\temail = setter@example.com\n')
  }
  await act('git-init')
  await act('git-save')
  write('pear/big.bin', '')
  truncateSync(join(root, 'pear/big.bin'), 100 * 1024 * 1024 + 1)
  assert.match(await act('git-save', { dir: 'pear' }, false), /超过 100 MB.*pear\/big\.bin/)
  rmSync(join(root, 'pear/big.bin'))

  git('checkout', '-q', '-b', 'other')
  write('pear/problem.md', 'other')
  await act('git-save')
  git('checkout', '-q', 'main')
  write('pear/problem.md', 'main')
  await act('git-save')
  spawnSync('git', ['merge', 'other'], { cwd: top })
  assert.match((await service.git()).blocked, /没有完成的合并/)
  assert.match(await act('git-save', {}, false), /没有完成的合并/)
  git('merge', '--abort')
  git('checkout', '-q', '--detach')
  assert.match(await act('git-save', {}, false), /不在任何分支上/)
  git('checkout', '-q', 'main')

  spawnSync('git', ['init', '-q'], { cwd: join(root, '旧题/fig') })
  assert.match(await act('git-save', { dir: '旧题/fig' }, false), /另一个 git 仓库/)
  write('pear/problem.md', '又改了一次')
  assert.match(await act('git-save'), /已保存 pear .*没有保存fig/, '其他仓库里的题目不妨碍保存其余题目')
  await assert.rejects(service.act({ kind: 'git-save', dir: '../' }), /不在工作台根目录内/)
})

test('历史与退回：先保存当前内容，不丢失没有保存过的文件', async () => {
  const { root, write, read, git, service, act } = workbench()
  await act('git-init')
  await act('git-save', { dir: 'pear', message: '第一版' })
  await act('git-save', { dir: '旧题/fig' })
  write('pear/problem.md', '# 第二版\n')
  write('pear/extra.txt', 'x')
  await act('git-save', { dir: 'pear', message: '第二版' })
  const versions = await service.gitVersions('pear')
  assert.deepEqual(versions.map(({ message, author }) => [message, author]), [['第二版', '出题人'], ['第一版', '出题人']])
  const diff = await service.gitDiff('pear', versions[0].id)
  assert.match(diff.text, /-# pear\n\+# 第二版/)
  assert.doesNotMatch(diff.text, /fig|pear\/problem/)

  write('pear/problem.md', '# 没保存\n')
  write('pear/new.txt', 'n')
  assert.match((await service.gitDiff('pear')).text, /新文件：\n {2}new\.txt[^]*\+# 没保存/)
  assert.match(await act('git-restore', { dir: 'pear', version: versions[1].id }), /已退回到 .*已自动保存.*不含测试数据/)
  assert.equal(read('pear/problem.md'), '# pear\n')
  assert.deepEqual([existsSync(join(root, 'pear/extra.txt')), existsSync(join(root, 'pear/new.txt'))], [false, false])
  assert.equal(read('pear/data/1.in'), '1\n')
  assert.equal(read('旧题/fig/problem.md'), '# 旧题/fig\n')
  assert.equal(git('status', '--porcelain'), '')
  assert.match(await act('git-restore', { dir: 'pear', version: versions[1].id }, false), /相同/)

  // 撤销退回
  const [, saved] = await service.gitVersions('pear')
  assert.equal(saved.message, '退回前自动保存')
  await act('git-restore', { dir: 'pear', version: saved.id })
  assert.deepEqual([read('pear/problem.md'), read('pear/new.txt')], ['# 没保存\n', 'n'])

  // 含数据的版本：数据一起退回；没有保存过的数据不会被覆盖
  await act('git-save', { dir: 'pear', data: true, ignored: 2 })
  const [withData] = await service.gitVersions('pear')
  write('pear/data/1.in', '9\n')
  await act('git-restore', { dir: 'pear', version: withData.id })
  assert.equal(read('pear/data/1.in'), '1\n')
  git('rm', '-q', '-r', '--cached', 'pear/data')
  git('commit', '-q', '-m', '不再保存数据')
  write('pear/data/1.in', '8\n')
  assert.match(await act('git-restore', { dir: 'pear', version: withData.id }, false), /没有保存过的文件：data\/1\.in/)
  assert.equal(read('pear/data/1.in'), '8\n')
  await act('git-restore', { dir: 'pear', version: versions[1].id })
  assert.equal(read('pear/data/1.in'), '8\n')

  await act('git-restore', { dir: 'pear', version: '--all' }, false)
  await act('git-restore', { dir: 'pear', version: git('rev-list', '--max-parents=0', 'HEAD') }, false)
})

test('推送：核对后才推送，不覆盖远程的内容', async () => {
  const { top, write, git, service, act } = workbench()
  await act('git-init')
  assert.match(await act('git-push', {}, false), /还没有配置远程仓库/)
  const remote = join(HOME, `remote-${count}.git`)
  spawnSync('git', ['init', '-q', '--bare', remote])
  git('remote', 'add', 'origin', remote)
  await act('git-save')
  const { push } = await service.act({ kind: 'git-push' })
  assert.deepEqual(push, { remote: 'origin', urls: [remote], branch: 'main', target: 'main', visibility: 'local', versions: 2, files: 7, ignored: 0, ignoredFiles: [] })
  assert.equal(git('ls-remote', 'origin'), '', '核对不推送')
  await act('git-push', { accept: 'local' })
  assert.equal(git('rev-parse', 'origin/main'), git('rev-parse', 'HEAD'))
  assert.equal((await service.git()).outgoing, 0)

  const other = join(HOME, `clone-${count}`)
  spawnSync('git', ['clone', '-q', '-b', 'main', remote, other])
  writeFileSync(join(other, 'x'), 'x')
  for (const args of [['add', 'x'], ['commit', '-qm', 'x'], ['push', '-q']]) assert.equal(spawnSync('git', args, { cwd: other }).status, 0)
  write('pear/problem.md', 'y')
  await act('git-save')
  assert.match(await act('git-push', { accept: 'local' }, false), /远程仓库里有本机没有的版本/)
  assert.equal(existsSync(join(top, 'x')), false)
})

test('推送前检查仓库是否公开，不发送任何登录信息', async (t) => {
  let mode = 'private'
  const seen = []
  const server = createServer((req, res) => {
    seen.push(req.headers.authorization)
    if (mode === 'private') return res.writeHead(401, { 'www-authenticate': 'Basic realm="x"' }).end()
    if (mode === 'broken') return res.writeHead(403).end()
    res.writeHead(200, { 'content-type': 'application/x-git-upload-pack-advertisement' })
    res.end(`001e# service=git-upload-pack\n00000000`)
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  const host = `127.0.0.1:${server.address().port}`
  const url = `http://setter:t0ken@${host}/me/problems.git`
  writeFileSync(join(HOME, '.netrc'), 'machine 127.0.0.1 login setter password t0ken\n')

  const { git, service, act } = workbench()
  await act('git-init')
  await act('git-save')
  git('config', 'credential.helper', '!f() { echo username=setter; echo password=t0ken; }; f')
  git('remote', 'add', 'origin', url)
  const plan = async () => (await service.act({ kind: 'git-push' })).push
  assert.equal((await plan()).visibility, 'private')
  assert.doesNotMatch(JSON.stringify([await plan(), await service.git()]), /t0ken/)
  assert.deepEqual([...new Set(seen)], [undefined])
  mode = 'broken'
  assert.equal((await plan()).visibility, 'unknown')
  mode = 'public'
  assert.equal((await plan()).visibility, 'public')

  // 核对之后变成公开的，或者没有同意公开时，都不推送
  const before = seen.length
  for (const accept of ['private', 'unknown']) assert.match(await act('git-push', { accept }, false), /公开的.*没有推送/)
  assert.deepEqual([...new Set(seen.slice(before))], [undefined], '没有开始推送')
  // 有多个地址时按最公开的一个算
  git('remote', 'set-url', '--add', '--push', 'origin', join(HOME, 'none.git'))
  git('remote', 'set-url', '--add', '--push', 'origin', url)
  assert.equal((await plan()).visibility, 'public')
  server.closeAllConnections()
  await new Promise((done) => server.close(done))
  assert.equal(await visibilityOf(url, HOME), 'unknown')
})

test('把远程地址换成网页地址', async () => {
  for (const [url, expected] of [
    ['git@github.com:me/a.git', 'https://github.com/me/a.git'],
    ['ssh://git@ssh.github.com:443/me/a.git', 'https://github.com/me/a.git'],
    ['https://u:p@gitee.com/me/a.git', 'https://gitee.com/me/a.git'],
    ['/srv/a.git', 'local'], ['../a.git', 'local'], ['C:\\repos\\a.git', 'local'], ['file:///srv/a.git', 'local'],
    ['-oProxyCommand=x:me/a', undefined], ['ext::sh -c x', undefined],
  ]) assert.equal(await anonymousUrl(url), expected, url)
})

test('更换远程仓库：先检查，换过后重新计算要推送的版本', async () => {
  const { top, write, git, service, act } = workbench()
  await act('git-init')
  await act('git-save')
  const state = () => service.git()
  const check = async (url) => (await service.act({ kind: 'git-remote', url })).remote

  // 不保存带密码的地址，提示里也不重复它
  for (const url of ['https://me:s3cret@example.com/a.git', 'https://s3cret@example.com/a.git', 'ssh://git:s3cret@example.com/a.git']) {
    for (const confirm of [undefined, true]) {
      const message = await act('git-remote', { url, confirm }, false)
      assert.match(message, /没有保存/)
      assert.doesNotMatch(message, /s3cret/)
    }
  }
  for (const url of ['ext::sh -c id', 'fd::3', '--upload-pack=x', '../x', 'https://example.com', 'a b', '/x\ny']) await act('git-remote', { url, confirm: true }, false)
  assert.match(await act('git-remote', { url: join(top, 'pear') }, false), /题库以外/)
  assert.match(await act('git-remote', { url: '' }, false), /没有配置远程仓库/)
  assert.equal(git('remote'), '')

  const first = join(HOME, `first-${count}`, '题库.git')
  assert.deepEqual(await check(first), { url: first, visibility: 'local', content: 'new' })
  assert.deepEqual([existsSync(first), git('remote')], [false, ''], '检查不作修改')
  await act('git-remote', { url: first, confirm: true })
  assert.deepEqual((await state()).remote, { name: 'origin', url: first })
  assert.equal((await state()).outgoing, 2)
  await act('git-push', { accept: 'local' })
  assert.equal((await state()).outgoing, 0)

  // 换到空仓库：旧仓库的推送记录不再算数
  const second = join(HOME, `second-${count}.git`)
  spawnSync('git', ['init', '-q', '--bare', second])
  assert.equal((await check(second)).content, 'empty')
  git('config', 'remote.origin.pushurl', first)
  assert.match(await act('git-remote', { url: second, confirm: true }), new RegExp(`原来的地址是 ${first}`))
  assert.deepEqual([(await state()).remote.url, (await state()).outgoing], [second, 2])
  await act('git-push', { accept: 'local' })
  assert.equal(git('rev-parse', 'origin/main'), git('rev-parse', 'HEAD'))

  // 换回去：里面已有的版本不用再推送
  write('pear/problem.md', '新')
  await act('git-save')
  assert.equal((await check(first)).content, 'related')
  await act('git-remote', { url: first, confirm: true })
  assert.equal((await state()).outgoing, 1)

  const other = workbench()
  // 内容相同又在同一秒保存时，两个题库的提交编号会一样
  other.write('pear/problem.md', '另一个题库')
  await other.act('git-init')
  await other.act('git-save')
  other.git('push', '-q', '--force', second, 'main')
  assert.equal((await check(second)).content, 'other')
  assert.match(await act('git-remote', { url: other.top }, false), /不是用来接收推送的仓库/)
  const missing = await check('http://127.0.0.1:1/me/x.git')
  assert.deepEqual([missing.content, missing.visibility], ['unreachable', 'unknown'])

  assert.match(await act('git-remote', { url: '', confirm: true }), /已停用/)
  assert.equal((await state()).remote, undefined)
  assert.ok(existsSync(join(first, 'HEAD')))
})

test('只搬版本记录：题目与历史不变，读不到时说明，可以重新指定和搬回', async () => {
  const { top, write, git, service, act } = workbench()
  await act('git-init')
  await act('git-save')
  write('pear/problem.md', '第二版')
  await act('git-save')
  git('branch', 'draft')
  git('tag', 'v1')
  write('staged.txt', 'x')
  git('add', 'staged.txt')
  const snapshot = () => [git('log', '--all', '--format=%H %s'), git('for-each-ref'), git('status', '--porcelain'), git('reflog')]
  const before = snapshot()

  const base = join(HOME, `disk-${count}`)
  mkdirSync(join(base, '有内容'), { recursive: true })
  writeFileSync(join(base, '有内容', 'x'), 'x')
  for (const [path, reason] of [['相对/路径', /完整的路径/], [join(top, 'pear/v'), /题库以外/], [join(base, '有内容'), /已有内容/], [join(base, '有内容/x'), /已经有一个文件/], ['', /已经在默认位置/]]) {
    assert.match(await act('git-move', { path }, false), reason)
  }
  if (process.platform !== 'win32') assert.match(await act('git-move', { path: 'D:\\题库\\版本' }, false), /\/mnt\/d\/题库\/版本/)

  const place = join(base, '新/版本')
  assert.match(await act('git-move', { path: place }), /题目没有移动/)
  assert.equal(readFileSync(join(top, '.git'), 'utf8'), `gitdir: ${place}\n`)
  assert.deepEqual(snapshot(), before)
  assert.deepEqual([(await service.git()).records, (await service.git()).moved], [place, true])
  assert.deepEqual(readdirSync(top).filter((name) => name.startsWith('.git')).sort(), ['.git', '.gitattributes', '.gitignore'])
  assert.deepEqual(readdirSync(dirname(place)), ['版本'])
  write('pear/problem.md', '第三版')
  await act('git-save')

  // 换了路径：不当成没有仓库，也不会重新创建
  const moved = join(base, '改名')
  renameSync(place, moved)
  const lost = await service.git()
  assert.deepEqual([lost.status, lost.lost], ['unavailable', place])
  assert.match(await act('git-init', {}, false), /现在读不到/)
  assert.match(await act('git-save', {}, false), /现在读不到/)
  assert.match(await act('git-move', { path: join(base, '有内容') }, false), /没有找到/)
  await act('git-move', { path: moved })
  assert.equal(git('log', '-1', '--format=%s'), '更新 pear')

  await act('git-move', { path: join(base, '再搬') })
  assert.equal(existsSync(moved), false)
  await act('git-move', { path: '' })
  assert.ok(statSync(join(top, '.git')).isDirectory())
  assert.deepEqual([existsSync(join(base, '再搬')), (await service.git()).moved], [false, false])
  assert.equal(git('fsck', '--no-dangling'), '')

  git('worktree', 'add', '-q', join(base, 'wt'), 'draft')
  assert.match(await act('git-move', { path: join(base, 'z') }, false), /多个工作目录/)
  assert.equal((await service.git()).records, undefined)
})

test('仓库在上级目录或记录损坏时不搬动', async () => {
  const outer = workbench('sub')
  outer.git('init', '-q')
  assert.match(await outer.act('git-move', { path: join(HOME, 'never') }, false), /上级目录/)

  const { top, git, act } = workbench()
  await act('git-init')
  await act('git-save')
  const blob = git('rev-parse', 'HEAD^{tree}')
  rmSync(join(top, '.git/objects', blob.slice(0, 2), blob.slice(2)), { force: true })
  const target = join(HOME, `broken-${count}`)
  assert.match(await act('git-move', { path: target }, false), /没有搬动/)
  assert.deepEqual([existsSync(target), statSync(join(top, '.git')).isDirectory()], [false, true])
  assert.deepEqual(readdirSync(HOME).filter((name) => name.includes('.copy-')), [])
})

test('另存一份：每次保存后同步，读不到时不影响保存，改写历史不丢旧版本', async () => {
  const { write, git, service, act } = workbench()
  await act('git-init')
  await act('git-save')
  const path = join(HOME, `copy-${count}`, '题库.git')
  const theirs = (...args) => spawnSync('git', [`--git-dir=${path}`, ...args], { encoding: 'utf8' }).stdout.trim()
  await act('git-copy', { path })
  assert.equal(theirs('rev-parse', 'HEAD'), git('rev-parse', 'HEAD'))
  assert.deepEqual((await service.git()).copy, { path, status: 'current' })
  write('pear/problem.md', '2')
  assert.match(await act('git-save'), /已同步到另存的一份/)
  assert.equal(theirs('rev-parse', 'HEAD'), git('rev-parse', 'HEAD'))

  const old = git('rev-parse', 'HEAD')
  git('commit', '-q', '--amend', '-m', '改写')
  assert.equal((await service.git()).copy.status, 'behind')
  await act('git-copy', { path })
  assert.equal(theirs('rev-parse', 'main'), git('rev-parse', 'HEAD'))
  assert.match(theirs('for-each-ref', 'refs/replaced'), new RegExp(old))

  renameSync(path, `${path}.away`)
  write('pear/problem.md', '3')
  assert.match(await act('git-save'), /已保存 pear .*没有更新/)
  assert.equal((await service.git()).copy.status, 'missing')
  renameSync(`${path}.away`, path)
  assert.equal((await service.git()).copy.status, 'behind')

  await act('git-copy', { path: '' })
  assert.equal((await service.git()).copy, undefined)
  assert.ok(existsSync(join(path, 'HEAD')))
  const other = workbench()
  await other.act('git-init')
  await other.act('git-save')
  assert.match(await other.act('git-copy', { path }, false), /别的仓库/)
})

test('整个题库一起搬：新目录完整可用，原目录保留并提示', async () => {
  const { top, read, write, git, service, act } = workbench()
  await act('git-init')
  await act('git-save')
  write('pear/problem.md', '还没有保存')
  await act('git-move', { path: join(HOME, `records-${count}`) })
  const target = join(HOME, `库-${count}`)
  assert.match(await act('git-relocate', { path: join(top, 'x') }, false), /题库以外/)
  assert.match(await act('git-relocate', { path: '' }, false), /请填写/)
  await act('git-relocate', { path: target })
  assert.equal(read('pear/problem.md'), '还没有保存')
  assert.equal((await service.git()).successor, target)
  assert.equal(readFileSync(join(target, '旧题/fig/data/1.in'), 'utf8'), '1\n', '没有保存过的数据也在')
  assert.ok(statSync(join(target, '.git')).isDirectory(), '新目录有自己的一份历史')

  const moved = new WorkbenchService({ rootDir: target, homeDir: join(top, '.home'), host: 'standalone' })
  const state = await moved.git()
  assert.deepEqual([state.status, state.moved, state.successor, state.problems.find(({ name }) => name === 'pear').changed], ['ready', false, undefined, 1])
  assert.equal((await moved.act({ kind: 'git-save' })).ok, true)
  assert.equal(git('log', '--format=%s').split('\n').length, 2, '两边的历史互不影响')
})
