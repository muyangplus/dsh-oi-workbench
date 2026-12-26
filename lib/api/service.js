/**
 * Workbench host service: problem discovery, Python tool execution, and local
 * OJ/contest persistence.
 *
 * The service owns every effectful operation behind the `/algohone/api`
 * routes. It never writes credentials to its own files: an OJ profile keeps only
 * the credential NAME, and the {@link CredentialStore} resolves it per use.
 *
 * @module @muyangplus/algohone/api/service
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, lstat, mkdir, readFile, readdir, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { cpus, devNull, tmpdir } from 'node:os';
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTEST_RULES, OJ_LABELS, PACKAGE_LABELS, BATCH_STEPS, CONTEST_LANGUAGES, SERIES, SHARED_PROGRAMS, STATEMENT_PARTS, TEMPLATE_LABELS, choosesIds, hasTeams, isBasicOj, isPublishedAt, mapsLanguages, placeName } from './contract.js';
import { ProcessCredentials } from './credentials.js';
import { COMMAND_TIMEOUT_MS, runCommand } from './command.js';
import { openDirectory } from './desktop.js';
import { HARNESS_ID, HARNESS_LABEL, HarnessPlugin } from './harness.js';
import { AGENT_IDS, EnvironmentError, EnvironmentManager, agentLabel, defaultHomeDir } from './environments.js';
import { publicationsOf, recordPublication, verifiedState } from './flow.js';
import { GitError, ProblemHistory } from './git.js';
import { isLegacyCredential, setting, stateFolder } from './legacy.js';
import { CreateError, problemFiles, readNewProblem, untouchedFiles, writeProblem } from './create.js';
import { contestsByProblem, describeGroup, factsText, MAX_DIFFICULTY, foldTopic, pickProblems, shortageText, topicResolver } from './pick.js';
import { planTagChange, replaceListed } from './tag-change.js';
import { BatchRunner, checkListener, isBatchJobs, readBatchSettings, saveBatchSettings } from './batch.js';
import { Inbox, TEXT_LIMIT } from './inbox.js';
import { ProposalError, ProposalStore } from './proposals.js';
import { fillContest, PresetError, PresetStore } from './presets.js';
import { isJudgingNumber, isTimeoutRule, readJudging, saveJudging } from './judging.js';
import { readGuide, readMachine, saveGuide } from './guide.js';
import { addMachine, listMachines, MachineError, removeMachine } from './machines.js';
import { compareWith, speedAdvice, speedText } from './speed.js';
import { isCodeTheme, readCodeTheme, saveCodeTheme } from './appearance.js';
import { CODE_THEMES } from './contract.js';
import { isRetestTimes, readRetest, saveRetest } from './retest.js';
import { isUpdateSource, normalizeProxy, UPDATE_SOURCES } from './update-source.js';
import { Running } from './running.js';
import { updateSummary, Updater } from './update.js';
import { listNames, packagePath, problemStages } from './progress.js';
import { replaceDifficulty, replaceStatement, replaceTags } from './spec-text.js';
import { localDate, ScoreError, ScoreStore, TABLE_SOURCE } from './scores.js';
import { listProblemFiles, readProblemFile } from './files.js';
import { LOCAL_LANGUAGES, allowsAny, keepOnline, readChoice, suggestLanguages } from './languages.js';
import { DEFAULT_RULE, assignIds, detectRule, ruleProblem } from './numbering.js';
import { PasswordVault } from './passwords.js';
import { readLogin } from './login-text.js';
import { renderStatement } from './statement.js';
/** Package root, resolved from `lib/api/service.js`. */
const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Default location of the bundled skill resources. */
const DEFAULT_SKILLS_DIR = join(PACKAGE_ROOT, 'skills', 'algohone');
/** Skill id this plugin serves. */
const SKILL_NAME = 'algohone';
/** Four compilations and one LaTeX run, each with its own limit in the script. */
const DOCTOR_TIMEOUT_MS = 6 * 60_000;
/** Judging every case, or compressing large test data. */
const HEAVY_TIMEOUT_MS = 10 * 60_000;
/** Judging every case with every solution. */
const VERIFY_TIMEOUT_MS = 30 * 60_000;
/** Time for the answer to reach the page before the panel restarts. */
const RESTART_DELAY_MS = 300;
/** What the user sees when an update has to wait for an action. */
const TASK_LABELS = {
    check: '检查题目', build: '打包', judge: '评测', verify: '验题', validate: '校验数据', stress: '对拍', generate: '重造数据',
    'speed-check': '测速', doctor: '体检', similar: '原题查重', import: '导入题目包', 'contest-build': '打包比赛', 'contest-analyze': '赛后分析',
    'git-save': '保存版本', 'git-push': '推送版本', 'git-move': '搬移版本记录', 'git-copy': '复制版本记录', 'git-relocate': '搬移题库',
};
/** Running every generator twice and the reference solution on every case. */
const GENERATE_TIMEOUT_MS = 30 * 60_000;
/**
 * The judge run, verification, stress test or data generation this process is running. They load the machine, and a judge run beside
 * them would report wrong times. It is shared by all services, because the MCP server creates one per call.
 */
let heavyRun;
/** A queue that runs its tasks one after another, in the order they were added. */
function createQueue() {
    let last = Promise.resolve();
    return (task) => {
        const result = last.then(task);
        last = result.catch(() => undefined);
        return result;
    };
}
/** Languages the reference solution can be written in; `generator/languages.py` has the same list. */
const STD_SUFFIXES = ['.cpp', '.c', '.java', '.py', '.kt'];
/** Agents judge several programs at once. They take turns instead of being refused. Shared like {@link heavyRun}. */
const judgeTurn = createQueue();
/**
 * Changes of `oj.json` and `contests.json`. Each reads the file, changes it and writes it back, so two at the same time
 * would lose one of the changes. Shared like {@link heavyRun}.
 */
const configTurn = createQueue();
/** Checking a whole library can take a night; the user can stop it at any time. */
const BATCH_TIMEOUT_MS = 7 * 24 * 60 * 60_000;
/** Building every deliverable of a contest. */
const CONTEST_BUILD_TIMEOUT_MS = 30 * 60_000;
/** Timeout of one publication: large packages take a while to upload and import. */
const PUBLISH_TIMEOUT_MS = 15 * 60_000;
/** Reading the results of a contest takes one request per contestant and problem. */
const RESULTS_TIMEOUT_MS = 30 * 60_000;
/** Names the panel may write, so it cannot replace an unrelated key such as the model API key. */
const WRITABLE_CREDENTIAL = /^(?:HYDRO|HOJ|SYNCOJ|DOMJUDGE|QDUOJ|UOJ|AHO)_[A-Z0-9_]+$/;
/** Script directory of each OJ, and the variables its scripts read the credential from. */
const BRIDGES = {
    hydro: { dir: 'hydro-bridge', password: 'HYDRO_PASSWORD', token: 'HYDRO_COOKIE' },
    hoj: { dir: 'hoj-bridge', password: 'HOJ_PASSWORD', token: 'HOJ_TOKEN' },
    // The password only serves to issue an access token.
    syncoj: { dir: 'syncoj-bridge', password: 'SYNCOJ_PASSWORD', token: 'SYNCOJ_TOKEN' },
    domjudge: { dir: 'oj-bridge', password: 'DOMJUDGE_PASSWORD', token: 'DOMJUDGE_COOKIE' },
    qduoj: { dir: 'oj-bridge', password: 'QDUOJ_PASSWORD', token: 'QDUOJ_COOKIE' },
    uoj: { dir: 'oj-bridge', password: 'UOJ_PASSWORD', token: 'UOJ_COOKIE' },
};
/** Credential variables the publish scripts read; only the one in use is passed on. */
const SCRIPT_CREDENTIALS = Object.values(BRIDGES).flatMap((bridge) => [bridge.password, bridge.token]);
/** Problem ids accepted from the panel; never read as an option by the scripts. */
const PROBLEM_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;
/** In a team the id starts with the short name of the team, which can hold any characters. */
const TEAM_PROBLEM_ID = /^[^\s-]\S{0,49}$/;
/** Answer to comparing or updating a problem on SyncOJ, whose own preview covers both. */
const SYNCOJ_COMPARE = 'SyncOJ 上的题目请用「预演」核对，再选择覆盖';
/** How long the ids read from an OJ are used again; publishing checks once more that an id is free. */
const ONLINE_IDS_MS = 60_000;
/** Score table formats `analyze_contest.py` reads. */
const SCORE_TABLE = /\.(?:csv|tsv|txt|xlsx)$/i;
/** Longest search text accepted by the `similar` action; the script asks for far less. */
const MAX_SIMILAR_CHARS = 20_000;
/** Largest `problem.md` the preview renders. */
const MAX_STATEMENT_BYTES = 1024 * 1024;
/** Display names of the items of a preset. */
const PRESET_ITEM_LABELS = { ...TEMPLATE_LABELS, rules: '赛制与评测', parts: '题面包含的部分', cover: '封面与注意事项', levels: '难度等级' };
/** Names of the contest rules in a contest description. */
const RULE_NAMES = { oi: 'OI', ioi: 'IOI', acm: 'ACM' };
/** Limit of one OJ reachability probe, in milliseconds. The script gives up on each address earlier. */
const OJ_TEST_TIMEOUT_MS = 30_000;
/** How long a login that worked is used without checking it again, when an expired one can be renewed. */
const LOGIN_TRUST_MS = 10 * 60_000;
/** Deepest directory level scanned for problem packages, relative to the root. */
const MAX_SCAN_DEPTH = 4;
/** Longest stretch for which reading the problems keeps other requests waiting. */
const SCAN_SLICE_MS = 15;
/** Raised for a request the panel got wrong; the route layer maps it to HTTP 400. */
export class BadRequestError extends Error {
    constructor(message) {
        super(message);
        this.name = 'BadRequestError';
    }
}
const DIFFICULTY_RANGE = `难度应为大于 0、不超过 ${MAX_DIFFICULTY} 的数`;
const isDifficulty = (value) => typeof value === 'number' && value > 0 && value <= MAX_DIFFICULTY;
/** Run a change of the presets, turning what the user got wrong into a {@link BadRequestError}. */
function asBadRequest(work) {
    try {
        return work();
    }
    catch (error) {
        throw error instanceof PresetError ? new BadRequestError(error.message) : error;
    }
}
/**
 * Return whether a value is a plain object record.
 * @param value - candidate value.
 * @returns whether it is a non-null, non-array object.
 */
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
/**
 * Read a required non-empty string field.
 * @param value - candidate value.
 * @param field - field name used in the error message.
 * @returns the trimmed string.
 * @throws {BadRequestError} when the value is absent or empty.
 */
function requireString(value, field) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new BadRequestError(`缺少字段或类型错误: ${field}`);
    }
    return value;
}
/** Whether a problem has no partial score, by the same rule as `resolve_mode` in `spec_support.py`. */
function passesAsWhole(spec) {
    if (!isRecord(spec))
        return false;
    const mode = isRecord(spec.judge) ? spec.judge.mode : undefined;
    if (mode === 'traditional' || mode === 'subtask' || mode === 'acm')
        return mode === 'acm';
    return ['acm', '0', 'false'].includes(String(spec.type ?? 'oi').toLowerCase());
}
/** Read one group of conditions of `contest-pick`. */
function requireTagChange(value) {
    const change = isRecord(value) ? value : {};
    if (change.how === 'alias')
        return { how: 'alias', into: requireString(change.into, 'into') };
    if (change.how === 'add') {
        if (typeof change.difficulty !== 'number')
            throw new BadRequestError('缺少字段或类型错误: difficulty');
        const { aliases = [] } = change;
        if (!Array.isArray(aliases) || !aliases.every((alias) => typeof alias === 'string'))
            throw new BadRequestError('缺少字段或类型错误: aliases');
        return { how: 'add', name: requireString(change.name, 'name').trim(), group: requireString(change.group, 'group'), difficulty: change.difficulty, aliases };
    }
    if (change.how === 'replace' && Array.isArray(change.topics) && change.topics.every((name) => typeof name === 'string'))
        return { how: 'replace', topics: change.topics };
    throw new BadRequestError('change 无效');
}
function requirePickGroup(value) {
    if (!isRecord(value))
        throw new BadRequestError('每组选题条件必须是 JSON 对象');
    const { count, min, max, level, tags = [] } = value;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 100)
        throw new BadRequestError('每组题数应为 1–100 之间的整数');
    for (const bound of [min, max]) {
        if (bound !== undefined && (typeof bound !== 'number' || !(bound >= 0 && bound <= MAX_DIFFICULTY)))
            throw new BadRequestError(`难度应为 0–${MAX_DIFFICULTY} 之间的数`);
    }
    if (typeof min === 'number' && typeof max === 'number' && min > max)
        throw new BadRequestError('最低难度不能高于最高难度');
    if (level !== undefined && (typeof level !== 'string' || min !== undefined || max !== undefined))
        throw new BadRequestError('难度等级必须是名称，且不能与最低、最高难度同时填写');
    if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string'))
        throw new BadRequestError('知识点必须是字符串数组');
    return {
        count,
        ...(min === undefined ? {} : { min: min }), ...(max === undefined ? {} : { max: max }),
        ...(level === undefined ? {} : { level }),
        tags: tags.map((tag) => tag.trim()).filter((tag) => tag !== ''),
    };
}
/**
 * Read one JSON file, treating a missing or corrupt file as absent.
 * @param file - absolute path.
 * @returns parsed JSON, or `undefined`.
 */
async function readJsonFile(file) {
    try {
        return JSON.parse(await readFile(file, 'utf8'));
    }
    catch {
        return undefined;
    }
}
/**
 * Split a Markdown `---` frontmatter block from its body.
 * @param text - complete `SKILL.md` text.
 * @returns parsed frontmatter plus body.
 */
export function parseSkillMarkdown(text) {
    const normalized = text.replace(/\r\n/g, '\n');
    if (!normalized.startsWith('---\n'))
        return { body: text, metadata: {} };
    const end = normalized.indexOf('\n---', 4);
    if (end < 0)
        return { body: text, metadata: {} };
    const block = normalized.slice(4, end);
    const bodyStart = normalized.indexOf('\n', end + 4);
    const body = bodyStart < 0 ? '' : normalized.slice(bodyStart + 1);
    const metadata = {};
    for (const line of block.split('\n')) {
        const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
        if (match === null)
            continue;
        let value = match[2].trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        metadata[match[1]] = value;
    }
    const name = metadata.name;
    const description = metadata.description?.replace(/\s+/g, ' ').trim();
    return {
        ...(name !== undefined && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) ? { name } : {}),
        ...(description !== undefined && description !== '' ? { description } : {}),
        body,
        metadata,
    };
}
/**
 * Host-side workbench operations shared by every route and tool.
 */
