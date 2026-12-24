/**
 * 把 package.json 改成发布到 npm 的内容，只在发布流程与 CI 中运行，结果不提交。
 *
 *   - 去掉只用于开发的 devDependencies 与 scripts；
 *   - 加入 releaseNotes：该版本更新日志的全文，旧版本检查更新时从 npm 读取它。
 *
 * 用法：node tools/prepare_publish.mjs [版本号]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const file = resolve(root, 'package.json')
const { devDependencies: _dev, scripts: _scripts, ...manifest } = JSON.parse(readFileSync(file, 'utf8'))
const version = process.argv[2] ?? manifest.version
// 测试版沿用下一个正式版的更新日志。
const changelog = resolve(root, 'version-records/changelog', `v${version.replace(/-.*$/, '')}.md`)
writeFileSync(file, `${JSON.stringify({ ...manifest, version, releaseNotes: readFileSync(changelog, 'utf8').trim() }, null, 2)}\n`)
console.log(`package.json 已改为 v${version} 的发布内容`)
