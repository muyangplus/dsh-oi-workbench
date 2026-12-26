import type { ReactElement } from 'react';
import type { OjProfile, ProblemEntry, TeamRef } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Publishes every missing problem, one after another. Mount it with a key that changes with the connection, the team and the plan. */
export declare function PublishMissing(props: {
    readonly profile: OjProfile;
    readonly team: TeamRef | undefined;
    readonly problems: readonly ProblemEntry[];
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement | null;
