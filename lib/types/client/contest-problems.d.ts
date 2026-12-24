import type { ReactElement } from 'react';
import type { OjProfile, ProblemEntry } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Publishes every missing problem, one after another. Mount it with a key that changes with the connection and the plan. */
export declare function PublishMissing(props: {
    readonly profile: OjProfile;
    readonly problems: readonly ProblemEntry[];
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement | null;
