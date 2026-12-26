/**
 * How the panel looks. One setting for this computer, kept on the host because
 * the standalone panel gets a new port, and with it empty browser storage, every time.
 *
 * @module @muyangplus/algohone/api/appearance
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { CODE_THEMES, type CodeTheme } from './contract.js'

export function isCodeTheme(value: unknown): value is CodeTheme {
  return typeof value === 'string' && Object.hasOwn(CODE_THEMES, value)
}

/** The chosen colors of code; blue when never chosen or damaged. */
export function readCodeTheme(homeDir: string): CodeTheme {
  try {
    const saved = JSON.parse(readFileSync(join(homeDir, 'appearance.json'), 'utf8')) as { readonly codeTheme?: unknown } | null
    if (isCodeTheme(saved?.codeTheme)) return saved.codeTheme
  } catch { /* never changed, or damaged */ }
  return 'blue'
}

export function saveCodeTheme(homeDir: string, codeTheme: CodeTheme): void {
  mkdirSync(homeDir, { recursive: true })
  const file = join(homeDir, 'appearance.json')
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify({ codeTheme }, null, 2)}\n`)
  renameSync(temporary, file)
}
