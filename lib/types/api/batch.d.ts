import type { BatchItem, BatchJob, BatchPlan, BatchStep, BatchView, TopicView } from './contract.js';
/** What one problem of a batch came to. */
export interface BatchResult {
    readonly status: 'ok' | 'warn' | 'failed' | 'skipped';
    readonly message: string;
    readonly plan?: BatchPlan;
    /** The failure is about this problem alone, so it says nothing about the next one. */
    readonly local?: boolean;
}
/** The running or most recent batch of this workbench. */
export declare class BatchRunner {
    private current;
    private stopper;
    get job(): BatchJob | null;
    get running(): boolean;
    /** Fires when the user stops the batch. */
    get signal(): AbortSignal;
    /**
     * Start a batch in the background. Callers must not start another one while {@link running}.
     * @param work - does everything, reporting through {@link update} and {@link item}; returns why the batch as a whole failed.
     */
    start(job: Pick<BatchJob, 'op' | 'title' | 'steps' | 'profileId' | 'team'>, names: readonly string[], total: number, work: () => Promise<string | undefined>): BatchJob;
    update(change: Partial<BatchJob>): void;
    item(name: string, change: Partial<BatchItem>): void;
    stop(): void;
    /** Go through all items one after another, for `work` of {@link start}. A failure does not hold up the others. */
    each(run: (name: string) => Promise<BatchResult>, giveUp?: boolean): Promise<string | undefined>;
}
/**
 * Turn the output of `batch_check.py --events` into the state of each problem.
 * @param names - name of each problem by its canonical directory.
 * @returns a listener for stdout, however it is split into chunks.
 */
export declare function checkListener(batch: BatchRunner, names: ReadonlyMap<string, string>, steps: readonly BatchStep[]): (chunk: string) => void;
/** Smallest and largest number of problems handled at once. */
export declare const BATCH_JOBS: readonly [1, 256];
/** Whether a value can be saved as the number of problems handled at once. */
export declare function isBatchJobs(value: unknown): value is number;
/** What the user chose for batches, and for the list of knowledge points that has batches of its own. */
export interface BatchSettings {
    /** Where batch operations appear; the bar unless the user changed it. */
    readonly batchView: BatchView;
    /** Beside the list unless the user changed it. */
    readonly topicView: TopicView;
    /** Problems handled at once, also read by `default_jobs` in `generator/batch_check.py`; `null` for one per processor core. */
    readonly batchJobs: number | null;
}
/** The saved choices; anything missing or invalid gets its default. */
export declare function readBatchSettings(homeDir: string): BatchSettings;
/** Change some of the choices; the values must be valid. */
export declare function saveBatchSettings(homeDir: string, change: Partial<BatchSettings>): void;
