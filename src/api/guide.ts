/**
 * Whether the first-start guide was shown on this computer, and the latest speed comparison.
 *
 * @module @muyangplus/algohone/api/guide
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { GuideState, SpeedReport } from './contract.js'

interface Saved {
  readonly done?: boolean
  readonly speed?: SpeedReport
  /** Machine to compare with; `null` follows the series. */
  readonly machine?: string | null
}

function read(homeDir: string): Saved {
  try {
    const value: unknown = JSON.parse(readFileSync(join(homeDir, 'guide.json'), 'utf8'))
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Saved
  } catch { /* first start, or damaged */ }
  return {}
}

/** @param used - whether the workbench already holds problems, contests or OJ connections. */
export function readGuide(homeDir: string, used: boolean): GuideState {
  const { done, speed } = read(homeDir)
  const valid = typeof speed?.ratio === 'number' && Array.isArray(speed.parts)
  return { status: done === true ? 'done' : used ? 'news' : 'new', ...(valid ? { speed } : {}) }
}

/** The machine the user chose to compare with, if any. */
export function readMachine(homeDir: string): string | undefined {
  const { machine } = read(homeDir)
  return typeof machine === 'string' ? machine : undefined
}

export function saveGuide(homeDir: string, change: Saved): void {
  const next = { ...read(homeDir), ...change }
  mkdirSync(homeDir, { recursive: true })
  const file = join(homeDir, 'guide.json')
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temporary, file)
}
