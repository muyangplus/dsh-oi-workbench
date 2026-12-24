/**
 * Statistics over several contests: how well each knowledge point and difficulty went, and what to set next.
 * Pure and dependency-free, so the panel can recompute them as contests are ticked.
 *
 * @module @muyangplus/algohone/api/multi
 */
import type { PickGroup, ScoreBook, ScoreContest, ScorePerson } from './contract.js'

/** A total below this is weak. */
export const WEAK = 0.4
/** Fewer problems than this say nothing about a knowledge point. */
const MIN_PROBLEMS = 2
/** With fewer problems a weak point is marked as uncertain. */
const SURE_PROBLEMS = 3
/** Contests at each end that the change compares. */
const ENDS = 2
/** Group of tags that are not in the list of knowledge points. */
export const OTHER_GROUP = '未归类'

export interface Cell {
  /** Average share of the full score, from 0 to 1. */
  readonly rate: number
  /** Lowest and highest known difficulty of the problems. */
  readonly difficulty?: readonly [number, number]
}

/** One knowledge point, group of them, or difficulty level across contests. */
export interface MultiRow {
  readonly name: string
  /** Problems with at least one score. */
  readonly problems: number
  /** One per contest; `null` where it did not come up. */
  readonly cells: readonly (Cell | null)[]
  readonly total: Cell
}

export interface TopicGroupRow extends MultiRow {
  readonly topics: readonly MultiRow[]
}

type Problem = ScoreContest['problems'][number]

function summarize(rates: readonly number[], problems: readonly Problem[]): Cell | null {
  if (rates.length === 0) return null
  const known = problems.map(({ difficulty }) => difficulty).filter((value) => value !== undefined)
  return {
    rate: rates.reduce((sum, rate) => sum + rate, 0) / rates.length,
    ...(known.length === 0 ? {} : { difficulty: [Math.min(...known), Math.max(...known)] as const }),
  }
}

/** Average over every score of the problems that match; `null` when there is none. */
function row(name: string, contests: readonly ScoreContest[], match: (problem: Problem) => boolean, person?: string): MultiRow | null {
  const parts = contests.map((contest) => {
    const rows = person === undefined ? contest.rows : contest.rows.filter((entry) => entry.person === person)
    const found = contest.problems.map((problem, index) => ({
      problem, rates: match(problem) ? rows.map(({ rates }) => rates[index] ?? null).filter((rate) => rate !== null) : [],
    })).filter(({ rates }) => rates.length > 0)
    return { rates: found.flatMap(({ rates }) => rates), problems: found.map(({ problem }) => problem) }
  })
  const problems = parts.flatMap((part) => part.problems)
  const total = summarize(parts.flatMap((part) => part.rates), problems)
  return total === null ? null : { name, problems: problems.length, cells: parts.map((part) => summarize(part.rates, part.problems)), total }
}

const groupOf = (book: ScoreBook, topic: string): string => (Object.hasOwn(book.groups, topic) ? book.groups[topic]! : OTHER_GROUP)
const inGroup = (book: ScoreBook, group: string) => (problem: Problem): boolean => problem.topics.some((topic) => groupOf(book, topic) === group)

/** Groups of knowledge points, weakest first. A problem with several knowledge points counts for each. */
export function topicRows(book: ScoreBook, contests: readonly ScoreContest[], person?: string): TopicGroupRow[] {
  const topics = [...new Set(contests.flatMap((contest) => contest.problems.flatMap((problem) => problem.topics)))]
  return [...new Set(topics.map((topic) => groupOf(book, topic)))].flatMap((group) => {
    const own = row(group, contests, inGroup(book, group), person)
    if (own === null) return []
    const parts = topics.filter((topic) => groupOf(book, topic) === group)
      .map((topic) => row(topic, contests, (problem) => problem.topics.includes(topic), person)).filter((entry) => entry !== null)
    return [{ ...own, topics: parts.sort((a, b) => a.total.rate - b.total.rate) }]
  }).sort((a, b) => a.total.rate - b.total.rate)
}

/** One row for each difficulty level that came up. */
export function levelRows(book: ScoreBook, contests: readonly ScoreContest[], person?: string): (MultiRow & { readonly range: string })[] {
  return book.levels.flatMap(({ name, min, max }) => {
    const own = row(name, contests, ({ difficulty }) => difficulty !== undefined && difficulty >= min && difficulty <= max, person)
    return own === null ? [] : [{ ...own, range: `${min}–${max}` }]
  })
}

export interface StudentRow extends MultiRow {
  readonly person: ScorePerson
  /** Change against the average of everyone, in percentage points; `null` when too few contests were taken. */
  readonly change: number | null
}

/**
 * Every student on one group of knowledge points, weakest first.
 *
 * Problems differ in difficulty, so rising scores alone prove nothing. The change compares the distance to the
 * average in the last contests that asked about the group with that in the first ones.
 */
export function studentRows(book: ScoreBook, contests: readonly ScoreContest[], group: string): StudentRow[] {
  const match = inGroup(book, group)
  const everyone = row(group, contests, match)
  if (everyone === null) return []
  const asked = everyone.cells.flatMap((cell, index) => (cell === null ? [] : [index]))
  return book.people.flatMap((person): StudentRow[] => {
    const own = row(person.name, contests, match, person.id)
    if (own === null) return []
    const gap = (indexes: readonly number[]): number | null => {
      const gaps = indexes.map((index) => (own.cells[index] == null ? null : own.cells[index].rate - everyone.cells[index]!.rate))
      return gaps.includes(null) ? null : gaps.reduce<number>((sum, value) => sum + value!, 0) / gaps.length
    }
    const [first, last] = asked.length < ENDS * 2 ? [null, null] : [gap(asked.slice(0, ENDS)), gap(asked.slice(-ENDS))]
    return [{ ...own, person, change: first === null || last === null ? null : Math.round((last - first) * 100) }]
  }).sort((a, b) => a.total.rate - b.total.rate)
}

export const isWeak = (entry: MultiRow): boolean => entry.total.rate < WEAK && entry.problems >= MIN_PROBLEMS
export const isUncertain = (entry: MultiRow): boolean => entry.problems < SURE_PROBLEMS

/** Conditions for the next contest: the knowledge points that came up, starting one step easier. */
export function pickGroupFor(entry: TopicGroupRow): PickGroup {
  const range = entry.total.difficulty
  return {
    count: isUncertain(entry) ? 1 : 2,
    ...(range === undefined ? {} : { min: Math.max(0, range[0] - 1), max: range[1] }),
    tags: entry.topics.map((topic) => topic.name),
  }
}
