/**
 * Helpers shared by the pages of the panel.
 *
 * @module @muyangplus/algohone/client/shared
 */
import type { ActionOutcome, ContestEntry, ProblemEntry, WorkbenchAction } from '../api/contract.js'

/** Tabs of the workbench page. */
export type TabKey = 'overview' | 'problems' | 'oj' | 'contests' | 'templates' | 'git' | 'environments' | 'update' | 'help'

/** Runs one host action and resolves to whether it actually succeeded; `onOutcome` receives the data of the answer. */
export type RunAction = (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>

/** Human-readable text for any thrown value. */
export function toMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  return String(error)
}

/** Format an ISO timestamp for display; invalid input is shown verbatim. */
export function formatTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false })
}

/** Folder part and last part of a problem path. */
export function splitName(name: string): { readonly folder: string; readonly title: string } {
  const at = name.lastIndexOf('/')
  return { folder: at < 0 ? '根目录' : name.slice(0, at), title: name.slice(at + 1) }
}

/** Title of a problem from `spec.json`, unless it only repeats the English name. */
export function localTitle(problem: ProblemEntry): string | undefined {
  const { title } = problem.badges
  return title === splitName(problem.name).title ? undefined : title
}

/** Problem count of a contest and how many of them are packaged. */
export function contestStatus(contest: ContestEntry, problems: readonly ProblemEntry[]): string {
  const names = contest.problems ?? []
  const packaged = names.filter((name) => {
    const problem = problems.find((entry) => entry.name === name)
    return problem?.stages.find((stage) => stage.label === '打包')?.done === true
  }).length
  return `${names.length} 道题，${packaged} 道已打包`
}

/** Names in a field, separated by commas or new lines. */
export const splitNames = (text: string): string[] => text.split(/[,，、\n]/).map((name) => name.trim()).filter((name) => name !== '')

/** Copy a text; false when the browser refuses, for example over plain HTTP from another machine. */
export async function copyText(text: string): Promise<boolean> {
  return await Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).catch(() => false) === true
}
