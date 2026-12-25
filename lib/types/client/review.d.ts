import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchState } from '../api/contract.js';
export declare function ReviewSection(props: {
    readonly problem: ProblemEntry;
    readonly state: WorkbenchState;
    /** The section is on screen; nothing is read before that. */
    readonly active: boolean;
    readonly busy: boolean;
}): ReactElement;
