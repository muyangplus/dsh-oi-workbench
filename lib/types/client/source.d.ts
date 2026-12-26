import type { ReactElement } from 'react';
import type { SharedProgram } from '../api/contract.js';
/** The file name opens the source; it can also be copied without opening it. */
export declare function ProgramSource(props: {
    readonly name: SharedProgram;
}): ReactElement;
