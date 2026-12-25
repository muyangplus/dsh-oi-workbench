/**
 * Whether test cases that time out are judged again.
 * One setting for this computer; `retest_rule` in `generator/local_judge.py` reads the same file.
 *
 * @module @muyangplus/algohone/api/retest
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { RetestSettings } from './contract.js'

const DEFAULTS: RetestSettings = { enabled: true, times: 10 }
/** Smallest and largest number of times allowed. */
export const RETEST_TIMES = [1, 100] as const

/** Whether a value can be saved as the number of times. */
export function isRetestTimes(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= RETEST_TIMES[0] && (value as number) <= RETEST_TIMES[1]
}

/** The saved setting; anything missing or invalid gets its default. */
export function readRetest(homeDir: string): RetestSettings {
  let saved: Record<string, unknown> = {}
  try {
    const value: unknown = JSON.parse(readFileSync(join(homeDir, 'retest.json'), 'utf8'))
    if (typeof value === 'object' && value !== null) saved = value as Record<string, unknown>
  } catch { /* never changed, or damaged */ }
  return {
    enabled: saved.enabled !== false,
    times: isRetestTimes(saved.times) ? saved.times : DEFAULTS.times,
  }
}

/** Change some of the fields; the values must be valid. */
export function saveRetest(homeDir: string, change: Partial<RetestSettings>): RetestSettings {
  const next = { ...readRetest(homeDir), ...change }
  mkdirSync(homeDir, { recursive: true })
  const file = join(homeDir, 'retest.json')
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temporary, file)
  return next
}
