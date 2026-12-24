/**
 * Whether test cases that are only slightly over the time limit are judged again.
 * One setting for this computer; `retest_rule` in `generator/local_judge.py` reads the same file.
 *
 * @module @muyangplus/algohone/api/retest
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { RetestSettings } from './contract.js'

const DEFAULTS: RetestSettings = { enabled: true, times: 10, percent: 10 }
/** Smallest and largest value allowed. */
export const RETEST_RANGES = { times: [1, 100], percent: [1, 50] } as const

/** Whether a value can be saved for one of the numbers. */
export function isRetestNumber(field: keyof typeof RETEST_RANGES, value: unknown): value is number {
  const [low, high] = RETEST_RANGES[field]
  return Number.isInteger(value) && (value as number) >= low && (value as number) <= high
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
    times: isRetestNumber('times', saved.times) ? saved.times : DEFAULTS.times,
    percent: isRetestNumber('percent', saved.percent) ? saved.percent : DEFAULTS.percent,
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
