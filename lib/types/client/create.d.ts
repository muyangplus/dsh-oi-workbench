import type { ReactElement } from 'react';
import type { PresetDetail, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
export declare function CreateForm(props: {
    readonly state: WorkbenchState;
    readonly topics: PresetDetail | null;
    readonly busy: string | null;
    readonly run: RunAction;
    /** Receives the name of the new problem. */
    readonly onCreated: (name: string) => void;
    readonly onCancel: () => void;
}): ReactElement;
