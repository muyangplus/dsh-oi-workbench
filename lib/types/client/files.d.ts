import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** The files page of one problem. */
export declare function FilesView(props: {
    readonly problem: ProblemEntry;
    readonly state: WorkbenchState;
    /** The page is on screen; nothing is read before that. */
    readonly active: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
