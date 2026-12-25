import type { CommandResult } from './contract.js';
/** Timeout of every spawned Python tool, in milliseconds. */
export declare const COMMAND_TIMEOUT_MS = 120000;
/** How to run one command. */
export interface RunOptions {
    readonly cwd?: string;
    readonly timeoutMs?: number;
    readonly env?: NodeJS.ProcessEnv;
    /** Receives stdout as it arrives; not called when output is captured through files. */
    readonly onStdout?: (chunk: string) => void;
    /** Asks the command to end early; the result arrives once it has cleaned up and exited. */
    readonly stop?: AbortSignal;
}
/**
 * Run one command asynchronously and capture its bounded output.
 *
 * Prefers `execFile`; when the host denies piped stdio (see
 * {@link isPipeDenial}) the same command is captured through temp files, so the
 * panel keeps working inside a confined sandbox.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param options - working directory and timeout.
 * @returns the captured result; never rejects for a non-zero exit or a timeout.
 */
export declare function runCommand(command: string, args: readonly string[], options?: RunOptions): Promise<CommandResult>;
/**
 * Find a Python 3 command. Most Linux and macOS systems only have `python3`; on
 * Windows `python3` is often the Store placeholder.
 * @returns the first candidate that runs, or the preferred name when none does.
 */
export declare function findPython(): string;
