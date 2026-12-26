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
import type {
  ActionOutcome,
  AnalysisJob,
  BatchJob,
  ApiEnvelope,
  GitDiff,
  GitState,
  GitVersion,
  InboxState,
  PanelUpdate,
  PresetDetail,
  ProblemFiles,
  ProblemFileText,
  ScoreBook, ProblemStatement,
  PublishJob,
  RenderedMarkdown,
  SavedCheck,
  SharedProgram,
  VerifyJob,
  WorkbenchAction,
  WorkbenchState,
} from '../api/contract.ts'

/** Prefix of every host route; mirrors `API_PREFIX` in the frozen contract. */
const API_PREFIX = '/algohone/api'

/** Stylesheet of the formulas in a rendered statement. */
export const KATEX_STYLESHEET = `${API_PREFIX}/katex/katex.css`

/** Readable success/failure result; never throws. */
export type ApiResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string }

/** Timeout for one state snapshot read. */
const STATE_TIMEOUT_MS = 15_000

/** Timeout for one mutating action (the host may run a Python tool for it). */
const ACTION_TIMEOUT_MS = 180_000

/** Judging and building take longer with large data; slightly above the limits of the host, which name the reason. */
const LONG_ACTION_TIMEOUTS_MS: Partial<Record<WorkbenchAction['kind'], number>> = {
  judge: 11 * 60_000,
  validate: 11 * 60_000,
  stress: 11 * 60_000,
  generate: 31 * 60_000,
  doctor: 7 * 60_000,
  build: 11 * 60_000,
  'blind-export': 11 * 60_000,
  'syncoj-publish': 16 * 60_000,
  'oj-compare': 16 * 60_000,
  verify: 31 * 60_000,
  'contest-build': 31 * 60_000,
  'contest-solutions': 11 * 60_000,
  'contest-analyze': 33 * 60_000,
  'update-install': 15 * 60_000,
  'git-push': 12 * 60_000,
  'git-move': 31 * 60_000,
  'git-copy': 31 * 60_000,
  'git-relocate': 61 * 60_000,
}

/** Uploading and unpacking a package with large data. */
const IMPORT_TIMEOUT_MS = 16 * 60_000

/** Turn an unknown thrown value into one readable line. */
function describeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'AbortError') return '请求超时或已取消'
    return error.message || error.name
  }
  return typeof error === 'string' ? error : '未知网络错误'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Narrow one parsed response body to the wire envelope.
 * @param payload - parsed JSON value, or undefined when the body was empty.
 * @returns the narrowed envelope, or undefined when the body breaks the contract.
 */
function envelopeOf<T>(payload: unknown): ApiEnvelope<T> | undefined {
  if (!isRecord(payload) || typeof payload.ok !== 'boolean') return undefined
  if (payload.ok === false) {
    return typeof payload.error === 'string' ? { ok: false, error: payload.error } : undefined
  }
  if (!('value' in payload)) return undefined
  return { ok: true, value: payload.value as T }
}

