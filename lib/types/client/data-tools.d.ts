import type { ReactElement } from 'react';
import type { ProblemEntry, WorkbenchAction } from '../api/contract.ts';
export declare function DataTools(props: {
    readonly problem: ProblemEntry;
    readonly disabled: boolean;
    readonly run: (key: string, label: string, action: WorkbenchAction) => Promise<unknown>;
}): ReactElement;
