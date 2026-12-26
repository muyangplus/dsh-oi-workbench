import type { ReactElement } from 'react';
import type { ActionOutcome, OjProfile, ProblemEntry, TeamRef, WorkbenchAction } from '../api/contract.ts';
/** Compare and update form of one published problem. Mount it with a key that changes with the connection, the team, the problem and the id. */
export declare function PublishedProblem(props: {
    readonly profile: OjProfile;
    readonly team: TeamRef | undefined;
    readonly problem: ProblemEntry;
    /** Problem id on the OJ; empty uses the `pid` of `spec.json`. */
    readonly pid: string;
    readonly disabled: boolean;
    readonly run: (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>;
}): ReactElement;
