/**
 * Conversations of the host that shows the panel. Only DeepSeek Harness has
 * them; its client entry registers them here, and everywhere else there are none.
 *
 * @module @muyangplus/algohone/client/conversations
 */
/** One conversation an instruction can be put into. */
export interface Conversation {
    readonly id: string;
    readonly title: string;
}
/** The part of the host's session service that is used here. It is not typed by the packages this plugin depends on. */
export interface SessionsService {
    readonly list: {
        getSnapshot(): {
            readonly byId: Readonly<Record<string, SessionRow>>;
        };
    };
    using(id: string, options: {
        readonly source: string;
    }, run: (reference: {
        readonly ready: Promise<SessionBinding>;
    }) => Promise<void>): Promise<void>;
}
interface SessionRow {
    readonly id: string;
    readonly displayTitle?: string;
    readonly cwd?: string;
    readonly updatedAt?: number | string;
}
interface SessionBinding {
    readonly session: {
        prompt(content: readonly {
            readonly type: 'text';
            readonly text: string;
        }[], mode: 'queue'): Promise<unknown>;
    };
}
/** Offer the conversations of the host; returns the way to take them back. */
export declare function provideSessions(service: SessionsService): () => void;
/** Conversations opened in the workbench directory, latest first. */
export declare function conversationsOf(root: string): readonly Conversation[];
/** Put a text into a conversation, after whatever it is doing now. */
export declare function sendToConversation(id: string, text: string): Promise<void>;
export {};
