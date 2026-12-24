import type { ReactElement, ReactNode } from 'react';
import type { OjProfile } from '../api/contract.ts';
import type { RunAction } from './shared.js';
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
    readonly run: RunAction;
    /** The connection picker shared with the other OJs. */
    readonly children: ReactNode;
}): ReactElement;
