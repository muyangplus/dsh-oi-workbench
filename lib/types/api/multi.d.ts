/**
 * Statistics over several contests: how well each knowledge point and difficulty went, and what to set next.
 * Pure and dependency-free, so the panel can recompute them as contests are ticked.
 *
 * @module @muyangplus/algohone/api/multi
 */
import type { PickGroup, ScoreBook, ScoreContest, ScorePerson } from './contract.js';
/** A total below this is weak. */
export declare const WEAK = 0.4;
/** Group of tags that are not in the list of knowledge points. */
export declare const OTHER_GROUP = "\u672A\u5F52\u7C7B";
export interface Cell {
    /** Average share of the full score, from 0 to 1. */
    readonly rate: number;
    /** Lowest and highest known difficulty of the problems. */
    readonly difficulty?: readonly [number, number];
}
/** One knowledge point, group of them, or difficulty level across contests. */
export interface MultiRow {
    readonly name: string;
    /** Problems with at least one score. */
    readonly problems: number;
    /** One per contest; `null` where it did not come up. */
    readonly cells: readonly (Cell | null)[];
    readonly total: Cell;
}
export interface TopicGroupRow extends MultiRow {
    readonly topics: readonly MultiRow[];
}
/** Groups of knowledge points, weakest first. A problem with several knowledge points counts for each. */
export declare function topicRows(book: ScoreBook, contests: readonly ScoreContest[], person?: string): TopicGroupRow[];
/** One row for each difficulty level that came up. */
export declare function levelRows(book: ScoreBook, contests: readonly ScoreContest[], person?: string): (MultiRow & {
    readonly range: string;
})[];
export interface StudentRow extends MultiRow {
    readonly person: ScorePerson;
    /** Change against the average of everyone, in percentage points; `null` when too few contests were taken. */
    readonly change: number | null;
}
/**
 * Every student on one group of knowledge points, weakest first.
 *
 * Problems differ in difficulty, so rising scores alone prove nothing. The change compares the distance to the
 * average in the last contests that asked about the group with that in the first ones.
 */
export declare function studentRows(book: ScoreBook, contests: readonly ScoreContest[], group: string): StudentRow[];
export declare const isWeak: (entry: MultiRow) => boolean;
export declare const isUncertain: (entry: MultiRow) => boolean;
/** Conditions for the next contest: the knowledge points that came up, starting one step easier. */
export declare function pickGroupFor(entry: TopicGroupRow): PickGroup;
