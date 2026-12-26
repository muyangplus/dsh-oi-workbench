/**
 * Overview page: overall progress, what to do next, and the state of everything else.
 *
 * @module @muyangplus/algohone/client/overview
 */
import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { RunAction, TabKey } from './shared.js';
/** Overview tab: overall progress, what to do next, and the state of everything else. */
export declare function OverviewTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
    readonly onNavigate: (tab: TabKey) => void;
    readonly onCreate: () => void;
    readonly onGuide: () => void;
    readonly onGuideDone: () => void;
    readonly onOpenProblem: (name: string) => void;
}): ReactElement;
