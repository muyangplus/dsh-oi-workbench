import type { Proposal, ProposalItem, ProposalKind } from './contract.js';
/** Most changes in one hand-in, and the longest reason and note, in characters. */
export declare const ITEM_LIMIT = 1000;
/** What an agent writes for each kind; part of the tool description. */
export declare const PROPOSAL_FORMATS: Readonly<Record<ProposalKind, string>>;
/** One change as it is stored: `key` names what it changes, `data` is what the agent wrote, as the handler tidied it. */
export interface StoredItem {
    readonly key: string;
    readonly data: Readonly<Record<string, unknown>>;
    readonly reason?: string;
}
/** What the user confirms. */
export type ProposalView = Pick<ProposalItem, 'title' | 'before' | 'after' | 'details'>;
/** Everything that differs between the kinds of changes. */
export interface ProposalHandler {
    /** Check what the agent wrote for one change. Throws an error the agent can act on. */
    readonly parse: (raw: Readonly<Record<string, unknown>>) => Promise<Omit<StoredItem, 'reason'>>;
    /** What the change would do now; undefined when there is nothing left to do or its target is gone. */
    readonly view: (item: StoredItem) => Promise<ProposalView | undefined>;
    /** Write the change. */
    readonly apply: (item: StoredItem) => Promise<void>;
}
/** What the agent handed in cannot be used as it is. */
export declare class ProposalError extends Error {
}
/** What the agent reads after handing in. */
export declare function proposalText({ kept, same }: {
    readonly kept: number;
    readonly same: number;
}): string;
export declare class ProposalStore {
    private readonly handlers;
    private readonly dir;
    private readonly root;
    /**
     * @param homeDir - data directory of the system.
     * @param root - workbench root; only its suggestions are visible.
     */
    constructor(homeDir: string, root: string, handlers: Readonly<Record<ProposalKind, ProposalHandler>>);
    /**
     * Keep the suggestions of an agent. A newer one for the same target replaces the older one.
     * All of them are refused when one is wrong, so that the agent corrects it and hands in the whole list again.
     * @returns how many wait for the user now, and how many would not change anything.
     */
    add(input: {
        readonly kind: unknown;
        readonly items: unknown;
        readonly note?: unknown;
        readonly agent?: string;
    }): Promise<{
        readonly kept: number;
        readonly same: number;
    }>;
    /** Everything that waits for the user, newest first. What was done in the meantime is left out. */
    list(): Promise<Proposal[]>;
    /**
     * Write the confirmed changes.
     * @param confirmed - what the user saw: a change whose target looks different now is not written.
     */
    apply(id: string, confirmed: readonly Pick<ProposalItem, 'key' | 'before' | 'after' | 'details'>[]): Promise<{
        readonly done: number;
        readonly failed: readonly string[];
    }>;
    /** Correct one suggestion, still without writing it. It has to stay about the same target. */
    edit(id: string, key: string, data: Readonly<Record<string, unknown>>): Promise<void>;
    /** Drop suggestions without writing them; without `keys` all of this hand-in. */
    dismiss(id: string, keys?: readonly string[]): void;
    /** A target that cannot be read, such as a deleted problem, leaves nothing to show. */
    private view;
    private require;
    /** Keep only some changes of a hand-in; an empty one goes away. */
    private keep;
    /** Hand-ins of this workbench, oldest first. */
    private stored;
    /** Written aside first, so that no other process reads half a file. Reasons may describe unpublished problems: only this user may read them. */
    private write;
}
