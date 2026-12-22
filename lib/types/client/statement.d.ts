import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.ts';
/** Reads the statement again whenever the panel state is refreshed. */
export declare function StatementPreview(props: {
    readonly dir: string;
    readonly state: WorkbenchState;
}): ReactElement;
