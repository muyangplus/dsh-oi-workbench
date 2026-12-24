import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** OJ tab: profiles, credentials, sign-in check, add/edit form. */
export declare function OjTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
    /** Opened from another page to add a connection. */
    readonly startNew: boolean;
    /** A new connection was saved, and signed in to when a credential was given. */
    readonly onConnected: () => void;
}): ReactElement;
