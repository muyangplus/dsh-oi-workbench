import type { ReactElement } from 'react';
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
