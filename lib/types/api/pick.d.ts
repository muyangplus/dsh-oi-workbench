/**
 * Fills a contest with problems that meet conditions. Pure and dependency-free, so the host and the panel share it.
 *
 * @module @muyangplus/algohone/api/pick
 */
import type { ContestEntry, PickedGroup, PickGroup, ProblemEdit, ProblemEntry, Topic } from './contract.js';
/** Highest `difficulty` of `spec.json`. */
export declare const MAX_DIFFICULTY = 10;
/** First free generated contest id. */
export declare function nextContestId(contests: readonly ContestEntry[]): string;
/**
 * Titles of the contest plans each problem is in.
 * @param except - id of the plan being edited, whose own problems do not count as used.
 */
export declare function contestsByProblem(contests: readonly ContestEntry[], except?: string): ReadonlyMap<string, readonly string[]>;
/** Conditions of one group in words, for example `2 道，难度 3–5，知识点 贪心或堆`. */
export declare function describeGroup({ count, min, max, level, tags }: PickGroup): string;
/** Difficulty and tags of a problem in words. */
export declare function factsText({ difficulty, tags }: ProblemEdit['before']): string;
/** Names are compared without case and spaces, so that `KMP` and `kmp` are one topic. */
export declare const foldTopic: (name: string) => string;
/** Maps every known spelling of a topic to its name; unknown tags stay as they are. */
export declare function topicResolver(topics: readonly Pick<Topic, 'name' | 'aliases'>[]): (tag: string) => string;
/** Maps every spelling of a tag to one name. */
type TagResolver = (tag: string) => string;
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
export declare function pickProblems(problems: readonly ProblemEntry[], groups: readonly PickGroup[], used: ReadonlyMap<string, readonly string[]>, repeat: boolean, resolve?: TagResolver, random?: () => number): PickedGroup[];
/** Why a group is short, in words; empty when it is full. */
export declare function shortageText(group: PickGroup, { missing, skipped }: PickedGroup): string;
export {};
