import type { ReactElement } from 'react';
import type { OjProfile, ProblemEntry, TeamRef } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Teams that some of the problems were published to through this connection. */
export declare function usedTeams(problems: readonly ProblemEntry[], profile: OjProfile): TeamRef[];
/** Shows nothing for an OJ without teams. */
export declare function TeamPicker(props: {
    readonly profile: OjProfile;
    /** Every problem, whose publications name teams before the list is read. */
    readonly problems: readonly ProblemEntry[];
    readonly value: TeamRef | undefined;
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onChange: (team: TeamRef | undefined) => void;
}): ReactElement | null;
