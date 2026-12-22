import type { ReactElement } from 'react';
import type { ProblemEntry } from '../api/contract.js';
import type { RunAction } from './panel.js';
/** Button, progress and latest result. The host keeps the result, so it survives switching tabs. */
export declare function VerifySection(props: {
    readonly problem: ProblemEntry;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
