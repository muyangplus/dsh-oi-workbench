import type { ReactElement } from 'react';
import type { PanelHost, PanelUpdate, WorkbenchState } from '../api/contract.js';
interface Props {
    readonly update: PanelUpdate;
    readonly host: PanelHost;
    /** Something is running in this page. */
    readonly busy: boolean;
    readonly open: boolean;
    readonly onOpen: () => void;
    readonly onClose: () => void;
    readonly onState: (state: WorkbenchState) => void;
}
/** Looks for a pending update in the background and brings up the window when the host asks for it. */
export declare function UpdatePrompt(props: Props): ReactElement | null;
export {};
