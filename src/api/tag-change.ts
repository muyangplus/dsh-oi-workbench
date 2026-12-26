/**
 * Tags that problems use but the list of knowledge points does not have, and what can be done with one.
 * Pure and dependency-free, so that the panel shows exactly what the service is going to write.
 *
 * @module @muyangplus/algohone/api/tag-change
 */
import type { PresetDetail, ProblemEntry, TagChange, Topic } from './contract.js'
import { foldTopic, MAX_DIFFICULTY, topicResolver } from './pick.js'

/** Longest name of a knowledge point. */
const MAX_NAME = 40

/** A tag outside the list, with the problems that have it. Spellings that differ in case or spaces are one tag. */
export interface UnlistedTag {
  readonly tag: string
  readonly problems: readonly ProblemEntry[]
}

/** The tags outside the list, the most used first. */
export function unlistedTags(problems: readonly ProblemEntry[], topics: readonly Topic[]): UnlistedTag[] {
  const known = new Set(topics.flatMap((topic) => [topic.name, ...topic.aliases]).map(foldTopic))
  const found = new Map<string, { tag: string; problems: Set<ProblemEntry> }>()
  for (const problem of problems) {
    for (const tag of problem.badges.tags) {
      const key = foldTopic(tag)
      if (key === '' || known.has(key)) continue
      const entry = found.get(key) ?? { tag: tag.trim(), problems: new Set<ProblemEntry>() }
      entry.problems.add(problem)
      found.set(key, entry)
    }
  }
  return [...found.values()].map(({ tag, problems: own }) => ({ tag, problems: [...own] })).sort((a, b) => b.problems.length - a.problems.length)
}

/** Tags of one problem before and after a change. */
export interface TagEdit {
  readonly name: string
  readonly path: string
  readonly before: readonly string[]
  readonly after: readonly string[]
}

/** What a change comes to. */
export interface TagPlan {
  /** One sentence for the user. */
  readonly summary: string
  /** Names that stand in for the tag in the problems; none removes it. */
  readonly names: readonly string[]
  /** The topic that gets the tag as an alias. */
  readonly target?: Topic
  readonly edits: readonly TagEdit[]
}

/** Write names over a tag. A name the problem has already, in any spelling, is not added again. */
export function replaceTag(tags: readonly string[], tag: string, names: readonly string[], resolve: (tag: string) => string): string[] {
  const wanted = foldTopic(tag)
  const others = new Set(tags.filter((entry) => foldTopic(entry) !== wanted).map((entry) => foldTopic(resolve(entry))))
  const added = names.filter((name) => !others.has(foldTopic(name)))
  const at = tags.findIndex((entry) => foldTopic(entry) === wanted)
  return tags.flatMap((entry, index) => (foldTopic(entry) !== wanted ? [entry] : index === at ? added : []))
}

/** Check a change against the current list and problems. @returns what it would do, or why it cannot be done. */
export function planTagChange(tag: string, change: TagChange, preset: Pick<PresetDetail, 'topics' | 'groups'>, problems: readonly ProblemEntry[]): TagPlan | { readonly error: string } {
  const { topics, groups } = preset
  const resolve = topicResolver(topics)
  const find = (name: string): Topic | undefined => topics.find((topic) => topic.name === resolve(name))
  if (find(tag) !== undefined) return { error: `「${tag}」已经在知识点列表里` }
  const using = problems.filter((problem) => problem.badges.tags.some((entry) => foldTopic(entry) === foldTopic(tag)))
  if (using.length === 0) return { error: `没有题目在用「${tag}」` }
  const plan = (summary: string, names: readonly string[], target?: Topic): TagPlan => ({
    summary,
    names,
    ...(target === undefined ? {} : { target }),
    edits: using.map(({ name, path, badges }) => ({ name, path, before: badges.tags, after: replaceTag(badges.tags, tag, names, resolve) }))
      .filter(({ before, after }) => JSON.stringify(before) !== JSON.stringify(after)),
  })

  if (change.how === 'alias') {
    if (change.into.trim() === '') return { error: '请选择并入哪个知识点' }
    const target = find(change.into)
    return target === undefined ? { error: `列表里没有知识点「${change.into}」` } : plan(`作为「${target.name}」的别名`, [target.name], target)
  }
  if (change.how === 'replace') {
    const missing = change.topics.find((name) => find(name) === undefined)
    if (missing !== undefined) return { error: `列表里没有知识点「${missing}」` }
    const names = [...new Set(change.topics.map(resolve))]
    return plan(names.length === 0 ? '从题目中去掉' : `在题目中改为「${names.join('」「')}」`, names)
  }
  const name = change.name.trim()
  if (name === '' || name.length > MAX_NAME) return { error: `请填写知识点名称，最多 ${MAX_NAME} 个字` }
  const taken = find(name)
  if (taken !== undefined) return { error: `「${name}」已经是知识点「${taken.name}」的名称或别名，可以改为并入它` }
  if (!(change.difficulty >= 0 && change.difficulty <= MAX_DIFFICULTY)) return { error: `难度需为 0–${MAX_DIFFICULTY} 之间的数` }
  if (!groups.some((group) => group.name === change.group)) return { error: `没有大类「${change.group}」` }
  return plan(`添加知识点「${name}」，大类「${change.group}」，难度 ${change.difficulty}`, [name])
}
