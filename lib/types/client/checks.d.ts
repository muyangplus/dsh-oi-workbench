import type { ReactElement } from 'react';
import type { CheckKind, ProblemEntry, SavedCheck, WorkbenchState } from '../api/contract.js';
/** Read the saved results again whenever the panel state was refreshed or an action finished. */
export declare function useSavedChecks(problem: ProblemEntry, state: WorkbenchState, busy: boolean): readonly SavedCheck[];
/** Local time of an ISO timestamp. */
export declare function localTime(iso: string): string;
/** Which files changed after the result; nothing while it is up to date. */
export declare function StaleNote(props: {
    readonly check: Pick<SavedCheck, 'changed'> | undefined;
    readonly action?: string;
}): ReactElement | null;
/** Last result of one check, for sections without a report of their own. */
export declare function SavedResult(props: {
    readonly problem: ProblemEntry;
    readonly checks: readonly SavedCheck[];
    readonly kind: CheckKind;
}): ReactElement | null;
