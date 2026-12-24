import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Self-update tab: status, release notes, and the source and proxy settings. */
export declare function UpdateTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
}): ReactElement;