/** One fetch round-trip that never throws and normalizes every failure mode. */
async function request<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<ApiResult<T>> {
  const controller = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = controller === undefined
    ? undefined
    : setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(API_PREFIX + path, {
      cache: 'no-store',
      headers: { accept: 'application/json' },
      ...init,
      ...(controller === undefined ? {} : { signal: controller.signal }),
    })
    const text = await response.text()
    let payload: unknown
    try {
      payload = text.length > 0 ? JSON.parse(text) : undefined
    } catch {
      payload = undefined
    }
    const envelope = envelopeOf<T>(payload)
    if (envelope === undefined) {
      const snippet = text.trim().slice(0, 240)
      const reason = snippet.length > 0 ? `：${snippet}` : ''
      return { ok: false, error: `宿主返回了无法识别的响应（HTTP ${response.status}）${reason}` }
    }
    if (!envelope.ok) return { ok: false, error: envelope.error }
    if (!response.ok) {
      return { ok: false, error: `宿主返回 HTTP ${response.status} ${response.statusText}`.trim() }
    }
    return { ok: true, value: envelope.value }
  } catch (error) {
    return { ok: false, error: describeError(error) }
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/**
 * Read the current workbench snapshot.
 * @returns the state, or a readable error string.
 */
export function fetchState(): Promise<ApiResult<WorkbenchState>> {
  return request<WorkbenchState>('/state', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the update status; much cheaper than the whole state. */
export function fetchUpdate(): Promise<ApiResult<PanelUpdate>> {
  return request<PanelUpdate>('/update', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the rendered statement of one problem. */
export function fetchStatement(dir: string): Promise<ApiResult<ProblemStatement>> {
  return request<ProblemStatement>(`/statement?dir=${encodeURIComponent(dir)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** List the files of one problem. */
export function fetchFiles(dir: string): Promise<ApiResult<ProblemFiles>> {
  return request<ProblemFiles>(`/files?dir=${encodeURIComponent(dir)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read one file of a problem. */
export function fetchFileText(dir: string, path: string): Promise<ApiResult<ProblemFileText>> {
  return request<ProblemFileText>(`/file?${new URLSearchParams({ dir, path }).toString()}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the source of a program that is submitted to an OJ to measure its speed. */
export function fetchProgram(name: SharedProgram): Promise<ApiResult<string>> {
  return request<string>(`/program?${new URLSearchParams({ name }).toString()}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the texts and topics of one template preset. */
export function fetchPreset(id: string): Promise<ApiResult<PresetDetail>> {
  return request<PresetDetail>(`/preset?id=${encodeURIComponent(id)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Render a Markdown template, which may be an unsaved draft. */
export function fetchPreview(text: string): Promise<ApiResult<RenderedMarkdown>> {
  return request<RenderedMarkdown>('/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }, STATE_TIMEOUT_MS)
}

/** Read the saved results of the checks of one problem. */
export function fetchSavedChecks(dir: string): Promise<ApiResult<readonly SavedCheck[]>> {
  return request<readonly SavedCheck[]>(`/checks?dir=${encodeURIComponent(dir)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the running or most recent publication. */
export function fetchPublishJob(): Promise<ApiResult<PublishJob | null>> {
  return request<PublishJob | null>('/publish', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the instructions sent to agents and who is waiting for one. */
export function fetchInbox(): Promise<ApiResult<InboxState>> {
  return request<InboxState>('/inbox', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the running or most recent operation on many problems. */
export function fetchBatch(): Promise<ApiResult<BatchJob | null>> {
  return request<BatchJob | null>('/batch', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the running or most recent verification of each problem. */
export function fetchVerifyJobs(): Promise<ApiResult<readonly VerifyJob[]>> {
  return request<readonly VerifyJob[]>('/verify', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the running or most recent analysis of one contest plan. */
export function fetchAnalysis(id: string): Promise<ApiResult<AnalysisJob | null>> {
  return request<AnalysisJob | null>(`/analysis?id=${encodeURIComponent(id)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read the saved scores of all contests and the students they belong to. */
export function fetchScores(): Promise<ApiResult<ScoreBook>> {
  return request<ScoreBook>('/scores', { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read what changed since the last saved version of each problem. */
export function fetchGit(): Promise<ApiResult<GitState>> {
  return request<GitState>('/git', { method: 'GET' }, ACTION_TIMEOUT_MS)
}

/** Read the saved versions of one problem, newest first. */
export function fetchGitVersions(dir: string): Promise<ApiResult<readonly GitVersion[]>> {
  return request<readonly GitVersion[]>(`/git-versions?dir=${encodeURIComponent(dir)}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Read what one version changed, or without `version` what is not saved yet. */
export function fetchGitDiff(dir: string, version?: string): Promise<ApiResult<GitDiff>> {
  const query = new URLSearchParams({ dir, ...(version === undefined ? {} : { version }) })
  return request<GitDiff>(`/git-diff?${query.toString()}`, { method: 'GET' }, STATE_TIMEOUT_MS)
}

/** Upload a problem package; every problem in it becomes a new directory under the root. */
export function importPackage(file: File): Promise<ApiResult<ActionOutcome>> {
  return request<ActionOutcome>('/import', { method: 'POST', headers: { 'content-type': 'application/zip' }, body: file }, IMPORT_TIMEOUT_MS)
}

/**
 * Ask the host to perform one action.
 * @param action - contract action payload.
 * @returns the outcome (which may itself carry `ok: false`), or a transport error.
 */
export function runAction(action: WorkbenchAction): Promise<ApiResult<ActionOutcome>> {
  return request<ActionOutcome>('/action', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(action),
  }, LONG_ACTION_TIMEOUTS_MS[action.kind] ?? ACTION_TIMEOUT_MS)
}
