/**
 * How local judging decides that a solution is too slow.
 * One setting for this computer; `limit_factor`, `on_timeout`, `wide_factor` and `reference_ms` in `generator/benchmark.py` read the same file.
 *
 * @module @muyangplus/algohone/api/judging
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { TIMEOUT_RULES } from './contract.js'
import type { JudgingSettings, TimeoutRule } from './contract.js'

const DEFAULT_FACTOR = 1.2
const WIDE_FACTOR = 3
/** Rounds that `benchmark.cpp` runs on an OJ; the file keeps the time of one round. */
const ROUNDS = 10
/** Version of the work `benchmark.cpp` does, same as `VERSION` in `generator/benchmark.py`; a time of another version cannot be compared. */
const VERSION = 2
/** Smallest and largest value allowed. */
export const JUDGING_RANGES = { limitFactor: [1, 10], wideFactor: [1, 10], standardMs: [100, 60000] } as const

/** Whether a value is one of the rules for unexpected timeouts. */
export function isTimeoutRule(value: unknown): value is TimeoutRule {
  return typeof value === 'string' && Object.hasOwn(TIMEOUT_RULES, value)
}

/** Whether a value can be saved for one of the numbers. */
export function isJudgingNumber(field: keyof typeof JUDGING_RANGES, value: unknown): value is number {
  const [low, high] = JUDGING_RANGES[field]
  return typeof value === 'number' && value >= low && value <= high
}

function readFile(homeDir: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(readFileSync(join(homeDir, 'benchmark.json'), 'utf8'))
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Record<string, unknown>
  } catch { /* never changed, or damaged */ }
  return {}
}

/** The saved setting; anything missing or invalid gets its default. */
export function readJudging(homeDir: string): JudgingSettings {
  const { limitFactor, wideFactor, onTimeout, referenceMs, referenceVersion } = readFile(homeDir)
  const saved = typeof referenceMs === 'number' && referenceMs > 0 ? referenceMs : null
  const current = referenceVersion === VERSION
  return {
    limitFactor: isJudgingNumber('limitFactor', limitFactor) ? limitFactor : DEFAULT_FACTOR,
    onTimeout: isTimeoutRule(onTimeout) ? onTimeout : 'strict',
    wideFactor: isJudgingNumber('wideFactor', wideFactor) ? wideFactor : WIDE_FACTOR,
    standardMs: saved !== null && current ? Math.round(saved * ROUNDS * 100) / 100 : null,
    ...(saved !== null && !current ? { standardOutdated: true } : {}),
  }
}

/** Change some of the fields; the values must be valid. `standardMs: null` removes the standard environment. */
export function saveJudging(homeDir: string, change: Partial<JudgingSettings>): JudgingSettings {
  const { limitFactor, wideFactor, onTimeout, standardMs } = change
  const next = {
    ...readFile(homeDir),
    ...(limitFactor === undefined ? {} : { limitFactor }),
    ...(wideFactor === undefined ? {} : { wideFactor }),
    ...(onTimeout === undefined ? {} : { onTimeout }),
    ...(standardMs === undefined ? {} : { referenceMs: standardMs === null ? null : standardMs / ROUNDS, referenceVersion: VERSION }),
  }
  mkdirSync(homeDir, { recursive: true })
  const file = join(homeDir, 'benchmark.json')
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temporary, file)
  return readJudging(homeDir)
}
