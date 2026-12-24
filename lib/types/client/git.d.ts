import type { ReactElement } from 'react';
import type { GitState, ProblemEntry } from '../api/contract.ts';
import type { RunAction } from './shared.js';
/** Read the repository again whenever the panel state was refreshed or an action finished; `null` before the first answer. */
export declare function useGit(state: unknown, busy: boolean): GitState | null;
/** Number of unsaved files of one problem. */
export declare function changedFiles(git: GitState | null, name: string): number;
/** Version tools of one problem. */
export declare function GitSection(props: {
    readonly git: GitState | null;
    readonly problem: ProblemEntry;
    /** The tools are on screen; the history is only read then. */
    readonly active: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
/** Versions tab: the repository, everything unsaved, and pushing. */
export declare function GitPage(props: {
    readonly git: GitState | null;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onOpenProblem: (name: string) => void;
}): ReactElement;
