/**
 * Help page: capabilities, workflow, safety boundary, and skill name.
 *
 * @module @muyangplus/algohone/client/help
 */
import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
/** Help tab: capabilities, workflow, safety boundary, skill name. */
export declare function HelpTab(props: {
    readonly state: WorkbenchState;
    readonly onGuide: () => void;
}): ReactElement;
