import type { ReactElement, ReactNode } from 'react';
import type { BasicOjKind, OjProfile, ProblemEntry, ProblemPublication } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Mount it with a key that changes with the connection, the problem and its published id. */
export declare function BasicPublish(props: {
    readonly profile: OjProfile;
    readonly kind: BasicOjKind;
    readonly problem: ProblemEntry;
    readonly published: ProblemPublication | undefined;
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
    /** The connection picker shared with the other OJs. */
    readonly children: ReactNode;
}): ReactElement;
