/**
 * Search and filter of the problem list and of the knowledge points. Pure and dependency-free.
 *
 * @module @muyangplus/algohone/api/filter
 */
import type { DifficultyLevel, ProblemEntry, Topic, TopicGroup } from './contract.js'
import { foldTopic, topicResolver } from './pick.js'

/** Key of the problems without a difficulty; no level can have an empty name. */
export const UNRATED = ''
/** Key of the problems whose difficulty is in no level. */
export const UNLEVELED = ' '

/** What the list is narrowed to; an empty part does not narrow it. */
export interface ProblemQuery {
  readonly text: string
  /** Names of levels, {@link UNRATED} or {@link UNLEVELED}; one of them is enough. */
  readonly levels: ReadonlySet<string>
  /** Names of topics, see {@link chosenTopics}; one of them is enough. */
  readonly topics: ReadonlySet<string>
}

/** A knowledge point of a problem. */
export interface ProblemTopic {
  readonly name: string
  /** Group of the topic; undefined for a tag that is not in the list of topics. */
  readonly group: TopicGroup | undefined
}

/** Name in {@link chosenTopics} for tags that are not in the list of topics. */
export const UNKNOWN_GROUP = ''

/** A problem with everything the search compares, prepared once per list. */
export interface IndexedProblem {
  readonly problem: ProblemEntry
  readonly level: string
  /** Knowledge points under their current names, without repetition. */
  readonly topics: readonly ProblemTopic[]
  /** Folded texts that a search word may be part of. */
  readonly texts: readonly string[]
}

/** Level of a difficulty: its name, {@link UNRATED} or {@link UNLEVELED}. */
export function levelOf(difficulty: number | undefined, levels: readonly DifficultyLevel[]): string {
  if (difficulty === undefined) return UNRATED
  return levels.find(({ min, max }) => difficulty >= min && difficulty <= max)?.name ?? UNLEVELED
}

/** Prepare the problems for {@link matches}. Aliases of a topic are searched too. */
export function indexProblems(
  problems: readonly ProblemEntry[],
  levels: readonly DifficultyLevel[],
  known: readonly Pick<Topic, 'name' | 'aliases' | 'group'>[],
  groups: readonly TopicGroup[],
): IndexedProblem[] {
  const resolve = topicResolver(known)
  const byName = new Map(known.map((topic) => [topic.name, topic]))
  const groupByName = new Map(groups.map((group) => [group.name, group]))
  return problems.map((problem) => {
    const { title = '', difficulty, tags } = problem.badges
    const level = levelOf(difficulty, levels)
    const topics = [...new Set(tags.map(resolve))].map((name): ProblemTopic => ({ name, group: groupByName.get(byName.get(name)?.group ?? '') }))
    const texts = [problem.name, title, level, ...tags, ...topics.flatMap(({ name, group }) => [name, group?.name ?? '', ...byName.get(name)?.aliases ?? []])]
    return { problem, level, topics, texts: [...new Set(texts.map(foldTopic))].filter((text) => text !== '') }
  })
}

/** Whether a problem fits: every word of the text, one of the levels and one of the topics. */
export function matches({ level, topics, texts }: IndexedProblem, query: ProblemQuery): boolean {
  if (query.levels.size > 0 && !query.levels.has(level)) return false
  if (query.topics.size > 0 && !topics.some((topic) => query.topics.has(topic.name))) return false
  // `背包 DP` is one topic, so the text as a whole may match where its words are apart.
  const whole = foldTopic(query.text)
  return texts.some((text) => text.includes(whole)) || query.text.trim().split(/\s+/).every((word) => texts.some((text) => text.includes(foldTopic(word))))
}

/**
 * What already uses the English name of a new problem: the last part of its directory, compared without regard to case.
 * @param dir - directory of the new problem relative to the root.
 * @returns the problem in that very directory, and those elsewhere whose name is the same.
 */
export function sameName(dir: string, problems: readonly Pick<ProblemEntry, 'name'>[]): { readonly taken: string | undefined; readonly others: readonly string[] } {
  const wanted = dir.toLowerCase()
  const last = (name: string): string => name.slice(name.lastIndexOf('/') + 1)
  const names = last(wanted) === '' ? [] : problems.map(({ name }) => name).filter((name) => last(name.toLowerCase()) === last(wanted))
  return { taken: names.find((name) => name.toLowerCase() === wanted), others: names.filter((name) => name.toLowerCase() !== wanted) }
}

/** A topic with the number of problems that have it. */
export interface TopicCount extends ProblemTopic {
  readonly count: number
}

/** A group with the number of problems that have a topic of it, and those topics. */
export interface GroupCount {
  /** Name of the group, or {@link UNKNOWN_GROUP}. */
  readonly key: string
  readonly group: TopicGroup | undefined
  readonly count: number
  /** The most frequent first. */
  readonly topics: readonly TopicCount[]
}

