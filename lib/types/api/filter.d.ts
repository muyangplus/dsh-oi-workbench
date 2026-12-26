/**
 * Search and filter of the problem list and of the knowledge points. Pure and dependency-free.
 *
 * @module @muyangplus/algohone/api/filter
 */
import type { DifficultyLevel, ProblemEntry, Topic, TopicGroup } from './contract.js';
/** Key of the problems without a difficulty; no level can have an empty name. */
export declare const UNRATED = "";
/** Key of the problems whose difficulty is in no level. */
export declare const UNLEVELED = " ";
/** What the list is narrowed to; an empty part does not narrow it. */
export interface ProblemQuery {
    readonly text: string;
    /** Names of levels, {@link UNRATED} or {@link UNLEVELED}; one of them is enough. */
    readonly levels: ReadonlySet<string>;
    /** Names of topics, see {@link chosenTopics}; one of them is enough. */
    readonly topics: ReadonlySet<string>;
}
/** A knowledge point of a problem. */
export interface ProblemTopic {
    readonly name: string;
    /** Group of the topic; undefined for a tag that is not in the list of topics. */
    readonly group: TopicGroup | undefined;
}
/** Name in {@link chosenTopics} for tags that are not in the list of topics. */
export declare const UNKNOWN_GROUP = "";
/** A problem with everything the search compares, prepared once per list. */
export interface IndexedProblem {
    readonly problem: ProblemEntry;
    readonly level: string;
    /** Knowledge points under their current names, without repetition. */
    readonly topics: readonly ProblemTopic[];
    /** Folded texts that a search word may be part of. */
    readonly texts: readonly string[];
}
/** Level of a difficulty: its name, {@link UNRATED} or {@link UNLEVELED}. */
export declare function levelOf(difficulty: number | undefined, levels: readonly DifficultyLevel[]): string;
/** Prepare the problems for {@link matches}. Aliases of a topic are searched too. */
export declare function indexProblems(problems: readonly ProblemEntry[], levels: readonly DifficultyLevel[], known: readonly Pick<Topic, 'name' | 'aliases' | 'group'>[], groups: readonly TopicGroup[]): IndexedProblem[];
/** Whether a problem fits: every word of the text, one of the levels and one of the topics. */
export declare function matches({ level, topics, texts }: IndexedProblem, query: ProblemQuery): boolean;
/**
 * What already uses the English name of a new problem: the last part of its directory, compared without regard to case.
 * @param dir - directory of the new problem relative to the root.
 * @returns the problem in that very directory, and those elsewhere whose name is the same.
 */
export declare function sameName(dir: string, problems: readonly Pick<ProblemEntry, 'name'>[]): {
    readonly taken: string | undefined;
    readonly others: readonly string[];
};
/** A topic with the number of problems that have it. */
export interface TopicCount extends ProblemTopic {
    readonly count: number;
}
/** A group with the number of problems that have a topic of it, and those topics. */
export interface GroupCount {
    /** Name of the group, or {@link UNKNOWN_GROUP}. */
    readonly key: string;
    readonly group: TopicGroup | undefined;
    readonly count: number;
    /** The most frequent first. */
    readonly topics: readonly TopicCount[];
}
/** Groups that occur in the problems, in the order of `groups`; tags that are in no group come last. */
export declare function countGroups(index: readonly IndexedProblem[], groups: readonly TopicGroup[]): GroupCount[];
/** Topics that the chosen groups and topics stand for: a group means all of its topics until some of them are chosen. */
export declare function chosenTopics(counts: readonly GroupCount[], groups: ReadonlySet<string>, topics: ReadonlySet<string>): ReadonlySet<string>;
/** Which knowledge points of a preset to show. */
export type TopicStatus = 'all' | 'included' | 'excluded' | 'custom';
/** What the list of knowledge points is narrowed to and how it is ordered. */
export interface TopicQuery {
    readonly text: string;
    /** Names of levels or {@link UNLEVELED}; one of them is enough, an empty set does not narrow the list. */
    readonly levels: ReadonlySet<string>;
    /** Names of groups; one of them is enough, an empty set does not narrow the list. */
    readonly groups: ReadonlySet<string>;
    readonly status: TopicStatus;
    /** Undefined keeps the order of the groups. */
    readonly sort: {
        readonly by: 'difficulty' | 'count';
        readonly descending: boolean;
    } | undefined;
}
/** Knowledge points that fit, with the counts to show beside each choice. */
export interface TopicResult {
    readonly topics: readonly Topic[];
    /** Topics of each level that fit everything but the levels. */
    readonly byLevel: ReadonlyMap<string, number>;
    /** Topics of each group that fit everything but the groups. */
    readonly byGroup: ReadonlyMap<string, number>;
}
/**
 * Search, filter and order the knowledge points of a preset.
 * @param used - number of problems by the name of a topic.
 */
export declare function findTopics(topics: readonly Topic[], levels: readonly DifficultyLevel[], groups: readonly TopicGroup[], used: ReadonlyMap<string, number>, query: TopicQuery): TopicResult;
/** Page numbers to offer, from 0: the first, the last and those around the current one; `null` is a gap. */
export declare function pageNumbers(page: number, pages: number): (number | null)[];
/**
 * How many tags fit in one line. Estimated from the text, because measuring every row would slow down a long list.
 * @returns at least 1 when there are tags; a single one that is too long is cut off by the style.
 */
export declare function fittingTags(tags: readonly string[], width: number): number;
