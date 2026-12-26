import type { ReactElement } from 'react';
import type { CommandResult, PublishJob } from '../api/contract.js';
import type { Instruction } from './send.js';
/** One entry of the command log drawer. */
export interface LogEntry {
    readonly title: string;
    readonly tone: 'running' | 'ok' | 'error';
    readonly message?: string;
    readonly command?: CommandResult;
    /** Step position of a running publication. */
    readonly progress?: {
        readonly step: number;
        readonly steps: number;
    };
    /** Directory or name of the problem the command ran on. */
    readonly problem?: string;
    /** Hands the result to an agent. */
    readonly prompt?: Instruction;
}
/** Log entry of one publication. */
export declare function publishLog(job: PublishJob): LogEntry;
/** Command log: message, argv, stdout, stderr, timing. */
export declare function LogDrawer(props: {
    readonly log: LogEntry;
    readonly startExpanded: boolean;
    readonly onDismiss: () => void;
}): ReactElement;
