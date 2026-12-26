/**
 * Tags that problems use but the list of knowledge points does not have, and what can be done with one.
 * Pure and dependency-free, so that the panel shows exactly what the service is going to write.
 *
 * @module @muyangplus/algohone/api/tag-change
 */
import type { PresetDetail, ProblemEntry, TagChange, Topic } from './contract.js';
/** A tag outside the list, with the problems that have it. Spellings that differ in case or spaces are one tag. */
export interface UnlistedTag {
    readonly tag: string;
    readonly problems: readonly ProblemEntry[];
}
/** The tags outside the list, the most used first. */
export declare function unlistedTags(problems: readonly ProblemEntry[], topics: readonly Topic[]): UnlistedTag[];
/** Tags of one problem before and after a change. */
export interface TagEdit {
    readonly name: string;
    readonly path: string;
    readonly before: readonly string[];
    readonly after: readonly string[];
}
/** What a change comes to. */
export interface TagPlan {
    /** One sentence for the user. */
    readonly summary: string;
    /** Names that stand in for the tag in the problems; none removes it. */
    readonly names: readonly string[];
    /** The tags that are replaced: the one in question, and others that go along with a new topic. */
    readonly tags: readonly string[];
    /** The topic that gets the tag as an alias. */
    readonly target?: Topic;
    /** How many problems have one of the tags, also those that need no edit because the tag becomes a topic as it is. */
    readonly used: number;
    readonly edits: readonly TagEdit[];
}
/** Write names over some tags of a problem. A name it has already, in any spelling, is not added again. */
export declare function replaceListed(tags: readonly string[], gone: readonly string[], names: readonly string[], resolve: (tag: string) => string): string[];
/** Check a change against the current list and problems. @returns what it would do, or why it cannot be done. */
export declare function planTagChange(tag: string, change: TagChange, preset: Pick<PresetDetail, 'topics' | 'groups'>, problems: readonly ProblemEntry[]): TagPlan | {
    readonly error: string;
};
