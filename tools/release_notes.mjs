/**
 * 由更新日志生成 GitHub Release 的说明，输出到标准输出。
 *
 * 与直接使用更新日志文件的差别：
 *   - GitHub 在 Release 中把段落内的换行显示为换行，这里把手动折行的句子接回一行；
 *   - Release 页面不能使用相对链接，这里改为指向该版本标签的地址。
 *
 * 用法：node tools/release_notes.mjs [版本号]
 */
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPOSITORY = 'https://github.com/muyangplus/algohone'
const FOLDER = 'version-records/changelog'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 折行处是否需要空格：中文之间与标点旁不需要，中文与英文、代码之间需要。 */
function joint(left, right) {
  const [before, after] = [left.at(-1), right[0]]
  if (/[\u3000-\u303f\uff00-\uffef“”‘’…]/u.test(before + after)) return ''
  return /\p{Script=Han}/u.test(before) && /\p{Script=Han}/u.test(after) ? '' : ' '
}

export function releaseNotes(text, tag) {
  const lines = []
  let fenced = false
  // 上一行是否可以继续接下去，以及它是否在引用中。
  let open = false
  let quoted = false
  for (const line of text.replace(/\r\n/g, '\n').trim().split('\n')) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      lines.push(line)
      open = false
      continue
    }
    const quote = /^>\s?/.test(line)
    const content = line.replace(/^>\s?/, '').trim()
    const block = fenced || content === '' || /^(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|\|)/.test(content)
    if (open && !block && quote === quoted) lines[lines.length - 1] += joint(lines.at(-1), content) + content
    else lines.push(line)
    open = !fenced && content !== '' && !/^(?:#{1,6}\s|\|)/.test(content)
    quoted = quote
  }
  return `${lines.join('\n').replace(/\]\((?![a-z]+:|#)([^)\s]+)\)/gi, (_, target) => `](${REPOSITORY}/blob/${tag}/${posix.join(FOLDER, target)})`)}\n`
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = process.argv[2] ?? JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version
  // 测试版沿用下一个正式版的更新日志，链接指向 beta 标签。
  const base = version.replace(/-.*$/, '')
  process.stdout.write(releaseNotes(readFileSync(resolve(root, FOLDER, `v${base}.md`), 'utf8'), base === version ? `v${version}` : 'beta'))
}
