import type { CSSProperties, ReactElement } from 'react';
import type { DifficultyLevel, GroupColor, PresetDetail, WorkbenchState } from '../api/contract.js';
import type { GroupCount, IndexedProblem } from '../api/filter.js';
/** Class and style that give an element the color of a group; `undefined` is a tag that is in no group. */
export declare function groupColor(color: GroupColor | undefined): {
    readonly className: string;
    readonly style?: CSSProperties;
};
export declare function useTopics(state: WorkbenchState): PresetDetail | null;
/** What {@link TagLine} shows; equal texts mean that a row does not have to be drawn again. */
export declare function tagLineKey(entry: IndexedProblem, levels: readonly DifficultyLevel[]): string;
/** Difficulty and knowledge points in one line; those that do not fit are counted at the end. */
export declare function TagLine(props: {
    readonly entry: IndexedProblem;
    readonly levels: readonly DifficultyLevel[];
}): ReactElement;
/** Chosen levels, groups and topics, by their keys. */
export interface TagChoice {
    readonly levels: ReadonlySet<string>;
    readonly groups: ReadonlySet<string>;
    readonly topics: ReadonlySet<string>;
}
export declare const NO_CHOICE: TagChoice;
/** Difficulty levels and knowledge points to choose from. The topics of a group appear once the group is chosen. */
export declare function TagFilter(props: {
    readonly index: readonly IndexedProblem[];
    readonly levels: readonly DifficultyLevel[];
    readonly counts: readonly GroupCount[];
    readonly choice: TagChoice;
    readonly onChange: (choice: TagChoice) => void;
}): ReactElement;
