import type { ReactElement, ReactNode } from 'react';
import type { ActionOutcome, OjProfile, WorkbenchAction } from '../api/contract.ts';
/** What gets published: one problem directory, or a saved contest plan. */
export type SyncojSource = {
    readonly dir: string;
    readonly name: string;
} | {
    readonly plan: string;
    readonly name: string;
};
/** Publish form of one SyncOJ connection. Mount it with a key that changes with the connection and the source. */
export declare function SyncojForm(props: {
    readonly profile: OjProfile;
    readonly source: SyncojSource;
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>;
    /** The connection picker shared with the other OJs. */
    readonly children: ReactNode;
}): ReactElement;
