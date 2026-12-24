import type { RetestSettings } from './contract.js';
/** Smallest and largest value allowed. */
export declare const RETEST_RANGES: {
    readonly times: readonly [1, 100];
    readonly percent: readonly [1, 50];
};
/** Whether a value can be saved for one of the numbers. */
export declare function isRetestNumber(field: keyof typeof RETEST_RANGES, value: unknown): value is number;
/** The saved setting; anything missing or invalid gets its default. */
export declare function readRetest(homeDir: string): RetestSettings;
/** Change some of the fields; the values must be valid. */
export declare function saveRetest(homeDir: string, change: Partial<RetestSettings>): RetestSettings;
