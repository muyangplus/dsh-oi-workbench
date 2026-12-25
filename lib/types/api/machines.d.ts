import type { ReferenceMachine, SpeedReport } from './contract.js';
/** The request cannot be carried out; the message is for the user. */
export declare class MachineError extends Error {
}
/** The user's results first: they are measured, the published machines are estimates. */
export declare function listMachines(homeDir: string, skillsDir: string): ReferenceMachine[];
/** @param report - a result from the other machine, read by `speed_check.py`. */
export declare function addMachine(homeDir: string, name: unknown, report: SpeedReport & {
    readonly cpu?: string;
}): ReferenceMachine;
export declare function removeMachine(homeDir: string, id: unknown): ReferenceMachine;
