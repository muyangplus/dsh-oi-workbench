/**
 * What a speed comparison means for judging on this computer. Used by the panel and the command line.
 *
 * @module @muyangplus/algohone/api/speed
 */
import type { JudgingSettings, SpeedReport } from './contract.js';
export interface SpeedAdvice {
    readonly tone: 'ok' | 'warn';
    readonly title: string;
    readonly text: string;
    /** Suggested replacement of `limitFactor`. */
    readonly factor?: number;
    /** Whether setting the own OJ as the standard environment helps. */
    readonly standard?: boolean;
}
/** Such as 慢 1.6 倍. */
export declare function speedText(ratio: number): string;
/**
 * Advice for the current rule. The gap matters when the factor no longer covers it: a solution that
 * just meets the limit on the standard machine takes `ratio` times the limit here.
 */
export declare function speedAdvice(speed: SpeedReport, judging: JudgingSettings): SpeedAdvice;
