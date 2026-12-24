import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { PickStart } from './pick.js';
import type { RunAction } from './shared.js';
/** The two halves of the contests page. */
export type ContestsView = 'plans' | 'multi';
export declare function ViewSwitch(props: {
    readonly view: ContestsView;
    readonly onChange: (view: ContestsView) => void;
}): ReactElement;
export declare function MultiPage(props: {
    readonly state: WorkbenchState;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onView: (view: ContestsView) => void;
    /** Start a new contest from these conditions. */
    readonly onPick: (start: PickStart) => void;
    readonly onOpenContest: (id: string) => void;
}): ReactElement;
