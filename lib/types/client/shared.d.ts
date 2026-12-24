import type { ActionOutcome, BuildTarget, ContestEntry, ProblemEntry, WorkbenchAction } from '../api/contract.js';
/** Tabs of the workbench page. */
export type TabKey = 'overview' | 'problems' | 'oj' | 'contests' | 'templates' | 'git' | 'environments' | 'update' | 'help';
/** Runs one host action and resolves to whether it actually succeeded; `onOutcome` receives the data of the answer. */
export type RunAction = (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>;
/** Human-readable text for any thrown value. */
export declare function toMessage(error: unknown): string;
/** Format an ISO timestamp for display; invalid input is shown verbatim. */
export declare function formatTime(iso: string): string;
/** `BuildTarget` → display label. */
export declare function targetLabel(target: BuildTarget): string;
/** Folder part and last part of a problem path. */
export declare function splitName(name: string): {
    readonly folder: string;
    readonly title: string;
};
/** Problem count of a contest and how many of them are packaged. */
export declare function contestStatus(contest: ContestEntry, problems: readonly ProblemEntry[]): string;
