import type { ReactElement } from 'react';
import type { ContestRule, Preset, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Names of the contest rules. */
export declare const RULE_LABELS: Readonly<Record<ContestRule, string>>;
/** The preset a contest uses, which follows the one in use unless the contest names another. */
export declare function presetOf(state: WorkbenchState, id: string | undefined): Preset;
export declare function PresetsTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
}): ReactElement;