export class WorkbenchService {
    /** Absolute workbench root. */
    rootDir;
    /** Directory holding persisted OJ/contest configuration. */
    homeDir;
    presets;
    /** Bundled skill resource directory. */
    skillsDir;
    /** Python executable used for the bundled tools. */
    python;
    /** Command override used to reveal a directory. */
    openDir;
    /** What serves the panel. */
    host;
    /** Self-update of this system; the host decides whether it runs in the background. */
    updater;
    /** Open panels and running tasks of every process that uses this data directory. */
    running;
    restart;
    leavePanel;
    /** Instructions from the panel to an agent. */
    inbox;
    /** Changes that agents suggest and the user confirms. */
    proposals;
    environments;
    history;
    scoreStore;
    credentials;
    /** DOMjudge passwords by {@link tokenName}, in memory only: its sessions end too soon to keep one instead. */
    passwords = new Map();
    /** Passwords the user asked to remember, by {@link tokenName}. */
    vault;
    /** When a login was last seen working, by {@link tokenName}. */
    checkedAt = new Map();
    /** Why a remembered password no longer signs in, by {@link tokenName}; it is not tried again until the next sign-in. */
    refused = new Map();
    /** Automatic sign-ins under way, by {@link tokenName}. */
    renewals = new Map();
    job = null;
    /** Settles when the publication in {@link job} has ended. */
    jobDone = Promise.resolve();
    /** Problem ids read from each connection, by {@link tokenName}. */
    onlineIds = new Map();
    /** Operations on many problems. */
    batch = new BatchRunner();
    /** Latest verification of each problem, by path relative to the root. */
    verifications = new Map();
    /** Analyses started by this process, by contest plan id. */
    analyses = new Map();
    constructor(options) {
        this.rootDir = resolve(options.rootDir);
        const home = options.homeDir ?? setting('AHO_HOME') ?? defaultHomeDir();
        this.homeDir = resolve(home);
        this.skillsDir = resolve(options.skillsDir ?? DEFAULT_SKILLS_DIR);
        this.presets = new PresetStore(this.homeDir, this.skillsDir);
        this.python = options.python ?? 'python';
        this.openDir = options.openDir;
        this.host = options.host ?? 'dsh';
        this.credentials = options.credentials ?? new ProcessCredentials();
        this.environments = new EnvironmentManager({ projectDir: this.rootDir, homeDir: this.homeDir });
        this.history = new ProblemHistory(this.rootDir);
        this.vault = new PasswordVault(join(this.homeDir, 'passwords.json'), (args, env) => this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'password_vault.py')), args, { env, timeoutMs: 90_000 }));
        this.scoreStore = new ScoreStore(this.homeDir);
        this.running = new Running(this.homeDir);
        this.restart = options.restart;
        this.updater = new Updater({ homeDir: this.homeDir });
        this.inbox = new Inbox(this.homeDir, this.rootDir);
        this.proposals = new ProposalStore(this.homeDir, this.rootDir, { 'problem-facts': this.factProposals(), 'unlisted-tag': this.tagProposals() });
    }
    /**
     * Full panel snapshot: problems, OJ profiles, contests, and version facts.
     * @returns the current workbench state.
     */
    async state() {
        const [oj, version, problems, contests] = await Promise.all([
            this.readOjConfig(), this.version(), this.problems(), this.readContests(),
        ]);
        return {
            root: this.rootDir,
            version,
            skill: SKILL_NAME,
            skillRegistered: existsSync(join(this.skillsDir, 'SKILL.md')),
            problems,
            oj,
            credentials: await this.describeCredentials(oj),
            rememberProblem: this.vault.problem(),
            exposedPasswords: this.vault.exposed().length,
            contests,
            scored: contests.filter(({ id }) => this.scoreStore.has(id)).map(({ id }) => id),
            presets: { current: this.presets.current(), list: this.presets.list() },
            host: this.host,
            environments: [new HarnessPlugin().entry(), ...this.environments.list()],
            update: this.updateState(),
            retest: readRetest(this.homeDir),
            codeTheme: readCodeTheme(this.homeDir),
            judging: readJudging(this.homeDir),
            machines: this.machines(),
            guide: readGuide(this.homeDir, problems.length > 0 || contests.length > 0 || oj.profiles.length > 0),
            inbox: this.inbox.state(),
            proposals: await this.proposals.list(),
            ...readBatchSettings(this.homeDir),
            cores: cpus().length || 1,
        };
    }
    /**
     * Discover problem packages under the root.
     * @returns one entry per directory holding `spec.json`, ordered by name.
     */
    async problems() {
        const found = [];
        const read = async (path) => {
            const dataFiles = listNames(join(path, 'data'));
            const badges = this.badgesOf(path, dataFiles);
            return {
                name: relative(this.rootDir, path).split(sep).join('/'),
                path,
                badges,
                stages: problemStages(path, badges, dataFiles),
                publications: publicationsOf(path, dataFiles),
                verified: await verifiedState(path, dataFiles),
            };
        };
        let since = performance.now();
        for (const path of await this.scanProblemDirs()) {
            found.push(read(path));
            // The reads are synchronous, so let other requests in between when there are many problems or the disk is slow.
            if (performance.now() - since > SCAN_SLICE_MS) {
                await new Promise((resolve) => setImmediate(resolve));
                since = performance.now();
            }
        }
        return Promise.all(found);
    }
    /**
     * Read the plugin version from the package manifest.
     * @returns the version string, or `''` when unreadable.
     */
    async version() {
        const manifest = await readJsonFile(join(PACKAGE_ROOT, 'package.json'));
        return isRecord(manifest) && typeof manifest.version === 'string' ? manifest.version : '';
    }
    /**
     * Render the statement of one problem for the panel.
     * @param dir - problem directory, absolute or relative to the root.
     * @throws {BadRequestError} when the directory is not a problem or has no readable `problem.md`.
     */
    async statement(dir) {
        const path = await this.requireProblemDir(dir);
        const file = await realpath(join(path, 'problem.md')).catch(() => undefined);
        if (file === undefined)
            throw new BadRequestError('还没有题面：题目目录下没有 problem.md');
        if (!await this.isInsideRoot(file))
            throw new BadRequestError('problem.md 指向工作台根目录之外');
        if ((await stat(file)).size > MAX_STATEMENT_BYTES)
            throw new BadRequestError('problem.md 超过 1 MB，无法预览');
        const output = join(tmpdir(), `aho-statement-${randomUUID()}.json`);
        try {
            const command = await this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'statement_parts.py')), [path, '--json', output]);
            if (!command.ok)
                throw new Error(command.stderr.trim().split('\n').at(-1) || `exit ${command.exitCode}`);
            const { text, errors, ...parts } = JSON.parse(await readFile(output, 'utf8'));
            const rendered = await renderStatement(text, path);
            return { ...rendered, warnings: [...errors, ...rendered.warnings], ...parts };
        }
        catch (error) {
            // Without Python the whole text is still worth reading.
            const rendered = await renderStatement(await readFile(file, 'utf8'), path);
            return { ...rendered, warnings: [`不能识别题面的各部分，下面是 problem.md 的全部内容：${error instanceof Error ? error.message : String(error)}`, ...rendered.warnings], parts: [], misleading: false, trap: null };
        }
        finally {
            await unlink(output).catch(() => undefined);
        }
    }
    /**
     * Files of one problem, for the panel.
     * @param dir - problem directory, absolute or relative to the root.
     */
    async files(dir) {
        const path = await this.requireProblemDir(dir);
        return listProblemFiles(path, await readJsonFile(join(path, 'spec.json')));
    }
    /**
     * Content of one file of a problem; long files are cut.
     * @param dir - problem directory, absolute or relative to the root.
     * @param name - path relative to the problem directory.
     * @throws {BadRequestError} when it is not a file inside the problem directory.
     */
    async fileText(dir, name) {
        const path = await this.requireProblemDir(dir);
        const file = await realpath(resolve(path, requireString(name, 'path'))).catch(() => undefined);
        if (file === undefined)
            throw new BadRequestError(`文件不存在：${String(name)}`);
        if (!isInside(path, file) || !(await stat(file)).isFile())
            throw new BadRequestError(`不是题目目录中的文件：${String(name)}`);
        const content = await readProblemFile(file);
        if (content.text === null || content.truncated || extname(file).toLowerCase() !== '.md')
            return content;
        return { ...content, html: (await renderStatement(content.text, path)).html };
    }
    /** Source of a program that is submitted to an OJ to measure its speed. */
    async program(name) {
        const known = SHARED_PROGRAMS.find((entry) => entry === name);
        if (known === undefined)
            throw new BadRequestError(`没有这个程序：${String(name)}`);
        return await readFile(join(this.skillsDir, 'generator', known), 'utf8');
    }
    /** Choose what the statement of a problem shows. */
    async saveStatement(action) {
        const dir = await this.requireProblemDir(action.dir);
        if (!Array.isArray(action.hide) || !action.hide.every((entry) => typeof entry === 'string' && entry.trim() !== ''))
            throw new BadRequestError('hide 必须是文字的列表');
        if (typeof action.misleading !== 'boolean')
            throw new BadRequestError('misleading 必须是 true 或 false');
        const file = join(dir, 'spec.json');
        let next;
        const text = await readFile(file, 'utf8');
        try {
            next = replaceStatement(text, [...new Set(action.hide)], action.misleading);
        }
        catch {
            throw new BadRequestError('spec.json 不是有效的 JSON，请先修正');
        }
        if (next !== text) {
            const temporary = `${file}.${process.pid}.tmp`;
            await writeFile(temporary, next);
            await rename(temporary, file);
        }
        return { ok: true, message: `已保存 ${basename(dir)} 的题面设置`, state: await this.state() };
    }
    /** Create the directory and the first files of a problem. */
    async createProblem(action) {
        const name = this.toRootRelative(requireString(action.dir, 'dir').trim());
        const parts = name.split('/');
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(parts.at(-1)))
            throw new BadRequestError('英文名只能使用字母、数字、连字符和下划线，并以字母或数字开头');
        // The same directories the scan skips, and those it does not reach.
        if (parts.some((part) => part.startsWith('.') || part === 'node_modules'))
            throw new BadRequestError('目录名不能以点开头，也不能是 node_modules');
        if (/[<>:"|?*\\\u0000-\u001f]/.test(name) || parts.some((part) => /[. ]$/.test(part)))
            throw new BadRequestError('目录名中有不能使用的字符');
        if (parts.length > MAX_SCAN_DEPTH)
            throw new BadRequestError(`目录最多 ${MAX_SCAN_DEPTH} 层`);
        const dir = join(this.rootDir, ...parts);
        if (existsSync(dir))
            throw new BadRequestError(`已经有 ${name} 这个目录，请换一个英文名`);
        for (let depth = parts.length - 1; depth > 0; depth -= 1) {
            const parent = join(this.rootDir, ...parts.slice(0, depth));
            if (!existsSync(parent))
                continue;
            // Also refuses a parent that is a file, or a link that leaves the root.
            await this.canonicalInside(parent);
            if (existsSync(join(parent, 'spec.json')))
                throw new BadRequestError(`${parts.slice(0, depth).join('/')} 是一道题目，不能在里面新建题目`);
        }
        try {
            const preset = await this.preset();
            writeProblem(dir, problemFiles(parts.at(-1), readNewProblem(action), preset, presetSummary(preset).newProblem));
        }
        catch (error) {
            if (error instanceof CreateError)
                throw new BadRequestError(error.message);
            throw error;
        }
        return { ok: true, message: `已新建题目：${name}`, id: name, state: await this.state() };
    }
    /**
     * Saved results of the checks of one problem, and what changed since.
     * @param dir - problem directory, absolute or relative to the root.
     */
    async savedChecks(dir) {
        const path = await this.requireProblemDir(dir);
        if (!existsSync(stateFolder(path)))
            return [];
        // Through a file, because captured output is cut when a report is long.
        const file = join(tmpdir(), `aho-checks-${randomUUID()}.json`);
        try {
            const command = await this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'check_state.py')), [path, '--json', file]);
            if (!command.ok)
                throw new Error(command.stderr.trim() || `exit ${command.exitCode}`);
            return JSON.parse(await readFile(file, 'utf8'));
        }
        finally {
            await unlink(file).catch(() => undefined);
        }
    }
    /** The git repository of the workbench and what changed in each problem. */
    async git() {
        const names = (await this.scanProblemDirs()).map((path) => relative(this.rootDir, path).split(sep).join('/'));
        return this.history.state(names);
    }
    /**
     * Saved versions of one problem, newest first.
     * @param dir - problem directory, absolute or relative to the root.
     */
    async gitVersions(dir) {
        return this.gitAnswer(this.history.versions(await this.requireProblemDir(dir)));
    }
    /**
     * What one version changed, or what is not saved yet.
     * @param dir - problem directory, absolute or relative to the root.
     * @param version - commit id; omitted for the unsaved changes.
     */
    async gitDiff(dir, version) {
        return this.gitAnswer(this.history.diff(await this.requireProblemDir(dir), version));
    }
    /** The running or most recent publication. */
    get publishJob() {
        return this.job;
    }
    /** The running or most recent verification of each problem. */
    get verifyJobs() {
        return [...this.verifications.values()];
    }
    /**
     * Execute one panel action.
     * @param action - the action payload from the panel.
     * @returns the action outcome; failures are reported as `ok: false` unless the request itself is invalid.
     * @throws {BadRequestError} for an unknown action or a malformed field.
     */
    async act(action) {
        if (!isRecord(action))
            throw new BadRequestError('action 必须是 JSON 对象');
        if (String(action.kind).startsWith('update-'))
            return this.perform(action);
        return this.running.during(TASK_LABELS[action.kind] ?? '其他操作', () => this.perform(action));
    }
    async perform(action) {
        switch (action.kind) {
            case 'problem-create': return configTurn(() => this.createProblem(action));
            case 'check': return this.check(action);
            case 'build': return this.build(action);
            case 'judge': return this.judge(action);
            case 'verify': return this.verify(action);
            case 'code-theme': {
                if (!isCodeTheme(action.theme))
                    throw new BadRequestError('没有这种代码配色');
                saveCodeTheme(this.homeDir, action.theme);
                return { ok: true, message: `代码配色已改为${CODE_THEMES[action.theme]}` };
            }
            case 'retest-save': return this.saveRetest(action);
            case 'judging-save': return this.saveJudging(action);
            case 'speed-check': return this.checkSpeed();
            case 'machine-use':
            case 'machine-add':
            case 'machine-remove': return configTurn(() => this.changeMachines(action));
            case 'series-use': return configTurn(() => this.useSeries(action));
            case 'guide-done':
                saveGuide(this.homeDir, { done: true });
                return { ok: true, message: '引导已结束，可以在「帮助」中重新打开', state: await this.state() };
            case 'inbox-send':
            case 'inbox-remove':
            case 'inbox-confirm': return this.instruct(action);
            case 'proposal-apply':
            case 'proposal-edit':
            case 'proposal-dismiss': return configTurn(() => this.decide(action));
            case 'validate': return this.validate(action);
            case 'stress': return this.stress(action);
            case 'generate': return this.generate(action);
            case 'batch-check': return this.batchCheck(action);
            case 'batch-build': return this.batchBuild(action);
            case 'batch-publish-plan': return this.batchPublishPlan(action);
            case 'batch-publish': return this.batchPublish(action);
            case 'batch-contest-build': return this.batchContestBuild(action);
            case 'batch-stop': {
                this.batch.stop();
                return { ok: true, message: '正在停止', ...(this.batch.job === null ? {} : { batch: this.batch.job }) };
            }
            case 'batch-view': {
                if (action.view !== 'bar' && action.view !== 'page')
                    throw new BadRequestError('view 无效');
                saveBatchSettings(this.homeDir, { batchView: action.view });
                return { ok: true, message: '已保存', state: await this.state() };
            }
            case 'knowledge-view': {
                if (action.view !== 'side' && action.view !== 'top')
                    throw new BadRequestError('view 无效');
                saveBatchSettings(this.homeDir, { topicView: action.view });
                return { ok: true, message: '已保存', state: await this.state() };
            }
            case 'batch-jobs': {
                if (action.jobs !== null && !isBatchJobs(action.jobs))
                    throw new BadRequestError('同时处理的题数应为 1 到 256 的整数');
                saveBatchSettings(this.homeDir, { batchJobs: action.jobs });
                return { ok: true, message: '已保存', state: await this.state() };
            }
            case 'problems-edit': return this.editProblems(action);
            case 'blind-export': return this.exportBlind(action);
            case 'similar': return this.similar(action);
            case 'review': return this.review(action);
            case 'doctor': return this.doctor();
            case 'statement-save': return configTurn(() => this.saveStatement(action));
            case 'preset-use':
            case 'preset-copy':
            case 'preset-rename':
            case 'preset-delete':
            case 'preset-save':
            case 'topic-save':
            case 'topic-merge':
            case 'tag-settle':
            case 'topics-include':
            case 'topic-delete':
            case 'topic-group-save':
            case 'topic-group-delete':
            case 'topic-group-reset': return this.changePresets(action);
            case 'open': return this.open(action);
            case 'import': return this.importPackage(resolve(this.rootDir, requireString(action.file, 'file').trim()));
            case 'oj-save': return configTurn(() => this.ojSave(action));
            case 'oj-delete': return configTurn(() => this.ojDelete(action));
            case 'oj-set-active': return configTurn(() => this.ojSetActive(action));
            case 'oj-test': return this.ojTest(action);
            case 'oj-languages': return this.ojLanguages(action);
            case 'oj-languages-save': return this.ojLanguagesSave(action);
            case 'oj-login': return this.ojLogin(action);
            case 'oj-sign-in': return this.ojSignIn(action);
            case 'oj-exposed-clear': return this.clearExposed();
            case 'oj-credential-set':
            case 'oj-credential-clear': return this.changeCredential(action);
            case 'publish': return this.publish(action);
            case 'oj-teams': return this.ojTeams(action);
            case 'syncoj-contests': return this.syncojContests(action);
            case 'oj-next-ids': return this.ojNextIds(action);
            case 'oj-compare': return this.ojCompare(action);
            case 'oj-update': return this.ojUpdate(action);
            case 'syncoj-publish': return this.syncojPublish(action);
            case 'contest-save': return configTurn(() => this.contestSave(action));
            case 'contest-pick': return this.contestPick(action);
            case 'contest-delete': return configTurn(() => this.contestDelete(action));
            case 'contest-solutions': return this.contestSolutions(action);
            case 'contest-build': return this.contestBuild(action);
            case 'contest-publish': return this.contestPublish(action);
            case 'contest-analyze': return this.contestAnalyze(action);
            case 'scores-delete':
            case 'scores-date':
            case 'people-rename':
            case 'people-merge':
            case 'people-distinct':
            case 'people-split':
            case 'people-import': return configTurn(() => this.changeScores(action));
            case 'env-install':
            case 'env-uninstall': return this.changeEnvironment(action);
            case 'git-init':
            case 'git-save':
            case 'git-restore':
            case 'git-remote':
            case 'git-move':
            case 'git-copy':
            case 'git-relocate':
            case 'git-push': return this.gitAct(action);
            case 'update-check':
            case 'update-install':
            case 'update-restart':
            case 'update-later':
            case 'update-settings': return this.update(action);
            default:
                throw new BadRequestError(`未知的 action kind: ${String(action.kind)}`);
        }
    }
    // ── actions ───────────────────────────────────────────────────────────────
    /** Save, restore, push or move versions; a refusal of git is an answer, not a crash. */
    async gitAct(action) {
        try {
            if ('ignored' in action && action.ignored !== undefined && !Number.isSafeInteger(action.ignored))
                throw new BadRequestError('ignored 无效');
            if (action.kind === 'git-push') {
                if (action.accept === undefined)
                    return { ok: true, message: '核对完成，还没有推送', push: await this.history.pushPlan() };
                if (!['public', 'unknown', 'private', 'local'].includes(action.accept))
                    throw new BadRequestError('accept 无效');
                return { ok: true, message: await this.history.push(action.accept, action.ignored) };
            }
            if (action.kind === 'git-remote') {
                if (typeof action.url !== 'string' || action.url.length > 1000)
                    throw new BadRequestError('url 无效');
                if (action.confirm !== true && action.url.trim() !== '')
                    return { ok: true, message: '检查完成，还没有更换', remote: await this.history.checkRemote(action.url) };
                return { ok: true, message: await this.history.setRemote(action.url) };
            }
            if (action.kind === 'git-move' || action.kind === 'git-copy' || action.kind === 'git-relocate') {
                if (typeof action.path !== 'string' || action.path.length > 1000)
                    throw new BadRequestError('path 无效');
                const { path } = action;
                return { ok: true, message: await (action.kind === 'git-move' ? this.history.move(path) : action.kind === 'git-copy' ? this.history.setCopy(path) : this.history.relocate(path)) };
            }
            if (action.kind === 'git-init')
                return { ok: true, message: await this.history.init() };
            if (action.kind === 'git-restore') {
                const dir = await this.requireProblemDir(action.dir);
                const message = await this.history.restore(dir, requireString(action.version, 'version'));
                return { ok: true, message, state: await this.state() };
            }
            if (action.message !== undefined && (typeof action.message !== 'string' || action.message.length > 500))
                throw new BadRequestError('版本说明最多 500 个字符');
            if (action.dirs !== undefined)
                return { ok: true, message: await this.history.save(await this.requireProblemDirs(action.dirs), action.message === undefined ? {} : { message: action.message }) };
            const dirs = action.dir === undefined
                ? await Promise.all((await this.scanProblemDirs()).map((path) => realpath(path)))
                : [await this.requireProblemDir(action.dir)];
            const message = await this.history.save(dirs, {
                ...(action.message === undefined ? {} : { message: action.message }), data: action.dir !== undefined && action.data === true, ...(action.ignored === undefined ? {} : { ignored: action.ignored }), all: action.dir === undefined,
            });
            return { ok: true, message };
        }
        catch (error) {
            if (error instanceof GitError)
                return { ok: false, message: error.message };
            throw error;
        }
    }
    async gitAnswer(answer) {
        try {
            return await answer;
        }
        catch (error) {
            throw error instanceof GitError ? new BadRequestError(error.message) : error;
        }
    }
    /** Run `tools/check_problem.py` against one problem directory. */
    async check(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'tools', 'check_problem.py'));
        const command = await this.runPython(script, [dir, '--root', this.rootDir]);
        const label = basename(dir);
        return {
            ok: command.ok,
            message: command.ok ? `题目检查通过：${label}${reminderCount(command)}` : `题目检查失败：${label}（exit ${command.exitCode}）`,
            command,
        };
    }
    /** Build the requested package zips next to the problem directory. */
    async build(action) {
        const dir = await this.requireProblemDir(action.dir);
        const target = action.target;
        if (target !== 'both' && !Object.hasOwn(PACKAGE_LABELS, target)) {
            throw new BadRequestError(`未知的构建目标: ${String(target)}`);
        }
        const name = basename(dir);
        const results = [];
        const produced = [];
        // The two packages are independent, and compressing large test data is CPU-bound.
        const runs = (target === 'both' ? ['hydro', 'hoj'] : [target]).map(async (kind) => {
            const own = kind === 'hydro' ? 'build_package.py' : kind === 'hoj' ? 'build_hoj_package.py' : undefined;
            const script = this.requireScript(join(this.skillsDir, 'generator', own ?? 'build_oj_package.py'));
            const out = packagePath(dir, kind);
            const result = await this.runPython(script, [dir, ...(own === undefined ? ['--target', kind] : []), '--out', out], { timeoutMs: HEAVY_TIMEOUT_MS });
            return { out, result };
        });
        for (const { out, result } of await Promise.all(runs)) {
            results.push(result);
            if (result.ok)
                produced.push(out);
        }
        const failed = results.filter((result) => !result.ok);
        const command = failed[0] ?? results[results.length - 1];
        return {
            ok: failed.length === 0,
            message: failed.length === 0
                ? `构建完成：${produced.join('、')}`
                : `构建失败（exit ${failed.map((result) => result.exitCode).join('/')}）：${name}`,
            command,
        };
    }
    /** Run `generator/local_judge.py` against one source file. */
    async judge(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'local_judge.py'));
        const source = typeof action.source === 'string' ? action.source.trim() : '';
        const args = source === '' ? [dir] : [dir, '--source', source];
        const limit = Number(action.timeLimitMs ?? 0);
        if (Number.isFinite(limit) && limit > 0)
            args.push('--time', String(Math.round(limit)));
        const label = basename(dir);
        const command = await judgeTurn(() => this.runAlone(`正在评测 ${label}`, () => this.runPython(script, args, { timeoutMs: HEAVY_TIMEOUT_MS })));
        const score = /\[result\]\s*([0-9]+\s*\/\s*\d+)/.exec(command.stdout);
        return {
            ok: command.ok,
            message: command.ok
                ? `本地评测完成：${label}${score === null ? '' : `，得分 ${score[1].replace(/\s+/g, '')}`}`
                : `本地评测失败：${label}（exit ${command.exitCode}）`,
            command,
        };
    }
    /** Run `generator/validate_data.py`; a problem without a validator only gets a note. */
    async validate(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'validate_data.py'));
        const command = await this.runPython(script, [dir], { timeoutMs: HEAVY_TIMEOUT_MS });
        const result = /\[result\] (.+)/.exec(command.stdout)?.[1];
        const label = basename(dir);
        const summary = result ?? (command.ok ? '没有校验程序，已跳过' : `无法校验（exit ${command.exitCode}）`);
        const warned = command.ok && command.stdout.includes('[warn]') ? '，部分上下界没有取到' : '';
        return { ok: command.ok, message: `数据校验：${label}，${summary}${warned}`, command };
    }
    /** Run `generator/stress_test.py`. A counterexample is a failure only for the reference solution. */
    async stress(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'stress_test.py'));
        const source = typeof action.source === 'string' ? action.source.trim() : '';
        const args = [dir];
        if (source !== '')
            args.push('--source', source);
        if (action.rounds !== undefined) {
            if (!Number.isInteger(action.rounds) || action.rounds < 1 || action.rounds > 1_000_000) {
                throw new BadRequestError('轮数需为 1–1000000 之间的整数');
            }
            args.push('--rounds', String(action.rounds));
        }
        const command = await this.runAlone(`正在对拍 ${this.toRootRelative(action.dir)}`, () => this.runPython(script, args, { timeoutMs: HEAVY_TIMEOUT_MS }));
        const result = /\[result\] (.+)/.exec(command.stdout)?.[1];
        // For any other program a counterexample is what the user is looking for, not a failed command.
        const found = command.exitCode === 1 && result !== undefined && source !== '' && !source.startsWith('std/');
        return {
            ok: command.ok || found,
            message: `对拍：${basename(dir)}，${result ?? `无法完成（exit ${command.exitCode}）`}`,
            command: found ? { ...command, stderr: '' } : command,
        };
    }
    /** Run `generator/make_data.py`. The script leaves `data/` alone unless every step succeeds. */
    async generate(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'make_data.py'));
        const args = action.answersOnly === true ? [dir, '--answers'] : [dir];
        const command = await this.runAlone(`正在重造 ${this.toRootRelative(action.dir)} 的数据`, () => this.runPython(script, args, { timeoutMs: GENERATE_TIMEOUT_MS }));
        const result = /\[result\] (.+)/.exec(command.stdout)?.[1];
        const reason = /\[error\] (.+)/.exec(command.stderr)?.[1] ?? `exit ${command.exitCode}`;
        return { ok: command.ok, message: `重造数据：${basename(dir)}，${result ?? `没有完成，${reason}`}`, command };
    }
    // ── batches ───────────────────────────────────────────────────────────────
    /** Several problem directories, each once. */
    async requireProblemDirs(value) {
        if (!Array.isArray(value) || value.length === 0)
            throw new BadRequestError('请选择题目');
        return [...new Set(await Promise.all(value.map((dir) => this.requireProblemDir(dir))))];
    }
    /** Canonical directory of each problem by {@link ProblemEntry.name}; the order is kept. */
    async namedDirs(value) {
        if (!Array.isArray(value) || value.length === 0)
            throw new BadRequestError('请选择题目');
        return new Map(await Promise.all(value.map(async (input) => {
            const dir = await this.requireProblemDir(input);
            return [this.toRootRelative(input), dir];
        })));
    }
    /** Start a batch, refusing a second one. */
    startBatch(...[job, names, total, work]) {
        if (this.batch.running)
            throw new BadRequestError(`${this.batch.job.title}还没有完成`);
        return { ok: true, message: job.title, batch: this.batch.start(job, names, total, () => this.running.during(job.title, work)) };
    }
    /** Run `generator/batch_check.py`, which verifies one problem at a time and keeps finished results when it is stopped. */
    async batchCheck(action) {
        const names = await this.namedDirs(action.dirs);
        const steps = Object.keys(BATCH_STEPS).filter((step) => Array.isArray(action.steps) && action.steps.includes(step));
        if (steps.length === 0)
            throw new BadRequestError('请选择要做的检查');
        if (action.onTimeout !== undefined && !isTimeoutRule(action.onTimeout))
            throw new BadRequestError('超时的处理方式无效');
        const script = this.requireScript(join(this.skillsDir, 'generator', 'batch_check.py'));
        const title = `${steps.length === 1 ? BATCH_STEPS[steps[0]] : '检查'} ${names.size} 道题`;
        if (heavyRun !== undefined)
            throw new BadRequestError(`${heavyRun}，同时运行会影响计时，请等待完成`);
        return this.startBatch({ op: 'check', title, steps }, [...names.keys()], names.size * steps.length, () => this.runAlone(`正在${title}`, async () => {
            const command = await this.runPython(script, [
                ...names.values(), '--steps', steps.join(','), '--root', this.rootDir, '--events', ...(action.rerun === true ? ['--rerun'] : []),
                ...(action.onTimeout === undefined ? [] : ['--on-timeout', action.onTimeout]),
            ], {
                timeoutMs: BATCH_TIMEOUT_MS,
                stop: this.batch.signal,
                onStdout: checkListener(this.batch, new Map([...names].map(([name, dir]) => [dir, name])), steps),
            });
            // 1: some problem did not pass, which its own entry says.
            return command.ok || command.exitCode === 1 && /^\[result\] /m.test(command.stdout) ? undefined : command.stderr.trim().split('\n').at(-1) || `批量检查没有完成（exit ${command.exitCode}）`;
        }));
    }
    async batchBuild(action) {
        const names = await this.namedDirs(action.dirs);
        if (action.target !== 'both' && !Object.hasOwn(PACKAGE_LABELS, action.target))
            throw new BadRequestError(`未知的构建目标: ${String(action.target)}`);
        return this.startBatch({ op: 'build', title: `导出 ${names.size} 道题的题目包` }, [...names.keys()], names.size, () => this.batch.each(async (name) => {
            const { ok, message, command } = await this.build({ kind: 'build', dir: names.get(name), target: action.target });
            return { status: ok ? 'ok' : 'failed', message: ok ? message : failureText(command, message) };
        }));
    }
    async batchContestBuild(action) {
        if (!Array.isArray(action.ids) || action.ids.length === 0)
            throw new BadRequestError('请选择比赛');
        const contests = await Promise.all([...new Set(action.ids)].map((id) => this.requireContest(id)));
        return this.startBatch({ op: 'contest-build', title: `构建 ${contests.length} 场比赛` }, contests.map(({ id }) => id), contests.length, () => this.batch.each(async (id) => {
            const { ok, message, command } = await this.contestBuild({ kind: 'contest-build', id });
            return { status: ok ? 'ok' : 'failed', message: ok ? message : failureText(command, message) };
        }));
    }
    /** What publishing would do to each problem: a dry run for new ones, a comparison for those that were published from here. */
    async batchPublishPlan(action) {
        const names = await this.namedDirs(action.dirs);
        const profile = await this.requireOjProfile(action.profileId);
        if (profile.kind === 'syncoj')
            throw new BadRequestError('SyncOJ 按场次导入题目，请先把题目加入比赛，再在比赛页发布整场');
        const team = requireTeam(action.team, profile);
        const target = { profileId: profile.id, ...(team === undefined ? {} : { team }) };
        const known = new Map((await this.problems()).map((problem) => [problem.name, problem.publications.find((entry) => isPublishedAt(entry, profile, team))]));
        const fresh = [...names.keys()].filter((name) => known.get(name) === undefined);
        let numbers;
        const numberOf = async (name) => (await (numbers ??= this.numberProblems(profile, team, fresh.map((entry) => names.get(entry))))).items[fresh.indexOf(name)];
        const taken = new Map();
        return this.startBatch({ op: 'publish-plan', title: `核对 ${names.size} 道题`, ...target }, [...names.keys()], names.size, () => this.batch.each(async (name) => {
            const dir = names.get(name);
            const published = known.get(name);
            if (published === undefined) {
                const { id: pid, exists, origin, problem } = choosesIds(profile.kind) ? await numberOf(name) : { id: '', exists: false, origin: 'rule', problem: undefined };
                if (problem !== undefined)
                    return { status: 'failed', message: problem, local: true };
                if (exists)
                    return { status: 'failed', message: `编号 ${pid} 在 OJ 上已经存在。如果就是这道题，请到题目页核对线上题目；否则请${origin === 'spec' ? '改 spec.json 的 pid' : '到题目页填写其他编号'}`, local: true };
                const result = await this.publish({ kind: 'publish', dir, ...target, pid, hidden: true, dryRun: true });
                // A dry run does not contact the OJ.
                if (!result.ok)
                    return { status: 'failed', message: failureText(result.command, result.message), local: true };
                const other = pid === '' ? undefined : taken.get(pid);
                if (other !== undefined)
                    return { status: 'failed', message: `编号 ${pid} 与 ${other} 相同，请先改其中一个的 spec.json`, local: true };
                if (pid !== '')
                    taken.set(pid, name);
                return { status: 'ok', message: pid === '' ? '新建，编号由 OJ 分配' : `新建，编号 ${pid}`, plan: { change: 'create', pid } };
            }
            const { ok, message, command, comparison } = await this.ojCompare({ kind: 'oj-compare', dir, ...target, pid: published.pid });
            if (!ok || comparison === undefined)
                return { status: 'failed', message: failureText(command, message), local: command?.argv.some((arg) => arg.endsWith('check_problem.py')) === true };
            const { pid, same, fingerprint, changes, extras, extrasRemoved } = comparison;
            if (same)
                return { status: 'skipped', message: `线上 ${pid} 与本地一致`, plan: { change: 'same', pid } };
            const warned = [...comparison.warnings, ...(extras.length === 0 ? [] : [`线上多出 ${extras.length} 个测试数据文件，更新时${extrasRemoved ? '会一并删除' : '保留'}`])];
            return {
                status: 'ok', message: `线上 ${pid} 有 ${changes.length} 处与本地不同`,
                plan: { change: 'update', pid, expect: fingerprint, changes: changes.map((change) => (change.area === change.name ? change.name : `${change.area}：${change.name}`)), warnings: warned },
            };
        }, true));
    }
    /** Publish and update what the user confirmed, one problem at a time. New problems are hidden. */
    async batchPublish(action) {
        if (!Array.isArray(action.items) || !action.items.every((item) => isRecord(item)))
            throw new BadRequestError('请选择题目');
        const { items } = action;
        const profile = await this.requireOjProfile(action.profileId);
        const team = requireTeam(action.team, profile);
        const place = { profileId: profile.id, ...(team === undefined ? {} : { team }) };
        await this.requireSecret(profile);
        const names = await this.namedDirs(items.map(({ dir }) => dir));
        const wanted = new Map(await Promise.all(items.map(async (item) => [await this.requireProblemDir(item.dir), item])));
        if (this.job?.status === 'running')
            throw new BadRequestError(`正在发布 ${this.job.problem}，请等待完成`);
        return this.startBatch({ op: 'publish', title: `发布 ${names.size} 道题到 ${placeName(profile, team)}`, ...place }, [...names.keys()], names.size, () => this.batch.each(async (name) => {
            const dir = names.get(name);
            const { pid = '', expect } = wanted.get(dir);
            const target = { dir, ...place };
            await (expect === undefined ? this.publish({ kind: 'publish', ...target, pid, hidden: true, dryRun: false }) : this.ojUpdate({ kind: 'oj-update', ...target, pid, expect }));
            await this.jobDone;
            const { status, message, command } = this.job;
            return { status: status === 'ok' ? 'ok' : 'failed', message: status === 'ok' ? message : failureText(command, message) };
        }, true));
    }
    /** Change the difficulty and tags of several problems; tags are matched and written by the names of the preset in use. */
    async editProblems(action) {
        const names = await this.namedDirs(action.dirs);
        const { difficulty } = action;
        if (difficulty !== undefined && !isDifficulty(difficulty))
            throw new BadRequestError(DIFFICULTY_RANGE);
        const resolveTag = topicResolver((await this.preset()).topics);
        const tagsOf = (value) => {
            if (value === undefined)
                return [];
            if (!Array.isArray(value) || !value.every((tag) => typeof tag === 'string' && tag.length <= 40))
                throw new BadRequestError('知识点必须是字符串数组，每个最多 40 个字符');
            return [...new Set(value.map((tag) => tag.trim()).filter((tag) => tag !== '').map(resolveTag))];
        };
        const [add, remove] = [tagsOf(action.add), tagsOf(action.remove)];
        if (difficulty === undefined && add.length === 0 && remove.length === 0)
            throw new BadRequestError('请填写要改的难度或知识点');
        const gone = new Set(remove.map(foldTopic));
        if (add.some((tag) => gone.has(foldTopic(tag))))
            throw new BadRequestError('同一个知识点不能既添加又去掉');
        const edits = [];
        const failed = [];
        for (const [name, dir] of names) {
            try {
                const edit = await this.rewriteFacts(dir, (before) => {
                    const kept = before.tags.filter((tag) => !gone.has(foldTopic(resolveTag(tag))));
                    const own = new Set(kept.map((tag) => foldTopic(resolveTag(tag))));
                    return { tags: [...kept, ...add.filter((tag) => !own.has(foldTopic(tag)))], difficulty };
                }, action.dryRun === false);
                if (edit !== undefined)
                    edits.push({ name, ...edit });
            }
            catch {
                failed.push(name);
            }
        }
        const note = failed.length === 0 ? '' : `。这些题的 spec.json 无法修改：${failed.join('、')}`;
        if (action.dryRun !== false)
            return { ok: failed.length === 0, message: `会改 ${edits.length} 道题${note}`, edits };
        return { ok: failed.length === 0, message: `改了 ${edits.length} 道题${note}`, edits, state: await this.state() };
    }
    /** Run `generator/blind_batch.py export` for some problems. */
    async exportBlind(action) {
        const dirs = await this.requireProblemDirs(action.dirs);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'blind_batch.py'));
        const command = await this.runPython(script, ['export', ...dirs, '--root', this.rootDir], { timeoutMs: HEAVY_TIMEOUT_MS });
        return { ok: command.ok, message: command.ok ? /^\[result\] (.+)$/m.exec(command.stdout)?.[1] ?? '已导出盲审题面' : failureText(command, '导出盲审题面失败'), command };
    }
    /**
     * Change difficulty and tags in the `spec.json` of one problem, leaving the rest as the user formatted it.
     * @param change - the new values; an omitted difficulty stays.
     * @param write - false only works out the change.
     * @returns undefined when nothing changes.
     */
    async rewriteFacts(dir, change, write) {
        const file = join(dir, 'spec.json');
        const text = await readFile(file, 'utf8');
        const spec = JSON.parse(text.replace(/^\uFEFF/, ''));
        const tags = Array.isArray(spec.tags) ? spec.tags.filter((tag) => typeof tag === 'string') : [];
        const current = Number(spec.difficulty) > 0 ? Number(spec.difficulty) : undefined;
        const before = { ...(current === undefined ? {} : { difficulty: current }), tags };
        const { tags: next, difficulty = current } = change(before);
        const retagged = JSON.stringify(next) !== JSON.stringify(tags);
        const regraded = difficulty !== undefined && difficulty !== current;
        if (!retagged && !regraded)
            return undefined;
        if (write) {
            const tagged = retagged ? replaceTags(text, next) : text;
            const temporary = `${file}.${process.pid}.tmp`;
            await writeFile(temporary, regraded ? replaceDifficulty(tagged, difficulty) : tagged);
            await rename(temporary, file);
        }
        return { before, after: { ...(difficulty === undefined ? {} : { difficulty }), tags: next } };
    }
    /** Difficulty and tags of one problem, suggested by an agent. */
    factProposals() {
        const rewrite = async (data, write) => {
            const { dir, difficulty, tags } = data;
            return this.rewriteFacts(await this.requireProblemDir(dir), (before) => ({ tags: tags ?? before.tags, difficulty }), write);
        };
        return {
            parse: async ({ dir: input, difficulty, tags }) => {
                const dir = await this.requireProblemDir(input);
                if (difficulty === undefined && tags === undefined)
                    throw new BadRequestError('difficulty 与 tags 至少写一项');
                if (difficulty !== undefined && !isDifficulty(difficulty))
                    throw new BadRequestError(DIFFICULTY_RANGE);
                if (tags !== undefined && (!Array.isArray(tags) || tags.length === 0 || !tags.every((tag) => typeof tag === 'string' && tag.trim() !== '')))
                    throw new BadRequestError('tags 应为知识点名称的数组，至少有一个');
                const { topics } = await this.preset();
                const resolveTag = topicResolver(topics);
                const wanted = [...new Set((tags ?? []).map(resolveTag))];
                // What the problem already has may stay, even if the list does not know it.
                const known = new Set(topics.map((topic) => topic.name));
                let own = [];
                await this.rewriteFacts(dir, (before) => { own = before.tags; return before; }, false);
                const unknown = wanted.filter((tag) => !known.has(tag) && !own.includes(tag));
                if (unknown.length > 0)
                    throw new BadRequestError(`知识点列表中没有 ${unknown.join('、')}，请换成 algohone_preset 列出的名称`);
                return { key: dir, data: { dir, ...(difficulty === undefined ? {} : { difficulty }), ...(tags === undefined ? {} : { tags: wanted }) } };
            },
            view: async ({ data }) => {
                const edit = await rewrite(data, false);
                const { dir } = data;
                return edit === undefined ? undefined : { title: relative(await realpath(this.rootDir), dir).split(sep).join('/') || basename(dir), before: factsText(edit.before), after: factsText(edit.after) };
            },
            apply: async ({ data }) => { await rewrite(data, true); },
        };
    }
    /** Write a change of a tag that is not in the list: first the topic, then the problems. @returns what was done. */
    async settleTag(tag, change) {
        const [preset, problems] = [await this.preset(), await this.problems()];
        const plan = planTagChange(tag, change, preset, problems);
        if ('error' in plan)
            throw new BadRequestError(plan.error);
        const dirs = await this.retagDirs(plan.edits.map((edit) => edit.path));
        const { target } = plan;
        if (target !== undefined)
            asBadRequest(() => this.presets.saveTopic(preset.id, { ...target, topic: target.id, group: undefined, aliases: [...target.aliases, tag] }));
        else if (change.how === 'add') {
            const group = preset.groups.find((entry) => entry.name === change.group).id;
            asBadRequest(() => this.presets.saveTopic(preset.id, { ...change, aliases: plan.tags, group }));
        }
        const resolve = topicResolver(preset.topics);
        return `已处理标签「${tag}」：${plan.summary}${await this.rewriteTags(dirs, (tags) => replaceListed(tags, plan.tags, plan.names, resolve))}`;
    }
    /** What to do with tags that are not in the list of topics, suggested by an agent. */
    tagProposals() {
        // All suggestions are looked at together, and one reading of the problems serves them all.
        let reading;
        const plan = async (tag, change) => {
            reading ??= Promise.all([this.preset(), this.problems()]).finally(() => { reading = undefined; });
            return planTagChange(tag, change, ...await reading);
        };
        const read = (data) => [requireString(data.tag, 'tag').trim(), requireTagChange(data)];
        return {
            parse: async (raw) => {
                const [tag, change] = read(raw);
                const planned = await plan(tag, change);
                if ('error' in planned)
                    throw new BadRequestError(planned.error);
                return { key: foldTopic(tag), data: { tag, ...change } };
            },
            view: async ({ data }) => {
                const [tag, change] = read(data);
                const planned = await plan(tag, change);
                if ('error' in planned)
                    return undefined;
                // Only what this suggestion changes: the other tags may change with another one that is confirmed at the same time.
                const without = (tags, others) => tags.filter((tag) => !others.includes(tag)).join('、');
                return {
                    title: tag, before: `不在知识点列表中，${planned.used} 道题在用`, after: planned.summary,
                    details: planned.edits.map(({ name, before, after }) => `${name}：${without(before, after)} → ${without(after, before) || '去掉'}`),
                };
            },
            apply: async ({ data }) => { await this.settleTag(...read(data)); },
        };
    }
    /** Write or drop what an agent suggested. */
    async decide(action) {
        const id = requireString(action.id, 'id');
        try {
            if (action.kind === 'proposal-dismiss') {
                const { keys } = action;
                if (keys !== undefined && !(Array.isArray(keys) && keys.every((key) => typeof key === 'string')))
                    throw new BadRequestError('keys 必须是字符串数组');
                this.proposals.dismiss(id, keys);
                return { ok: true, message: '没有采纳，内容保持不变', state: await this.state() };
            }
            if (action.kind === 'proposal-edit') {
                if (!isRecord(action.data))
                    throw new BadRequestError('data 必须是对象');
                await this.proposals.edit(id, requireString(action.key, 'key'), action.data);
                return { ok: true, message: '已修改这条建议，还没有写入', state: await this.state() };
            }
            const { items } = action;
            if (!Array.isArray(items) || items.length === 0 || !items.every((item) => isRecord(item) && [item.key, item.before, item.after].every((value) => typeof value === 'string')))
                throw new BadRequestError('请选择要采纳的建议');
            const { done, failed } = await this.proposals.apply(id, items);
            return { ok: failed.length === 0, message: `采纳了 ${done} 条建议${failed.length === 0 ? '' : `，${failed.length} 条没有写入。${failed.join('；')}`}`, state: await this.state() };
        }
        catch (error) {
            throw error instanceof ProposalError ? new BadRequestError(error.message) : error;
        }
    }
    /** Run `generator/find_similar.py`. It only checks the text; the user submits it to a search site. */
    async similar(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'find_similar.py'));
        if (action.text !== undefined) {
            if (typeof action.text !== 'string' || action.text.length > MAX_SIMILAR_CHARS)
                throw new BadRequestError('查重文字缺失或过长');
            const file = join(dir, 'similar.txt');
            const entry = await lstat(file).catch(() => undefined);
            if (entry !== undefined && !entry.isFile())
                throw new BadRequestError('similar.txt 不是普通文件，没有写入');
            await writeFile(file, `${action.text.trim()}\n`, 'utf8');
        }
        const command = await this.runPython(script, [dir, '--json']);
        let similar;
        try {
            similar = JSON.parse(command.stdout);
        }
        catch {
            return { ok: false, message: `无法检查查重文字：${basename(dir)}（exit ${command.exitCode}）`, command };
        }
        const summary = similar.ok ? '没有发现泄露题面的内容，仍需自己读一遍再提交' : similar.errors.join('；');
        return { ok: similar.ok, message: `原题查重：${basename(dir)}，${summary}`, similar };
    }
    /** Run `generator/review_problem.py`. An agent does the review; the script gives the instructions and keeps the result. */
    async review(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'review_problem.py'));
        const { items, report } = action;
        if (items !== undefined && (!Array.isArray(items) || items.length === 0 || items.some((item) => typeof item !== 'string')))
            throw new BadRequestError('items 应为审查项的数组，至少一项');
        if (items !== undefined && report !== undefined)
            throw new BadRequestError('items 与 report 不能同时给出：先取得审查要求，审查以后再保存报告');
        // Through files, because captured output is cut when a report is long.
        const file = join(tmpdir(), `aho-review-${randomUUID()}`);
        const [input, output] = [`${file}-in.json`, `${file}-out.json`];
        try {
            if (report !== undefined)
                await writeFile(input, JSON.stringify(report), { encoding: 'utf8', mode: 0o600 });
            const mode = report !== undefined ? ['--save', input] : items !== undefined ? ['--plan', '--items', items.join(',')] : [];
            const command = await this.runPython(script, [dir, ...mode, '--json', output]);
            const label = basename(dir);
            if (!command.ok)
                return { ok: false, message: `题目审查：${label}，${report === undefined ? '没有完成' : '报告有误，没有保存'}`, command };
            const review = JSON.parse(await readFile(output, 'utf8'));
            const summary = report !== undefined ? '已保存审查结果' : items !== undefined ? '审查要求如上' : review.items.some((item) => item.result !== undefined) ? '上次的审查结果' : '还没有审查过';
            return { ok: true, message: `题目审查：${label}，${summary}`, command, review };
        }
        finally {
            await Promise.all([input, output].map((path) => unlink(path).catch(() => undefined)));
        }
    }
    /** Run `tools/doctor.py`. It cannot report a missing Python itself, so that is handled here. */
    async doctor() {
        const script = this.requireScript(join(this.skillsDir, 'tools', 'doctor.py'));
        const command = await this.runPython(script, [], { timeoutMs: DOCTOR_TIMEOUT_MS });
        const result = /^\[result\] (.+)$/m.exec(command.stdout)?.[1];
        if (result !== undefined) {
            const checks = [...command.stdout.matchAll(/^\[(ok|warn|error|skip)\] ([^：]+)：(.*)(?:\n {7}修复：(.*))?$/gm)]
                .map(([, status, name, detail, fix]) => ({ status: status, name: name, detail: detail, ...(fix === undefined ? {} : { fix }) }));
            return { ok: command.ok, message: `环境体检：${result}`, command, checks };
        }
        const usable = await runCommand(this.python, ['--version'], { timeoutMs: 10_000 });
        return {
            ok: false,
            message: usable.ok
                ? `环境体检没有完成（exit ${command.exitCode}）`
                : `不能运行 Python（${this.python}）。请安装 Python 3.10 或更高版本；已经安装时，用环境变量 AHO_PYTHON 指定它，DeepSeek Harness 在插件配置的 python 中指定`,
            command,
        };
    }
    /** Compare this computer with the standard judge machine and keep the result for the panel. */
    async checkSpeed() {
        const script = this.requireScript(join(this.skillsDir, 'generator', 'speed_check.py'));
        const command = await judgeTurn(() => this.runAlone('正在测速', () => this.runPython(script, ['--json'])));
        if (!command.ok)
            return { ok: false, message: command.stderr.trim().split('\n').at(-1)?.replace(/^\[error\] /, '') || `测速没有完成（exit ${command.exitCode}）`, command };
        const speed = JSON.parse(command.stdout);
        saveGuide(this.homeDir, { speed });
        const { current, list } = this.machines();
        const compared = compareWith(speed, list.find((entry) => entry.id === current));
        const { title, text, change } = speedAdvice(compared, readJudging(this.homeDir));
        const suggestion = change === undefined ? '' : `可以${change.label}。`;
        // A number from a busy computer would be taken for a result.
        if (speed.busy !== null)
            return { ok: true, message: `${title}。${text}`, command, speed, state: await this.state() };
        return { ok: true, message: `与「${compared.machine}」相比：${speedText(compared.ratio)}${compared.estimate === undefined ? '' : `（估计值，${speedText(compared.estimate.low)}到${speedText(compared.estimate.high)}之间）`}。${title}。${text}${suggestion}`, command, speed, state: await this.state() };
    }
    /** Every judge machine to compare with, and the one in use: the user's choice, or that of the series. */
    machines() {
        const list = listMachines(this.homeDir, this.skillsDir);
        const known = [readMachine(this.homeDir), this.presets.machine()].find((id) => id !== undefined && list.some((machine) => machine.id === id));
        return { current: known ?? 'builtin', list };
    }
    async changeMachines(action) {
        try {
            if (action.kind === 'machine-use') {
                const machine = this.machines().list.find((entry) => entry.id === action.id);
                if (action.id !== null && machine === undefined)
                    throw new BadRequestError(`没有这台参考机器：${String(action.id)}`);
                saveGuide(this.homeDir, { machine: action.id });
                return { ok: true, message: machine === undefined ? '参考环境改为跟随赛事系列' : `参考环境改为：${machine.name}`, state: await this.state() };
            }
            if (action.kind === 'machine-remove') {
                const { id, name } = removeMachine(this.homeDir, action.id);
                if (readMachine(this.homeDir) === id)
                    saveGuide(this.homeDir, { machine: null });
                return { ok: true, message: `已删除：${name}`, state: await this.state() };
            }
            // Kept apart from the options: the text comes from somebody else.
            const command = await this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'speed_check.py')), ['--json', `--read=${requireString(action.result, 'result')}`]);
            if (!command.ok)
                throw new BadRequestError(command.stderr.trim().split('\n').at(-1)?.replace(/^\[error\] /, '') || '不能识别这个测速结果');
            const machine = addMachine(this.homeDir, action.name, JSON.parse(command.stdout));
            saveGuide(this.homeDir, { machine: machine.id });
            return { ok: true, message: `已添加并选用：${machine.name}`, id: machine.id, state: await this.state() };
        }
        catch (error) {
            throw error instanceof MachineError ? new BadRequestError(error.message) : error;
        }
    }
    /** Let the defaults follow a series of contests, or tell what that would change. */
    async useSeries({ series, preview }) {
        const contests = (await this.readContests()).filter((contest) => contest.preset === undefined).length;
        const before = this.machines();
        const plan = asBadRequest(() => this.presets.useSeries(series, preview === true));
        const nameOf = (id) => before.list.find((machine) => machine.id === id)?.name ?? id;
        // A machine the user chose stays.
        const next = plan.series === (await this.preset()).series && preview === true ? before.current : this.presets.seriesMachine(plan.series);
        const moved = readMachine(this.homeDir) === undefined && next !== before.current;
        const seriesPlan = { ...plan, changes: [...plan.changes, ...(moved ? [{ label: '参考环境', from: nameOf(before.current), to: nameOf(next) }] : [])], contests };
        const { label } = SERIES[seriesPlan.series];
        return {
            ok: true, seriesPlan,
            message: preview === true ? `改为 ${label} 会改变 ${seriesPlan.changes.length} 项默认值` : `新的题目和比赛将按 ${label} 生成，已有的题目不变`,
            state: await this.state(),
        };
    }
    /** A template preset with its texts and topics. @param id - omitted: the one in use. */
    async preset(id) {
        return asBadRequest(() => this.presets.detail(id));
    }
    /** Change the template presets or the topics. */
    async changePresets(action) {
        const done = async (message, id, rest = {}) => ({ ok: true, message, id, ...rest, state: await this.state() });
        switch (action.kind) {
            case 'preset-use': {
                const { id, name } = asBadRequest(() => this.presets.use(action.id));
                return done(`新的题目和比赛将按「${name}」生成，已有的不变`, id);
            }
            case 'preset-copy': {
                const { id, name } = asBadRequest(() => this.presets.copy(action.id, action.name));
                return done(`已新建模板预设：${name}`, id);
            }
            case 'preset-rename': {
                const { id, name } = asBadRequest(() => this.presets.rename(action.id, action.name));
                return done(`已改名为：${name}`, id);
            }
            case 'preset-delete': return configTurn(async () => {
                const { id, name } = asBadRequest(() => this.presets.delete(action.id));
                const contests = await this.readContests();
                const following = contests.filter((contest) => contest.preset === id).length;
                if (following > 0)
                    await this.writeContests(contests.map(({ preset, ...contest }) => (preset === undefined || preset === id ? contest : { ...contest, preset })));
                return done(`已删除模板预设：${name}${following === 0 ? '' : `。有 ${following} 场比赛用过它，改为跟随正在使用的预设`}`, id);
            });
            case 'preset-save': {
                asBadRequest(() => this.presets.save(action.id, action.item, action.value));
                const { name, texts, rules } = await this.preset(action.id);
                const standard = rules.cppStandard;
                const label = standard.replace('c', 'C');
                const reset = action.value === null || (typeof action.value === 'string' && action.value.trim() === '');
                const message = `${reset ? '已恢复' : '已保存'}「${name}」的${PRESET_ITEM_LABELS[action.item]}`;
                if (!reset && action.item === 'rules') {
                    const command = await runCommand('g++', [`-std=${standard}`, '-fsyntax-only', '-x', 'c++', devNull], { timeoutMs: 10_000 });
                    return command.ok || command.exitCode === -1 ? done(message, action.id) : done(`${message}，但本机的 g++ 不支持 ${label}，请更新 g++ 或改选较早的标准`, action.id, { command });
                }
                if (reset || action.item !== 'code')
                    return done(message, action.id);
                const command = await runCommand('g++', [`-std=${standard}`, '-fsyntax-only', texts.code.path], { timeoutMs: 60_000 });
                // -1: g++ is missing or was stopped, which says nothing about the template.
                const note = command.ok ? '，编译检查通过' : command.exitCode === -1 ? '。没有完成编译检查，请确认已安装 g++' : `，但它不能按 ${label} 编译，请看输出中的错误`;
                return done(`${message}${note}`, action.id, { command });
            }
            case 'topic-save': {
                const dirs = await this.retagDirs(action.retag);
                const topic = asBadRequest(() => this.presets.saveTopic(action.preset, action));
                return done(`已保存知识点：${topic.name}${await this.retag(dirs, topic)}`, topic.id);
            }
            case 'topic-merge': {
                const dirs = await this.retagDirs(action.retag);
                const topic = asBadRequest(() => this.presets.mergeTopics(action.from, action.into));
                return done(`已并入「${topic.name}」${await this.retag(dirs, topic)}`, topic.id);
            }
            case 'tag-settle': {
                const [tag, change] = [requireString(action.tag, 'tag').trim(), requireTagChange(action.change)];
                return done(await this.settleTag(tag, change), this.presets.current());
            }
            case 'topics-include': {
                const topics = asBadRequest(() => this.presets.includeTopics(action.preset, action.topics, action.included));
                return done(topics.length === 0 ? '没有需要改的知识点' : `已${action.included ? '启用' : '停用'} ${topics.length} 个知识点`, action.preset);
            }
            case 'topic-delete': {
                const topic = asBadRequest(() => this.presets.deleteTopic(action.topic));
                return done(`已删除知识点：${topic.name}，题目中的标签不变`, topic.id);
            }
            case 'topic-group-save': {
                const group = asBadRequest(() => this.presets.saveGroup(action));
                return done(`已保存大类：${group.name}`, group.id);
            }
            case 'topic-group-delete': {
                const group = asBadRequest(() => this.presets.deleteGroup(action.group));
                return done(`已删除大类：${group.name}，其中的知识点还在`, group.id);
            }
            case 'topic-group-reset': {
                asBadRequest(() => this.presets.resetGroups());
                return done('已恢复默认的大类、颜色与归类', '');
            }
        }
    }
    async retagDirs(value) {
        if (value === undefined)
            return [];
        if (!Array.isArray(value))
            throw new BadRequestError('retag 必须是题目目录的列表');
        return Promise.all(value.map((dir) => this.requireProblemDir(dir)));
    }
    /** Write the name of a topic over its aliases in the tags of some problems. @returns the end of a message. */
    async retag(dirs, topic) {
        const resolve = topicResolver([topic]);
        return this.rewriteTags(dirs, (tags) => [...new Set(tags.map(resolve))]);
    }
    /** Change the tags of some problems and nothing else in their files. @returns the end of a message. */
    async rewriteTags(dirs, change) {
        const failed = [];
        let count = 0;
        for (const dir of dirs) {
            const file = join(dir, 'spec.json');
            try {
                const text = await readFile(file, 'utf8');
                const { tags } = JSON.parse(text.replace(/^\uFEFF/, ''));
                if (!Array.isArray(tags))
                    continue;
                const next = change(tags.filter((tag) => typeof tag === 'string'));
                if (JSON.stringify(next) === JSON.stringify(tags))
                    continue;
                const temporary = `${file}.${process.pid}.tmp`;
                await writeFile(temporary, replaceTags(text, next));
                await rename(temporary, file);
                count += 1;
            }
            catch {
                failed.push(basename(dir));
            }
        }
        return `${count === 0 ? '' : `，改了 ${count} 道题的标签`}${failed.length === 0 ? '' : `。这些题没有改成，请手动修改 spec.json：${failed.join('、')}`}`;
    }
    /** Run one heavy task, refusing a second one. No await before the assignment, so two requests cannot both start. */
    async runAlone(label, task) {
        if (heavyRun !== undefined)
            throw new BadRequestError(`${heavyRun}，同时运行会影响计时，请等待完成`);
        heavyRun = label;
        try {
            return await task();
        }
        finally {
            heavyRun = undefined;
        }
    }
    /** Run `generator/verify_solutions.py`, keeping its progress and report in {@link verifyJobs}. */
    async verify(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'verify_solutions.py'));
        const problem = this.toRootRelative(action.dir);
        const options = action.onTimeout === undefined ? [] : ['--on-timeout', this.timeoutChoice(action.onTimeout)];
        return this.runAlone(`正在验题 ${problem}`, () => {
            // Once it is the setting, the solution follows the setting instead of keeping a choice of its own.
            const { rule, remember } = action.onTimeout ?? {};
            if (remember === true && isTimeoutRule(rule))
                saveJudging(this.homeDir, { onTimeout: rule });
            return this.runVerification(dir, script, problem, options);
        });
    }
    timeoutChoice(choice) {
        const { source, rule, remember } = isRecord(choice) ? choice : {};
        if (rule !== 'default' && !isTimeoutRule(rule))
            throw new BadRequestError('超时的处理方式无效');
        return `${requireString(source, 'source')}=${remember === true ? 'default' : rule}`;
    }
    async runVerification(dir, script, problem, options) {
        let job = { problem, status: 'running', step: 0, steps: 0, message: '准备评测' };
        const update = (change) => {
            job = { ...job, ...change };
            this.verifications.set(problem, job);
        };
        update({});
        const reportFile = join(tmpdir(), `aho-verify-${randomUUID()}.json`);
        try {
            const command = await this.runPython(script, [dir, '--json', reportFile, ...options], {
                timeoutMs: VERIFY_TIMEOUT_MS,
                onStdout: stepListener((step, steps, message) => update({ step, steps, message })),
            });
            const report = await readJsonFile(reportFile);
            const result = /^\[result\] (.+)$/m.exec(command.stdout)?.[1];
            const message = result ?? (command.stderr.trim().split('\n').at(-1) || `验题失败（exit ${command.exitCode}）`);
            // Cases left for when the computer is idle are no failure; the message says what remains.
            const ok = command.ok || report?.status === 'pending';
            update({ status: ok ? 'ok' : 'failed', message, finishedAt: new Date().toISOString(), ...(report === undefined ? {} : { report }) });
            return { ok, message: `${basename(dir)}：${message}`, command };
        }
        catch (error) {
            update({ status: 'failed', message: error instanceof Error ? error.message : String(error), finishedAt: new Date().toISOString() });
            throw error;
        }
        finally {
            await unlink(reportFile).catch(() => undefined);
        }
    }
    /**
     * Run `generator/import_package.py`: every problem of the package becomes a new directory under the root.
     * Existing directories are never replaced, and nothing in the package is executed.
     * @param file - absolute path of the zip.
     */
    async importPackage(file) {
        if (!(await stat(file).catch(() => undefined))?.isFile())
            throw new BadRequestError(`找不到题目包: ${file}`);
        const script = this.requireScript(join(this.skillsDir, 'generator', 'import_package.py'));
        const reportFile = join(tmpdir(), `aho-import-${randomUUID()}.json`);
        try {
            const command = await this.running.during('导入题目包', () => this.runPython(script, [file, '--out', this.rootDir, '--json', reportFile], { timeoutMs: HEAVY_TIMEOUT_MS }));
            const report = await readJsonFile(reportFile);
            const results = isRecord(report) && Array.isArray(report.problems) ? report.problems.filter(isRecord) : [];
            const imported = results.flatMap((entry) => entry.ok === true && typeof entry.dir === 'string' ? [relative(this.rootDir, entry.dir).split(sep).join('/')] : []);
            const summary = /^\[result\] (.+)$/m.exec(command.stdout)?.[1];
            const failure = command.stderr.trim().split('\n').at(-1)?.replace(/^\[error\] /, '');
            return {
                ok: command.ok,
                message: summary === undefined ? `导入失败：${failure || `exit ${command.exitCode}`}` : `${summary}${imported.length === 0 ? '' : `：${imported.join('、')}`}`,
                command,
                imported,
                state: await this.state(),
            };
        }
        finally {
            await unlink(reportFile).catch(() => undefined);
        }
    }
    /** Reveal one directory in the platform file manager. */
    async open(action) {
        const dir = await this.requireInsideDir(action.dir);
        await this.reveal(dir);
        return { ok: true, message: `已打开：${dir}` };
    }
    /** Upsert one OJ connection profile (secrets are never persisted). */
    async ojSave(action) {
        const given = normalizeOjProfile(action.profile);
        const oj = await this.readOjConfig();
        const profiles = [...oj.profiles];
        const index = profiles.findIndex((entry) => entry.id === given.id);
        const before = profiles[index];
        // The languages have their own actions, and belong to one server.
        const languages = before?.kind === given.kind && before.base === given.base ? before.languages : undefined;
        const profile = { ...given, ...(languages === undefined ? {} : { languages }) };
        // A cookie or token belongs to one account on one server.
        if (before !== undefined && tokenName(before) !== tokenName(profile))
            await this.forgetLogin(before);
        if (index >= 0)
            profiles[index] = profile;
        else
            profiles.push(profile);
        await this.writeOjConfig({ profiles, activeProfileId: oj.activeProfileId === '' ? profile.id : oj.activeProfileId });
        return {
            ok: true,
            message: `已保存 OJ 配置：${profile.name || profile.id}`,
            state: await this.state(),
        };
    }
    /** Delete one OJ profile by id. */
    async ojDelete(action) {
        const id = requireString(action.id, 'id');
        const oj = await this.readOjConfig();
        const profiles = oj.profiles.filter((entry) => entry.id !== id);
        const removed = oj.profiles.find((entry) => entry.id === id);
        if (removed === undefined)
            throw new BadRequestError(`未找到 OJ 配置: ${id}`);
        await this.forgetLogin(removed);
        const activeProfileId = oj.activeProfileId === id ? (profiles[0]?.id ?? '') : oj.activeProfileId;
        await this.writeOjConfig({ profiles, activeProfileId });
        return { ok: true, message: `已删除 OJ 配置：${id}`, state: await this.state() };
    }
    /** Mark one OJ profile as the default; an empty id clears the selection. */
    async ojSetActive(action) {
        const id = typeof action.id === 'string' ? action.id.trim() : '';
        const oj = await this.readOjConfig();
        if (id !== '' && !oj.profiles.some((entry) => entry.id === id)) {
            throw new BadRequestError(`未找到 OJ 配置: ${id}`);
        }
        await this.writeOjConfig({ profiles: oj.profiles, activeProfileId: id });
        return { ok: true, message: id === '' ? '已清除默认 OJ 配置' : `默认 OJ 配置：${id}`, state: await this.state() };
    }
    /** Read the languages of an OJ. A map that exists keeps its choices, without languages that are gone. */
    async ojLanguages(action) {
        const profile = await this.requireMappedProfile(action.id);
        const command = await this.runPublisher(profile, [], await this.requireSecret(profile), { timeoutMs: OJ_TEST_TIMEOUT_MS }, 'list_languages.py');
        const [online, shown] = takeReport(command, 'languages');
        if (online === undefined)
            return { ok: false, message: resultLine(command, '读取语言列表失败'), command: shown };
        const read = { online, readAt: new Date().toISOString() };
        let gone = [];
        await this.changeLanguages(profile, (before) => {
            if (before === undefined)
                return { ...suggestLanguages(profile.kind, online), ...read };
            const kept = keepOnline(before, online);
            gone = LOCAL_LANGUAGES.flatMap((key) => (before.ids[key] ?? []).filter((id) => !kept.ids[key].includes(id)));
            return { ...kept, ...read };
        });
        const lost = gone.length === 0 ? '' : `，其中没有原来选择的 ${[...new Set(gone)].join('、')}，已从映射中去掉`;
        return { ok: true, message: `${profile.name || profile.id} 上有 ${online.length} 种语言${lost}`, command: shown, state: await this.state() };
    }
    async ojLanguagesSave(action) {
        const profile = await this.requireMappedProfile(action.id);
        const choice = action.choice === null ? null : readChoice(action.choice);
        if (typeof choice === 'string')
            throw new BadRequestError(choice);
        if (choice !== null && !allowsAny(choice))
            throw new BadRequestError('至少要允许提交一种语言，并选择它在 OJ 上对应的语言');
        await this.changeLanguages(profile, (before) => {
            if (choice === null)
                return undefined;
            if (before === undefined)
                throw new BadRequestError('请先读取 OJ 上的语言');
            const unknown = Object.values(choice.ids).flat().find((id) => !before.online.some((entry) => entry.id === id));
            if (unknown !== undefined)
                throw new BadRequestError(`OJ 上没有这种语言：${unknown}`);
            return { ...before, ...choice };
        });
        return { ok: true, message: `${choice === null ? '已停用' : '已保存'} ${profile.name || profile.id} 的语言映射`, state: await this.state() };
    }
    async requireMappedProfile(id) {
        const profile = await this.requireOjProfile(id);
        if (!mapsLanguages(profile.kind))
            throw new BadRequestError(`${OJ_LABELS[profile.kind]} 不能随题目设置允许的语言，不需要映射`);
        profileUrl(profile);
        return profile;
    }
    /** Change the languages of a connection, unless it was changed to another server or deleted meanwhile. */
    async changeLanguages({ id, kind, base }, change) {
        await configTurn(async () => {
            const oj = await this.readOjConfig();
            if (!oj.profiles.some((entry) => entry.id === id && entry.kind === kind && entry.base === base))
                throw new BadRequestError('连接在读取期间被修改，请重试');
            await this.writeOjConfig({
                ...oj, profiles: oj.profiles.map((entry) => {
                    if (entry.id !== id)
                        return entry;
                    const { languages: before, ...rest } = entry;
                    const languages = change(before);
                    return languages === undefined ? rest : { ...rest, languages };
                }),
            });
        });
    }
    /** Probe one OJ profile with an unauthenticated GET; only the HTTP status is reported. */
    async ojTest(action) {
        const profile = await this.requireOjProfile(action.id);
        const url = profileUrl(profile);
        // Node's fetch ignores proxies; the bridges do not, and the test has to take the route they take.
        const command = await this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'net_route.py')), [url.href], { timeoutMs: OJ_TEST_TIMEOUT_MS, env: await this.routeEnv(profile) });
        const name = profile.name || profile.id;
        return command.ok
            ? { ok: true, message: `${name} 可达：${resultLine(command, '')}` }
            : { ok: false, message: `${name} 连接失败：${resultLine(command, '等待超时')}` };
    }
    /** Sign in with the stored credential and report the account; nothing on the OJ changes. */
    async ojLogin(action) {
        const profile = await this.requireOjProfile(action.id);
        profileUrl(profile);
        const command = await this.runPublisher(profile, ['--check-login'], await this.requireSecret(profile));
        return { ok: command.ok, message: resultLine(command, `${profile.name || profile.id} 登录失败`), command };
    }
    /** Sign in with a password and keep what the OJ hands out for it, so that the password itself is not stored. */
    async ojSignIn(action) {
        const profile = await this.requireOjProfile(action.id);
        profileUrl(profile);
        if (profile.user === '')
            throw new BadRequestError('请先填写用户名');
        const password = requireCredential(action.password, 'password');
        const { ok, message, command, login } = await this.exchange(profile, password);
        if (!ok)
            return { ok, message, command };
        const name = tokenName(profile);
        let note = '';
        try {
            if (action.remember === true)
                await this.vault.set(name, password);
            else
                await this.vault.delete(name);
        }
        catch (error) {
            note = `。但${action.remember === true ? '没有记住密码' : '以前记住的密码没有清除'}：${error.message}`;
        }
        await this.keepLogin(profile, login);
        this.refused.delete(name);
        return { ok, message: `${message}${note}`, command, state: await this.state() };
    }
    /** Sign in with a password. `login` is what to keep: the password for DOMjudge, a cookie or token for the others. */
    async exchange(profile, password) {
        const [report, command] = takeReport(await this.runPublisher(profile, ['--check-login', '--print-login'], { value: password, token: false }), 'login');
        const failed = `${profile.name || profile.id} 登录失败`;
        const login = profile.kind === 'domjudge' ? { value: password, token: false } : { value: report?.token ?? '', token: true };
        if (command.ok && login.value === '')
            return { ok: false, message: `${failed}：没有取得登录状态`, command, login };
        return { ok: command.ok, message: resultLine(command, failed), command, login };
    }
    async keepLogin(profile, login) {
        const name = tokenName(profile);
        if (login.token)
            await this.credentials.set(name, login.value);
        else
            this.passwords.set(name, login.value);
        this.checkedAt.set(name, Date.now());
    }
    /** Delete the passwords in an unencrypted keyring, including those of connections that are gone. */
    async clearExposed() {
        const names = this.vault.exposed();
        const failures = [];
        for (const name of names) {
            await this.vault.delete(name).then(() => this.refused.delete(name), (error) => failures.push(error.message));
        }
        return {
            ok: failures.length === 0,
            message: failures.length === 0 ? `已从未加密的钥匙串中清除 ${names.length} 个密码` : `有 ${failures.length} 个密码没有清除，可以再试一次：${failures[0]}`,
            state: await this.state(),
        };
    }
    /** Store or forget the credential of one OJ profile. */
    async changeCredential(action) {
        const profile = await this.requireOjProfile(action.id);
        const name = profile.credentialEnv;
        if (action.kind === 'oj-credential-clear') {
            await this.forgetLogin(profile);
            if (isWritable(name))
                await this.credentials.unset(name);
        }
        else {
            if (action.token === true) {
                const login = findLogin(profile.kind, requireString(action.value, 'value'));
                await this.forgetLogin(profile);
                await this.credentials.set(tokenName(profile), login);
            }
            else {
                const value = requireCredential(action.value, 'value').trim();
                requireWritable(name);
                await this.credentials.set(name, value);
                await this.forgetLogin(profile);
            }
        }
        return { ok: true, message: `${action.kind === 'oj-credential-set' ? '已保存' : '已清除'} ${profile.name || profile.id} 的凭据`, state: await this.state() };
    }
    /**
     * Publish one problem. A dry run answers with the plan; a real run starts a
     * background job, because uploads can outlast one HTTP request.
     */
    async publish(action) {
        const { dir, profile, team, args } = await this.publishTarget(action, '发布到 SyncOJ 需要先选择场次');
        if (profile.kind === 'hoj')
            args.push('--direct');
        if (action.hidden !== false)
            args.push('--hidden');
        args.push(...languageArgs(profile));
        const basic = isBasicOj(profile.kind);
        if (action.dryRun !== false) {
            const checked = await this.check({ kind: 'check', dir });
            if (!checked.ok)
                return checked;
            const command = await this.runPublisher(profile, [...args, '--dry-run']);
            const reminders = warnings(checked.command);
            return {
                ok: command.ok,
                message: command.ok ? `预演通过，尚未发送任何内容${reminderCount(checked.command)}` : resultLine(command, '预演失败'),
                command: reminders.length === 0 ? command : { ...command, stdout: `发布前请留意：\n${reminders.map((text) => `  [warn] ${text}`).join('\n')}\n\n${command.stdout}` },
            };
        }
        const secret = await this.requireSecret(profile);
        return this.startJob({ problem: this.toRootRelative(dir), steps: basic ? 5 : 6, message: '检查题目' }, placeName(profile, team), async (job) => {
            const checked = await this.check({ kind: 'check', dir });
            if (!checked.ok)
                return { ...job, status: 'failed', message: checked.message, ...(checked.command === undefined ? {} : { command: checked.command }) };
            const startedAt = Date.now();
            const result = await this.runPublishJob(job, 'publish_problem.py', profile, args, secret);
            if (result.status !== 'ok')
                return result;
            // Some OJs choose the id themselves, so the script reports it.
            const [published, shown] = result.command === undefined ? [undefined, undefined] : takeReport(result.command, 'published');
            await this.remember(dir, profile, published?.pid ?? action.pid, startedAt, team);
            return shown === undefined ? result : { ...result, command: shown };
        });
    }
    /** Keep where a problem was published, so that the panel can tell what is left to do. */
    async remember(dir, profile, pid, at, team) {
        const given = typeof pid === 'string' ? pid.trim() : '';
        const spec = given === '' ? await readJsonFile(join(dir, 'spec.json')) : undefined;
        const own = isRecord(spec) && (typeof spec.pid === 'string' || typeof spec.pid === 'number') ? String(spec.pid).trim() : '';
        await recordPublication(dir, profile.id, { pid: given || own, base: profile.base, at, ...(team === undefined ? {} : { team }) });
        this.onlineIds.clear();
    }
    /** Problem, connection and script arguments shared by publishing, comparing and updating one problem. */
    async publishTarget(action, syncojMessage) {
        const dir = await this.requireProblemDir(action.dir);
        const profile = await this.requireOjProfile(action.profileId);
        if (profile.kind === 'syncoj')
            throw new BadRequestError(syncojMessage);
        profileUrl(profile);
        const pid = typeof action.pid === 'string' ? action.pid.trim() : '';
        const team = requireTeam(action.team, profile);
        if (pid !== '' && !problemIdOf(team).test(pid))
            throw new BadRequestError(`题目编号无效: ${pid}`);
        return { dir, profile, team, args: ['--problem-dir', dir, ...(pid === '' ? [] : [profile.kind === 'hydro' ? '--pid' : '--problem-id', pid]), ...teamArgs(team)] };
    }
    async ojNextIds(action) {
        const profile = await this.requireOjProfile(action.profileId);
        if (!choosesIds(profile.kind))
            throw new BadRequestError(`${OJ_LABELS[profile.kind]} 不需要编排题目编号`);
        const plan = await this.numberProblems(profile, requireTeam(action.team, profile), await this.requireProblemDirs(action.dirs));
        return { ok: true, message: `编号：${plan.items.map(({ id }) => id).join('、')}`, nextIds: plan };
    }
    /**
     * Ids for problems that are new on an OJ. With a rule on the connection, all of them follow it.
     * Otherwise a problem keeps the `pid` of its `spec.json`, and the rest continue the ids found on the OJ.
     */
    async numberProblems(profile, team, dirs) {
        const online = await this.readOnlineIds(profile, team);
        const local = (await this.problems()).flatMap((problem) => problem.publications.filter((entry) => isPublishedAt(entry, profile, team)).map((entry) => entry.pid));
        const detected = profile.idRule === undefined ? detectRule(online.ids) : undefined;
        const from = profile.idRule ?? detected ?? DEFAULT_RULE;
        const problems = await Promise.all(dirs.map(async (dir) => {
            const spec = await readJsonFile(join(dir, 'spec.json'));
            const { pid, difficulty } = isRecord(spec) ? spec : {};
            return {
                path: this.toRootRelative(dir), difficulty: typeof difficulty === 'number' ? difficulty : undefined,
                own: profile.idRule === undefined && ['string', 'number'].includes(typeof pid) ? String(pid).trim() : '',
            };
        }));
        const rest = problems.filter(({ own }) => own === '');
        const { items: numbered, next } = assignIds(profile.kind, from, rest.length === 0 ? problems.slice(0, 1) : rest, [...online.ids, ...local, ...problems.map(({ own }) => own)]);
        const taken = new Set(online.ids.map((id) => id.toLowerCase()));
        let at = 0;
        return {
            items: problems.map(({ own }) => (own === '' ? { ...numbered[at++], origin: 'rule' } : { id: own, origin: 'spec', exists: taken.has(own.toLowerCase()) })),
            next: rest.length === 0 ? numbered[0].id : next, from, source: profile.idRule !== undefined ? 'rule' : detected !== undefined ? 'detected' : 'default',
            checked: online.checked, ...(online.failure === undefined ? {} : { failure: online.failure }),
        };
    }
    /** The problem ids an OJ has, or one team there, without what the OJ puts in front of them. A connection that is not signed in, or a failure, gives none: numbering still works without them. */
    async readOnlineIds(profile, team) {
        const name = `${profile.id} ${team?.id ?? ''} ${tokenName(profile)}`;
        const known = this.onlineIds.get(name);
        if (known !== undefined && Date.now() - known.at < ONLINE_IDS_MS)
            return { ids: known.ids, checked: true };
        let secret;
        try {
            secret = await this.requireSecret(profile);
        }
        catch {
            return { ids: [], checked: false };
        }
        const command = await this.runPublisher(profile, teamArgs(team), secret, { timeoutMs: OJ_TEST_TIMEOUT_MS }, 'list_ids.py');
        const [ids] = takeReport(command, 'ids');
        if (ids === undefined)
            return { ids: [], checked: false, failure: resultLine(command, '读取超时') };
        this.onlineIds.set(name, { at: Date.now(), ids });
        return { ids, checked: true };
    }
    /** Fetch a published problem and compare it with the local one. Nothing on the OJ changes. */
    async ojCompare(action) {
        const { dir, profile, team, args } = await this.publishTarget(action, SYNCOJ_COMPARE);
        if (profile.kind === 'hydro')
            args.push(...languageArgs(profile));
        const secret = await this.requireSecret(profile);
        const checked = await this.check({ kind: 'check', dir });
        if (!checked.ok)
            return checked;
        const startedAt = Date.now();
        const command = await this.runPublisher(profile, args, secret, { timeoutMs: PUBLISH_TIMEOUT_MS }, 'update_problem.py');
        const [comparison, shown] = takeReport(command, 'compare');
        // Also covers problems published from the command line.
        if (comparison !== undefined)
            await this.remember(dir, profile, comparison.pid, comparison.same ? startedAt : 0, team);
        return { ok: command.ok, message: resultLine(command, '核对失败'), command: shown, ...(comparison === undefined ? {} : { comparison }) };
    }
    /**
     * Overwrite a published problem. The script compares again first and stops
     * when either side is no longer what the confirmed differences were based on.
     */
    async ojUpdate(action) {
        const { dir, profile, team, args } = await this.publishTarget(action, SYNCOJ_COMPARE);
        if (typeof action.expect !== 'string' || !/^[0-9a-f]{16}$/.test(action.expect))
            throw new BadRequestError('请先核对线上题目，再确认更新');
        if (profile.kind === 'hydro')
            args.push(...languageArgs(profile));
        args.push('--apply', '--expect', action.expect, '--backup-dir', join(this.homeDir, 'backups'));
        if (action.deleteExtra === true)
            args.push('--delete-extra');
        const secret = await this.requireSecret(profile);
        return this.startJob({ problem: this.toRootRelative(dir), update: true, steps: 6, message: '检查题目' }, placeName(profile, team), async (job) => {
            const checked = await this.check({ kind: 'check', dir });
            if (!checked.ok)
                return { ...job, status: 'failed', message: checked.message, ...(checked.command === undefined ? {} : { command: checked.command }) };
            const startedAt = Date.now();
            const result = await this.runPublishJob(job, 'update_problem.py', profile, args, secret);
            if (result.status === 'ok') {
                // The comparison before this update noted the id on the OJ.
                const known = publicationsOf(dir, []).find((entry) => isPublishedAt(entry, profile, team))?.pid;
                await this.remember(dir, profile, action.pid?.trim() || known, startedAt, team);
            }
            return result;
        });
    }
    /** List the teams the account can publish to, so that the panel can offer them. */
    async ojTeams(action) {
        const profile = await this.requireOjProfile(action.id);
        if (!hasTeams(profile.kind))
            throw new BadRequestError(`${OJ_LABELS[profile.kind]} 不支持团队`);
        profileUrl(profile);
        const command = await this.runPublisher(profile, ['--list-teams'], await this.requireSecret(profile));
        const [teams, shown] = takeReport(command, 'teams');
        return { ok: command.ok, message: resultLine(command, '读取团队失败'), command: shown, ...(teams === undefined ? {} : { teams }) };
    }
    /** List the contests of a SyncOJ server, so that the panel can offer them. */
    async syncojContests(action) {
        const profile = await this.requireSyncoj(action.id);
        const command = await this.runPublisher(profile, ['--list-contests'], await this.requireSecret(profile));
        const [contests, shown] = takeReport(command, 'contests');
        return { ok: command.ok, message: resultLine(command, '读取场次失败'), command: shown, ...(contests === undefined ? {} : { contests }) };
    }
    /**
     * Import problems into a SyncOJ contest. The dry run uploads the
     * package for SyncOJ to review, which leaves the contest unchanged. The script
     * reviews again before writing, and stops at an overwrite or a running contest
     * that the request does not accept.
     */
    async syncojPublish(action) {
        const profile = await this.requireSyncoj(action.profileId);
        if (!Number.isSafeInteger(action.contestId) || action.contestId <= 0)
            throw new BadRequestError('请选择场次');
        if ((action.dir === undefined) === (action.plan === undefined))
            throw new BadRequestError('请指定一道题或一个比赛');
        const plan = action.plan === undefined ? undefined : await this.requireContest(action.plan);
        if (plan?.problems.length === 0)
            throw new BadRequestError(`比赛没有关联题目: ${plan.id}`);
        const dirs = await Promise.all((plan?.problems ?? [action.dir]).map((dir) => this.requireProblemDir(dir)));
        const ident = typeof action.ident === 'string' ? action.ident.trim() : '';
        if (ident !== '' && (plan !== undefined || !/^[A-Za-z0-9_-]{1,64}$/.test(ident)))
            throw new BadRequestError(`题目标识无效: ${ident}`);
        const args = ['--contest', String(action.contestId), '--problem-dir', ...dirs, ...(ident === '' ? [] : [`--ident=${ident}`])];
        const secret = await this.requireSecret(profile);
        const reminders = [];
        const checkAll = async () => {
            for (const dir of dirs) {
                const checked = await this.check({ kind: 'check', dir });
                reminders.push(...warnings(checked.command).map((text) => (plan === undefined ? text : `${this.toRootRelative(dir)}：${text}`)));
                if (!checked.ok)
                    return { ...checked, message: plan === undefined ? checked.message : `${this.toRootRelative(dir)}：${checked.message}` };
            }
            return undefined;
        };
        if (action.dryRun !== false) {
            const failed = await checkAll();
            if (failed !== undefined)
                return failed;
            const command = await this.runPublisher(profile, [...args, '--dry-run'], secret, { timeoutMs: PUBLISH_TIMEOUT_MS });
            const [preview, shown] = takeReport(command, 'preview');
            return { ok: command.ok, message: resultLine(command, '预演失败'), command: shown, ...(preview === undefined ? {} : { preview: { ...preview, reminders } }) };
        }
        if (action.overwrite === true)
            args.push('--allow-overwrite');
        if (action.running === true)
            args.push('--allow-running');
        const subject = plan === undefined ? { problem: this.toRootRelative(dirs[0]) } : { problem: plan.title, contest: plan.id };
        return this.startJob({ ...subject, steps: 5, message: '检查题目' }, placeName(profile), async (job) => {
            const failed = await checkAll();
            if (failed !== undefined)
                return { ...job, status: 'failed', message: failed.message, ...(failed.command === undefined ? {} : { command: failed.command }) };
            const startedAt = Date.now();
            const result = await this.runPublishJob(job, 'publish_problem.py', profile, args, secret);
            // SyncOJ names a problem after its directory unless told otherwise.
            if (result.status === 'ok')
                await Promise.all(dirs.map((dir) => this.remember(dir, profile, ident || basename(dir), startedAt)));
            return result;
        });
    }
    /** Find one SyncOJ connection by id. */
    async requireSyncoj(id) {
        const profile = await this.requireOjProfile(id);
        if (profile.kind !== 'syncoj')
            throw new BadRequestError(`${profile.name || profile.id} 不是 SyncOJ 连接`);
        profileUrl(profile);
        return profile;
    }
    /** Start the one background job allowed at a time. */
    startJob(start, target, work) {
        // Callers must not await between this test and the assignment below, so two requests cannot both start.
        if (this.job?.status === 'running')
            throw new BadRequestError(`正在发布 ${this.job.problem}，请等待完成`);
        const job = { ...start, target, status: 'running', step: 1 };
        this.job = job;
        this.jobDone = this.running.during(`${job.update === true ? '更新' : '发布'} ${job.problem}`, () => work(job)).then((result) => { this.job = result; }, (error) => {
            this.job = { ...job, status: 'failed', message: error instanceof Error ? error.message : String(error) };
        });
        return { ok: true, message: `开始${job.update === true ? `更新 ${job.target} 上的 ${job.problem}` : `发布 ${job.problem} 到 ${job.target}`}`, job };
    }
    /** Create a contest on an OJ from published problems. A dry run contacts nothing. */
    async contestPublish(action) {
        const contest = await this.requireContest(action.id);
        const profile = await this.requireOjProfile(action.profileId);
        profileUrl(profile);
        if (typeof action.start !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(action.start) || Number.isNaN(Date.parse(action.start))) {
            throw new BadRequestError('请填写开始时间');
        }
        const hours = action.durationHours;
        if (typeof hours !== 'number' || !(hours > 0 && hours <= 24 * 365))
            throw new BadRequestError('时长必须大于 0 小时');
        if (CONTEST_RULES[profile.kind].length === 0)
            throw new BadRequestError(`不支持在 ${OJ_LABELS[profile.kind]} 上创建比赛`);
        if (!CONTEST_RULES[profile.kind].includes(action.rule))
            throw new BadRequestError(`${OJ_LABELS[profile.kind]} 不支持这种赛制: ${String(action.rule)}`);
        const team = requireTeam(action.team, profile);
        const pids = await this.contestPids(contest, action.pids, profile, team);
        const args = [`--title=${contest.title}`, `--content=${this.contestDescription(contest, action.start, hours, action.rule)}`, '--start', action.start, '--duration', String(hours), '--rule', action.rule,
            ...(isBasicOj(profile.kind) ? [`--slug=${contest.id}`] : []), ...teamArgs(team), '--pids', ...pids];
        if (action.dryRun !== false) {
            const command = await this.runPublisher(profile, [...args, '--dry-run'], undefined, {}, 'publish_contest.py');
            return { ok: command.ok, message: command.ok ? '预演通过，尚未发送任何内容' : resultLine(command, '预演失败'), command };
        }
        const secret = await this.requireSecret(profile);
        const steps = profile.kind === 'hoj' ? 5 : 4;
        return this.startJob({ problem: contest.title, contest: contest.id, steps, message: '核对参数' }, placeName(profile, team), (job) => this.runPublishJob(job, 'publish_contest.py', profile, args, secret));
    }
    /** The running or most recent analysis of one contest plan; finished ones survive a restart. */
    async analysis(id) {
        const saved = this.analyses.get(id) ?? await readJsonFile(this.analysisFile(id));
        return isRecord(saved) && saved.contest === id ? saved : null;
    }
    /** File name of a saved analysis: plan ids may hold any character. */
    analysisFile(id) {
        return join(this.homeDir, 'analysis', `${createHash('sha256').update(id).digest('hex').slice(0, 16)}.json`);
    }
    /** Analyze a score table, or the results read from an OJ, with `generator/analyze_contest.py`. */
    async contestAnalyze(action) {
        const contest = await this.requireContest(action.id);
        const dirs = await Promise.all(contest.problems.map((dir) => this.requireProblemDir(dir)));
        const script = this.requireScript(join(this.skillsDir, 'generator', 'analyze_contest.py'));
        const { table, keep } = action;
        if (keep !== undefined && !isRecord(keep))
            throw new BadRequestError('keep 必须是 JSON 对象');
        let source;
        // Whose user names the scores carry.
        let owner = { id: TABLE_SOURCE, label: '成绩表格' };
        let fetchResults;
        if (table !== undefined) {
            if (!isRecord(table) || typeof table.data !== 'string')
                throw new BadRequestError('缺少成绩表内容');
            source = basename(requireString(table.name, 'table.name'));
            if (!SCORE_TABLE.test(source))
                throw new BadRequestError('只支持 .csv 与 .xlsx 成绩表，旧版 .xls 请先另存为 .xlsx');
            if (keep?.source !== undefined && keep.source !== TABLE_SOURCE) {
                const profile = await this.requireOjProfile(keep.source);
                owner = { id: profile.id, label: profile.name || profile.id };
            }
        }
        else {
            const profile = await this.requireOjProfile(action.profileId);
            if (isBasicOj(profile.kind))
                throw new BadRequestError(`不支持读取 ${OJ_LABELS[profile.kind]} 的成绩，请选择成绩表文件`);
            if (profile.kind === 'syncoj')
                throw new BadRequestError('SyncOJ 没有读取成绩的接口，请在它的「成绩」页导出 CSV 后选择文件');
            profileUrl(profile);
            const target = requireString(action.contest, 'contest').trim();
            const secret = await this.requireSecret(profile);
            source = profile.name || profile.id;
            owner = { id: profile.id, label: source };
            fetchResults = (file) => this.runPublisher(profile, [`--contest=${target}`, ...(keep === undefined ? [] : ['--names']), '--out', file], secret, {
                timeoutMs: RESULTS_TIMEOUT_MS,
                onStdout: stepListener((_step, _steps, message) => update({ message })),
            }, 'fetch_results.py');
        }
        const last = (await this.analysis(contest.id))?.last;
        // No await between this test and the first update, so two requests cannot both start.
        if (this.analyses.get(contest.id)?.status === 'running')
            throw new BadRequestError(`正在分析 ${contest.title}，请等待完成`);
        let job = { contest: contest.id, status: 'running', message: '读取成绩', ...(last === undefined ? {} : { last }) };
        const update = (change) => {
            job = { ...job, ...change };
            this.analyses.set(contest.id, job);
        };
        update({});
        const token = join(tmpdir(), `aho-analysis-${randomUUID()}`);
        const results = `${token}${table === undefined ? '.json' : extname(source).toLowerCase()}`;
        const reportFile = `${token}-report.json`;
        const scoresFile = `${token}-scores.json`;
        try {
            // The scripts write into existing files, which keeps them unreadable for other users.
            await writeFile(results, table === undefined ? '' : Buffer.from(table.data, 'base64'), { mode: 0o600 });
            if (keep !== undefined)
                await writeFile(scoresFile, '', { mode: 0o600 });
            if (fetchResults !== undefined) {
                const fetched = await fetchResults(results);
                if (!fetched.ok)
                    return this.failAnalysis(update, resultLine(fetched, '读取成绩失败'), fetched);
                update({ message: '统计成绩' });
            }
            const command = await this.runPython(script, [results, ...(dirs.length === 0 ? [] : ['--problems', ...dirs]), '--json', reportFile,
                ...(keep === undefined ? [] : ['--scores', scoresFile, ...(keep.account?.trim() ? [`--account=${keep.account.trim()}`] : [])])]);
            const report = await readJsonFile(reportFile);
            if (!command.ok || report === undefined)
                return this.failAnalysis(update, resultLine(command, '分析失败'), command);
            let message = resultLine(command, '分析完成');
            if (keep !== undefined) {
                const personal = await readJsonFile(scoresFile);
                if (personal === undefined)
                    throw new Error('没有读到每个人的成绩');
                await configTurn(async () => {
                    // A plan deleted in the meantime must not leave its scores behind.
                    if (!(await this.readContests()).some(({ id }) => id === contest.id))
                        return;
                    const today = localDate(new Date().toISOString());
                    await this.scoreStore.save({
                        contest: contest.id, source: owner.id, label: owner.label, problems: contest.problems, contestants: personal.contestants,
                        date: localDate(personal.date) ?? localDate(contest.time) ?? today,
                    });
                });
                message += '，每个人的成绩已保存在本机';
            }
            update({ status: 'ok', message, last: { source, at: new Date().toISOString(), report } });
            await mkdir(join(this.homeDir, 'analysis'), { recursive: true });
            await this.writeJsonAtomic(this.analysisFile(contest.id), job);
            return { ok: true, message, command, ...(keep === undefined ? {} : { state: await this.state() }) };
        }
        catch (error) {
            update({ status: 'failed', message: error instanceof Error ? error.message : String(error) });
            throw error;
        }
        finally {
            await Promise.all([results, reportFile, scoresFile].map((file) => unlink(file).catch(() => undefined)));
        }
    }
    /** What the scores of several contests are read with. */
    async bookContext() {
        const [oj, problems, contests, { topics, levels }] = await Promise.all([this.readOjConfig(), this.problems(), this.readContests(), this.preset(undefined)]);
        return { contests, problems, topics, levels, sources: [...oj.profiles.map(({ id, name }) => ({ id, label: name || id })), { id: TABLE_SOURCE, label: '成绩表格' }] };
    }
    /** Saved scores of all contests, with the students they belong to. */
    async scores() {
        const context = await this.bookContext();
        return this.scoreStore.book(context).catch((error) => {
            throw error instanceof ScoreError ? new BadRequestError(error.message) : error;
        });
    }
    /** Change the saved scores or who the students are. Messages name nobody, because they end up in the log. */
    async changeScores(action) {
        const context = await this.bookContext();
        const { contests } = context;
        const pair = (value) => {
            if (!Array.isArray(value) || value.length !== 2)
                throw new BadRequestError('ids 必须是两个学生');
            return value.map((id) => requireString(id, 'ids[]'));
        };
        let message = '已保存对照表';
        try {
            switch (action.kind) {
                case 'scores-delete':
                    await this.scoreStore.remove(action.id === undefined ? undefined : requireString(action.id, 'id'));
                    message = action.id === undefined ? '已删除全部成绩与对照表' : '已删除这场比赛的成绩';
                    break;
                case 'scores-date':
                    await this.scoreStore.setDate(requireString(action.id, 'id'), requireString(action.date, 'date'));
                    message = '已保存日期';
                    break;
                case 'people-rename':
                    await this.scoreStore.rename(contests, requireString(action.id, 'id'), requireString(action.name, 'name'));
                    break;
                case 'people-merge':
                    await this.scoreStore.merge(contests, pair(action.ids));
                    break;
                case 'people-distinct':
                    await this.scoreStore.keepApart(contests, pair(action.ids));
                    break;
                case 'people-split':
                    await this.scoreStore.split(contests, requireString(action.id, 'id'));
                    break;
                case 'people-import':
                    message = `已导入 ${await this.scoreStore.import(contests, requireString(action.text, 'text'), context.sources)} 个学生`;
                    break;
            }
            return {
                ok: true, message, scores: await this.scoreStore.book(context),
                ...(action.kind === 'scores-delete' ? { state: await this.state() } : {}),
            };
        }
        catch (error) {
            if (error instanceof ScoreError)
                throw new BadRequestError(error.message);
            throw error;
        }
    }
    failAnalysis(update, message, command) {
        update({ status: 'failed', message });
        return { ok: false, message, command };
    }
    /** Problem ids of a contest on the OJ, in contest order. */
    async contestPids(contest, given, profile, team) {
        let pids;
        if (Array.isArray(given) && given.length > 0) {
            pids = given.map((entry) => requireString(entry, 'pids[]').trim());
            if (pids.length !== contest.problems.length)
                throw new BadRequestError(`比赛有 ${contest.problems.length} 道题，填写了 ${pids.length} 个编号`);
        }
        else {
            pids = await Promise.all(contest.problems.map(async (problem) => {
                const dir = await this.requireProblemDir(problem);
                const published = publicationsOf(dir, []).find((entry) => isPublishedAt(entry, profile, team))?.pid ?? '';
                if (published !== '')
                    return published;
                if (profile.kind === 'uoj')
                    throw new BadRequestError(`${problem} 没有从这里发布到 ${profile.name || profile.id}，请先发布，或填写每道题在 UOJ 上的编号`);
                const spec = await readJsonFile(join(dir, 'spec.json'));
                const pid = isRecord(spec) && (typeof spec.pid === 'string' || typeof spec.pid === 'number') ? String(spec.pid).trim() : '';
                if (pid === '')
                    throw new BadRequestError(`${problem} 的 spec.json 没有 pid，请填写每道题在 OJ 上的编号`);
                return pid;
            }));
        }
        if (pids.length === 0)
            throw new BadRequestError(`比赛没有关联题目: ${contest.id}`);
        for (const pid of pids)
            if (!problemIdOf(team).test(pid))
                throw new BadRequestError(`题目编号无效: ${pid}`);
        const repeated = pids.find((pid, index) => pids.indexOf(pid) !== index);
        if (repeated !== undefined)
            throw new BadRequestError(`题目编号重复: ${repeated}`);
        return pids;
    }
    /** Id of the template preset a contest uses. */
    presetOf({ preset }) {
        return preset !== undefined && this.presets.exists(preset) ? preset : this.presets.current();
    }
    /** The description shown on the OJ, from the template of the contest's preset. */
    contestDescription(contest, start, hours, rule) {
        // Read as UTC on both sides, so that the time zone of this machine does not matter.
        const minutes = Math.round(hours * 60);
        const length = [[Math.floor(minutes / 60), '小时'], [minutes % 60, '分钟']];
        const end = new Date(Date.parse(`${start}:00Z`) + hours * 3_600_000).toISOString().slice(0, 16);
        return fillContest(this.presets.detail(this.presetOf(contest)).texts.contest.text, {
            比赛名称: contest.title,
            题数: String(contest.problems.length),
            赛制: RULE_NAMES[rule],
            开始时间: start.replace('T', ' '),
            结束时间: end.replace('T', ' '),
            时长: length.filter(([value]) => value > 0).map(([value, unit]) => `${value} ${unit}`).join(' '),
        });
    }
    /** Find one saved contest plan by id. */
    async requireContest(value) {
        const id = requireString(value, 'id');
        const contest = (await this.readContests()).find((candidate) => candidate.id === id);
        if (contest === undefined)
            throw new BadRequestError(`未找到比赛: ${id}`);
        return contest;
    }
    /** Run a publish script, updating {@link publishJob} from its `[step i/n]` lines. */
    async runPublishJob(job, name, profile, args, secret) {
        let step = job.step;
        const onStdout = stepListener((current, steps, message) => {
            // The job may have steps of its own before the script starts.
            step = current + job.steps - steps;
            this.job = { ...job, step, message };
        });
        // The comparison that ends a publication is also printed as readable lines.
        const [, command] = takeReport(await this.runPublisher(profile, args, secret, { timeoutMs: PUBLISH_TIMEOUT_MS, onStdout }, name), 'compare');
        // A negative exit code means the script was killed or never ran, so the OJ may hold a partial result.
        const failure = command.exitCode < 0 ? '发布中断，结果未知，请先到 OJ 核对再重试' : resultLine(command, '发布失败');
        return command.ok
            ? { ...job, status: 'ok', step: job.steps, message: resultLine(command, '发布完成'), command }
            : { ...job, status: 'failed', step, message: failure, command };
    }
    /** Run the publish script of one OJ, passing the secret through its environment only. */
    async runPublisher(profile, args, secret, options = {}, name = 'publish_problem.py') {
        const bridge = BRIDGES[profile.kind];
        const script = this.requireScript(join(this.skillsDir, bridge.dir, name));
        const env = { ...Object.fromEntries(SCRIPT_CREDENTIALS.map((name) => [name, undefined])), ...secret === undefined ? {} : await this.routeEnv(profile) };
        if (secret !== undefined) {
            env[secret.token ? bridge.token : bridge.password] = secret.value;
        }
        const command = await this.runPython(script, [
            ...(isBasicOj(profile.kind) ? ['--oj', profile.kind] : []),
            '--base', profile.base,
            // SyncOJ tokens carry their own account.
            ...(profile.user === '' || (profile.kind === 'syncoj' && secret?.token !== false) ? [] : ['--user', profile.user]),
            ...args,
        ], { ...options, env });
        if (secret === undefined)
            return command;
        // An OJ error page may echo the request back.
        const redact = (text) => text.split(secret.value).join('***');
        return { ...command, stdout: redact(command.stdout), stderr: redact(command.stderr) };
    }
    /** Upsert one saved contest plan. */
    async contestSave(action) {
        const raw = action.contest;
        if (!isRecord(raw))
            throw new BadRequestError('contest 必须是 JSON 对象');
        const id = requireString(raw.id, 'contest.id');
        const title = requireString(raw.title, 'contest.title');
        if (!Array.isArray(raw.problems))
            throw new BadRequestError('contest.problems 必须是字符串数组');
        const problems = raw.problems.map((entry) => this.toRootRelative(requireString(entry, 'contest.problems[]')));
        const contests = [...await this.readContests()];
        const index = contests.findIndex((candidate) => candidate.id === id);
        // What the caller leaves out stays: agents save the problems without knowing about the cover.
        const { preset, ...cover } = { ...contests[index], ...Object.fromEntries(CONTEST_TEXTS.filter((key) => raw[key] !== undefined).map((key) => [key, raw[key]])) };
        if (preset !== undefined && typeof preset !== 'string')
            throw new BadRequestError('contest.preset 必须是字符串');
        if (preset && !this.presets.exists(preset))
            throw new BadRequestError(`没有这个模板预设：${preset}`);
        const entry = coerceContestEntry({ ...cover, ...(preset ? { preset } : {}), id, title, problems, updatedAt: new Date().toISOString() });
        if (index >= 0)
            contests[index] = entry;
        else
            contests.push(entry);
        await this.writeContests(contests);
        return { ok: true, message: `已保存比赛：${title}`, state: await this.state() };
    }
    /** Pick problems that meet the conditions of each group; the caller saves the plan. */
    async contestPick(action) {
        if (!Array.isArray(action.groups) || action.groups.length === 0 || action.groups.length > 20)
            throw new BadRequestError('选题条件应为 1–20 组');
        if (action.repeat !== undefined && typeof action.repeat !== 'boolean')
            throw new BadRequestError('repeat 必须是布尔值');
        const [problems, contests] = await Promise.all([this.problems(), this.readContests()]);
        const { levels, topics } = await this.preset(action.preset ?? contests.find((contest) => contest.id === action.id)?.preset);
        const groups = action.groups.map(requirePickGroup).map((group) => {
            if (group.level === undefined)
                return group;
            const level = levels.find((entry) => foldTopic(entry.name) === foldTopic(group.level));
            if (level === undefined)
                throw new BadRequestError(`没有难度等级「${group.level}」，可选 ${levels.map((entry) => entry.name).join('、')}`);
            return { ...group, level: level.name, min: level.min, max: level.max };
        });
        const used = contestsByProblem(contests, action.id);
        const picked = pickProblems(problems, groups, used, action.repeat === true, topicResolver(topics));
        const known = new Map(problems.map((problem) => [problem.name, problem]));
        const lines = picked.flatMap(({ problems: names }, index) => [
            `${describeGroup(groups[index])}：${names.length === 0 ? '没有选到' : ''}`,
            ...names.map((name) => {
                const { difficulty, tags } = known.get(name).badges;
                const before = used.get(name) ?? [];
                return `  ${name}（难度 ${difficulty ?? '未填'}${tags.length === 0 ? '' : `，${tags.join('、')}`}${before.length === 0 ? '' : `，用过：${before.join('、')}`}）`;
            }),
        ]);
        const shortages = picked.map((group, index) => shortageText(groups[index], group)).filter((text) => text !== '');
        const total = picked.reduce((sum, group) => sum + group.problems.length, 0);
        const summary = shortages.length === 0 ? `选出 ${total} 道题` : `只选出 ${total} 道题`;
        return { ok: shortages.length === 0, message: [summary, ...lines, ...shortages].join('\n'), picked };
    }
    /** Delete one saved contest plan by id. */
    async contestDelete(action) {
        const id = requireString(action.id, 'id');
        const contests = await this.readContests();
        const kept = contests.filter((candidate) => candidate.id !== id);
        if (kept.length === contests.length)
            throw new BadRequestError(`未找到比赛: ${id}`);
        await this.writeContests(kept);
        this.analyses.delete(id);
        await unlink(this.analysisFile(id)).catch(() => undefined);
        await this.scoreStore.remove(id);
        return { ok: true, message: `已删除比赛：${id}`, state: await this.state() };
    }
    /** Build every deliverable of one saved contest with `generator/build_contest.py`. */
    async contestBuild(action) {
        const contest = await this.requireContest(action.id);
        if (contest.problems.length === 0)
            throw new BadRequestError(`比赛没有关联题目: ${contest.id}`);
        const dirs = [];
        for (const problem of contest.problems) {
            dirs.push(await this.requireProblemDir(problem));
        }
        const script = this.requireScript(join(this.skillsDir, 'generator', 'build_contest.py'));
        const out = join(this.rootDir, 'dist', sanitizeSegment(contest.id));
        const cover = ['subtitle', 'level', 'time'].flatMap((key) => (contest[key] === undefined ? [] : [`--${key}=${contest[key]}`]));
        const command = await this.runPython(script, [
            `--contest=${contest.title}`, `--preset=${this.presetOf(contest)}`, ...cover, '--problems', ...dirs, '--out', out,
        ], { timeoutMs: CONTEST_BUILD_TIMEOUT_MS });
        return {
            ok: command.ok,
            message: command.ok ? `比赛构建完成：${contest.title}（${out}）` : `比赛构建失败：${contest.title}（exit ${command.exitCode}）`,
            command,
        };
    }
    /** Merge the editorials of one saved contest with `generator/merge_solutions.py`. */
    async contestSolutions(action) {
        const contest = await this.requireContest(action.id);
        if (contest.problems.length === 0)
            throw new BadRequestError(`比赛没有关联题目: ${contest.id}`);
        const dirs = await Promise.all(contest.problems.map((problem) => this.requireProblemDir(problem)));
        const script = this.requireScript(join(this.skillsDir, 'generator', 'merge_solutions.py'));
        const out = join(this.rootDir, 'dist', sanitizeSegment(contest.id));
        const command = await this.runPython(script, [`--contest=${contest.title}`, '--problems', ...dirs, '--out', out], { timeoutMs: HEAVY_TIMEOUT_MS });
        // Missing editorials, lost pictures and a missing PDF do not stop the export, so they must be visible without opening the output.
        const warnings = command.stdout.split(/\r?\n/).filter((line) => line.startsWith('[warn] ')).map((line) => line.slice(7));
        return {
            ok: command.ok,
            message: command.ok
                ? [`题解已导出：${contest.title}（${out}）`, ...warnings].join('\n')
                : `题解导出失败：${/\[error\] (.+)/.exec(command.stderr)?.[1] ?? `exit ${command.exitCode}`}`,
            command,
        };
    }
    /** Connect or disconnect one agent environment. */
    async changeEnvironment(action) {
        const { agent } = action;
        const scope = action.scope;
        if (agent === HARNESS_ID)
            return this.changeHarness(action.kind === 'env-install');
        if (!AGENT_IDS.includes(agent))
            throw new BadRequestError(`未知的 agent: ${String(agent)}`);
        if (scope !== 'user' && scope !== 'project')
            throw new BadRequestError(`未知的安装范围: ${String(scope)}`);
        const install = action.kind === 'env-install';
        try {
            const lines = install ? this.environments.install([agent], scope) : this.environments.uninstall([agent], scope);
            return { ok: true, message: [`${agentLabel(agent)} ${install ? '已接入' : '已处理'}`, ...lines].join('\n'), state: await this.state() };
        }
        catch (error) {
            if (!(error instanceof EnvironmentError))
                throw error;
            return { ok: false, message: error.message, state: await this.state() };
        }
    }
    /** Install or remove the DeepSeek Harness plugin; it only exists for the current user. */
    async changeHarness(install) {
        const plugin = new HarnessPlugin();
        try {
            const lines = install ? await plugin.install(this.updater.harnessFlags()) : await plugin.uninstall();
            return { ok: true, message: [`${HARNESS_LABEL} ${install ? '已接入' : '已处理'}，重启它之后生效`, ...lines].join('\n'), state: await this.state() };
        }
        catch (error) {
            if (!(error instanceof EnvironmentError))
                throw error;
            return { ok: false, message: error.message, state: await this.state() };
        }
    }
    /** Change whether test cases that time out are judged again. */
    async saveRetest(action) {
        const { enabled, times } = isRecord(action.settings) ? action.settings : {};
        if (enabled !== undefined && typeof enabled !== 'boolean')
            throw new BadRequestError('重测开关必须是布尔值');
        if (times !== undefined && !isRetestTimes(times))
            throw new BadRequestError('重测次数应为 1 到 100 的整数');
        const rule = saveRetest(this.homeDir, { ...(enabled === undefined ? {} : { enabled }), ...(times === undefined ? {} : { times }) });
        return { ok: true, message: rule.enabled ? '已打开自动重测' : '已关闭自动重测', state: await this.state() };
    }
    /** Change how local judging decides that a solution is too slow. */
    async saveJudging(action) {
        const { limitFactor, wideFactor, onTimeout, standardMs } = isRecord(action.settings) ? action.settings : {};
        if (limitFactor !== undefined && !isJudgingNumber('limitFactor', limitFactor) || wideFactor !== undefined && !isJudgingNumber('wideFactor', wideFactor))
            throw new BadRequestError('倍数应在 1 到 10 之间');
        if (onTimeout !== undefined && !isTimeoutRule(onTimeout))
            throw new BadRequestError('超时的处理方式无效');
        if (standardMs !== undefined && standardMs !== null && !isJudgingNumber('standardMs', standardMs))
            throw new BadRequestError('标准环境的用时应在 100 到 60000 毫秒之间');
        const rule = saveJudging(this.homeDir, {
            ...(limitFactor === undefined ? {} : { limitFactor }),
            ...(wideFactor === undefined ? {} : { wideFactor }),
            ...(onTimeout === undefined ? {} : { onTimeout }),
            ...(standardMs === undefined ? {} : { standardMs }),
        });
        return { ok: true, message: `已保存，${rule.standardMs === null ? '' : '用时按标准环境换算，'}超过时限算超时，到 ${rule.limitFactor} 倍强制结束`, state: await this.state() };
    }
    /** Send an instruction to an agent, take it back, or change whether the panel asks first. */
    instruct(action) {
        if (action.kind === 'inbox-confirm') {
            if (typeof action.confirm !== 'boolean')
                throw new BadRequestError('确认开关必须是布尔值');
            this.inbox.setConfirm(action.confirm);
            return { ok: true, message: action.confirm ? '发送前会先确认' : '以后直接发送，不再确认', inbox: this.inbox.state() };
        }
        if (action.kind === 'inbox-remove') {
            const removed = typeof action.id === 'string' ? this.inbox.remove(action.id) : undefined;
            const message = removed === undefined ? '这条指令已经不在了' : removed === 'withdrawn' ? '已撤回，没有 AI 收到这条指令' : '已移除记录';
            return { ok: true, message, inbox: this.inbox.state() };
        }
        const { label, text, about, to, direct } = action;
        if (typeof text !== 'string' || text.trim() === '')
            throw new BadRequestError('指令不能为空');
        if (text.length > TEXT_LIMIT)
            throw new BadRequestError(`指令不能超过 ${TEXT_LIMIT} 个字符`);
        if (typeof label !== 'string' || label.trim() === '' || label.length > 200)
            throw new BadRequestError('指令缺少标题，或标题过长');
        for (const value of [about, to])
            if (value !== undefined && (typeof value !== 'string' || value.length > 500))
                throw new BadRequestError('指令的题目或接收者不正确');
        const sent = this.inbox.send({
            label: label.trim(), text: text.trim(), ...(about === undefined ? {} : { about }), ...(to === undefined ? {} : { to }),
            ...(direct === true ? { takenBy: to ?? 'DeepSeek Harness' } : {}),
        });
        return { ok: true, message: '已发送', id: sent.id, inbox: this.inbox.state(), ...(direct === true ? { delivery: sent.text } : {}) };
    }
    /** Check for, install, or configure updates of this system. */
    async update(action) {
        try {
            let message = '已保存更新设置';
            if (action.kind === 'update-settings') {
                const { check, auto, channel, source, mirror, proxy } = isRecord(action.settings) ? action.settings : {};
                for (const flag of [check, auto])
                    if (flag !== undefined && typeof flag !== 'boolean')
                        throw new BadRequestError('更新开关必须是布尔值');
                if (channel !== undefined && channel !== 'stable' && channel !== 'beta')
                    throw new BadRequestError('更新通道应为 stable 或 beta');
                if (source !== undefined && !isUpdateSource(source))
                    throw new BadRequestError(`更新来源应为 ${UPDATE_SOURCES.join(' / ')}`);
                for (const text of [mirror, proxy])
                    if (text !== undefined && typeof text !== 'string')
                        throw new BadRequestError('镜像与代理必须是字符串');
                this.updater.configure({ check, auto, channel, source, mirror, proxy });
            }
            else if (action.kind === 'update-later') {
                this.updater.postpone();
                message = '明天再提醒';
            }
            else if (action.kind === 'update-restart') {
                this.restartPanel();
                return { ok: true, message: '正在重启面板' };
            }
            else {
                message = updateSummary(action.kind === 'update-check' ? await this.updater.check() : await this.updater.install());
            }
            return { ok: true, message, state: await this.state() };
        }
        catch (error) {
            if (!(error instanceof EnvironmentError))
                throw error;
            return { ok: false, message: error.message, state: await this.state() };
        }
    }
    /** Self-update facts for the panel; reads local files only. */
    updateState() {
        const state = this.updater.state();
        return { ...state, ask: this.updater.shouldAsk(state), tasks: this.running.tasks(), restartable: this.restart !== undefined };
    }
    /** Count this process as an open panel, so that updates ask first. Calling it again changes nothing. */
    openPanel() {
        this.leavePanel ??= this.running.panel();
        return () => this.closePanel();
    }
    closePanel() {
        this.leavePanel?.();
        this.leavePanel = undefined;
    }
    restartPanel() {
        const { restart } = this;
        if (restart === undefined)
            throw new EnvironmentError('请重新启动 DeepSeek Harness');
        const tasks = this.running.ownTasks();
        if (tasks.length > 0)
            throw new EnvironmentError(`正在进行：${tasks.join('、')}。完成后才能重启`);
        // Let the answer reach the page first.
        setTimeout(restart, RESTART_DELAY_MS);
    }
    // ── discovery ─────────────────────────────────────────────────────────────
    /**
     * Walk the root for directories holding `spec.json`.
     * @returns absolute paths, ordered by relative name.
     */
    async scanProblemDirs() {
        const walk = async (dir, depth) => {
            if (depth > MAX_SCAN_DEPTH)
                return [];
            let entries;
            try {
                entries = await readdir(dir, { withFileTypes: true });
            }
            catch {
                return [];
            }
            // Hidden directories hold installed skill copies, whose examples are not the user's problems.
            const directories = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules');
            directories.sort((left, right) => left.name.localeCompare(right.name));
            const found = await Promise.all(directories.map(async (entry) => {
                const full = join(dir, entry.name);
                return existsSync(join(full, 'spec.json')) ? [full] : walk(full, depth + 1);
            }));
            return found.flat();
        };
        return walk(this.rootDir, 1);
    }
    /**
     * Read the four file-presence and two counting badges of one problem.
     * @param dir - absolute problem directory.
     * @param dataFiles - names inside its `data/` directory.
     * @returns the badge set.
     */
    badgesOf(dir, dataFiles) {
        let spec;
        try {
            // Synchronous on purpose, like the other small reads of the scan: several times faster than the async call.
            spec = JSON.parse(readFileSync(join(dir, 'spec.json'), 'utf8'));
        }
        catch {
            spec = undefined;
        }
        const cases = isRecord(spec) && Array.isArray(spec.cases) ? spec.cases : [];
        // Packages take 0 for "not set", and a number written as text as well.
        const difficulty = isRecord(spec) && ['number', 'string'].includes(typeof spec.difficulty) ? Number(spec.difficulty) : 0;
        const title = isRecord(spec) && typeof spec.title === 'string' ? spec.title.trim() : '';
        const untouched = untouchedFiles(dir);
        const written = (path) => existsSync(join(dir, path)) && !untouched.has(path);
        return {
            hasProblemMd: written('problem.md'),
            hasSolution: written('solution/solution.md'),
            hasStd: STD_SUFFIXES.some((suffix) => written(`std/std${suffix}`)),
            hasSpec: true,
            caseCount: cases.length,
            hasData: dataFiles.some((name) => name.endsWith('.in')),
            ...(title === '' ? {} : { title }),
            ...(difficulty > 0 && difficulty <= MAX_DIFFICULTY ? { difficulty } : {}),
            partial: !passesAsWhole(spec),
            tags: isRecord(spec) && Array.isArray(spec.tags) ? spec.tags.filter((tag) => typeof tag === 'string' && tag.trim() !== '') : [],
        };
    }
    // ── path validation ───────────────────────────────────────────────────────
    /**
     * Resolve a panel-supplied path and require it to be an existing directory inside the root.
     * @param input - absolute path or path relative to the root.
     * @returns the canonical absolute path.
     * @throws {BadRequestError} when the path escapes the root or does not exist.
     */
    async requireInsideDir(input) {
        const raw = requireString(input, 'dir');
        return this.canonicalInside(raw);
    }
    /**
     * Resolve a directory that must also be a problem package.
     * @param input - absolute path or path relative to the root.
     * @returns the canonical absolute path.
     * @throws {BadRequestError} when it is outside the root or holds no `spec.json`.
     */
    async requireProblemDir(input) {
        const dir = await this.requireInsideDir(input);
        if (!existsSync(join(dir, 'spec.json'))) {
            throw new BadRequestError(`不是题目目录（缺少 spec.json）: ${dir}`);
        }
        return dir;
    }
    /**
     * Canonicalize a path and prove it stays inside the workbench root.
     * @param input - absolute path or path relative to the root.
     * @returns the real absolute path.
     * @throws {BadRequestError} when outside the root, missing, or not a directory.
     */
    async canonicalInside(input) {
        const candidate = isAbsolute(input) ? resolve(input) : resolve(this.rootDir, input);
        let real;
        try {
            real = await realpath(candidate);
        }
        catch {
            throw new BadRequestError(`路径不存在: ${input}`);
        }
        if (!await this.isInsideRoot(real)) {
            throw new BadRequestError(`路径不在工作台根目录内: ${input}`);
        }
        if (!(await stat(real)).isDirectory())
            throw new BadRequestError(`不是目录: ${input}`);
        return real;
    }
    /**
     * Lexically convert a path to root-relative form without requiring it to exist.
     * @param input - absolute path or path relative to the root.
     * @returns slash-separated path relative to the root.
     * @throws {BadRequestError} when it escapes the root.
     */
    toRootRelative(input) {
        const candidate = isAbsolute(input) ? resolve(input) : resolve(this.rootDir, input);
        if (!this.lexicallyInsideRoot(candidate)) {
            throw new BadRequestError(`路径不在工作台根目录内: ${input}`);
        }
        const rel = relative(this.rootDir, candidate);
        return rel === '' ? '.' : rel.split(sep).join('/');
    }
    /**
     * Whether an absolute path is lexically inside the root (no existence check).
     * @param candidate - absolute candidate path.
     * @returns whether it is the root or below it.
     */
    lexicallyInsideRoot(candidate) {
        return isInside(this.rootDir, candidate);
    }
    /**
     * Whether a canonical path is inside the canonical root.
     * @param candidate - real absolute path.
     * @returns whether it is the root or below it.
     */
    async isInsideRoot(candidate) {
        let rootReal;
        try {
            rootReal = await realpath(this.rootDir);
        }
        catch {
            rootReal = this.rootDir;
        }
        return isInside(rootReal, candidate);
    }
    /**
     * Locate a bundled Python script and require it to exist.
     * @param script - absolute script path.
     * @returns the same path.
     * @throws {Error} when the packaged skill resources are incomplete.
     */
    requireScript(script) {
        if (!existsSync(script))
            throw new Error(`缺少内置脚本: ${script}`);
        return script;
    }
    // ── command execution ─────────────────────────────────────────────────────
    /**
     * Run one bundled Python script from the workbench root.
     *
     * The child environment forces UTF-8 stdio: the bundled tools print Chinese
     * progress text, and a redirected Windows console would otherwise emit the
     * ANSI code page and garble the panel log.
     * @param script - absolute script path.
     * @param args - argv after the script path.
     * @param options - timeout, output listener, and environment overrides.
     * @returns the captured command result.
     */
    runPython(script, args, options = {}) {
        const cwd = existsSync(this.rootDir) ? this.rootDir : process.cwd();
        const env = {
            ...process.env,
            PYTHONIOENCODING: 'utf-8',
            PYTHONUTF8: '1',
            PYTHONUNBUFFERED: '1',
            ...options.env,
        };
        return runCommand(this.python, [script, ...args], { timeoutMs: COMMAND_TIMEOUT_MS, ...options, cwd, env });
    }
    /**
     * Reveal one directory in the platform file manager, detached from the host.
     * @param target - canonical absolute directory path.
     */
    async reveal(target) {
        await openDirectory(target, this.openDir).catch((error) => { throw new Error(`无法打开目录（${error.message}）`); });
    }
    // ── credentials ───────────────────────────────────────────────────────────
    /** Find one OJ profile by id. */
    async requireOjProfile(value) {
        const id = requireString(value, 'id');
        const profile = (await this.readOjConfig()).profiles.find((entry) => entry.id === id);
        if (profile === undefined)
            throw new BadRequestError(`未找到 OJ 配置: ${id}`);
        return profile;
    }
    /** Resolve the credential of one OJ profile. What was entered in the panel goes before the environment. */
    async requireSecret(profile) {
        const password = this.passwords.get(tokenName(profile));
        if (password !== undefined)
            return { value: password, token: false };
        const entered = await this.credentials.resolve(tokenName(profile));
        if (this.vault.has(tokenName(profile))) {
            return entered !== undefined && await this.stillSignedIn(profile, { value: entered, token: true }) ? { value: entered, token: true } : this.renewLogin(profile);
        }
        if (entered !== undefined)
            return { value: entered, token: true };
        const name = profile.credentialEnv;
        const value = name === '' ? undefined : await this.credentials.resolve(name);
        if (value === undefined)
            throw new BadRequestError(`${profile.name || profile.id} 还没有登录，请在 OJ 页登录${name === '' ? '' : `，或设置环境变量 ${name} 后重启`}`);
        return { value, token: profile.user === '' || profile.kind === 'syncoj' };
    }
    /** Whether a login still works. When the OJ cannot be reached the login is not to blame, and the operation itself will report that. */
    async stillSignedIn(profile, login) {
        const name = tokenName(profile);
        if (Date.now() - (this.checkedAt.get(name) ?? 0) < LOGIN_TRUST_MS)
            return true;
        const command = await this.runPublisher(profile, ['--check-login'], login);
        if (command.ok)
            this.checkedAt.set(name, Date.now());
        return command.ok || isUnreachable(resultLine(command, ''));
    }
    /** Sign in again with the remembered password. One that is refused is not sent again, since OJs lock accounts after repeated failures. */
    renewLogin(profile) {
        const name = tokenName(profile);
        const label = profile.name || profile.id;
        const running = this.renewals.get(name);
        if (running !== undefined)
            return running;
        const renew = async () => {
            const refusal = this.refused.get(name);
            if (refusal !== undefined)
                throw new BadRequestError(refusal);
            const password = await this.vault.get(name).catch((error) => { throw new BadRequestError(`取不出 ${label} 记住的密码（${error.message}），请在 OJ 页重新登录`); });
            const { ok, message, login } = await this.exchange(profile, password);
            if (!ok) {
                const reason = `${label} 自动重新登录失败：${message}`;
                if (isUnreachable(message))
                    throw new BadRequestError(reason);
                this.refused.set(name, `${reason}。请在 OJ 页重新登录`);
                throw new BadRequestError(this.refused.get(name));
            }
            await this.keepLogin(profile, login);
            return login;
        };
        const renewal = renew().finally(() => this.renewals.delete(name));
        this.renewals.set(name, renewal);
        return renewal;
    }
    /** Environment that makes the scripts take the route chosen for one OJ. */
    async routeEnv(profile) {
        if (profile.route === undefined)
            return {};
        const set = (names, value) => Object.fromEntries(names.flatMap((name) => [[name, value], [name.toUpperCase(), value]]));
        if (profile.route === 'direct')
            return { ...set(['http_proxy', 'https_proxy', 'all_proxy'], undefined), ...set(['no_proxy'], '*') };
        let proxy = profile.proxy;
        if (proxy === undefined) {
            const found = await this.runPython(this.requireScript(join(this.skillsDir, 'generator', 'net_route.py')), [profileUrl(profile).href, '--system-proxy'], { timeoutMs: OJ_TEST_TIMEOUT_MS });
            if (!found.ok)
                throw new BadRequestError(`${profile.name || profile.id}：${resultLine(found, '没有找到系统代理')}`);
            proxy = found.stdout.trim();
        }
        return { ...set(['http_proxy', 'https_proxy'], proxy), ...set(['no_proxy'], undefined) };
    }
    /** Drop what signing in from the panel left behind. */
    async forgetLogin(profile) {
        this.passwords.delete(tokenName(profile));
        await this.credentials.unset(tokenName(profile));
        this.checkedAt.delete(tokenName(profile));
        this.refused.delete(tokenName(profile));
        await this.vault.delete(tokenName(profile)).catch((error) => { throw new BadRequestError(`记住的密码没有清除，可以再试一次：${error.message}`); });
    }
    /** Whether each OJ profile has a credential. */
    async describeCredentials(oj) {
        return Object.fromEntries(await Promise.all(oj.profiles.map(async (profile) => {
            const entered = this.passwords.has(tokenName(profile)) ? { configured: true, source: 'memory' } : await this.credentials.describe(tokenName(profile));
            if (this.vault.has(tokenName(profile)))
                return [profile.id, { configured: true, signedIn: true, remembered: true }];
            if (entered.configured)
                return [profile.id, { ...entered, signedIn: true }];
            return [profile.id, profile.credentialEnv === '' ? { configured: false } : await this.credentials.describe(profile.credentialEnv)];
        })));
    }
    // ── persistence ───────────────────────────────────────────────────────────
    /** Absolute path of the OJ configuration file. */
    get ojFile() {
        return join(this.homeDir, 'oj.json');
    }
    /** Absolute path of the contest configuration file. */
    get contestsFile() {
        return join(this.homeDir, 'contests.json');
    }
    /**
     * Read the persisted OJ configuration, tolerating a missing or corrupt file.
     * @returns the normalized configuration.
     */
    async readOjConfig() {
        const raw = await readJsonFile(this.ojFile);
        if (!isRecord(raw))
            return { profiles: [], activeProfileId: '' };
        const profiles = [];
        if (Array.isArray(raw.profiles)) {
            for (const entry of raw.profiles) {
                const profile = coerceOjProfile(entry);
                if (profile !== undefined)
                    profiles.push(profile);
            }
        }
        const active = typeof raw.activeProfileId === 'string' ? raw.activeProfileId : '';
        return { profiles, activeProfileId: profiles.some((profile) => profile.id === active) ? active : '' };
    }
    /**
     * Persist the OJ configuration atomically.
     * @param config - the complete configuration to store.
     */
    async writeOjConfig(config) {
        await this.writeJsonAtomic(this.ojFile, config);
        this.onlineIds.clear();
    }
    /**
     * Read the persisted contest list, tolerating a missing or corrupt file.
     * @returns the normalized contest list.
     */
    async readContests() {
        const raw = await readJsonFile(this.contestsFile);
        const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.contests) ? raw.contests : [];
        const contests = [];
        for (const entry of list) {
            const contest = coerceContestEntry(entry);
            if (contest !== undefined)
                contests.push(contest);
        }
        return contests;
    }
    /**
     * Persist the contest list atomically.
     * @param contests - the complete list to store.
     */
    async writeContests(contests) {
        await this.writeJsonAtomic(this.contestsFile, contests);
    }
    /**
     * Write JSON through a sibling temporary file plus rename, so a crash cannot
     * leave a half-written configuration behind.
     * @param file - destination path.
     * @param value - JSON-serializable value.
     */
    async writeJsonAtomic(file, value) {
        await mkdir(this.homeDir, { recursive: true });
        // Reading treats a damaged file as empty, so keep the original before replacing it.
        if (existsSync(file) && await readJsonFile(file) === undefined)
            await copyFile(file, `${file}.bak`);
        const tmp = `${file}.${randomUUID()}.tmp`;
        await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
        try {
            await rename(tmp, file);
        }
        catch (error) {
            await unlink(tmp).catch(() => undefined);
            throw error;
        }
    }
}
/** What an agent needs to know before it writes something new, as the status tools report it. */
export function presetSummary({ id, name, series, rules, parts, levels, texts }) {
    const { cppStandard, optimize, timeFactors, languages, timeMs, memoryMb, hours: _, ...defaults } = rules;
    const statement = { ...(parts.hide.length === 0 ? {} : { hide: parts.hide }), ...(parts.misleading ? { misleading: true } : {}) };
    const labels = (hidden) => Object.keys(STATEMENT_PARTS).filter((key) => parts.hide.includes(key) === hidden).map((key) => STATEMENT_PARTS[key]).join('、');
    return {
        preset: { id, name, series: SERIES[series].label, ...defaults, languages: languages.map((key) => CONTEST_LANGUAGES[key]).join('、'), defaultTime: `${timeMs}ms`, defaultMemory: `${memoryMb}m`, levels: levels.map((level) => `${level.name} ${level.min}–${level.max}`).join('，') },
        // Goes into `spec.json` of a new problem as it is.
        newProblem: { compile: { cpp: `-${optimize} -std=${cppStandard} -static` }, timeFactors, ...(Object.keys(statement).length === 0 ? {} : { statement }) },
        statementParts: { write: labels(false), leaveOut: labels(true), misleading: parts.misleading },
        ...(texts.code.text === '' ? {} : { codeTemplate: texts.code.path }),
        editorialTemplate: texts.editorial.path,
        statementTemplate: texts.statement.path,
        requirements: texts.requirements.path,
        misleadingTemplate: texts.misleading.path,
    };
}
/** Topics that new problems may use, one line per group with the difficulty after each name. */
export function topicLines(topics) {
    const groups = new Map();
    for (const topic of topics)
        if (topic.included)
            groups.set(topic.group, [...groups.get(topic.group) ?? [], `${topic.name} ${topic.difficulty}`]);
    return [...groups].map(([group, names]) => `${group}：${names.join('、')}`);
}
/** The text that would become public, what is wrong with it, and where to paste it once nothing is. */
export function similarText({ ok, text, errors, warnings, sites }) {
    return [
        ...(text === '' ? [] : [`将要公开的文字：\n\n${text}\n`]),
        ...warnings.map((entry) => `[warn] ${entry}`),
        ...errors.map((entry) => `[error] ${entry}`),
        ...(ok ? ['可以查重的网站，需要自己粘贴并搜索：', ...sites.map((site) => `  ${site.name}  ${site.url}\n    ${site.note}`)] : []),
    ].join('\n');
}
/** Read the team of a request, if any. */
function requireTeam(value, profile) {
    if (value === undefined || value === null)
        return undefined;
    if (!hasTeams(profile.kind))
        throw new BadRequestError(`${OJ_LABELS[profile.kind]} 不支持团队`);
    if (!isRecord(value) || !Number.isSafeInteger(value.id) || value.id <= 0)
        throw new BadRequestError('请选择团队');
    const name = typeof value.name === 'string' ? value.name.trim().slice(0, 100) : '';
    return { id: value.id, name: name || String(value.id) };
}
/** Arguments that point a script at a team. */
function teamArgs(team) {
    return team === undefined ? [] : ['--gid', String(team.id)];
}
/** What a problem id can look like there. */
function problemIdOf(team) {
    return team === undefined ? PROBLEM_ID : TEAM_PROBLEM_ID;
}
/** Parse the base URL of one OJ profile, accepting only http(s). */
function profileUrl(profile) {
    if (profile.base.trim() === '')
        throw new BadRequestError(`OJ 配置缺少 base URL: ${profile.id}`);
    let url;
    try {
        url = new URL(profile.base);
    }
    catch {
        throw new BadRequestError(`OJ 配置的 base URL 无效: ${profile.base}`);
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new BadRequestError(`OJ 配置的 base URL 必须是 http(s): ${profile.base}`);
    }
    return url;
}
/**
 * Take the `[tag] {json}` line out of a script's output.
 * @param command - finished script run.
 * @param tag - name of the report.
 * @returns the parsed report, and the run without that line for display.
 */
