#!/usr/bin/env node
/** 把 KaTeX 的样式与 woff2 字体复制到 `lib/vendor/katex/`，供面板预览题面。 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FROM = join(ROOT, 'node_modules', 'katex', 'dist')
const TO = join(ROOT, 'lib', 'vendor', 'katex')

rmSync(TO, { recursive: true, force: true })
mkdirSync(TO, { recursive: true })
// 支持面板的浏览器都支持 woff2，去掉另外两种格式可以省下约 1 MB。
const css = readFileSync(join(FROM, 'katex.min.css'), 'utf8')
  .replace(/,url\([^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '')
  .replaceAll('url(fonts/', 'url(')
if (/\.(?:woff|ttf)\)|fonts\//.test(css)) throw new Error('KaTeX 样式的字体写法有变化，请更新 copy-katex.mjs')
writeFileSync(join(TO, 'katex.css'), css)
const fonts = readdirSync(join(FROM, 'fonts')).filter((name) => name.endsWith('.woff2'))
for (const name of fonts) copyFileSync(join(FROM, 'fonts', name), join(TO, name))
console.log(`[katex] katex.css + ${fonts.length} fonts`)
