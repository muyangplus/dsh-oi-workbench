/**
 * Page numbers below a long table.
 *
 * @module @muyangplus/algohone/client/pager
 */
import type { ReactElement } from 'react';
export declare const PAGE_SIZES: readonly [20, 50, 100];
export declare function Pager(props: {
    /** Current page, from 0. */
    readonly page: number;
    readonly size: number;
    readonly total: number;
    readonly onPage: (page: number) => void;
    readonly onSize: (size: number) => void;
}): ReactElement;
