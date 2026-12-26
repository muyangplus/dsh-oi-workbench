/**
 * MCP 服务（stdio）：把系统主体的操作提供给 agent。
 *
 * 工具与管理面板共用 {@link WorkbenchService}，因此题目、比赛与 OJ 档案是同一份数据，
 * 路径限制也相同。出题流程与规范由 `algohone` 技能提供，这里只提供操作。
 *
 * @module @muyangplus/algohone/mcp
 */
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_LABELS, PLUGIN_NAME } from './api/contract.js';
import { defaultHomeDir, packageVersion } from './api/environments.js';
import { clientLabel } from './api/inbox.js';
import { progressLine } from './api/progress.js';
import { PROPOSAL_FORMATS, ProposalError, proposalText } from './api/proposals.js';
import { BadRequestError, presetSummary, similarText, topicLines, WorkbenchService } from './api/service.js';
import { Updater, updateSummary } from './api/update.js';
import { McpServer, StdioServerTransport, z } from './vendor/mcp-sdk.js';
/** 每个输出流返回给 agent 的上限；结论都在输出末尾。 */
const OUTPUT_LIMIT = 6_000;
/** MCP Apps 扩展：支持它的客户端在对话中显示交互卡片，其余客户端照常使用文本结果。 */
const UI_EXTENSION = 'io.modelcontextprotocol/ui';
const CARD_URI = 'ui://algohone/card.html';
const CARD_MIME = 'text/html;profile=mcp-app';
/** 写在工具上的卡片声明。不认识的客户端会忽略它，因此不必先判断客户端的能力。 */
const CARD = { ui: { resourceUri: CARD_URI } };
const INSTRUCTIONS = '算砚 AlgoHone，算法竞赛出题工作台：列出题目、检查、本地评测、验题、打包 Hydro/HOJ 等 OJ 的题目包、管理比赛计划。'
    + '出题流程、题面与数据规范见 algohone 技能。目录参数可用相对工作台根目录的路径。'
    + '用户说“开始接收算砚的指令”时，调用 algohone_inbox 等待用户在算砚面板中发送的指令，然后执行。';
