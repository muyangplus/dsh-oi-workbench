/**
 * MCP 服务（stdio）：把系统主体的操作提供给 agent。
 *
 * 工具与管理面板共用 {@link WorkbenchService}，因此题目、比赛与 OJ 档案是同一份数据，
 * 路径限制也相同。出题流程与规范由 `oi-workbench` 技能提供，这里只提供操作。
 *
 * @module @muyangplus/oi-workbench/mcp
 */
import { readFile } from 'node:fs/promises';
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
/** MCP Apps 扩展：支持它的客户端在对话中显示交互卡片，其余客户端照常使用文本结果。 */
const UI_EXTENSION = 'io.modelcontextprotocol/ui';
const CARD_URI = 'ui://oi-workbench/card.html';
const CARD_MIME = 'text/html;profile=mcp-app';
/** 写在工具上的卡片声明。不认识的客户端会忽略它，因此不必先判断客户端的能力。 */
const CARD = { ui: { resourceUri: CARD_URI } };
const INSTRUCTIONS = 'OI 出题工作台：列出题目、检查、本地评测、验题、打包 Hydro/HOJ 等 OJ 的题目包、管理比赛计划。'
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
/** 卡片页面。脚本直接写在页面里，沙盒中不需要也不能访问网络。 */
async function cardHtml() {
    const script = await readFile(new URL('./card.js', import.meta.url), 'utf8');
    return `<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title>OI 出题工作台</title></head><body><script>${script.replace(/<\/(?=script)/gi, '<\\/')}</script></body></html>`;
}
/** 启动 MCP 服务，直到客户端断开。 */
export async function runMcpServer(options) {
    const server = new McpServer({ name: 'oi-workbench', version: packageVersion() }, {
        instructions: INSTRUCTIONS,
        capabilities: { extensions: { [UI_EXTENSION]: { mimeTypes: [CARD_MIME] } } },
    });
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
    /** 对一道题的操作：附上操作后的进度，只给卡片使用，不进入文本结果。 */
    const actOnProblem = (action) => guard(async () => {
        const workbench = await service();
        const result = outcomeResult(await workbench.act(action));
        const path = resolve(await resolveRoot(), action.dir);
        const problem = (await workbench.problems()).find((entry) => entry.path === path);
        return problem === undefined ? result : { ...result, _meta: { progress: progressLine(problem) } };
    });
    const dir = z.string().min(1).describe('题目目录（含 spec.json），相对工作台根目录或绝对路径');
    const contestId = z.string().min(1).describe('比赛计划 id');
    server.registerTool('oiwb_status', {
        description: '查看工作台：根目录、系统版本、题目及其出题进度条、比赛计划、OJ 连接档案。出题每完成一个阶段后调用，向用户展示进度。返回 update 时把它转告用户。',
        _meta: CARD,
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
        _meta: CARD,
        inputSchema: { dir },
        annotations: { readOnlyHint: true },
    }, (input) => actOnProblem({ kind: 'check', dir: input.dir }));
    server.registerTool('oiwb_judge', {
        description: '用本地评测逐点运行一份源码，返回每个测试点结果与总分。会编译并执行该源码。',
        _meta: CARD,
        inputSchema: {
            dir,
            source: z.string().min(1).default('std/std.cpp').describe('源码路径，相对题目目录'),
            timeLimitMs: z.number().int().min(1).max(600_000).optional().describe('每个测试点的时限，毫秒；不填时用 spec.json 中的 time'),
        },
    }, (input) => actOnProblem({ kind: 'judge', dir: input.dir, source: input.source, ...(input.timeLimitMs === undefined ? {} : { timeLimitMs: input.timeLimitMs }) }));
    server.registerTool('oiwb_verify', {
        description: '一键验题：运行标程、暴力与全部错解，列出每份解法在哪些测试点上没有通过，核对预期结果，并检查标程用时是否超过时限的三分之一。会编译并执行题目目录中的源码，可能需要几分钟。有解法不符合预期时返回错误。',
        inputSchema: { dir },
    }, (input) => act({ kind: 'verify', dir: input.dir }));
    server.registerTool('oiwb_validate', {
        description: '用题目自带的 validator.cpp 检查 data/ 与 sample/ 中每个输入的格式和范围，并列出没有取到上下界的变量。没有校验程序时只提示。会编译并执行校验程序。',
        inputSchema: { dir },
    }, (input) => act({ kind: 'validate', dir: input.dir }));
    server.registerTool('oiwb_stress', {
        description: '自动对拍：用 generator/gen_small.py 随机生成小数据，比较一份源码与暴力，把反例保存到题目目录的 stress/。换成错解时用来寻找能击杀它的数据。最多运行约 2 分钟。',
        inputSchema: {
            dir,
            source: z.string().min(1).optional().describe('被测源码，相对题目目录；不填时为标程'),
            rounds: z.number().int().min(1).max(1_000_000).optional().describe('轮数，默认 10000'),
        },
    }, (input) => act({
        kind: 'stress', dir: input.dir,
        ...(input.source === undefined ? {} : { source: input.source }), ...(input.rounds === undefined ? {} : { rounds: input.rounds }),
    }));
    server.registerTool('oiwb_build', {
        description: '打包题目，zip 生成在题目目录旁。只在本地生成文件，不会发布到 OJ。输出中的 [note] 是导入后需要手动处理的事项，应转告用户。',
        _meta: CARD,
        inputSchema: {
            dir,
            target: z.enum(['both', ...Object.keys(PACKAGE_LABELS)]).default('both').describe('目标 OJ；both 为 Hydro 与 HOJ'),
        },
    }, (input) => actOnProblem({ kind: 'build', dir: input.dir, target: input.target }));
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
    server.registerResource('出题工作台卡片', CARD_URI, {
        description: '在对话中显示题目进度与评测结果，并提供检查、评测与打包按钮',
        mimeType: CARD_MIME,
    }, async () => ({ contents: [{ uri: CARD_URI, mimeType: CARD_MIME, text: await cardHtml(), _meta: { ui: { prefersBorder: true } } }] }));
    new Updater().start();
    await server.connect(new StdioServerTransport());
}
//# sourceMappingURL=mcp.js.map