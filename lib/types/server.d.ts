import { type Server } from 'node:http';
export interface PanelOptions {
    readonly root: string;
    readonly python: string;
    /** 监听端口；0 表示由系统分配。 */
    readonly port: number;
}
export interface RunningPanel {
    /** 带令牌的打开地址。 */
    readonly url: string;
    readonly server: Server;
}
/** 启动面板服务。 */
export declare function startPanel(options: PanelOptions): Promise<RunningPanel>;
/** 用系统默认浏览器打开地址；打不开时用户仍可手工访问。 */
export declare function openBrowser(url: string): void;
