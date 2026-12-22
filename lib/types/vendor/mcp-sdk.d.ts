/**
 * MCP SDK 的唯一入口。
 *
 * tsdown 把本文件连同 SDK 及其依赖打成自包含的 `lib/vendor/mcp-sdk.js`，因此插件从
 * git 检出或 npm 包直接运行时都不需要安装运行时依赖。其余模块只从这里取 SDK。
 */
export { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
export { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
export { z } from 'zod';