/** Groups that occur in the problems, in the order of `groups`; tags that are in no group come last. */
export function countGroups(index: readonly IndexedProblem[], groups: readonly TopicGroup[]): GroupCount[] {
  const topics = new Map<string, Map<string, number>>()
  const problems = new Map<string, number>()
  for (const problem of index) {
    const keys = new Set<string>()
    for (const { name, group } of problem.topics) {
      const key = group?.name ?? UNKNOWN_GROUP
      const counts = topics.get(key) ?? new Map<string, number>()
      topics.set(key, counts.set(name, (counts.get(name) ?? 0) + 1))
      keys.add(key)
    }
    for (const key of keys) problems.set(key, (problems.get(key) ?? 0) + 1)
  }
  return [...groups, undefined].flatMap((group) => {
    const key = group?.name ?? UNKNOWN_GROUP
    const counts = topics.get(key)
    if (counts === undefined) return []
    const rows = [...counts].map(([name, count]) => ({ name, group, count }))
    return [{ key, group, count: problems.get(key)!, topics: rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN')) }]
  })
}

/** Topics that the chosen groups and topics stand for: a group means all of its topics until some of them are chosen. */
export function chosenTopics(counts: readonly GroupCount[], groups: ReadonlySet<string>, topics: ReadonlySet<string>): ReadonlySet<string> {
  return new Set(counts.filter((group) => groups.has(group.key)).flatMap((group) => {
    const chosen = group.topics.filter((topic) => topics.has(topic.name))
    return (chosen.length === 0 ? group.topics : chosen).map((topic) => topic.name)
  }))
}

/** Which knowledge points of a preset to show. */
export type TopicStatus = 'all' | 'included' | 'excluded' | 'custom'

/** What the list of knowledge points is narrowed to and how it is ordered. */
export interface TopicQuery {
  readonly text: string
  /** Names of levels or {@link UNLEVELED}; one of them is enough, an empty set does not narrow the list. */
  readonly levels: ReadonlySet<string>
  /** Names of groups; one of them is enough, an empty set does not narrow the list. */
  readonly groups: ReadonlySet<string>
  readonly status: TopicStatus
  /** Undefined keeps the order of the groups. */
  readonly sort: { readonly by: 'difficulty' | 'count'; readonly descending: boolean } | undefined
}

/** Knowledge points that fit, with the counts to show beside each choice. */
export interface TopicResult {
  readonly topics: readonly Topic[]
  /** Topics of each level that fit everything but the levels. */
  readonly byLevel: ReadonlyMap<string, number>
  /** Topics of each group that fit everything but the groups. */
  readonly byGroup: ReadonlyMap<string, number>
}

/**
 * Search, filter and order the knowledge points of a preset.
 * @param used - number of problems by the name of a topic.
 */
export function findTopics(
  topics: readonly Topic[],
  levels: readonly DifficultyLevel[],
  groups: readonly TopicGroup[],
  used: ReadonlyMap<string, number>,
  query: TopicQuery,
): TopicResult {
  const { sort, status } = query
  const wanted = foldTopic(query.text)
  const byLevel = new Map<string, number>()
  const byGroup = new Map<string, number>()
  const found: Topic[] = []
  for (const topic of groups.flatMap((entry) => topics.filter((other) => other.group === entry.name))) {
    if (status === 'custom' ? !topic.custom : status !== 'all' && topic.included !== (status === 'included')) continue
    const level = levelOf(topic.difficulty, levels)
    if (wanted !== '' && ![topic.name, ...topic.aliases, topic.group, level].some((text) => foldTopic(text).includes(wanted))) continue
    const inLevel = query.levels.size === 0 || query.levels.has(level)
    const inGroup = query.groups.size === 0 || query.groups.has(topic.group)
    if (inGroup) byLevel.set(level, (byLevel.get(level) ?? 0) + 1)
    if (inLevel) byGroup.set(topic.group, (byGroup.get(topic.group) ?? 0) + 1)
    if (inLevel && inGroup) found.push(topic)
  }
  if (sort !== undefined) {
    const value = (topic: Topic): number => (sort.by === 'count' ? used.get(topic.name) ?? 0 : topic.difficulty)
    found.sort((a, b) => (value(a) - value(b)) * (sort.descending ? -1 : 1))
  }
  return { topics: found, byLevel, byGroup }
}

/** Page numbers to offer, from 0: the first, the last and those around the current one; `null` is a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const near = Array.from({ length: pages }, (_, at) => at).filter((at) => at === 0 || at === pages - 1 || Math.abs(at - page) <= 1)
  return near.flatMap((at, index) => {
    const skipped = index === 0 ? 0 : at - near[index - 1]! - 1
    // A gap takes as much room as the single page it would hide.
    return skipped === 0 ? [at] : [skipped === 1 ? at - 1 : null, at]
  })
}

/** Width of a tag in the list, in pixels: 11.5px text with its padding and the gap after it. */
function tagWidth(text: string): number {
  let width = 18
  for (const char of text) width += char.charCodeAt(0) > 0xff ? 11.5 : 7
  return width
}

/**
 * How many tags fit in one line. Estimated from the text, because measuring every row would slow down a long list.
 * @returns at least 1 when there are tags; a single one that is too long is cut off by the style.
 */
export function fittingTags(tags: readonly string[], width: number): number {
  let left = width
  for (const [index, tag] of tags.entries()) {
    left -= tagWidth(tag)
    // The rest is shown as `+N`, which needs room as well.
    if (left < (index === tags.length - 1 ? 0 : 22)) return Math.max(index, 1)
  }
  return tags.length
}
