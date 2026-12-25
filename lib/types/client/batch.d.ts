import type { ReactElement } from 'react';
import type { BatchJob, GitState, ProblemEntry, WorkbenchState } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Whether a batch still runs. */
export declare const isActive: (job: BatchJob | null) => boolean;
/** The batch of the host, followed while it runs. `onDone` is called once at its end. */
export declare function useBatch(onDone: () => void): {
    readonly job: BatchJob | null;
    readonly follow: (job: BatchJob) => void;
    readonly dismiss: () => void;
};
export interface BatchContext {
    readonly state: WorkbenchState;
    readonly git: GitState | null;
    /** The selected problems, in list order. */
    readonly selected: readonly ProblemEntry[];
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onConnect: () => void;
}
/** What can be done with the selection, as a bar. */
export declare function BatchBar(props: BatchContext & {
    readonly onClear: () => void;
}): ReactElement;
/** What can be done with the selection, as the page next to the list. */
export declare function BatchPage(props: BatchContext & {
    readonly onClear: () => void;
}): ReactElement;
interface JobProps {
    readonly job: BatchJob;
    readonly state: WorkbenchState;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onDismiss: () => void;
    readonly onOpenProblem: (name: string) => void;
}
/** Progress and results of the batch, and the confirmation that follows a `publish-plan`. */
export declare function BatchDetail(props: JobProps): ReactElement;
/** The batch as a bar, on every page of the panel. */
export declare function BatchJobBar(props: JobProps): ReactElement;
/** The batch as the page next to the list. */
export declare function BatchJobPage(props: JobProps): ReactElement;
export {};
