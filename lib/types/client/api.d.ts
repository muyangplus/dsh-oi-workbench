/**
 * Typed browser-side client for the AlgoHone host API.
 *
 * Every call resolves to an {@link ApiResult} — network failures, non-JSON
 * bodies, malformed envelopes and `ok: false` envelopes all become readable
 * Chinese error strings. Nothing in this module throws, because an uncaught
 * rejection inside a panel render would otherwise escape into the shell.
 *
 * Wire types are imported type-only from the frozen contract; the module is
 * erased at bundle time, so the client never depends on host code.
 *
 * @module @muyangplus/algohone/client/api
 */
import type { ActionOutcome, AnalysisJob, BatchJob, GitDiff, GitState, GitVersion, InboxState, PanelUpdate, PresetDetail, ProblemFiles, ProblemFileText, ScoreBook, ProblemStatement, PublishJob, RenderedMarkdown, SavedCheck, SharedProgram, VerifyJob, WorkbenchAction, WorkbenchState } from '../api/contract.ts';
/** Stylesheet of the formulas in a rendered statement. */
export declare const KATEX_STYLESHEET = "/algohone/api/katex/katex.css";
/** Readable success/failure result; never throws. */
export type ApiResult<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: string;
};
/**
 * Read the current workbench snapshot.
 * @returns the state, or a readable error string.
 */
export declare function fetchState(): Promise<ApiResult<WorkbenchState>>;
/** Read the update status; much cheaper than the whole state. */
export declare function fetchUpdate(): Promise<ApiResult<PanelUpdate>>;
/** Read the rendered statement of one problem. */
export declare function fetchStatement(dir: string): Promise<ApiResult<ProblemStatement>>;
/** List the files of one problem. */
export declare function fetchFiles(dir: string): Promise<ApiResult<ProblemFiles>>;
/** Read one file of a problem. */
export declare function fetchFileText(dir: string, path: string): Promise<ApiResult<ProblemFileText>>;
/** Read the source of a program that is submitted to an OJ to measure its speed. */
export declare function fetchProgram(name: SharedProgram): Promise<ApiResult<string>>;
/** Read the texts and topics of one template preset. */
export declare function fetchPreset(id: string): Promise<ApiResult<PresetDetail>>;
/** Render a Markdown template, which may be an unsaved draft. */
export declare function fetchPreview(text: string): Promise<ApiResult<RenderedMarkdown>>;
/** Read the saved results of the checks of one problem. */
export declare function fetchSavedChecks(dir: string): Promise<ApiResult<readonly SavedCheck[]>>;
/** Read the running or most recent publication. */
export declare function fetchPublishJob(): Promise<ApiResult<PublishJob | null>>;
/** Read the instructions sent to agents and who is waiting for one. */
export declare function fetchInbox(): Promise<ApiResult<InboxState>>;
/** Read the running or most recent operation on many problems. */
export declare function fetchBatch(): Promise<ApiResult<BatchJob | null>>;
/** Read the running or most recent verification of each problem. */
export declare function fetchVerifyJobs(): Promise<ApiResult<readonly VerifyJob[]>>;
/** Read the running or most recent analysis of one contest plan. */
export declare function fetchAnalysis(id: string): Promise<ApiResult<AnalysisJob | null>>;
/** Read the saved scores of all contests and the students they belong to. */
export declare function fetchScores(): Promise<ApiResult<ScoreBook>>;
/** Read what changed since the last saved version of each problem. */
export declare function fetchGit(): Promise<ApiResult<GitState>>;
/** Read the saved versions of one problem, newest first. */
export declare function fetchGitVersions(dir: string): Promise<ApiResult<readonly GitVersion[]>>;
/** Read what one version changed, or without `version` what is not saved yet. */
export declare function fetchGitDiff(dir: string, version?: string): Promise<ApiResult<GitDiff>>;
/** Upload a problem package; every problem in it becomes a new directory under the root. */
export declare function importPackage(file: File): Promise<ApiResult<ActionOutcome>>;
/**
 * Ask the host to perform one action.
 * @param action - contract action payload.
 * @returns the outcome (which may itself carry `ok: false`), or a transport error.
 */
export declare function runAction(action: WorkbenchAction): Promise<ApiResult<ActionOutcome>>;
