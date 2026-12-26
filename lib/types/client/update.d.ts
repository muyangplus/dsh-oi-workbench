import type { ReactElement } from 'react';
import type { ReleaseNote, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Self-update tab: status, release notes, and the source and proxy settings. */
export declare function UpdateTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
    /** Opens the window that confirms the update or the restart. */
    readonly onUpdate: () => void;
}): ReactElement;
/** Release notes of several versions; only the newest starts expanded. */
export declare function ReleaseNotes(props: {
    readonly notes: readonly ReleaseNote[];
}): ReactElement;
