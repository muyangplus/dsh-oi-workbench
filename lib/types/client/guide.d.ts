import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { TabKey } from './shared.js';
/** The guide as a window over the panel. Closing it in any way counts as done. */
export declare function Guide(props: {
    readonly state: WorkbenchState;
    readonly onState: (state: WorkbenchState) => void;
    /** Closes the guide, and opens a page when one was chosen. */
    readonly onClose: (next?: TabKey | 'create') => void;
}): ReactElement;