function takeReport(command, tag) {
    const prefix = `[${tag}] `;
    const lines = command.stdout.split(/\r?\n/);
    const line = lines.find((entry) => entry.startsWith(prefix));
    if (!command.ok || line === undefined)
        return [undefined, command];
    return [JSON.parse(line.slice(prefix.length)), { ...command, stdout: lines.filter((entry) => entry !== line).join('\n') }];
}
/** The `[warn]` lines of a script. */
function warnings(command) {
    return [...(command?.stdout ?? '').matchAll(/^\s*\[warn\] (.+?)\r?$/gm)].map((match) => match[1]);
}
/** Why a script failed, on one line. */
function failureText(command, fallback) {
    const lines = `${command?.stdout ?? ''}\n${command?.stderr ?? ''}`.split(/\r?\n/).filter((line) => /^\s*\[error\] /.test(line));
    return lines.length === 0 ? fallback : lines.map((line) => line.replace(/^\s*\[error\] /, '')).join('；');
}
/** Suffix of a passed check that still has something to look at. */
function reminderCount(command) {
    const count = warnings(command).length;
    return count === 0 ? '' : `，有 ${count} 条提醒`;
}
/**
 * Read the `[step i/n] text` lines a script prints, however its output is split into chunks.
 * @param onStep - receives the step, the number of steps, and the text.
 * @returns a listener for {@link RunOptions.onStdout}.
 */
