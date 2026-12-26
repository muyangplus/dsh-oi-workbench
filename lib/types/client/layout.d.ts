import type { ReactElement, ReactNode } from 'react';
/** Color of a status mark: done, needs attention, or nothing there yet. */
export type Tone = 'ok' | 'warn' | 'off';
/** One selectable row of a split's list. */
export interface SplitItem {
    readonly key: string;
    readonly title: string;
    /** Another name, on a line of its own under the title. */
    readonly alias?: string | undefined;
    /** Short status at the end of the title line. */
    readonly meta?: ReactNode;
    /** Second line. */
    readonly extra?: ReactNode;
}
/** Ticked entries of a list, for operations on several of them. */
export interface Ticks {
    readonly picked: ReadonlySet<string>;
    /** With `order`, everything listed between this entry and the last one ticked follows. */
    readonly toggle: (key: string, order?: readonly string[]) => void;
    readonly set: (keys: readonly string[]) => void;
}
export declare function useTicks(): Ticks;
/**
 * List on the left, the selected entry on the right. A narrow panel shows one
 * of the two at a time, so the split also remembers whether the detail is open.
 */
export declare function SplitView(props: {
    readonly label: string;
    readonly items: readonly SplitItem[];
    readonly selected: string | undefined;
    readonly onSelect: (key: string) => void;
    /** Adds a check box to every row. */
    readonly ticks?: Ticks;
    /** Controls above the list. */
    readonly top?: ReactNode;
    /** Shown in place of an empty list. */
    readonly empty?: ReactNode;
    /** Whether a narrow panel starts on the detail. */
    readonly startOpen?: boolean;
    /** Keeps the detail in view, for example while a new entry is being filled in. */
    readonly forceOpen?: boolean;
    readonly onBack?: () => void;
    readonly children: ReactNode;
}): ReactElement;
/**
 * Highlight that slides to the active entry of a row or column of buttons. Render it as a
 * child of the positioned group, next to buttons that mark the active one with `is-active`.
 */
export declare function Highlight(): ReactElement;
/** Title block of a detail pane. */
export declare function DetailHead(props: {
    readonly title: string;
    readonly note?: ReactNode;
    readonly children?: ReactNode;
}): ReactElement;
/** One segment per step, filled when done. */
export declare function Segments(props: {
    readonly label: string;
    readonly steps: readonly {
        readonly label: string;
        readonly done: boolean;
    }[];
}): ReactElement;
/** Ring filled to `value / total`, with a short text inside. */
export declare function Ring(props: {
    readonly value: number;
    readonly total: number;
    readonly text: string;
}): ReactElement;
/** Status dot. */
export declare function Dot(props: {
    readonly tone: Tone;
}): ReactElement;
