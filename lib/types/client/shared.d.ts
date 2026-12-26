/**
 * Helpers shared by the pages of the panel.
 *
 * @module @muyangplus/algohone/client/shared
 */
import type { ActionOutcome, ContestEntry, ProblemEntry, WorkbenchAction } from '../api/contract.js';
/** Tabs of the workbench page. */
export type TabKey = 'overview' | 'problems' | 'oj' | 'contests' | 'templates' | 'git' | 'environments' | 'update' | 'help';
/** Runs one host action and resolves to whether it actually succeeded; `onOutcome` receives the data of the answer. */
export type RunAction = (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>;
/** Human-readable text for any thrown value. */
export declare function toMessage(error: unknown): string;
/** Format an ISO timestamp for display; invalid input is shown verbatim. */
export declare function formatTime(iso: string): string;
/** Folder part and last part of a problem path. */
export declare function splitName(name: string): {
    readonly folder: string;
    readonly title: string;
};
/** Title of a problem from `spec.json`, unless it only repeats the English name. */
export declare function localTitle(problem: ProblemEntry): string | undefined;
/** Problem count of a contest and how many of them are packaged. */
export declare function contestStatus(contest: ContestEntry, problems: readonly ProblemEntry[]): string;
/** Names in a field, separated by commas or new lines. */
export declare const splitNames: (text: string) => string[];
/** Copy a text; false when the browser refuses, for example over plain HTTP from another machine. */
export declare function copyText(text: string): Promise<boolean>;
