import type { ReactElement } from 'react';
import type { WorkbenchState } from '../api/contract.js';
import type { RunAction } from './panel.js';
export declare function TemplateCard(props: {
    readonly templates: WorkbenchState['templates'];
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement;
