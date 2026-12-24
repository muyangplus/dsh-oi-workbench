import type { ReactElement } from 'react';
import type { DifficultyLevel, ProblemEntry } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Difficulty, knowledge points and earlier contests of a problem, for lists. */
export declare function problemFacts(problem: ProblemEntry | undefined, used?: readonly string[]): string;
/** Groups of conditions and the button that picks; `onPick` receives the problems in contest order. */
export declare function PickForm(props: {
    readonly problems: readonly ProblemEntry[];
    /** Plan being edited, whose own problems do not count as used. */
    readonly contestId: string | undefined;
    /** Difficulty levels of the preset, offered as shortcuts for a range. */
    readonly levels: readonly DifficultyLevel[];
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onPick: (problems: readonly string[]) => void;
}): ReactElement;
