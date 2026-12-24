import type { ReactElement } from 'react';
import type { ScoreBook, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
export declare function ScoresPage(props: {
    readonly book: ScoreBook;
    readonly state: WorkbenchState;
    readonly hidden: boolean;
    readonly onHide: (value: boolean) => void;
    /** Back to the analysis. */
    readonly onClose: () => void;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onBook: (book: ScoreBook) => void;
    readonly onOpenContest: (id: string) => void;
}): ReactElement;