/** 等待指令时一次最多等多久，毫秒。客户端对工具调用有自己的时限，超过就会报错，所以只对确认过的客户端放长。 */
const INBOX_WAIT_MS = { Codex: 10 * 60_000, 'Copilot CLI': 10 * 60_000, OpenCode: 10 * 60_000 };
const INBOX_WAIT_DEFAULT_MS = 45_000;
/** 每次调用都消耗用量，一直没有新指令时不再请 agent 继续等。 */
const INBOX_IDLE_MS = 60 * 60_000;
const CLI = fileURLToPath(new URL('./cli.js', import.meta.url));
/** Claude Code 的 Bash 工具在 Windows 上也是 POSIX shell。 */
function shellQuote(text) {
    return /^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`;
}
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
    return `<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title>算砚 AlgoHone</title></head><body><script>${script.replace(/<\/(?=script)/gi, '<\\/')}</script></body></html>`;
}
/** 启动 MCP 服务，直到客户端断开。 */
export async function runMcpServer(options) {
    const server = new McpServer({ name: 'algohone', version: packageVersion() }, {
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
            throw new BadRequestError(`无法确定工作台根目录（当前目录是 ${root}），请在项目目录中启动 agent，或给 MCP 服务设置环境变量 AHO_ROOT`);
        }
        return root;
    };
    const service = async () => new WorkbenchService({ rootDir: await resolveRoot(), python: options.python, host: 'standalone' });
    const guard = async (run) => {
        try {
            return await run();
        }
        catch (error) {
            if (!(error instanceof BadRequestError || error instanceof ProposalError))
                console.error('[algohone]', error);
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
    server.registerTool('algohone_status', {
        description: '查看工作台：根目录、系统版本、题目及其出题进度条、比赛计划、OJ 连接档案。写新题前先看 preset 的计分与读写方式，读取 requirements 与 statementTemplate；写题解前读取 editorialTemplate；返回 codeTemplate 时，写解法前读取它，以它为骨架。出题每完成一个阶段后调用，向用户展示进度。返回 update 时把它转告用户。',
        _meta: CARD,
        annotations: { readOnlyHint: true },
    }, () => guard(async () => {
        const workbench = await service();
        const state = await workbench.state();
        return json({
            root: state.root,
            version: state.version,
            problems: state.problems.map((problem) => ({ dir: problem.name, ...problem.badges, progress: progressLine(problem) })),
            contests: state.contests,
            oj: state.oj,
            ...presetSummary(await workbench.preset()),
            ...(state.update.available || state.update.restart ? { update: `${updateSummary(state.update)}。更新日志：npx ${PLUGIN_NAME} update --check` } : {}),
        });
    }));
    server.registerTool('algohone_preset', {
        description: '查看模板预设：计分与读写的默认值、各模板文件的位置、出题要求全文、难度等级，以及可以使用的知识点与难度。锁定知识点之前调用。为某场比赛出题时传入该比赛的 preset；不传则为正在使用的预设。只决定新内容，已有题目不按它改写。',
        inputSchema: { preset: z.string().min(1).optional().describe('预设 id，例如 noi、xcpc、ioi') },
        annotations: { readOnlyHint: true },
    }, ({ preset: id }) => guard(async () => {
        const workbench = await service();
        const [detail, { presets }] = await Promise.all([workbench.preset(id), workbench.state()]);
        return json({
            ...presetSummary(detail),
            requirementsText: detail.texts.requirements.text,
            topics: topicLines(detail.topics),
            others: presets.list.filter((preset) => preset.id !== detail.id).map((preset) => ({ id: preset.id, name: preset.name })),
        });
    }));
    server.registerTool('algohone_check', {
        description: '检查题目：题面、标程、数据、样例与 spec.json 是否齐全一致，验题、数据校验与对拍的结果是否过期。输出中的 [warn] 不影响打包，应转告用户。',
        _meta: CARD,
        inputSchema: { dir },
        annotations: { readOnlyHint: true },
    }, (input) => actOnProblem({ kind: 'check', dir: input.dir }));
    server.registerTool('algohone_judge', {
        description: '用本地评测逐点运行一份源码，返回每个测试点结果与总分。会编译并执行该源码。',
        _meta: CARD,
        inputSchema: {
            dir,
            source: z.string().min(1).optional().describe('源码路径，相对题目目录，可以是 C++、C、Java、Python 或 Kotlin；不填时评测标程'),
            timeLimitMs: z.number().int().min(1).max(600_000).optional().describe('每个测试点的时限，毫秒；不填时用 spec.json 中的 time'),
        },
    }, (input) => actOnProblem({ kind: 'judge', dir: input.dir, ...(input.source === undefined ? {} : { source: input.source }), ...(input.timeLimitMs === undefined ? {} : { timeLimitMs: input.timeLimitMs }) }));
    server.registerTool('algohone_verify', {
        description: '一键验题：运行标程、暴力与全部错解，列出每份解法在哪些测试点上没有通过，核对预期结果与得分上限，并检查标程用时是否超过时限的三分之一。得分过高的错解会自动对拍，反例保存到 stress/。会编译并执行题目目录中的源码，可能需要几分钟。有解法不符合预期时返回错误。',
        inputSchema: { dir },
    }, (input) => act({ kind: 'verify', dir: input.dir }));
    server.registerTool('algohone_validate', {
        description: '用题目自带的 validator.cpp 检查 data/ 与 sample/ 中每个输入的格式和范围，并列出没有取到上下界的变量。没有校验程序时只提示。会编译并执行校验程序。',
        inputSchema: { dir },
    }, (input) => act({ kind: 'validate', dir: input.dir }));
    server.registerTool('algohone_stress', {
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
    server.registerTool('algohone_generate', {
        description: '一键重造数据：运行 generator/ 中的生成器重新生成 data/ 的全部输入，校验后用标程生成答案。有变化的旧文件备份到题目目录的 data-backup/，任何一步失败都不改动 data/。没有生成器的旧题会说明怎样补写。会编译并执行题目目录中的源码。',
        inputSchema: {
            dir,
            answersOnly: z.boolean().default(false).describe('为 true 时保留现有输入，只用标程重算答案，适合只改了标程的情况'),
        },
    }, (input) => act({ kind: 'generate', dir: input.dir, answersOnly: input.answersOnly }));
    server.registerTool('algohone_similar', {
        description: '原题查重：检查题目目录中的 similar.txt（抽象后的题意）是否带出未公开的题面，并列出查重网站。只在本机检查，不联网、不提交。通过后把全文展示给用户，每次都要得到用户确认，才能把这段文字提交或搜索；不得提交题面。',
        inputSchema: { dir },
        annotations: { readOnlyHint: true },
    }, (input) => guard(async () => {
        const outcome = await (await service()).act({ kind: 'similar', dir: input.dir });
        if (outcome.similar === undefined)
            return outcomeResult(outcome);
        return { content: [{ type: 'text', text: `${similarText(outcome.similar)}\n\n${outcome.message}` }], ...(outcome.ok ? {} : { isError: true }) };
    }));
    server.registerTool('algohone_review', {
        description: '题目审查，可选步骤，只在用户要求审查、打磨题面、评估难度或分析错解时调用。先只传 dir 与 items 取得审查要求、题目现状与报告格式，按要求审查后再传 dir 与 report 保存结果；只传 dir 时查看上次的结果。只提建议，不改动题目，修改前要得到用户同意。',
        inputSchema: {
            dir,
            items: z.array(z.enum(['statement', 'difficulty', 'mistakes', 'idea', 'scores', 'limits', 'blind'])).min(1).optional()
                .describe('审查哪几项：statement 题面打磨、difficulty 难度评估、mistakes 可能的错解、idea 选题判断、scores 部分分、limits 时限与数据范围、blind 盲审。用户没有说明时用前三项。blind 会把题面导出到临时目录，交给独立的审题者，不能由看过标程或难度的会话自己审'),
            report: z.record(z.string(), z.unknown()).optional().describe('审查报告，以审查项为键，格式见审查要求。只写这次审查的项'),
        },
    }, (input) => guard(async () => {
        const { ok, message, command } = await (await service()).act({
            kind: 'review', dir: input.dir, ...(input.items === undefined ? {} : { items: input.items }), ...(input.report === undefined ? {} : { report: input.report }),
        });
        // 审查要求比其他输出长，不能截断。
        const parts = [command?.stdout ?? '', command?.stderr ?? '', message].map((part) => part.trim()).filter((part) => part !== '');
        return { content: [{ type: 'text', text: parts.join('\n\n') }], ...(ok ? {} : { isError: true }) };
    }));
    server.registerTool('algohone_doctor', {
        description: '环境体检：实际运行 Python、g++、静态编译、testlib 与 XeLaTeX，列出不能用的项和修复方法。编译失败或首次使用时调用。不会安装任何东西。',
        annotations: { readOnlyHint: true },
    }, () => act({ kind: 'doctor' }));
    server.registerTool('algohone_build', {
        description: '打包题目，zip 生成在题目目录旁。只在本地生成文件，不会发布到 OJ。输出中的 [note] 是导入后需要手动处理的事项，应转告用户。',
        _meta: CARD,
        inputSchema: {
            dir,
            target: z.enum(['both', ...Object.keys(PACKAGE_LABELS)]).default('both').describe('目标 OJ；both 为 Hydro 与 HOJ'),
        },
    }, (input) => actOnProblem({ kind: 'build', dir: input.dir, target: input.target }));
    server.registerTool('algohone_import', {
        description: '把 Hydro、HOJ 或 Polygon 的题目包（zip）转成题目目录，放在工作台根目录下。包里有多道题时逐题转换；同名目录已存在时不覆盖。不运行包里的程序。输出中的 [note] 是需要核对或补充的事项，应转告用户。',
        inputSchema: { file: z.string().min(1).describe('题目包的路径，相对工作台根目录或绝对路径') },
    }, (input) => act({ kind: 'import', file: input.file }));
    server.registerTool('algohone_contest_pick', {
        description: '按条件从已有题目中随机选题组卷，可分多组设置题数、难度与知识点。只选题面、标程与数据齐全的题，同一场内不重复。不保存，选好后给用户看，再用 algohone_contest_save 保存。题目不够时返回错误并说明缺什么，不要自行放宽条件。',
        inputSchema: {
            groups: z.array(z.object({
                count: z.number().int().min(1).max(100).describe('题数'),
                min: z.number().min(0).max(10).optional().describe('最低难度，含'),
                max: z.number().min(0).max(10).optional().describe('最高难度，含'),
                level: z.string().min(1).optional().describe('难度等级名称，例如 提高级；代替 min 与 max'),
                tags: z.array(z.string().min(1)).optional().describe('知识点，具有其中任意一个即可；名称与别名都可以'),
            })).min(1).max(20).describe('按出场顺序排列的各组条件，组内按难度从低到高'),
            repeat: z.boolean().default(false).describe('是否允许选用其他比赛计划中已有的题；允许时仍优先选没用过的'),
            id: contestId.optional().describe('正在修改的比赛计划 id，它自己的题目不算用过'),
        },
        annotations: { readOnlyHint: true },
    }, (input) => act({ kind: 'contest-pick', groups: input.groups, repeat: input.repeat, ...(input.id === undefined ? {} : { id: input.id }) }));
    server.registerTool('algohone_contest_save', {
        description: '新建比赛计划，或按 id 覆盖已有计划。没有给出的可选项保持不变，空字符串表示清除。',
        inputSchema: {
            id: contestId,
            title: z.string().min(1).describe('比赛名称'),
            problems: z.array(z.string().min(1)).describe('按出场顺序排列的题目目录'),
            preset: z.string().optional().describe('模板预设 id；清除后跟随正在使用的预设'),
            subtitle: z.string().optional().describe('试卷副标题'),
            level: z.string().optional().describe('试卷上的级别'),
            time: z.string().optional().describe('试卷上的考试时间，例如 2026 年 8 月 22 日 13:00~16:00'),
        },
    }, (input) => act({ kind: 'contest-save', contest: input }));
    server.registerTool('algohone_contest_build', {
        description: '按比赛计划生成整场交付物（样例包、整卷 PDF、合并的题解、Lemon 数据、各题 Hydro/HOJ 包），输出到 dist/ 下。',
        inputSchema: { id: contestId },
    }, (input) => act({ kind: 'contest-build', id: input.id }));
    server.registerTool('algohone_contest_solutions', {
        description: '按比赛顺序把各题的 solution/solution.md 合并成一份 Markdown，装有 XeLaTeX 时同时生成 PDF，输出到 dist/ 下。缺题解的题会列出，应转告用户。',
        inputSchema: { id: contestId },
    }, (input) => act({ kind: 'contest-solutions', id: input.id }));
    server.registerTool('algohone_oj_test', {
        description: '测试 OJ 连接档案的地址是否可达，不发送凭据。',
        inputSchema: { id: z.string().min(1).describe('连接档案 id，见 algohone_status') },
        annotations: { readOnlyHint: true, openWorldHint: true },
    }, (input) => act({ kind: 'oj-test', id: input.id }));
    server.registerTool('algohone_propose', {
        description: '提交修改建议。只保存建议，不改动任何文件，用户在算砚面板中逐条确认后才写入。用户要求判断或整理某类内容、并在面板中确认时使用；有一条不正确时全部不保存，修正后重新提交。'
            + `kind 与 items 的写法：\n${Object.entries(PROPOSAL_FORMATS).map(([kind, format]) => `${kind}：${format}`).join('\n')}`,
        inputSchema: {
            kind: z.enum(Object.keys(PROPOSAL_FORMATS)).describe('建议的类型'),
            items: z.array(z.record(z.string(), z.unknown())).min(1).describe('全部建议，写法见工具说明'),
            note: z.string().optional().describe('对这批建议的说明，例如没有处理哪些、为什么'),
        },
    }, (input) => guard(async () => {
        const result = await (await service()).proposals.add({ ...input, agent: clientLabel(server.server.getClientVersion()?.name) });
        return { content: [{ type: 'text', text: proposalText(result) }] };
    }));
    // 收到上一条指令、或第一次开始等待的时间。
    let idleSince;
    server.registerTool('algohone_inbox', {
        description: '接收用户在算砚面板中发送的指令。用户说“开始接收算砚的指令”，或处理完上一条指令后调用。没有指令时会等待一段时间，等待时不消耗用量。收到后按指令执行，完成后调用 algohone_inbox_done。',
        inputSchema: { wait: z.boolean().default(true).describe('没有指令时是否等待；用户只要取一次时填 false') },
    }, ({ wait }, { signal, sendNotification, _meta }) => guard(async () => {
        const { inbox, rootDir, homeDir } = await service();
        const agent = clientLabel(server.server.getClientVersion()?.name);
        const reply = (text) => ({ content: [{ type: 'text', text }] });
        const received = (text) => {
            idleSince = undefined;
            return reply(wait ? `${text}\n\n报告结果后，再次调用 algohone_inbox 等待下一条指令，直到用户让你停止。` : text);
        };
        const ready = inbox.take(agent);
        if (ready !== undefined)
            return received(ready.text);
        if (!wait)
            return reply('现在没有等待处理的指令。');
        if (agent === 'Claude Code') {
            // Claude Code 的后台命令结束时会自动唤醒对话，等待期间用户可以照常使用这个对话。
            // 后台命令不继承 MCP 配置中的环境变量，数据目录不同就收不到面板的指令。
            const home = homeDir === resolve(defaultHomeDir()) ? '' : `AHO_HOME=${shellQuote(homeDir)} `;
            const command = home + [process.execPath, CLI, 'inbox', 'wait', '--agent', 'Claude Code', '--root', rootDir].map(shellQuote).join(' ');
            return reply(`现在没有指令。请用 Bash 工具在后台运行下面的命令（run_in_background 为 true，timeout 填允许的最大值），运行后告诉用户已经开始接收，然后结束这一轮，不要轮询。收到指令时命令会结束，输出就是指令。\n\n${command}\n\n命令因为到时间而结束时，再运行一次；连续两次都没有收到指令，就停止接收并告诉用户。`);
        }
        idleSince ??= Date.now();
        let progress = 0;
        const token = _meta?.progressToken;
        const found = await inbox.wait(agent, {
            timeoutMs: INBOX_WAIT_MS[agent] ?? INBOX_WAIT_DEFAULT_MS,
            signal,
            // 有的客户端收到进度通知才不判超时。
            ...(token === undefined ? {} : { onBeat: () => { void sendNotification({ method: 'notifications/progress', params: { progressToken: token, progress: ++progress, message: '等待算砚面板的指令' } }).catch(() => undefined); } }),
        });
        if (found !== undefined)
            return received(found.text);
        if (Date.now() - idleSince < INBOX_IDLE_MS)
            return reply('还没有新指令。用户没有让你停止时，再次调用 algohone_inbox 继续等待，不需要说明。');
        idleSince = undefined;
        return reply('已经一小时没有新指令。停止等待，并告诉用户：需要时再说一次“开始接收算砚的指令”。');
    }));
    server.registerTool('algohone_inbox_done', {
        description: '报告一条算砚面板指令的结果，面板会显示它。处理完、或者确定无法完成时调用。',
        inputSchema: {
            id: z.string().min(1).describe('指令的编号'),
            ok: z.boolean().describe('是否完成'),
            summary: z.string().describe('结果，一两句话；没有完成时写明原因'),
        },
    }, ({ id, ok, summary }) => guard(async () => {
        if (!(await service()).inbox.finish(id, ok, summary))
            throw new BadRequestError('没有这条指令，可能已在面板中移除');
        return { content: [{ type: 'text', text: '已记录' }] };
    }));
    server.registerResource('出题工作台卡片', CARD_URI, {
        description: '在对话中显示题目进度与评测结果，并提供检查、评测与打包按钮',
        mimeType: CARD_MIME,
    }, async () => ({ contents: [{ uri: CARD_URI, mimeType: CARD_MIME, text: await cardHtml(), _meta: { ui: { prefersBorder: true } } }] }));
    new Updater().start();
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
//# sourceMappingURL=mcp.js.map