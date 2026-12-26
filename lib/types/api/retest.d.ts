import type { RetestSettings } from './contract.js';
/** Smallest and largest number of times allowed. */
export declare const RETEST_TIMES: readonly [1, 100];
/** Whether a value can be saved as the number of times. */
export declare function isRetestTimes(value: unknown): value is number;
/** The saved setting; anything missing or invalid gets its default. */
export declare function readRetest(homeDir: string): RetestSettings;
/** Change some of the fields; the values must be valid. */
export declare function saveRetest(homeDir: string, change: Partial<RetestSettings>): RetestSettings;
