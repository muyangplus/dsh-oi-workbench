import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchState } from '../api/contract.ts';
import type { RunAction } from './shared.js';
/** Reads the statement again whenever the panel state is refreshed. */
export declare function StatementPreview(props: {
    readonly problem: ProblemEntry;
    readonly state: WorkbenchState;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
