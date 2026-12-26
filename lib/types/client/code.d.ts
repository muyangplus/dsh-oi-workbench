import type { ReactElement } from 'react';
import type { CodeTheme } from '../api/contract.js';
/** The colors in use and how to change them, provided by the panel. */
export declare const CodeColors: import("react").Context<{
    readonly theme: CodeTheme;
    readonly disabled: boolean;
    readonly choose: (theme: CodeTheme) => void;
}>;
/** Chooses the colors of all code in the panel. */
export declare function ThemePicker(): ReactElement;
/** Read-only text; `language` undefined shows it plain. */
export declare function CodeText(props: {
    readonly text: string;
    readonly language: string | undefined;
    readonly className: string;
}): ReactElement;
/** Editor for one template. In Markdown, fill-in notes in `{{ }}` stand out as in the preview. */
export declare function CodeEditor(props: {
    readonly value: string;
    readonly language: string;
    readonly label: string;
    readonly rows: number;
    readonly readOnly: boolean;
    readonly disabled: boolean;
    readonly placeholder?: string | undefined;
    readonly onChange: (value: string) => void;
    /** How far the text is scrolled, from 0 to 1. */
    readonly onScroll?: (ratio: number) => void;
}): ReactElement;
