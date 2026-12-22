/**
 * MCP 服务（stdio）：把系统主体的操作提供给 agent。
 *
 * 工具与管理面板共用 {@link WorkbenchService}，因此题目、比赛与 OJ 档案是同一份数据，
 * 路径限制也相同。出题流程与规范由 `oi-workbench` 技能提供，这里只提供操作。
 *
 * @module @muyangplus/oi-workbench/mcp
 */
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_LABELS, PLUGIN_NAME } from './api/contract.js';
import { packageVersion } from './api/environments.js';
import { progressLine } from './api/progress.js';
import { BadRequestError, WorkbenchService } from './api/service.js';
import { Updater, updateSummary } from './api/update.js';
import { McpServer, StdioServerTransport, z } from './vendor/mcp-sdk.js';
/** 每个输出流返回给 agent 的上限；结论都在输出末尾。 */
const OUTPUT_LIMIT = 6_000;
const INSTRUCTIONS = 'OI 出题工作台：列出题目、检查、本地评测、打包 Hydro/HOJ 等 OJ 的题目包、管理比赛计划。'
    + '出题流程、题面与数据规范见 oi-workbench 技能。目录参数可用相对工作台根目录的路径。';
function tail(text) {
    const trimmed = text.trim();
    return trimmed.length <= OUTPUT_LIMIT ? trimmed : `…（已省略前 ${trimmed.length - OUTPUT_LIMIT} 字符）\n${trimmed.slice(-OUTPUT_LIMIT)}`;
}
function json(value) {
    return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}
function outcomeResult({ ok, message, command }) {
    const parts = [message, tail(command?.stdout ?? ''), tail(command?.stderr ?? '')].filter((part) => part !== '');
    return { content: [{ type: 'text', text: parts.join('\n\n') }], ...(ok ? {} : { isError: true }) };
}
/** 启动 MCP 服务，直到客户端断开。 */
export async function runMcpServer(options) {
    const server = new McpServer({ name: 'oi-workbench', version: packageVersion() }, { instructions: INSTRUCTIONS });
    /** 客户端可能从任意目录启动服务，因此优先采用它声明的项目目录。 */
    const resolveRoot = async () => {
        if (options.root !== undefined)
            return resolve(options.root);
        if (server.server.getClientCapabilities()?.roots !== undefined) {
            const roots = await server.server.listRoots(undefined, { timeout: 5_000 }).then((result) => result.roots, () => []);
            const local = roots.find((root) => root.uri.startsWith('file://'));
            if (local !== undefined)
                return fileURLToPath(local.uri);
        }
        const root = resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
        if (root === homedir() || root === dirname(root)) {
            throw new BadRequestError(`无法确定工作台根目录（当前目录是 ${root}），请在项目目录中启动 agent，或给 MCP 服务设置环境变量 OIWB_ROOT`);
        }
        return root;
    };
    const service = async () => new WorkbenchService({ rootDir: await resolveRoot(), python: options.python, host: 'standalone' });
    const guard = async (run) => {
        try {
            return await run();
        }
        catch (error) {
            if (!(error instanceof BadRequestError))
                console.error('[oi-workbench]', error);
            return { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true };
        }
    };
    const act = (action) => guard(async () => outcomeResult(await (await service()).act(action)));
    const dir = z.string().min(1).describe('题目目录（含 spec.json），相对工作台根目录或绝对路径');
    const contestId = z.string().min(1).describe('比赛计划 id');
    server.registerTool('oiwb_status', {
        description: '查看工作台：根目录、系统版本、题目及其出题进度条、比赛计划、OJ 连接档案。出题每完成一个阶段后调用，向用户展示进度。返回 update 时把它转告用户。',
        annotations: { readOnlyHint: true },
    }, () => guard(async () => {
        const state = await (await service()).state();
        return json({
            root: state.root,
            version: state.version,
            problems: state.problems.map((problem) => ({ dir: problem.name, ...problem.badges, progress: progressLine(problem) })),
            contests: state.contests,
            oj: state.oj,
            ...(state.update.available || state.update.restart ? { update: `${updateSummary(state.update)}。更新日志：npx ${PLUGIN_NAME} update --check` } : {}),
        });
    }));
    server.registerTool('oiwb_check', {
        description: '检查题目完整性：题面、标程、数据、样例与 spec.json 是否齐全一致。',
        inputSchema: { dir },
        annotations: { readOnlyHint: true },
    }, (input) => act({ kind: 'check', dir: input.dir }));
    server.registerTool('oiwb_judge', {
        description: '用本地评测逐点运行一份源码，返回每个测试点结果与总分。会编译并执行该源码。',
        inputSchema: {
            dir,
            source: z.string().min(1).default('std/std.cpp').describe('源码路径，相对题目目录'),
            timeLimitMs: z.number().int().min(1).max(600_000).default(1_000).describe('每个测试点的时限，毫秒'),
        },
    }, (input) => act({ kind: 'judge', dir: input.dir, source: input.source, timeLimitMs: input.timeLimitMs }));
    server.registerTool('oiwb_build', {
        description: '打包题目，zip 生成在题目目录旁。只在本地生成文件，不会发布到 OJ。输出中的 [note] 是导入后需要手动处理的事项，应转告用户。',
        inputSchema: {
            dir,
            target: z.enum(['both', ...Object.keys(PACKAGE_LABELS)]).default('both').describe('目标 OJ；both 为 Hydro 与 HOJ'),
        },
    }, (input) => act({ kind: 'build', dir: input.dir, target: input.target }));
    server.registerTool('oiwb_contest_save', {
        description: '新建比赛计划，或按 id 覆盖已有计划。',
        inputSchema: {
            id: contestId,
            title: z.string().min(1).describe('比赛名称'),
            problems: z.array(z.string().min(1)).describe('按出场顺序排列的题目目录'),
        },
    }, (input) => act({ kind: 'contest-save', contest: input }));
    server.registerTool('oiwb_contest_build', {
        description: '按比赛计划生成整场交付物（样例包、整卷 PDF、Lemon 数据、各题 Hydro/HOJ 包），输出到 dist/ 下。',
        inputSchema: { id: contestId },
    }, (input) => act({ kind: 'contest-build', id: input.id }));
    server.registerTool('oiwb_oj_test', {
        description: '测试 OJ 连接档案的地址是否可达，不发送凭据。',
        inputSchema: { id: z.string().min(1).describe('连接档案 id，见 oiwb_status') },
        annotations: { readOnlyHint: true, openWorldHint: true },
    }, (input) => act({ kind: 'oj-test', id: input.id }));
    new Updater().start();
    await server.connect(new StdioServerTransport());
}
//# sourceMappingURL=mcp.js.map