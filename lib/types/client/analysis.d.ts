import type { ReactElement } from 'react';
import type { ContestEntry, WorkbenchState } from '../api/contract.ts';
import type { RunAction } from './shared.js';
/** Form, progress and latest result. The host keeps the result, so it survives a restart. Mount it with the plan id as key. */
export declare function AnalysisSection(props: {
    readonly state: WorkbenchState;
    readonly contest: ContestEntry;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
