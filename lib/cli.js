#!/usr/bin/env node
/**
 * `oiwb` 命令：系统在 DeepSeek Harness 之外的入口。
 *
 * @module @muyangplus/oi-workbench/cli
 */
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { AGENT_IDS, EnvironmentError, EnvironmentManager, agentLabel, packageVersion } from './api/environments.js';
import { findPython } from './api/service.js';
const HELP = `用法：
  oiwb panel      [--root <目录>] [--port <端口>] [--no-open]   打开管理面板
  oiwb mcp        [--root <目录>]                              运行 MCP 服务，由 agent 启动
  oiwb install    --agent <名称[,名称]|all> [选项]             接入 agent：安装技能并登记 MCP 服务
  oiwb uninstall  --agent <名称[,名称]|all> [选项]             断开 agent
  oiwb update     [--project <目录>]                           把已接入的环境更新到当前版本
  oiwb list       [--project <目录>]                           查看接入状态

agent 名称：
${AGENT_IDS.map((id) => `  ${id.padEnd(10)}${agentLabel(id)}`).join('\n')}

接入选项：
  --project <目录>  只对该项目生效；缺省对当前用户的所有项目生效
  --skill-only      只安装技能，不登记 MCP 服务
  --link            指向当前安装位置而不是复制，适合从仓库检出目录开发
  --force           覆盖来源不明的同名内容
  --dry-run         只显示将要执行的操作

环境变量：
  OIWB_ROOT    工作台根目录，等同 --root
  OIWB_PYTHON  Python 解释器
  OIWB_HOME    系统数据目录，默认 ~/.oi-workbench；已有 ~/.dsh-oi-workbench 时沿用它

DeepSeek Harness 请使用：dsh plugin --profile web add @muyangplus/oi-workbench`;
/** 用户输入有误；只打印消息，不打印调用栈。 */
class UsageError extends Error {
}
function parseAgents(values) {
    const ids = (values ?? []).flatMap((value) => value.split(',')).map((id) => id.trim().toLowerCase()).filter((id) => id !== '');
    if (ids.length === 0)
        throw new UsageError('缺少 --agent，可用 oiwb --help 查看名称');
    if (ids.includes('all'))
        return AGENT_IDS;
    const unknown = ids.find((id) => !AGENT_IDS.includes(id));
    if (unknown !== undefined)
        throw new UsageError(`未知的 agent：${unknown}，可选 ${AGENT_IDS.join(' / ')} / all`);
    return [...new Set(ids)];
}
function describe(part) {
    const version = part.version === undefined ? '' : ` v${part.version}`;
    switch (part.state) {
        case 'absent': return '未安装';
        case 'current': return `已安装${version}`;
        case 'outdated': return `可更新${version}`;
        case 'foreign': return '存在同名内容，来源不明';
        case 'unreadable': return '配置文件无法解析';
    }
}
async function main(argv) {
    let parsed;
    try {
        parsed = parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                agent: { type: 'string', short: 'a', multiple: true },
                project: { type: 'string', short: 'p' },
                root: { type: 'string' },
                port: { type: 'string' },
                'no-open': { type: 'boolean' },
                'skill-only': { type: 'boolean' },
                link: { type: 'boolean' },
                force: { type: 'boolean' },
                'dry-run': { type: 'boolean' },
                help: { type: 'boolean', short: 'h' },
                version: { type: 'boolean', short: 'v' },
            },
        });
    }
    catch (error) {
        throw new UsageError(error.message);
    }
    const { values, positionals } = parsed;
    if (values.version)
        return console.log(packageVersion());
    if (values.help || positionals.length === 0)
        return console.log(HELP);
    if (positionals.length > 1)
        throw new UsageError(`多余的参数：${positionals.slice(1).join(' ')}`);
    for (const dir of [values.project, values.root ?? process.env.OIWB_ROOT]) {
        if (dir && !existsSync(dir))
            throw new UsageError(`目录不存在：${dir}`);
    }
    const root = values.root ?? (process.env.OIWB_ROOT || undefined);
    const scope = values.project === undefined ? 'user' : 'project';
    const manager = new EnvironmentManager({ projectDir: values.project ?? process.cwd() });
    const prefix = values['dry-run'] ? '[dry-run] ' : '';
    const print = (lines) => { for (const line of lines)
        console.log(`${prefix}${line}`); };
    switch (positionals[0]) {
        case 'install': {
            print(manager.install(parseAgents(values.agent), scope, {
                skillOnly: values['skill-only'] === true,
                force: values.force === true,
                link: values.link === true,
                dryRun: values['dry-run'] === true,
            }));
            if (!values['dry-run'])
                console.log('完成。重新打开 agent 会话后，直接描述出题需求即可。');
            return;
        }
        case 'uninstall': return print(manager.uninstall(parseAgents(values.agent), scope, { dryRun: values['dry-run'] === true }));
        case 'update': {
            const lines = manager.update(scope);
            return print(lines.length === 0 ? [`没有需要更新的内容（当前版本 v${packageVersion()}）`] : lines);
        }
        case 'list': {
            for (const id of AGENT_IDS) {
                const { label, skill, mcp, native } = manager.entry(id, scope);
                console.log(`${label}${native === undefined ? '' : `（已通过插件或扩展安装 v${native}）`}`);
                console.log(`  技能  ${describe(skill)}  ${skill.path}`);
                console.log(`  MCP   ${describe(mcp)}  ${mcp.path}`);
            }
            return;
        }
        case 'mcp': {
            const { runMcpServer } = await import('./mcp.js');
            return runMcpServer({ python: findPython(), ...(root === undefined ? {} : { root }) });
        }
        case 'panel': {
            const port = Number(values.port ?? 0);
            if (!Number.isInteger(port) || port < 0 || port > 65_535)
                throw new UsageError(`端口无效：${values.port}`);
            const { openBrowser, startPanel } = await import('./server.js');
            const panel = await startPanel({ root: root ?? process.cwd(), python: findPython(), port }).catch((error) => {
                throw error.code === 'EADDRINUSE' ? new UsageError(`端口 ${port} 已被占用`) : error;
            });
            console.log(`管理面板：${panel.url}\n按 Ctrl+C 停止。`);
            if (!values['no-open'])
                openBrowser(panel.url);
            return;
        }
        default: throw new UsageError(`未知的命令：${positionals[0]}，可用 oiwb --help 查看用法`);
    }
}
main(process.argv.slice(2)).catch((error) => {
    const expected = error instanceof UsageError || error instanceof EnvironmentError;
    console.error(expected ? `[ERROR] ${error.message}` : error);
    process.exitCode = expected ? 2 : 1;
});
//# sourceMappingURL=cli.js.map