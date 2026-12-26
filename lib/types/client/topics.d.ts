import type { ReactElement } from 'react';
import type { PresetDetail, ProblemEntry, TopicView } from '../api/contract.js';
import type { RunAction } from './shared.js';
interface ViewProps {
    readonly preset: PresetDetail;
    readonly problems: readonly ProblemEntry[];
    readonly disabled: boolean;
    readonly run: RunAction;
}
export declare function KnowledgeView(props: ViewProps & {
    readonly view: TopicView;
    readonly onBack: () => void;
}): ReactElement;
export {};
