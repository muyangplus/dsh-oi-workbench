import type { ReactElement, ReactNode } from 'react';
import type { InboxState, PanelHost, WorkbenchAction, WorkbenchState } from '../api/contract.js';
/** An instruction before it is sent. */
export interface Instruction {
    /** What it is about, in a few words. */
    readonly label: string;
    readonly text: string;
    /** Name of the problem it belongs to. */
    readonly about?: string;
}
interface Sender {
    readonly host: PanelHost;
    readonly root: string;
    readonly inbox: InboxState;
    readonly error: string | null;
    /** Asks first, unless the user turned that off. */
    readonly send: (instruction: Instruction) => void;
    readonly change: (action: Extract<WorkbenchAction, {
        kind: 'inbox-send' | 'inbox-remove' | 'inbox-confirm';
    }>) => Promise<void>;
}
/** Holds the instructions of the workbench and shows the confirmation. */
export declare function SendProvider(props: {
    readonly state: WorkbenchState | null;
    /** An agent finished an instruction, so the files may have changed. */
    readonly onFinished: () => void;
    readonly children: ReactNode;
}): ReactElement;
/** The instructions of this workbench and how to send one. */
export declare function useSender(): Sender;
/** Buttons that send an instruction, or copy it for an agent that cannot receive one. */
export declare function SendPrompt(props: Instruction & {
    /** Text of the button that sends. */
    readonly action?: string;
    readonly primary?: boolean;
    readonly disabled?: boolean;
}): ReactElement;
/** The latest instruction about one problem. */
export declare function ProblemInbox(props: {
    readonly name: string;
}): ReactElement | null;
/** Overview card: who is listening, the latest instructions, and the setting. */
export declare function InboxCard(): ReactElement;
export {};
