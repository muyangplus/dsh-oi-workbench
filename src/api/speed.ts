/**
 * What a speed comparison means for judging on this computer. Used by the panel and the command line.
 *
 * @module @muyangplus/algohone/api/speed
 */
import type { JudgingSettings, ReferenceMachine, SpeedReport } from './contract.js'

/** Measurements of an idle computer differ by about this much. */
const NOISE = 1.05
/** Up to this gap, solutions that take a little too long are measured again and mostly pass. */
const CLOSE = 1.2
/** On a computer this much faster, solutions that are clearly too slow pass. */
const FAST = 1 / 1.5
/** Model solutions should take at most this share of the limit on the judge machine, as `verify_solutions.py` reminds. */
const STD_SHARE = 1 / 3
/** The same solution can take longer in another run. */
const MARGIN = 1.2
/** Largest `wideFactor`. */
const MAX_FACTOR = 10

export interface SpeedAdvice {
  readonly tone: 'ok' | 'warn'
  readonly title: string
  readonly text: string
  /** Suggested settings, and what the button that saves them says. */
  readonly change?: { readonly label: string; readonly settings: Pick<JudgingSettings, 'onTimeout' | 'wideFactor'> }
  /** Whether setting the own OJ as the standard environment helps. */
  readonly standard?: boolean
}

/** How fast this computer is compared with a chosen machine. */
export interface Comparison extends SpeedReport {
  readonly machine: string
  /** Present when the speed of the machine is only estimated: the result lies between these. */
  readonly estimate?: { readonly low: number; readonly high: number }
}

const BUILTIN_NAME = '内置标准环境'

/** Convert a measurement, which is relative to the built-in standard machine. Machines without data leave it as it is. */
export function compareWith(speed: SpeedReport, machine: ReferenceMachine | undefined): Comparison {
  const { ratio, low, high, kind, name } = machine ?? {}
  if (ratio === undefined) return { ...speed, machine: BUILTIN_NAME }
  const round = (value: number): number => Math.round(value * 100) / 100
  return {
    ...speed,
    ratio: round(speed.ratio / ratio), low: round(speed.low / ratio), high: round(speed.high / ratio),
    parts: speed.parts.map((part) => ({ ...part, ratio: round(part.ratio / ratio) })),
    machine: name!,
    ...(kind === 'estimate' && low !== undefined && high !== undefined ? { estimate: { low: round(speed.ratio / high), high: round(speed.ratio / low) } } : {}),
  }
}

/** Such as 慢 1.6 倍. */
export function speedText(ratio: number): string {
  if (ratio >= NOISE) return `慢 ${ratio.toFixed(1)} 倍`
  if (ratio <= 1 / NOISE) return `快 ${(1 / ratio).toFixed(1)} 倍`
  return '差不多'
}

/**
 * Advice for the current rule. A solution times out beyond the limit, and only model solutions, which are far below it, should
 * get more time on a slow computer. More time for all would let solutions pass that are too slow. A busy computer gives no advice.
 */
export function speedAdvice(speed: SpeedReport & { readonly machine?: string }, judging: JudgingSettings): SpeedAdvice {
  const { ratio, machine = BUILTIN_NAME } = speed
  const { onTimeout, wideFactor, standardMs } = judging
  if (speed.busy !== null) return { tone: 'warn', title: '机器正忙，这次的结果不可靠', text: `${speed.busy}。没有给出倍数与建议，请关闭占用资源的程序，空闲时重新测速。` }
  if (standardMs !== null) return { tone: 'ok', title: '不用调整', text: '已经设置了你自己的标准环境，超时按它换算判断，不受这里的差距影响。' }
  const wide = onTimeout === 'wide'
  const rule = `用时超过时限就算超时${wide ? `，不该超时的解法放宽到 ${wideFactor} 倍` : ''}`
  /** How many times the limit a model solution may need here. */
  const needed = ratio * STD_SHARE
  if (needed > (wide ? wideFactor : 1) + 1e-9) {
    const target = Math.min(MAX_FACTOR, Math.max(wideFactor, Math.ceil(needed * MARGIN * 10 - 1e-9) / 10))
    const useful = !wide || target > wideFactor
    return {
      tone: 'warn', title: '差距很大，标程也可能被误判超时', standard: true,
      text: `${rule}，用时接近时限三分之一的标程在这台电脑上可能超时。建议改用正式评测的 OJ 作标准${useful ? '，或只放宽标程等不该超时的解法，预期超时的解法不受影响' : ''}。`,
      ...(useful ? { change: { label: `只对不该超时的解法放宽到 ${target} 倍`, settings: { onTimeout: 'wide', wideFactor: target } } } : {}),
    }
  }
  if (ratio > CLOSE) {
    return {
      tone: 'ok', title: '这台电脑较慢，但标程一般不受影响', standard: true,
      text: `${rule}。标程用时不超过时限的三分之一时，通常不会超时；${wide ? '其他解法中，' : ''}在「${machine}」上用时超过时限约 ${Math.round(100 / ratio)}% 的可能在本机超时，请以 OJ 的结果为准。`,
    }
  }
  if (ratio < FAST) return { tone: 'warn', title: '太慢的解法可能在这台电脑上通过', text: `这台电脑比「${machine}」快得多。用时接近时限的解法，请以 OJ 的结果为准。` }
  return { tone: 'ok', title: '差距不大，不用调整', text: `这台电脑与「${machine}」的速度接近，可以直接按时限判断。` }
}
