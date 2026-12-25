/**
 * Where a problem stands between writing and publishing, and what to do next.
 *
 * @module @muyangplus/algohone/client/flow
 */
import type { OjProfile, ProblemEntry, ProblemPublication, ProblemStage, ReviewItem } from '../api/contract.js'

/** What to do next with a problem. */
export type Step = 'write' | 'verify' | 'publish' | 'update' | 'done'

/** Button text that leads to each step. */
export const STEP_LINKS: Readonly<Record<Step, string>> = { write: '去补齐', verify: '去验题', publish: '去发布', update: '去更新', done: '查看' }

/** Stages whose files are missing. Packaging is not one of them: publishing builds its own package. */
export function missingFiles(problem: ProblemEntry): string[] {
  return problem.stages.filter((stage) => !stage.done && stage.label !== '打包').map((stage) => stage.label)
}

/** Publications to connections that still exist and still point to the same address. */
export function publicationsOn(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemPublication[] {
  return problem.publications.filter((entry) => profiles.some((profile) => profile.id === entry.profileId && profile.base === entry.base))
}

/** What to do next with a problem. A missing editorial does not hold anything up. */
export function nextStep(problem: ProblemEntry, profiles: readonly OjProfile[]): Step {
  if (missingFiles(problem).some((label) => label !== '题解')) return 'write'
  const published = publicationsOn(problem, profiles)
  const changed = published.some((entry) => entry.stale)
  // Once online and unchanged, a missing or expired verification leaves nothing to do.
  if (published.length > 0 && !changed) return 'done'
  if (problem.verified !== 'ok') return 'verify'
  return changed ? 'update' : 'publish'
}

/** Short status of a problem for lists. */
export function problemStatus(problem: ProblemEntry, profiles: readonly OjProfile[]): string {
  const missing = missingFiles(problem)
  const step = nextStep(problem, profiles)
  if (step === 'write') return `缺${missing.slice(0, 3).join('、')}${missing.length > 3 ? '等' : ''}`
  if (step === 'verify') return problem.verified === 'none' ? '待验题' : problem.verified === 'failed' ? '验题未通过' : problem.verified === 'pending' ? '验题待复测' : '需要重新验题'
  const note = missing.includes('题解') ? '，缺题解' : ''
  return `${step === 'publish' ? '可发布' : step === 'update' ? '改动未更新到 OJ' : '已发布'}${note}`
}

/** Progress shown by the panel: the files, then the verification and the publication. */
export function progressOf(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemStage[] {
  const published = publicationsOn(problem, profiles)
  return [
    ...problem.stages.filter((stage) => stage.label !== '打包'),
    { label: '验题', done: problem.verified === 'ok' },
    { label: '发布', done: published.length > 0 && published.every((entry) => !entry.stale) },
  ]
}

/** Request for an agent, for the steps that the panel cannot do itself. */
export function agentPrompt(problem: ProblemEntry): string {
  const missing = missingFiles(problem)
  const task = problem.verified === 'failed' && missing.every((label) => label === '题解')
    ? '最近一次验题没有通过，请找出原因并修正'
    : `请补齐${missing.join('、')}`
  return `使用 algohone 技能继续制作题目 ${problem.path}。${task}，完成后检查题目并重新验题。`
}

/** Request for an agent to write a problem that the panel has just created. */
export function createPrompt(path: string, title: string, idea: string): string {
  const wish = idea.trim() === '' ? '' : `\n\n我的想法：${idea.trim()}`
  return `使用 algohone 技能制作题目 ${path}，题名是「${title}」。目录、spec.json 与模板文件已经生成，请按 spec.json 中的类型、难度、知识点与限制，写好题面、标程、数据、样例和题解，完成后检查题目并验题。${wish}`
}

/** Request for an agent to rewrite the sample explanation after the panel turned the misleading one on or off. */
export function explanationPrompt(problem: ProblemEntry, misleading: boolean): string {
  return misleading
    ? `使用 algohone 技能，按误导向样例解释的规范与提示词，重写题目 ${problem.path} 的样例解释。没有自然的错解时不要硬写，告诉我原因。写完后填写 statement.trap，在题解中点明这个陷阱，再重新验题并检查题目。`
    : `使用 algohone 技能，把题目 ${problem.path} 的样例解释改写成普通的解释，不再引向错误做法，并删去题解中关于这个陷阱的说明与 spec.json 的 statement.trap。`
}

/** Request for an agent to review the chosen parts of a problem. */
export function reviewPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string {
  const chosen = items.map((item) => `${item.label}（${item.key}）`).join('、')
  const blind = items.some((item) => item.key === 'blind')
    ? `盲审要先做：导出题面，交给没有看过这道题的独立审题者，你自己不能代审；${items.length > 1 ? '保存以后再审查其余几项。' : '保存以后再与标程和现有设置对照。'}`
    : ''
  return `使用 algohone 技能审查题目 ${problem.path}，只审查这几项：${chosen}。先读 specs/problem-review.md，${blind}审查后保存结果并告诉我结论。只提建议，没有得到我的同意不要改动题目。`
}

/** Request for an agent to carry out the suggestions of the last review. */
export function adoptPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string {
  return `使用 algohone 技能，按上次审查的意见修改题目 ${problem.path}，范围是${items.map((item) => item.label).join('、')}。先列出准备改动的地方，等我确认后再改；改完检查题目、重新验题，并重新审查改动过的项。`
}
