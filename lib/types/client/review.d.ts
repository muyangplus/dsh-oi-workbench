import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchState } from '../api/contract.js';
/** Button that copies a request for an agent. */
export declare function CopyPrompt(props: {
    readonly text: string;
    readonly label?: string;
    readonly primary?: boolean;
    readonly disabled?: boolean;
}): ReactElement;
export declare function ReviewSection(props: {
    readonly problem: ProblemEntry;
    readonly state: WorkbenchState;
    /** The section is on screen; nothing is read before that. */
    readonly active: boolean;
    readonly busy: boolean;
}): ReactElement;
