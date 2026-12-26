import type { InboxState } from './contract.js';
/** Longest instruction accepted, in characters. */
export declare const TEXT_LIMIT = 20000;
/** An instruction handed to an agent. */
export interface Delivery {
    readonly id: string;
    readonly text: string;
}
export declare function realPath(path: string): string;
/** One of the directories is the other one or lies inside it: an agent is often opened a level above or below the workbench. */
export declare function related(left: string, right: string): boolean;
export declare class Inbox {
    private readonly dir;
    private readonly listenerDir;
    private readonly settings;
    private readonly root;
    /**
     * @param homeDir - data directory of the system.
     * @param root - workbench root; only its instructions are visible.
     */
    constructor(homeDir: string, root: string);
    /** Everything the panel shows, newest instruction first. */
    state(): InboxState;
    /** Whether the panel shows an instruction in full and asks before sending it. */
    confirm(): boolean;
    setConfirm(confirm: boolean): void;
    /** Queue an instruction. With `takenBy` it was put into a conversation directly and only its result is awaited. */
    send(input: {
        readonly label: string;
        readonly text: string;
        readonly about?: string;
        readonly to?: string;
        readonly takenBy?: string;
    }): Delivery;
    /** Hand the oldest waiting instruction to an agent. */
    take(agent: string): Delivery | undefined;
    /**
     * Wait for an instruction, and let the panel know that this agent is listening.
     * @returns the instruction, or undefined once the time is up or the signal fires.
     */
    wait(agent: string, options: {
        readonly timeoutMs: number;
        readonly signal?: AbortSignal;
        readonly onBeat?: () => void;
    }): Promise<Delivery | undefined>;
    /** Record the result of an instruction. Returns false when there is no such instruction in this workbench. */
    finish(id: string, ok: boolean, summary: string): boolean;
    /** Withdraw an instruction nobody took yet, or drop the record of any other one. An agent that already works on it is not stopped. */
    remove(id: string): 'withdrawn' | 'dropped' | undefined;
    private items;
    /** Agents waiting for an instruction right now. */
    private listeners;
    /** Instructions of this workbench, oldest first. */
    private sent;
    private find;
    /** Whether this call was the one that took it. */
    private claim;
    private prune;
    private erase;
    private file;
    private names;
    /** Written aside first, so that no other process reads half a file. Instructions may describe unpublished problems: only this user may read them. */
    private write;
}
/** Readable name of an MCP client. */
export declare function clientLabel(name: string | undefined): string;
