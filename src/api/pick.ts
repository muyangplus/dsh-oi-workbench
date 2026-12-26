/**
 * Fills a contest with problems that meet conditions. Pure and dependency-free, so the host and the panel share it.
 *
 * @module @muyangplus/algohone/api/pick
 */
import type { ContestEntry, PickedGroup, PickGroup, ProblemEdit, ProblemEntry, Topic } from './contract.js'

/** Highest `difficulty` of `spec.json`. */
export const MAX_DIFFICULTY = 10

/** Stages a problem must have passed; the rest can still be done after the contest is planned. */
const REQUIRED_STAGES: readonly string[] = ['题面', '标程', '数据']

/** First free generated contest id. */
export function nextContestId(contests: readonly ContestEntry[]): string {
  const taken = new Set(contests.map((contest) => contest.id))
  let index = 1
  while (taken.has(`contest-${index}`)) index += 1
  return `contest-${index}`
}

/**
 * Titles of the contest plans each problem is in.
 * @param except - id of the plan being edited, whose own problems do not count as used.
 */
export function contestsByProblem(contests: readonly ContestEntry[], except?: string): ReadonlyMap<string, readonly string[]> {
  const used = new Map<string, string[]>()
  for (const contest of contests) {
    if (contest.id === except) continue
    for (const name of new Set(contest.problems)) used.set(name, [...used.get(name) ?? [], contest.title])
  }
  return used
}

/** Conditions of one group in words, for example `2 道，难度 3–5，知识点 贪心或堆`. */
export function describeGroup({ count, min, max, level, tags = [] }: PickGroup): string {
  const range = level !== undefined ? `，难度 ${level}` : min === undefined && max === undefined ? '' : min === max ? `，难度 ${min}`
    : max === undefined ? `，难度 ${min} 以上` : min === undefined ? `，难度 ${max} 以下` : `，难度 ${min}–${max}`
  return `${count} 道${range}${tags.length === 0 ? '' : `，知识点 ${tags.join('或')}`}`
}

/** Difficulty and tags of a problem in words. */
export function factsText({ difficulty, tags }: ProblemEdit['before']): string {
  return `难度 ${difficulty ?? '未填'}，${tags.length === 0 ? '没有知识点' : tags.join('、')}`
}

const isReady = (problem: ProblemEntry): boolean => problem.stages.every((stage) => stage.done || !REQUIRED_STAGES.includes(stage.label))

/** Names are compared without case and spaces, so that `KMP` and `kmp` are one topic. */
export const foldTopic = (name: string): string => name.replace(/\s+/g, '').toLowerCase()

/** Maps every known spelling of a topic to its name; unknown tags stay as they are. */
export function topicResolver(topics: readonly Pick<Topic, 'name' | 'aliases'>[]): (tag: string) => string {
  const names = new Map(topics.flatMap(({ name, aliases }) => [name, ...aliases].map((text) => [foldTopic(text), name] as const)))
  return (tag) => names.get(foldTopic(tag)) ?? tag.trim()
}

/** Maps every spelling of a tag to one name. */
type TagResolver = (tag: string) => string

/** Whether the tags fit; a group without tags accepts every problem. */
function hasTag(problem: ProblemEntry, { tags = [] }: PickGroup, resolve: TagResolver): boolean {
  const own = new Set(problem.badges.tags.map((tag) => resolve(tag).toLowerCase()))
  return tags.length === 0 || tags.some((tag) => own.has(resolve(tag).toLowerCase()))
}

/** Whether tags and difficulty fit; an unknown difficulty fits only a group without a range. */
function fits(problem: ProblemEntry, group: PickGroup, resolve: TagResolver): boolean {
  if (!hasTag(problem, group, resolve)) return false
  if (group.min === undefined && group.max === undefined) return true
  const { difficulty } = problem.badges
  return difficulty !== undefined && difficulty >= (group.min ?? 0) && difficulty <= (group.max ?? MAX_DIFFICULTY)
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!]
  }
  return result
}

/**
 * Pick problems at random so that as many places as possible are filled, never using a problem twice.
 *
 * Problems are offered one by one, those used in the fewest contests first, and a problem already placed may move to
 * another group to make room (bipartite matching). A group with loose conditions therefore never takes the only
 * problem that a strict one needs, and used problems appear only when unused ones cannot fill the contest.
 * @param used - contests each problem is in, from {@link contestsByProblem}.
 * @param repeat - whether problems of other contests may be picked.
 * @param resolve - makes renamed and merged topics match each other.
 */
export function pickProblems(
  problems: readonly ProblemEntry[],
  groups: readonly PickGroup[],
  used: ReadonlyMap<string, readonly string[]>,
  repeat: boolean,
  resolve: TagResolver = (tag) => tag.trim(),
  random: () => number = Math.random,
): PickedGroup[] {
  const uses = (problem: ProblemEntry): number => used.get(problem.name)?.length ?? 0
  const candidates = shuffle(problems.filter((problem) => isReady(problem) && (repeat || uses(problem) === 0)), random)
    .sort((a, b) => uses(a) - uses(b))
  const placed: ProblemEntry[][] = groups.map(() => [])

  /** Put a problem into some group, moving others along when their group is full. */
  const place = (problem: ProblemEntry, visited: Set<number>): boolean => {
    for (const [index, group] of groups.entries()) {
      if (visited.has(index) || !fits(problem, group, resolve)) continue
      visited.add(index)
      const members = placed[index]!
      if (members.length < group.count) {
        members.push(problem)
        return true
      }
      const moved = members.findIndex((member) => place(member, visited))
      if (moved >= 0) {
        members[moved] = problem
        return true
      }
    }
    return false
  }
  for (const problem of candidates) place(problem, new Set())

  const taken = new Set(placed.flat())
  return groups.map((group, index): PickedGroup => {
    const chosen = placed[index]!
    const missing = group.count - chosen.length
    const skipped = { used: 0, unfinished: 0, unrated: 0, taken: 0 }
    if (missing > 0) {
      for (const problem of problems) {
        if (chosen.includes(problem)) continue
        if (!fits(problem, group, resolve)) {
          if (hasTag(problem, group, resolve) && problem.badges.difficulty === undefined) skipped.unrated += 1
        } else if (taken.has(problem)) skipped.taken += 1
        else if (!isReady(problem)) skipped.unfinished += 1
        else skipped.used += 1
      }
    }
    return {
      problems: [...chosen].sort((a, b) => (a.badges.difficulty ?? 0) - (b.badges.difficulty ?? 0)).map((problem) => problem.name),
      missing,
      skipped,
    }
  })
}

/** Why a group is short, in words; empty when it is full. */
export function shortageText(group: PickGroup, { missing, skipped }: PickedGroup): string {
  if (missing === 0) return ''
  const reasons = [
    [skipped.used, '在其他比赛中用过'],
    [skipped.unfinished, '缺少题面、标程或数据'],
    [skipped.unrated, '没有填写难度'],
    [skipped.taken, '已选入其他组'],
  ].filter(([count]) => count !== 0).map(([count, reason]) => `${count} 道${reason}`)
  return `「${describeGroup(group)}」还差 ${missing} 道${reasons.length === 0 ? '，没有更多符合条件的题目' : `。另有 ${reasons.join('，')}`}`
}
