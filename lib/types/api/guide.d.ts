import type { GuideState, SpeedReport } from './contract.js';
interface Saved {
    readonly done?: boolean;
    readonly speed?: SpeedReport;
    /** Machine to compare with; `null` follows the series. */
    readonly machine?: string | null;
}
/** @param used - whether the workbench already holds problems, contests or OJ connections. */
export declare function readGuide(homeDir: string, used: boolean): GuideState;
/** The machine the user chose to compare with, if any. */
export declare function readMachine(homeDir: string): string | undefined;
export declare function saveGuide(homeDir: string, change: Saved): void;
export {};
