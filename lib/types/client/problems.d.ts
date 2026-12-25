import type { ReactElement, ReactNode } from 'react';
import type { BatchJob, GitState, OjProfile, ProblemEntry, WorkbenchState } from '../api/contract.js';
import type { Ticks } from './layout.js';
import type { RunAction } from './shared.js';
/** Groups of tools in the detail of a problem, in the order a problem goes through them. */
export type ProblemView = 'files' | 'write' | 'data' | 'verify' | 'publish' | 'git';
/** Tools that belong to the next step of a problem. */
export declare function viewOf(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemView;
/** Problems tab: searchable list on the left, the whole workflow of one problem on the right. */
export declare function ProblemsTab(props: {
    readonly state: WorkbenchState;
    readonly git: GitState | null;
    readonly busy: string | null;
    readonly run: RunAction;
    readonly problem: ProblemEntry | undefined;
    readonly view: ProblemView | null;
    readonly onView: (view: ProblemView) => void;
    readonly startOpen: boolean;
    /** The form for a new problem is open. */
    readonly creating: boolean;
    readonly onCreating: (creating: boolean) => void;
    readonly onSelect: (name: string) => void;
    readonly ticks: Ticks;
    /** The running or last operation on several problems. */
    readonly job: BatchJob | null;
    readonly onDismiss: () => void;
    readonly onOpen: (name: string) => void;
    readonly onImport: (file: File) => void;
    readonly onConnect: () => void;
    /** Output of the last command on this problem. */
    readonly output: ReactNode;
}): ReactElement;
