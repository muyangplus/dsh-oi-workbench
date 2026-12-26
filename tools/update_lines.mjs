/**
 * 把内置的镜像清单 `lines.json` 换成官网上最新的一份，发布前运行。清单在官网统一维护，不要手工修改。
 *
 * 取不到时保留现有的一份，不影响发布。先运行 `npm run build:all`。
 * 用法：node tools/update_lines.mjs [--check]。`--check` 只比较，内置的不是最新时以状态 1 结束。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { environmentProxy, fetchBytes, LINES, readLines } from '../lib/api/lines.js'

const file = join(resolve(fileURLToPath(import.meta.url), '../..'), 'lines.json')
const current = readLines(readFileSync(file, 'utf8')).version
let text
try {
  const { status, body } = await fetchBytes(LINES.url, { limit: 64 * 1024 + 1, timeout: 15_000, proxyFor: environmentProxy })
  if (status !== 200) throw new Error(`官网返回 ${status}`)
  text = body.toString('utf8')
  readLines(text)
} catch (error) {
  console.log(`没有取到镜像清单，继续使用内置的第 ${current} 版：${error.message}`)
  process.exit()
}
const { version } = readLines(text)
if (version <= current) {
  console.log(`内置的第 ${current} 版已是最新`)
} else if (process.argv.includes('--check')) {
  console.log(`内置的是第 ${current} 版，官网是第 ${version} 版`)
  process.exitCode = 1
} else {
  writeFileSync(file, text)
  console.log(`已换成第 ${version} 版，请随这次发布提交`)
}
