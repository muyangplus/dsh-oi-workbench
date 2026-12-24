/**
 * 生成 GitHub Release 的附件，供工作台以 GitHub 为更新来源。
 *
 * 在 npm 发布成功之后运行。安装包直接取自 npm，与发布的内容逐字节相同，npm 的签名因此对它有效：
 *   algohone-<版本>.tgz  安装包
 *   algohone-update.tgz  版本、摘要与签名，以及最近各版本的更新日志；用 npm 包的格式，客户端才能用 npm 下载
 *
 * 用法：node tools/release_assets.mjs <输出目录> [测试版的版本号]
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareVersions } from '../lib/api/environments.js'
import { checkSignature, matches, UPDATE_ASSET } from '../lib/api/update-source.js'

/** npm 发布后通常要几分钟才能查到新版本。 */
const WAIT_MS = 20 * 60_000
const NOTES = 20

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { name, version: base } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
// 测试版在发布时才编号，沿用下一个正式版的更新日志。
const [target, version = base] = process.argv.slice(2)
if (target === undefined) throw new Error('用法：node tools/release_assets.mjs <输出目录>')
const out = resolve(target)
const work = mkdtempSync(join(tmpdir(), 'oiwb-release-'))
const npm = (args, options = {}) => execFileSync('npm', args, { cwd: work, encoding: 'utf8', shell: process.platform === 'win32', ...options })

async function published() {
  for (const end = Date.now() + WAIT_MS; ;) {
    try {
      // npm 12 起返回数组。
      const [dist] = [JSON.parse(npm(['view', `${name}@${version}`, 'dist', '--json', '--prefer-online'], { stdio: ['ignore', 'pipe', 'ignore'] }))].flat()
      if (dist?.integrity) return dist
    } catch {
      // 还没有同步到，继续等待。
    }
    if (Date.now() > end) throw new Error(`等待超时：npm 上还查不到 ${name}@${version}`)
    await new Promise((done) => setTimeout(done, 15_000))
  }
}

const { integrity, signatures } = await published()
if (!checkSignature(version, integrity, signatures)) throw new Error('npm 的签名公钥与 update-source.ts 内置的不同，请先更新公钥')

npm(['pack', `${name}@${version}`], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, npm_config_loglevel: 'warn' } })
const data = readFileSync(join(work, readdirSync(work).find((file) => file.endsWith('.tgz'))))
if (!matches(data, integrity)) throw new Error('下载的安装包与摘要不一致')

const changelog = join(root, 'version-records', 'changelog')
const notes = (existsSync(changelog) ? readdirSync(changelog) : [])
  .flatMap((file) => /^v(\d+\.\d+\.\d+)\.md$/.exec(file)?.[1] ?? [])
  .filter((item) => compareVersions(item, base) <= 0)
  .sort((left, right) => compareVersions(right, left))
  .slice(0, NOTES)
  .map((item) => ({ version: item === base ? version : item, text: readFileSync(join(changelog, `v${item}.md`), 'utf8').trim() }))
if (notes[0]?.version !== version) throw new Error(`缺少 v${version} 的更新日志`)

const manifest = join(work, 'manifest')
mkdirSync(manifest)
mkdirSync(out, { recursive: true })
writeFileSync(join(manifest, 'package.json'), JSON.stringify({ name: 'algohone-update', version, release: { version, dist: { integrity, signatures } }, notes }))
npm(['pack', manifest, '--pack-destination', manifest], { stdio: 'ignore' })
cpSync(join(manifest, `algohone-update-${version}.tgz`), join(out, UPDATE_ASSET))
writeFileSync(join(out, `algohone-${version}.tgz`), data)
console.log(`已生成 ${UPDATE_ASSET}（${notes.length} 个版本的日志）与 algohone-${version}.tgz`)
