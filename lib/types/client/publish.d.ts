import type { ReactElement } from 'react';
import type { OjProfile, ProblemEntry, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Connection picker shared by the publish forms. */
export declare function ProfilePicker(props: {
    readonly profiles: readonly OjProfile[];
    readonly value: string;
    readonly disabled: boolean;
    readonly onChange: (id: string) => void;
}): ReactElement;
/** Publish form: the real run unlocks only after a dry run of the same settings. */
export declare function PublishForm(props: {
    readonly state: WorkbenchState;
    readonly problem: ProblemEntry;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onConnect: () => void;
}): ReactElement;
