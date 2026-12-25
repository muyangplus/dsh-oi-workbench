/**
 * What a speed comparison means for judging on this computer. Used by the panel and the command line.
 *
 * @module @muyangplus/algohone/api/speed
 */
import type { JudgingSettings, ReferenceMachine, SpeedReport } from './contract.js'

/** Measurements of an idle computer differ by about this much. */
const NOISE = 1.05
/** Beyond this many times the limit, converted to the standard machine, solutions that are clearly too slow pass. */
const LOOSE = 1.5
/** Model solutions should take at most this share of the limit on the judge machine, as `verify_solutions.py` reminds. */
const STD_SHARE = 1 / 3
/** The same solution can take longer in another run. */
const MARGIN = 1.2
/** Never suggest less than the default, which leaves room for unsteady times. */
const [MIN_FACTOR, MAX_FACTOR] = [1.2, 10]

export interface SpeedAdvice {
  readonly tone: 'ok' | 'warn'
  readonly title: string
  readonly text: string
  /** Suggested replacement of `limitFactor`. */
  readonly factor?: number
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
 * Advice for the current rule. Raising the factor to the whole gap would let solutions pass that are too slow, so it only
 * has to leave room for model solutions, which are far below the limit. A busy computer gives no advice at all.
 */
export function speedAdvice(speed: SpeedReport & { readonly machine?: string }, judging: JudgingSettings): SpeedAdvice {
  const { ratio, machine = BUILTIN_NAME } = speed
  const { limitFactor, standardMs } = judging
  if (speed.busy !== null) return { tone: 'warn', title: '机器正忙，这次的结果不可靠', text: `${speed.busy}。没有给出倍数与建议，请关闭占用资源的程序，空闲时重新测速。` }
  if (standardMs !== null) return { tone: 'ok', title: '不用调整', text: '已经设置了你自己的标准环境，超时按它换算判断，不受这里的差距影响。' }
  const needed = ratio * STD_SHARE * MARGIN
  const factor = Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, Math.ceil(needed * 10 - 1e-9) / 10))
  const rule = `现在超过时限的 ${limitFactor} 倍算超时`
  if (needed > limitFactor + 1e-9 && factor > limitFactor) {
    return { tone: 'warn', title: '差距很大，标程也可能被误判超时', text: `${rule}，用时接近时限三分之一的标程在这台电脑上可能超时。建议改用正式评测的 OJ 作标准，或调整倍数。`, factor, standard: true }
  }
  if (ratio > limitFactor * NOISE) {
    return {
      tone: 'ok', title: '这台电脑较慢，但一般不用调大倍数', standard: true,
      text: `${rule}。标程用时不超过时限的三分之一时，通常够用；用时超过时限约 ${Math.round((100 * limitFactor) / ratio)}% 的解法可能在本机超时，请以 OJ 的结果为准。调大倍数会放过太慢的解法。`,
    }
  }
  if (limitFactor / ratio > LOOSE) {
    return {
      tone: 'warn', title: '太慢的解法可能在这台电脑上通过',
      text: factor < limitFactor ? `${rule}，按这台电脑的速度偏宽。建议调小倍数。` : `${rule}，而这台电脑比「${machine}」快得多。用时接近时限的解法，请以 OJ 的结果为准。`,
      ...(factor < limitFactor ? { factor } : {}),
    }
  }
  return { tone: 'ok', title: '差距不大，不用调整', text: `${rule}，足够补上这台电脑与「${machine}」的差距。` }
}
