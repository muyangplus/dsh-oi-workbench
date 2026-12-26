import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Banner while suggestions wait; it opens the window. */
export declare function Proposals(props: {
    readonly state: WorkbenchState;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement | null;
