import type { ReactElement } from 'react';
import type { PresetDetail, ProblemEntry, TagChange } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Fields of one change. */
export declare function TagChangeForm(props: {
    readonly tag: string;
    readonly preset: PresetDetail;
    readonly change: TagChange;
    readonly disabled: boolean;
    readonly onChange: (change: TagChange) => void;
}): ReactElement;
/** Nothing when every tag is in the list. */
export declare function UnlistedTags(props: {
    readonly preset: PresetDetail;
    readonly problems: readonly ProblemEntry[];
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement | null;