function stepListener(onStep) {
    let buffered = '';
    return (chunk) => {
        const lines = (buffered + chunk).split('\n');
        buffered = lines.pop() ?? '';
        for (const line of lines) {
            const match = /^\[step (\d+)\/(\d+)\] (.+)$/.exec(line.trim());
            if (match !== null)
                onStep(Number(match[1]), Number(match[2]), match[3]);
        }
    };
}
/** Last `[ok]` line of a successful script, or the `[error]` line of a failed one. */
function resultLine(command, fallback) {
    const [output, tag] = command.ok ? [command.stdout, '[ok] '] : [command.stderr, '[error] '];
    const line = output.split(/\r?\n/).filter((entry) => entry.startsWith(tag)).at(-1);
    return line === undefined ? fallback : line.slice(tag.length);
}
/**
 * Whether `candidate` is the root itself or lies under it.
 * @param root - absolute root path.
 * @param candidate - absolute candidate path.
 * @returns whether the candidate is contained.
 */
function isInside(root, candidate) {
    const rel = relative(root, candidate);
    if (rel === '')
        return true;
    return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}
/**
 * Replace characters that are unsafe in a single path segment.
 * @param value - raw segment.
 * @returns a filesystem-safe segment.
 */
function sanitizeSegment(value) {
    const safe = value.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '');
    return safe === '' ? 'contest' : safe;
}
/** Whether a value names a supported OJ kind. */
function isOjKind(value) {
    return typeof value === 'string' && Object.hasOwn(OJ_LABELS, value);
}
/**
 * Validate and normalize one panel-supplied OJ profile.
 * Unknown fields are dropped, so a secret accidentally sent by the panel never
 * reaches disk.
 * @param value - candidate profile.
 * @returns the normalized profile.
 * @throws {BadRequestError} when a required field is missing or invalid.
 */
