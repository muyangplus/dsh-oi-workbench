export interface McpOptions {
    /** 明确指定的工作台根目录；缺省时依次采用客户端声明的 roots 与当前目录。 */
    readonly root?: string;
    readonly python: string;
}
/** 启动 MCP 服务，直到客户端断开。 */
export declare function runMcpServer(options: McpOptions): Promise<void>;
