import type { ReactElement } from 'react';
import type { ProblemEntry, JudgingSettings, RetestSettings, SavedCheck } from '../api/contract.js';
/** Button, progress and latest result. The result is saved with the problem, so it survives a restart. */
export declare function VerifySection(props: {
    readonly problem: ProblemEntry;
    readonly checks: readonly SavedCheck[];
    /** A run started from this panel is under way. */
    readonly active: boolean;
    readonly disabled: boolean;
    readonly onStart: () => void;
    readonly retest: RetestSettings;
    readonly onRetest: (enabled: boolean) => void;
    readonly judging: JudgingSettings;
    readonly onJudging: (settings: Partial<JudgingSettings>) => void;
}): ReactElement;
/** Sets the machine that judges officially, for the guide. */
export declare function StandardForm(props: {
    readonly disabled: boolean;
    readonly onSave: (standardMs: number) => void;
}): ReactElement;
