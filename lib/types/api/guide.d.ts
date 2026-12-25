import type { GuideState, SpeedReport } from './contract.js';
interface Saved {
    readonly done?: boolean;
    readonly speed?: SpeedReport;
}
/** @param used - whether the workbench already holds problems, contests or OJ connections. */
export declare function readGuide(homeDir: string, used: boolean): GuideState;
export declare function saveGuide(homeDir: string, change: Saved): void;
export {};
