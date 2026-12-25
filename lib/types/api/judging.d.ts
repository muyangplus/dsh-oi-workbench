import type { JudgingSettings, TimeoutRule } from './contract.js';
/** Smallest and largest value allowed. */
export declare const JUDGING_RANGES: {
    readonly limitFactor: readonly [1, 10];
    readonly wideFactor: readonly [1, 10];
    readonly standardMs: readonly [100, 60000];
};
/** Whether a value is one of the rules for unexpected timeouts. */
export declare function isTimeoutRule(value: unknown): value is TimeoutRule;
/** Whether a value can be saved for one of the numbers. */
export declare function isJudgingNumber(field: keyof typeof JUDGING_RANGES, value: unknown): value is number;
/** The saved setting; anything missing or invalid gets its default. */
export declare function readJudging(homeDir: string): JudgingSettings;
/** Change some of the fields; the values must be valid. `standardMs: null` removes the standard environment. */
export declare function saveJudging(homeDir: string, change: Partial<JudgingSettings>): JudgingSettings;
