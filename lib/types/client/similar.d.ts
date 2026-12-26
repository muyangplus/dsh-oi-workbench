import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchState } from '../api/contract.js';
export declare function SimilarSection(props: {
    readonly problem: ProblemEntry;
    readonly state: WorkbenchState;
    readonly disabled: boolean;
}): ReactElement;
