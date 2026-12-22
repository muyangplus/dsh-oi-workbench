import type { ReactElement } from 'react';
import type { ActionOutcome, WorkbenchAction } from '../api/contract.ts';
/** Panel identity shared with the sidebar row key. */
export declare const WORKBENCH_PANEL_ID = "oi-workbench";
/** Runs one host action and resolves to whether it actually succeeded; `onOutcome` receives the data of the answer. */
export type RunAction = (key: string, title: string, action: WorkbenchAction, onOutcome?: (outcome: ActionOutcome) => void) => Promise<boolean>;
/** Render the workbench page with its own crash boundary. */
export declare function WorkbenchPanel(): ReactElement;
