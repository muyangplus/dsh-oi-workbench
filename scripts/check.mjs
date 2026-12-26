/**
 * 按改动范围运行验收检查，省去无关的等待。发布前用 `--all` 全部运行。
 *
 * 改动范围是与 `origin/dev` 的差异加上未提交的文件，也可以直接写出文件。没有规则覆盖的文件会触发全部检查。
 * 用法：npm run check [-- --all | --list] [文件…]
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(import.meta.url), '../..')
const python = process.env.AHO_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3')
const temp = mkdtempSync(join(tmpdir(), 'aho-check-'))
const node = process.execPath
const generator = 'skills/algohone/generator'

/** 全部检查。`lib/` 由 build 生成，所以 build 总是先单独运行。 */
const CHECKS = {
  build: ['bash', 'scripts/build.sh'],
  typecheck: [node, 'node_modules/typescript/bin/tsc', '-p', 'tsconfig.json', '--noEmit'],
  system: [node, '--test', 'scripts/test_system.mjs'],
  publish: [node, '--test', 'scripts/test_publish.mjs'],
  update: [node, '--test', 'scripts/test_update.mjs'],
  rename: [node, '--test', 'scripts/test_rename.mjs'],
  analysis: [node, '--test', 'scripts/test_analysis.mjs'],
  git: [node, '--test', 'scripts/test_git.mjs'],
  batch: [node, '--test', 'scripts/test_batch.mjs'],
  drill: [node, 'tools/update_drill.mjs'],
  verify: [node, 'scripts/verify_plugin.mjs'],
  boot: [node, 'scripts/verify_boot.mjs'],
  quality: [python, 'tools/ci_quality.py'],
  packages: [python, 'tools/test_oj_packages.py'],
  import: [python, 'tools/test_import.py'],
  reference: [python, `${generator}/build_all_reference.py`, '--build', '--out', join(temp, 'reference')],
  text: [python, `${generator}/blind_review.py`, '--release'],
}
const ALL = Object.keys(CHECKS)

/** 从上到下取第一条匹配的规则。测试脚本要写在通用规则之前。 */
const RULES = [
  [/^scripts\/test_(system|publish|update|rename|analysis|git|batch)\.mjs$/, (match) => [match[1]]],
  [/^scripts\/verify_plugin\.mjs$/, ['verify']],
  [/^scripts\/verify_boot\.mjs$/, ['boot']],
  [/^lines\.json$|^scripts\/lines_cases\.json$|^tools\/update_lines\.mjs$/, ['update']],
  [/^tools\/update_drill\.mjs$/, ['drill']],
  [/^tools\/release_notes\.mjs$/, ['update']],
  [/^tools\/test_oj_packages\.py$/, ['packages']],
  [/^tools\/speed_calibration\.(?:py|cpp)$/, ['quality']],
  [/^tools\/test_import\.py$/, ['import']],
  [/^tools\/(?:ci_quality|docs_en)\.py$|^docs\/en\/\.source\.json$/, ['quality']],
  [/^tools\/(?:release_assets|prepare_publish)\.mjs$|^\.github\//, ['quality']],
  [/^src\/client\/|^tsdown\.config\.ts$/, ['build', 'typecheck', 'system', 'verify', 'text']],
  [/^src\/api\/(?:update|lines)|^src\/api\/(?:environments|legacy)\.ts$/, ['build', 'typecheck', 'system', 'update', 'rename', 'drill', 'verify', 'text']],
  [/^src\/|^cordis\.patch\.yml$/, ['build', 'typecheck', 'system', 'publish', 'update', 'analysis', 'git', 'batch', 'verify', 'boot', 'text']],
  [/^panels\//, ['system', 'verify', 'quality', 'text']],
  // 构建产物跟随 src/，只改它时确认能与源码对上。
  [/^lib\//, ['build', 'verify']],
  [/^skills\/algohone\/(?:hoj|hydro|oj)-bridge\//, ['publish', 'analysis', 'quality', 'text']],
  [/^skills\/algohone\/(?:presets|templates)\/.*\.md$/, ['system', 'verify', 'quality', 'text']],
  [/^skills\/.*\.(?:py|json|cpp|h|ya?ml|in|out|zip)$/, ['system', 'publish', 'analysis', 'batch', 'quality', 'packages', 'import', 'reference', 'text']],
  [/\.md$/, ['verify', 'quality', 'text']],
]

function changedFiles() {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean)
  let base = 'HEAD'
  try {
    [base] = git('merge-base', 'HEAD', 'origin/dev')
  } catch {
    console.log('找不到 origin/dev，只看未提交的改动。')
  }
  return [...new Set([...git('diff', '--name-only', '--no-renames', base), ...git('ls-files', '--others', '--exclude-standard')])]
}

/** 一个文件需要的检查；`undefined` 表示没有规则。 */
function checksFor(file) {
  for (const [pattern, checks] of RULES) {
    const match = pattern.exec(file)
    if (match !== null) return typeof checks === 'function' ? checks(match) : checks
  }
  return undefined
}

function run(name) {
  const started = Date.now()
  const [command, ...args] = CHECKS[name]
  return new Promise((done) => {
    let output = ''
    const child = spawn(command, args, { cwd: root, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.on('error', (error) => { output += error.message })
    child.on('close', (code) => {
      console.log(`${code === 0 ? '通过' : '失败'}  ${name.padEnd(10)}${((Date.now() - started) / 1000).toFixed(1)} s`)
      // Failed tests may be far from the end of the output.
      if (code !== 0) console.log([...(output.match(/^not ok [^]*?^ {2}\.\.\.$/gm) ?? []), output.split('\n').slice(-60).join('\n')].join('\n'))
      done(code === 0)
    })
  })
}

const flags = process.argv.slice(2).filter((arg) => arg.startsWith('--'))
const named = process.argv.slice(2).filter((arg) => !arg.startsWith('--')).map((file) => file.replace(/\\/g, '/').replace(/^\.\//, ''))
const unknown = flags.find((flag) => flag !== '--all' && flag !== '--list')
if (unknown !== undefined) throw new Error(`未知的选项：${unknown}`)

const files = flags.includes('--all') ? [] : named.length > 0 ? named : changedFiles()
const uncovered = files.filter((file) => checksFor(file) === undefined)
const wanted = new Set(flags.includes('--all') || uncovered.length > 0 ? ALL : files.flatMap(checksFor))
if (uncovered.length > 0) console.log(`运行全部检查，因为没有规则覆盖：${uncovered.slice(0, 5).join('、')}`)
const selected = ALL.filter((name) => wanted.has(name))
console.log(selected.length === 0 ? '没有改动，不需要检查。' : `检查：${selected.join('、')}`)

let ok = true
if (!flags.includes('--list')) {
  if (wanted.has('build')) ok = await run('build')
  const queue = selected.filter((name) => name !== 'build')
  // 评测类检查对时间敏感，不占满全部核心。
  const workers = Math.max(1, Math.min(3, availableParallelism() - 1))
  if (ok) await Promise.all(Array.from({ length: workers }, async () => { while (queue.length > 0) ok = await run(queue.shift()) && ok }))
  if (selected.length > 0) console.log(ok ? '全部通过' : '有检查没有通过')
}
rmSync(temp, { recursive: true, force: true })
process.exitCode = ok ? 0 : 1
