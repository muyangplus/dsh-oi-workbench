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
 * Advice for the current rule. The gap matters when the factor no longer covers it: a solution that
 * just meets the limit on the standard machine takes `ratio` times the limit here.
 */
export function speedAdvice(speed: SpeedReport & { readonly machine?: string }, judging: JudgingSettings): SpeedAdvice {
  const { ratio, machine = BUILTIN_NAME } = speed
  const { limitFactor, standardMs } = judging
  if (speed.busy !== null) return { tone: 'warn', title: '机器正忙，结果不可靠', text: `${speed.busy}。请关闭占用资源的程序，再重新测速。` }
  if (standardMs !== null) return { tone: 'ok', title: '不用调整', text: '已经设置了你自己的标准环境，超时按它换算判断，不受这里的差距影响。' }
  const factor = Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, Math.ceil(ratio * 10 - 1e-9) / 10))
  const rule = `现在超过时限的 ${limitFactor} 倍算超时`
  if (ratio > limitFactor * NOISE) {
    return { tone: 'warn', title: '差距较大，正确的解法可能被误判超时', text: `${rule}，不够补上这台电脑慢的部分。建议调整倍数，或改用正式评测的 OJ 作标准。`, factor, standard: true }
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