function normalizeOjProfile(value) {
    if (!isRecord(value))
        throw new BadRequestError('profile 必须是 JSON 对象');
    const id = requireString(value.id, 'profile.id');
    const kind = value.kind;
    if (!isOjKind(kind))
        throw new BadRequestError(`profile.kind 必须是 ${Object.keys(OJ_LABELS).join('、')} 之一: ${String(kind)}`);
    const base = typeof value.base === 'string' ? value.base.trim() : '';
    if (base !== '') {
        let url;
        try {
            url = new URL(base);
        }
        catch {
            throw new BadRequestError(`profile.base 不是有效 URL: ${base}`);
        }
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            throw new BadRequestError(`profile.base 必须是 http(s) URL: ${base}`);
        }
    }
    const credentialEnv = typeof value.credentialEnv === 'string' ? value.credentialEnv.trim() : '';
    if (credentialEnv !== '' && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(credentialEnv)) {
        throw new BadRequestError(`profile.credentialEnv 必须是环境变量名: ${credentialEnv}`);
    }
    return {
        id,
        kind,
        name: typeof value.name === 'string' ? value.name.trim() : '',
        base,
        user: typeof value.user === 'string' ? value.user.trim() : '',
        credentialEnv,
        ...normalizeRoute(value),
        ...normalizeIdRule(kind, value.idRule),
    };
}
/** Check the id rule of a profile sent by the panel. */
function normalizeIdRule(kind, value) {
    const idRule = typeof value === 'string' ? value.trim() : '';
    if (idRule === '' || !choosesIds(kind))
        return {};
    const problem = ruleProblem(kind, idRule);
    if (problem !== undefined)
        throw new BadRequestError(problem);
    return { idRule };
}
/** Check the route of a profile sent by the panel. */
function normalizeRoute({ route, proxy }) {
    if (route === undefined)
        return {};
    if (route !== 'direct' && route !== 'proxy')
        throw new BadRequestError('profile.route 必须是 direct 或 proxy');
    if (route === 'direct' || proxy === undefined || proxy === '')
        return { route };
    if (typeof proxy !== 'string')
        throw new BadRequestError('profile.proxy 必须是字符串');
    let address;
    try {
        address = normalizeProxy(proxy);
    }
    catch (error) {
        throw new BadRequestError(error.message);
    }
    if (!address.startsWith('http://'))
        throw new BadRequestError('连接 OJ 只支持 HTTP 代理，请填写代理软件的 HTTP 端口，例如 http://127.0.0.1:7890');
    return { route, proxy: address };
}
/** Tells a script which languages stand for the local ones. Updates need it only for Hydro, whose packages hold a time limit for each language. */
function languageArgs({ languages }) {
    return languages === undefined ? [] : ['--languages', JSON.stringify({ submit: languages.submit, ids: languages.ids })];
}
/** The languages saved with a connection, ignoring what is not usable. */
function coerceLanguages(kind, value) {
    if (!isRecord(value) || !mapsLanguages(kind) || !Array.isArray(value.online) || typeof value.readAt !== 'string')
        return {};
    const choice = readChoice(value);
    if (typeof choice === 'string')
        return {};
    const online = value.online.flatMap((entry) => (!isRecord(entry) || typeof entry.id !== 'string' || entry.id === '' ? []
        : [{ id: entry.id, name: typeof entry.name === 'string' ? entry.name : entry.id, command: typeof entry.command === 'string' ? entry.command : '' }]));
    return { languages: { ...choice, online, readAt: value.readAt } };
}
/** Whether a script failed because the OJ could not be reached or was out of order, not because of the login. */
function isUnreachable(message) {
    return /本次(?:直连|经过代理)|HTTP 5\d\d/.test(message);
}
/** Name a cookie or token entered in the panel is stored under. It changes with the server and the account, so it is never sent to another one. */
function tokenName({ id, kind, base, user }) {
    return `AHO_LOGIN_${createHash('sha256').update(JSON.stringify([id, kind, base, user])).digest('hex').slice(0, 24).toUpperCase()}`;
}
function isWritable(name) {
    return WRITABLE_CREDENTIAL.test(name) || isLegacyCredential(name);
}
function requireWritable(name) {
    if (!isWritable(name)) {
        throw new BadRequestError(`面板只能管理以 OJ 名（如 HYDRO_、QDUOJ_）或 AHO_ 开头的大写凭据名，当前是「${name}」；请修改凭据名，或自行设置该环境变量`);
    }
}
/** The cookie or token in text pasted into the panel. */
function findLogin(kind, pasted) {
    try {
        return readLogin(kind, pasted);
    }
    catch (error) {
        throw new BadRequestError(error.message);
    }
}
/** A password, cookie or token typed into the panel. */
function requireCredential(value, field) {
    const text = requireString(value, field);
    if (/[\r\n]/.test(text))
        throw new BadRequestError('凭据不能包含换行');
    return text;
}
/**
 * Coerce one persisted profile, ignoring corrupt rows.
 * @param value - candidate value from disk.
 * @returns the profile, or `undefined` when unusable.
 */
