#!/usr/bin/env node
/**
 * Prune the host compiler's duplicate browser-half output.
 *
 * `tsc -p tsconfig.json` emits BOTH halves (the tsconfig covers `src/**`) so the
 * type checker and the declaration output see the client code. The real browser
 * artifact is `lib/client.js`, produced by tsdown; the per-module `lib/client/*.js`
 * files tsc writes are never imported by any export, so shipping them only
 * bloats the npm package. The declarations under `lib/types/**` are kept because
 * `exports["./client"].types` points at `lib/types/client/index.d.ts`.
 *
 * Run after `tsc` and after `tsdown` (this script never touches `lib/client.js`).
 */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT_DIR = join(ROOT, 'lib', 'client')

// tsdown replaces tsc's output for the vendored libraries; tsc's source maps no longer match it.
for (const name of ['mcp-sdk', 'markdown']) rmSync(join(ROOT, 'lib', 'vendor', `${name}.js.map`), { force: true })
// Only bundled into the panel and markdown.js; on its own it would need node_modules.
for (const name of ['highlight.js', 'highlight.js.map']) rmSync(join(ROOT, 'lib', 'vendor', name), { force: true })

if (!existsSync(CLIENT_DIR)) {
  console.log('[clean-lib] lib/client is absent; nothing to prune')
  process.exit(0)
}

let removed = 0
for (const name of readdirSync(CLIENT_DIR)) {
  const file = join(CLIENT_DIR, name)
  if (name.endsWith('.d.ts') || name.endsWith('.d.ts.map')) continue
  if (!/\.(m?js|m?js\.map|cjs|tsbuildinfo)$/.test(name)) continue
  const stat = statSync(file)
  if (!stat.isFile()) continue
  rmSync(file, { force: true })
  removed += 1
}
// tsc mirrors the source tree, so the directory only held those JS artifacts.
if (readdirSync(CLIENT_DIR).length === 0) rmSync(CLIENT_DIR, { recursive: true, force: true })
console.log(`[clean-lib] pruned ${removed} duplicate browser JS artifact(s)`)
