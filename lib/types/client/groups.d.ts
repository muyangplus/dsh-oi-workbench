import type { ReactElement } from 'react';
import type { PresetDetail } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** The groups as tags; choosing one opens its form. */
export declare function GroupsSection(props: {
    readonly preset: PresetDetail;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