function coerceOjProfile(value) {
    if (!isRecord(value))
        return undefined;
    if (typeof value.id !== 'string' || value.id === '')
        return undefined;
    const kind = isOjKind(value.kind) ? value.kind : 'hydro';
    return {
        id: value.id,
        kind,
        name: typeof value.name === 'string' ? value.name : '',
        base: typeof value.base === 'string' ? value.base : '',
        user: typeof value.user === 'string' ? value.user : '',
        credentialEnv: typeof value.credentialEnv === 'string' ? value.credentialEnv : '',
        ...(value.route === 'direct' || value.route === 'proxy' ? { route: value.route } : {}),
        ...(value.route === 'proxy' && typeof value.proxy === 'string' ? { proxy: value.proxy } : {}),
        ...(typeof value.idRule === 'string' && choosesIds(kind) && ruleProblem(kind, value.idRule) === undefined ? { idRule: value.idRule } : {}),
        ...coerceLanguages(kind, value.languages),
    };
}
/** Optional text fields of a contest plan. */
const CONTEST_TEXTS = ['preset', 'subtitle', 'level', 'time'];
/**
 * Coerce one persisted contest entry, ignoring corrupt rows.
 * @param value - candidate value from disk.
 * @returns the entry, or `undefined` when unusable.
 */
function coerceContestEntry(value) {
    if (!isRecord(value))
        return undefined;
    if (typeof value.id !== 'string' || value.id === '')
        return undefined;
    if (typeof value.title !== 'string')
        return undefined;
    const problems = Array.isArray(value.problems)
        ? value.problems.filter((entry) => typeof entry === 'string')
        : [];
    return {
        id: value.id,
        title: value.title,
        problems,
        ...Object.fromEntries(CONTEST_TEXTS.flatMap((key) => (typeof value[key] === 'string' && value[key].trim() !== '' ? [[key, value[key].trim()]] : []))),
        updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
    };
}
//# sourceMappingURL=service.js.map