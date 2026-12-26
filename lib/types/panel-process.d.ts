import { type PanelOptions } from './server.js';
/** 运行面板，直到用户停止。 */
export declare function runPanel(options: Pick<PanelOptions, 'root' | 'python' | 'port'> & {
    readonly open: boolean;
}): Promise<void>;
