/**
 * What a speed comparison means for judging on this computer. Used by the panel and the command line.
 *
 * @module @muyangplus/algohone/api/speed
 */
import type { JudgingSettings, ReferenceMachine, SpeedReport } from './contract.js';
export interface SpeedAdvice {
    readonly tone: 'ok' | 'warn';
    readonly title: string;
    readonly text: string;
    /** Suggested replacement of `limitFactor`. */
    readonly factor?: number;
    /** Whether setting the own OJ as the standard environment helps. */
    readonly standard?: boolean;
}
/** How fast this computer is compared with a chosen machine. */
export interface Comparison extends SpeedReport {
    readonly machine: string;
    /** Present when the speed of the machine is only estimated: the result lies between these. */
    readonly estimate?: {
        readonly low: number;
        readonly high: number;
    };
}
/** Convert a measurement, which is relative to the built-in standard machine. Machines without data leave it as it is. */
export declare function compareWith(speed: SpeedReport, machine: ReferenceMachine | undefined): Comparison;
/** Such as 慢 1.6 倍. */
export declare function speedText(ratio: number): string;
/**
 * Advice for the current rule. Raising the factor to the whole gap would let solutions pass that are too slow, so it only
 * has to leave room for model solutions, which are far below the limit. A busy computer gives no advice at all.
 */
export declare function speedAdvice(speed: SpeedReport & {
    readonly machine?: string;
}, judging: JudgingSettings): SpeedAdvice;
