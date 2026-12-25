import type { ReactElement } from 'react';
import type { DifficultyLevel, PickGroup, PresetDetail, ProblemEntry } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Difficulty, knowledge points and earlier contests of a problem, for lists. */
export declare function problemFacts(problem: ProblemEntry | undefined, used?: readonly string[]): string;
/** Conditions to start from, and where they come from. */
export interface PickStart {
    readonly groups: readonly PickGroup[];
    readonly note: string;
}
/** Groups of conditions and the button that picks; `onPick` receives the problems in contest order. */
export declare function PickForm(props: {
    readonly problems: readonly ProblemEntry[];
    /** Plan being edited, whose own problems do not count as used. */
    readonly contestId: string | undefined;
    /** Difficulty levels of the preset, offered as shortcuts for a range. */
    readonly levels: readonly DifficultyLevel[];
    /** Knowledge points to choose from. */
    readonly topics: PresetDetail | null;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onPick: (problems: readonly string[]) => void;
    readonly start?: PickStart | undefined;
}): ReactElement;
