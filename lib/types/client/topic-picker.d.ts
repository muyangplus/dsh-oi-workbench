import type { ReactElement } from 'react';
import type { PresetDetail } from '../api/contract.js';
export declare function TopicPicker(props: {
    readonly label: string;
    /** Topics and groups of a preset; `null` until they are read. */
    readonly preset: PresetDetail | null;
    readonly value: readonly string[];
    readonly onChange: (value: readonly string[]) => void;
    readonly placeholder?: string;
    readonly className?: string;
    /** Offer topics that the preset leaves out as well, for searching existing problems. */
    readonly all?: boolean;
    /** Names to offer that are not in the list. */
    readonly unlisted?: readonly string[];
}): ReactElement;
