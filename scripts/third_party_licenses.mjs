#!/usr/bin/env node
/** 汇总打进 `lib/client.js`、`lib/panel.js` 与 `lib/vendor/` 的第三方包许可证原文。 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 与 tsdown 构建日志中 “Detected dependencies in bundle” 一致；新增依赖时同步更新。 */
const PACKAGES = [
  'react', 'react-dom', 'scheduler',
  '@modelcontextprotocol/sdk', 'zod', 'zod-to-json-schema', 'ajv', 'ajv-formats', 'fast-deep-equal', 'fast-uri', 'json-schema-traverse',
  'markdown-it', 'entities', 'linkify-it', 'mdurl', 'punycode.js', 'uc.micro', '@vscode/markdown-it-katex', 'katex', 'highlight.js',
]

const sections = PACKAGES.map((name) => {
  const dir = join(ROOT, 'node_modules', name)
  const { version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const file = readdirSync(dir).find((entry) => /^licen[cs]e([.-]|$)/i.test(entry))
  if (file === undefined) throw new Error(`${name} 没有许可证文件`)
  return `${'='.repeat(72)}\n${name}@${version} (${license})\n${'='.repeat(72)}\n\n${readFileSync(join(dir, file), 'utf8').trim().replace(/[ \t]+$/gm, '')}\n`
})
writeFileSync(join(ROOT, 'lib', 'THIRD_PARTY_LICENSES.txt'), sections.join('\n'))
console.log(`[licenses] ${PACKAGES.length} packages`)
