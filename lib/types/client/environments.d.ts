import type { ReactElement } from 'react';
import type { EnvironmentEntry, WorkbenchState } from '../api/contract.js';
import type { Tone } from './layout.js';
import type { RunAction } from './shared.js';
/** Whether this system is already available to the agent through any route. */
export declare function isConnected(entry: EnvironmentEntry): boolean;
/** Whether every half, some, or none of the system is installed for the agent. */
export declare function environmentTone(entry: EnvironmentEntry): Tone;
/** Short status of one agent for lists. */
export declare function environmentStatus(entry: EnvironmentEntry): string;
/** Environments tab: connect the skill and the MCP server to each agent. */
export declare function EnvironmentsTab(props: {
    readonly state: WorkbenchState;
    readonly busy: string | null;
    readonly run: RunAction;
}): ReactElement;
