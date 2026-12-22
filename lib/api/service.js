/**
 * Workbench host service: problem discovery, Python tool execution, and local
 * OJ/contest persistence.
 *
 * The service owns every effectful operation behind the `/oi-workbench/api`
 * routes. It never writes credentials to its own files: an OJ profile keeps only
 * the credential NAME, and the {@link CredentialStore} resolves it per use.
 *
 * @module @muyangplus/oi-workbench/api/service
 */
import { execFile, spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync } from 'node:fs';
import { mkdir, readFile, readdir, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_LABELS } from './contract.js';
import { ProcessCredentials } from './credentials.js';
import { AGENT_IDS, EnvironmentError, EnvironmentManager, agentLabel, defaultHomeDir } from './environments.js';
import { updateSummary, Updater } from './update.js';
import { listNames, packagePath, problemStages } from './progress.js';
/** Package root, resolved from `lib/api/service.js`. */
const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Default location of the bundled skill resources. */
const DEFAULT_SKILLS_DIR = join(PACKAGE_ROOT, 'skills', 'oi-workbench');
/** Skill id this plugin serves. */
const SKILL_NAME = 'oi-workbench';
/** Timeout of every spawned Python tool, in milliseconds. */
const COMMAND_TIMEOUT_MS = 120_000;
/** Timeout of one publication: large packages take a while to upload and import. */
const PUBLISH_TIMEOUT_MS = 15 * 60_000;
/** Names the panel may write, so it cannot replace an unrelated key such as the model API key. */
const WRITABLE_CREDENTIAL = /^(?:HYDRO|HOJ|OIWB)_[A-Z0-9_]+$/;
/** Credential variables the publish scripts read; only the one in use is passed on. */
const SCRIPT_CREDENTIALS = ['HYDRO_PASSWORD', 'HYDRO_COOKIE', 'HOJ_PASSWORD', 'HOJ_TOKEN'];
/** Kept tail length of each captured stream, to bound host memory. */
const MAX_OUTPUT_CHARS = 200_000;
/** Timeout of one OJ reachability probe, in milliseconds. */
const OJ_TEST_TIMEOUT_MS = 8_000;
/** Deepest directory level scanned for problem packages, relative to the root. */
const MAX_SCAN_DEPTH = 4;
/** Description used when `SKILL.md` carries no usable frontmatter description. */
const FALLBACK_SKILL_DESCRIPTION = 'OI 出题工作台：知识点锁定、数据构造、本地评测、打包与 Hydro/HOJ 发布';
/** Raised for a request the panel got wrong; the route layer maps it to HTTP 400. */
export class BadRequestError extends Error {
    constructor(message) {
        super(message);
        this.name = 'BadRequestError';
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
/**
 * Keep the tail of an oversized captured stream and mark the elision.
 * @param text - captured output.
 * @returns text no longer than {@link MAX_OUTPUT_CHARS}.
 */
function truncate(text) {
    if (text.length <= MAX_OUTPUT_CHARS)
        return text;
    return `…(输出过长，已截断前 ${text.length - MAX_OUTPUT_CHARS} 字符)\n${text.slice(-MAX_OUTPUT_CHARS)}`;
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
 * Assemble one {@link CommandResult} from an execFile-shaped outcome.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param startedAt - epoch milliseconds when the run started.
 * @param timeout - enforced timeout, reported on a timeout failure.
 * @param error - execFile error, or `null` on success.
 * @param stdout - captured standard output.
 * @param stderr - captured standard error.
 * @returns the normalized command result.
 */
function commandResult(command, args, startedAt, timeout, error, stdout, stderr) {
    const timedOut = error !== null
        && (error.killed === true
            // `signal` is null, not undefined, when the command simply exited with a non-zero code.
            || typeof error.signal === 'string');
    const rawCode = error?.code;
    const exitCode = error === null ? 0 : typeof rawCode === 'number' ? rawCode : -1;
    let errText = stderr;
    if (timedOut)
        errText += `\n[timeout] 命令超过 ${timeout}ms 被终止`;
    else if (error !== null && errText.trim() === '')
        errText = error.message;
    return {
        ok: error === null,
        exitCode,
        stdout: truncate(stdout),
        stderr: truncate(errText),
        durationMs: Date.now() - startedAt,
        argv: [command, ...args],
    };
}
/**
 * Whether a spawn failure means the host forbids piped stdio.
 *
 * The DSH Windows sandbox denies pipe creation for child processes, so
 * `execFile` — which always pipes — fails with `EPERM` before the program ever
 * starts. That is the documented sandbox boundary, not a tool failure, so the
 * capture moves to regular files instead.
 * @param error - the spawn/execFile failure.
 * @returns whether the fallback capture should be attempted.
 */
function isPipeDenial(error) {
    const code = error?.code;
    return code === 'EPERM' || code === 'EACCES';
}
/**
 * Run one command with regular-file capture instead of pipes.
 *
 * Identical contract to the `execFile` path (argv, timeout, truncation), but the
 * child writes standard output and standard error into session temp files that
 * are read back and removed afterwards.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param options - working directory and timeout.
 * @param startedAt - epoch milliseconds when the run started.
 * @returns the captured result.
 */
function runCommandWithFiles(command, args, options, startedAt) {
    const timeout = options.timeoutMs ?? COMMAND_TIMEOUT_MS;
    const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const stdoutFile = join(tmpdir(), `oiwb-${token}.out`);
    const stderrFile = join(tmpdir(), `oiwb-${token}.err`);
    return (async () => {
        let stdoutFd;
        let stderrFd;
        try {
            stdoutFd = openSync(stdoutFile, 'w');
            stderrFd = openSync(stderrFile, 'w');
        }
        catch (error) {
            return commandResult(command, args, startedAt, timeout, error instanceof Error ? error : new Error(String(error)), '', '');
        }
        return await new Promise((resolveResult) => {
            let settled = false;
            let timedOut = false;
            let spawnError = null;
            const releaseFiles = async () => {
                try {
                    closeSync(stdoutFd);
                }
                catch { /* already closed */ }
                try {
                    closeSync(stderrFd);
                }
                catch { /* already closed */ }
                const stdoutText = await readFile(stdoutFile, 'utf8').catch(() => '');
                const stderrText = await readFile(stderrFile, 'utf8').catch(() => '');
                await unlink(stdoutFile).catch(() => undefined);
                await unlink(stderrFile).catch(() => undefined);
                return [stdoutText, stderrText];
            };
            let child;
            try {
                child = spawn(command, [...args], {
                    ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
                    env: options.env ?? process.env,
                    stdio: ['ignore', stdoutFd, stderrFd],
                    windowsHide: true,
                });
            }
            catch (error) {
                const spawnFailure = error instanceof Error ? error : new Error(String(error));
                void releaseFiles().then(([stdoutText, stderrText]) => {
                    resolveResult(commandResult(command, args, startedAt, timeout, spawnFailure, stdoutText, stderrText));
                });
                return;
            }
            const timer = setTimeout(() => {
                timedOut = true;
                child.kill();
            }, timeout);
            const finish = async (exitCode) => {
                if (settled)
                    return;
                settled = true;
                clearTimeout(timer);
                const [stdoutText, stderrText] = await releaseFiles();
                if (timedOut) {
                    const timeoutError = Object.assign(new Error(`命令超过 ${timeout}ms`), { killed: true });
                    resolveResult(commandResult(command, args, startedAt, timeout, timeoutError, stdoutText, stderrText));
                    return;
                }
                if (spawnError !== null) {
                    resolveResult(commandResult(command, args, startedAt, timeout, spawnError, stdoutText, stderrText));
                    return;
                }
                if (exitCode !== null && exitCode !== 0) {
                    const exitError = Object.assign(new Error(`命令退出码 ${exitCode}`), { code: exitCode });
                    resolveResult(commandResult(command, args, startedAt, timeout, exitError, stdoutText, stderrText));
                    return;
                }
                resolveResult(commandResult(command, args, startedAt, timeout, null, stdoutText, stderrText));
            };
            child.once('error', (error) => {
                spawnError = error;
                void finish(null);
            });
            child.once('close', (code) => {
                void finish(code);
            });
        });
    })();
}
/**
 * Run one command asynchronously and capture its bounded output.
 *
 * Prefers `execFile`; when the host denies piped stdio (see
 * {@link isPipeDenial}) the same command is captured through temp files, so the
 * panel keeps working inside a confined sandbox.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param options - working directory and timeout.
 * @returns the captured result; never rejects for a non-zero exit or a timeout.
 */
function runCommand(command, args, options = {}) {
    const timeout = options.timeoutMs ?? COMMAND_TIMEOUT_MS;
    const startedAt = Date.now();
    return new Promise((resolveResult) => {
        const fallback = () => {
            void runCommandWithFiles(command, args, options, startedAt).then(resolveResult);
        };
        const finish = (error, stdout, stderr) => {
            resolveResult(commandResult(command, args, startedAt, timeout, error, stdout, stderr));
        };
        try {
            const child = execFile(command, [...args], {
                ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
                env: options.env ?? process.env,
                timeout,
                maxBuffer: 8 * 1024 * 1024,
                encoding: 'utf8',
                windowsHide: true,
            }, (error, stdout, stderr) => {
                if (error !== null && isPipeDenial(error)) {
                    fallback();
                    return;
                }
                finish(error, String(stdout ?? ''), String(stderr ?? ''));
            });
            if (options.onStdout !== undefined)
                child.stdout?.on('data', options.onStdout);
        }
        catch (error) {
            if (isPipeDenial(error)) {
                fallback();
                return;
            }
            finish(error instanceof Error ? error : new Error(String(error)), '', '');
        }
    });
}
/**
 * Find a Python 3 command. Most Linux and macOS systems only have `python3`; on
 * Windows `python3` is often the Store placeholder.
 * @returns the first candidate that runs, or the preferred name when none does.
 */
export function findPython() {
    if (process.env.OIWB_PYTHON)
        return process.env.OIWB_PYTHON;
    const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];
    return candidates.find((name) => spawnSync(name, ['--version'], { stdio: 'ignore', windowsHide: true }).status === 0) ?? candidates[0];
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
    environments;
    credentials;
    job = null;
    constructor(options) {
        this.rootDir = resolve(options.rootDir);
        const home = options.homeDir ?? process.env.OIWB_HOME ?? defaultHomeDir();
        this.homeDir = resolve(home);
        this.skillsDir = resolve(options.skillsDir ?? DEFAULT_SKILLS_DIR);
        this.python = options.python ?? 'python';
        this.openDir = options.openDir;
        this.host = options.host ?? 'dsh';
        this.credentials = options.credentials ?? new ProcessCredentials();
        this.environments = new EnvironmentManager({ projectDir: this.rootDir, homeDir: this.homeDir });
        this.updater = new Updater({ homeDir: this.homeDir });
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
            contests,
            host: this.host,
            environments: this.environments.list(),
            update: this.updater.state(),
        };
    }
    /**
     * Discover problem packages under the root.
     * @returns one entry per directory holding `spec.json`, ordered by name.
     */
    async problems() {
        const directories = await this.scanProblemDirs();
        return Promise.all(directories.map(async (path) => {
            const dataFiles = listNames(join(path, 'data'));
            const badges = await this.badgesOf(path, dataFiles);
            return { name: relative(this.rootDir, path).split(sep).join('/'), path, badges, stages: problemStages(path, badges, dataFiles) };
        }));
    }
    /**
     * Read the plugin version from the package manifest.
     * @returns the version string, or `''` when unreadable.
     */
    async version() {
        const manifest = await readJsonFile(join(PACKAGE_ROOT, 'package.json'));
        return isRecord(manifest) && typeof manifest.version === 'string' ? manifest.version : '';
    }
    /** The running or most recent publication. */
    get publishJob() {
        return this.job;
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
        switch (action.kind) {
            case 'check': return this.check(action);
            case 'build': return this.build(action);
            case 'judge': return this.judge(action);
            case 'open': return this.open(action);
            case 'oj-save': return this.ojSave(action);
            case 'oj-delete': return this.ojDelete(action);
            case 'oj-set-active': return this.ojSetActive(action);
            case 'oj-test': return this.ojTest(action);
            case 'oj-login': return this.ojLogin(action);
            case 'oj-credential-set':
            case 'oj-credential-clear': return this.changeCredential(action);
            case 'publish': return this.publish(action);
            case 'contest-save': return this.contestSave(action);
            case 'contest-delete': return this.contestDelete(action);
            case 'contest-build': return this.contestBuild(action);
            case 'env-install':
            case 'env-uninstall': return this.changeEnvironment(action);
            case 'update-check':
            case 'update-install':
            case 'update-settings': return this.update(action);
            default:
                throw new BadRequestError(`未知的 action kind: ${String(action.kind)}`);
        }
    }
    // ── actions ───────────────────────────────────────────────────────────────
    /** Run `tools/check_problem.py` against one problem directory. */
    async check(action) {
        const dir = await this.requireProblemDir(action.dir);
        const script = this.requireScript(join(this.skillsDir, 'tools', 'check_problem.py'));
        const command = await this.runPython(script, [dir]);
        const label = basename(dir);
        return {
            ok: command.ok,
            message: command.ok ? `题目检查通过：${label}` : `题目检查失败：${label}（exit ${command.exitCode}）`,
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
            const result = await this.runPython(script, [dir, ...(own === undefined ? ['--target', kind] : []), '--out', out]);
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
        const source = typeof action.source === 'string' && action.source.trim() !== '' ? action.source.trim() : 'std/std.cpp';
        const args = [dir, '--source', source];
        const limit = Number(action.timeLimitMs);
        if (Number.isFinite(limit) && limit > 0)
            args.push('--time', String(Math.round(limit)));
        const command = await this.runPython(script, args);
        const score = /\[result\]\s*([0-9]+\s*\/\s*\d+)/.exec(command.stdout);
        const label = basename(dir);
        return {
            ok: command.ok,
            message: command.ok
                ? `本地评测完成：${label}${score === null ? '' : `，得分 ${score[1].replace(/\s+/g, '')}`}`
                : `本地评测失败：${label}（exit ${command.exitCode}）`,
            command,
        };
    }
    /** Reveal one directory in the platform file manager. */
    async open(action) {
        const dir = await this.requireInsideDir(action.dir);
        await this.reveal(dir);
        return { ok: true, message: `已打开：${dir}` };
    }
    /** Upsert one OJ connection profile (secrets are never persisted). */
    async ojSave(action) {
        const profile = normalizeOjProfile(action.profile);
        const oj = await this.readOjConfig();
        const profiles = [...oj.profiles];
        const index = profiles.findIndex((entry) => entry.id === profile.id);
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
        if (profiles.length === oj.profiles.length)
            throw new BadRequestError(`未找到 OJ 配置: ${id}`);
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
    /** Probe one OJ profile with an unauthenticated GET; only the HTTP status is reported. */
    async ojTest(action) {
        const profile = await this.requireOjProfile(action.id);
        const url = profileUrl(profile);
        const startedAt = Date.now();
        try {
            const response = await fetch(url, {
                method: 'GET',
                redirect: 'follow',
                signal: AbortSignal.timeout(OJ_TEST_TIMEOUT_MS),
            });
            void response.body?.cancel().catch(() => undefined);
            return {
                ok: true,
                message: `${profile.name || profile.id} 可达：HTTP ${response.status}（${Date.now() - startedAt}ms）`,
            };
        }
        catch (error) {
            return {
                ok: false,
                message: `${profile.name || profile.id} 连接失败：${error instanceof Error ? error.message : String(error)}`,
            };
        }
    }
    /** Sign in with the stored credential and report the account; nothing on the OJ changes. */
    async ojLogin(action) {
        const profile = await this.requireOjProfile(action.id);
        profileUrl(profile);
        const command = await this.runPublisher(profile, ['--check-login'], await this.requireSecret(profile));
        return { ok: command.ok, message: resultLine(command, `${profile.name || profile.id} 登录失败`), command };
    }
    /** Store or forget the credential of one OJ profile. */
    async changeCredential(action) {
        const { credentialEnv: name } = await this.requireOjProfile(action.id);
        if (!WRITABLE_CREDENTIAL.test(name)) {
            throw new BadRequestError(`面板只能管理以 HYDRO_、HOJ_ 或 OIWB_ 开头的大写凭据名，当前是「${name}」；请修改凭据名，或自行设置该环境变量`);
        }
        if (action.kind === 'oj-credential-set') {
            const value = requireString(action.value, 'value').trim();
            if (/[\r\n]/.test(value))
                throw new BadRequestError('凭据不能包含换行');
            await this.credentials.set(name, value);
        }
        else {
            await this.credentials.unset(name);
        }
        return { ok: true, message: `${action.kind === 'oj-credential-set' ? '已保存' : '已清除'}凭据 ${name}`, state: await this.state() };
    }
    /**
     * Publish one problem. A dry run answers with the plan; a real run starts a
     * background job, because uploads can outlast one HTTP request.
     */
    async publish(action) {
        const dir = await this.requireProblemDir(action.dir);
        const profile = await this.requireOjProfile(action.profileId);
        profileUrl(profile);
        const pid = typeof action.pid === 'string' ? action.pid.trim() : '';
        if (pid !== '' && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(pid))
            throw new BadRequestError(`题目编号无效: ${pid}`);
        const args = ['--problem-dir', dir];
        if (profile.kind === 'hoj')
            args.push('--direct');
        if (pid !== '')
            args.push(profile.kind === 'hydro' ? '--pid' : '--problem-id', pid);
        if (action.hidden !== false)
            args.push('--hidden');
        if (action.dryRun !== false) {
            const checked = await this.check({ kind: 'check', dir });
            if (!checked.ok)
                return checked;
            const command = await this.runPublisher(profile, [...args, '--dry-run']);
            return { ok: command.ok, message: command.ok ? '预演通过，尚未发送任何内容' : resultLine(command, '预演失败'), command };
        }
        const secret = await this.requireSecret(profile);
        // No await between this test and the assignment below, so two requests cannot both start.
        if (this.job?.status === 'running')
            throw new BadRequestError(`正在发布 ${this.job.problem}，请等待完成`);
        const job = {
            problem: this.toRootRelative(dir),
            target: profile.name || profile.id,
            status: 'running',
            step: 1,
            steps: 5,
            message: '检查题目',
        };
        this.job = job;
        void this.runPublishJob(job, dir, profile, args, secret).then((result) => { this.job = result; }, (error) => {
            this.job = { ...job, status: 'failed', message: error instanceof Error ? error.message : String(error) };
        });
        return { ok: true, message: `开始发布 ${job.problem} 到 ${job.target}`, job };
    }
    /** Check, then publish, updating {@link publishJob} from the script's `[step i/n]` lines. */
    async runPublishJob(job, dir, profile, args, secret) {
        const checked = await this.check({ kind: 'check', dir });
        if (!checked.ok)
            return { ...job, status: 'failed', message: checked.message, ...(checked.command === undefined ? {} : { command: checked.command }) };
        let step = job.step;
        let buffered = '';
        const onStdout = (chunk) => {
            const lines = (buffered + chunk).split('\n');
            buffered = lines.pop() ?? '';
            for (const line of lines) {
                const match = /^\[step (\d+)\/\d+\] (.+)$/.exec(line.trim());
                if (match === null)
                    continue;
                step = Number(match[1]) + 1;
                this.job = { ...job, step, message: match[2] };
            }
        };
        const command = await this.runPublisher(profile, args, secret, { timeoutMs: PUBLISH_TIMEOUT_MS, onStdout });
        // A negative exit code means the script was killed or never ran, so the OJ may hold a partial result.
        const failure = command.exitCode < 0 ? '发布中断，结果未知，请先到 OJ 核对再重试' : resultLine(command, '发布失败');
        return command.ok
            ? { ...job, status: 'ok', step: job.steps, message: resultLine(command, '发布完成'), command }
            : { ...job, status: 'failed', step, message: failure, command };
    }
    /** Run the publish script of one OJ, passing the secret through its environment only. */
    async runPublisher(profile, args, secret, options = {}) {
        const hydro = profile.kind === 'hydro';
        const script = this.requireScript(join(this.skillsDir, hydro ? 'hydro-bridge' : 'hoj-bridge', 'publish_problem.py'));
        const env = Object.fromEntries(SCRIPT_CREDENTIALS.map((name) => [name, undefined]));
        if (secret !== undefined) {
            const variable = profile.user !== '' ? (hydro ? 'HYDRO_PASSWORD' : 'HOJ_PASSWORD') : (hydro ? 'HYDRO_COOKIE' : 'HOJ_TOKEN');
            env[variable] = secret;
        }
        const command = await this.runPython(script, [
            '--base', profile.base,
            ...(profile.user === '' ? [] : ['--user', profile.user]),
            ...args,
        ], { ...options, env });
        if (secret === undefined)
            return command;
        // An OJ error page may echo the request back.
        const redact = (text) => text.split(secret).join('***');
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
        const entry = { id, title, problems, updatedAt: new Date().toISOString() };
        const index = contests.findIndex((candidate) => candidate.id === id);
        if (index >= 0)
            contests[index] = entry;
        else
            contests.push(entry);
        await this.writeContests(contests);
        return { ok: true, message: `已保存比赛：${title}`, state: await this.state() };
    }
    /** Delete one saved contest plan by id. */
    async contestDelete(action) {
        const id = requireString(action.id, 'id');
        const contests = await this.readContests();
        const kept = contests.filter((candidate) => candidate.id !== id);
        if (kept.length === contests.length)
            throw new BadRequestError(`未找到比赛: ${id}`);
        await this.writeContests(kept);
        return { ok: true, message: `已删除比赛：${id}`, state: await this.state() };
    }
    /** Build every deliverable of one saved contest with `generator/build_contest.py`. */
    async contestBuild(action) {
        const id = requireString(action.id, 'id');
        const contests = await this.readContests();
        const contest = contests.find((candidate) => candidate.id === id);
        if (contest === undefined)
            throw new BadRequestError(`未找到比赛: ${id}`);
        if (contest.problems.length === 0)
            throw new BadRequestError(`比赛没有关联题目: ${id}`);
        const dirs = [];
        for (const problem of contest.problems) {
            dirs.push(await this.requireProblemDir(problem));
        }
        const script = this.requireScript(join(this.skillsDir, 'generator', 'build_contest.py'));
        const out = join(this.rootDir, 'dist', sanitizeSegment(contest.id));
        const command = await this.runPython(script, ['--contest', contest.title, '--problems', ...dirs, '--out', out]);
        return {
            ok: command.ok,
            message: command.ok ? `比赛构建完成：${contest.title}（${out}）` : `比赛构建失败：${contest.title}（exit ${command.exitCode}）`,
            command,
        };
    }
    /** Connect or disconnect one agent environment. */
    async changeEnvironment(action) {
        const agent = action.agent;
        const scope = action.scope;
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
    /** Check for, install, or configure updates of this system. */
    async update(action) {
        try {
            let message = '已保存更新设置';
            if (action.kind === 'update-settings') {
                const { check, auto, source, mirror, proxy } = isRecord(action.settings) ? action.settings : {};
                for (const flag of [check, auto])
                    if (flag !== undefined && typeof flag !== 'boolean')
                        throw new BadRequestError('更新开关必须是布尔值');
                for (const text of [source, mirror, proxy])
                    if (text !== undefined && typeof text !== 'string')
                        throw new BadRequestError('更新来源、镜像与代理必须是字符串');
                this.updater.configure({ check, auto, source, mirror, proxy });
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
    async badgesOf(dir, dataFiles) {
        const spec = await readJsonFile(join(dir, 'spec.json'));
        const cases = isRecord(spec) && Array.isArray(spec.cases) ? spec.cases : [];
        return {
            hasProblemMd: existsSync(join(dir, 'problem.md')),
            hasSolution: existsSync(join(dir, 'solution', 'solution.md')),
            hasStd: existsSync(join(dir, 'std', 'std.cpp')),
            hasSpec: true,
            caseCount: cases.length,
            hasData: dataFiles.some((name) => name.endsWith('.in')),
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
        const command = this.openDir
            ?? (process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open');
        await new Promise((resolveReveal, rejectReveal) => {
            const child = spawn(command, [target], { detached: true, stdio: 'ignore', windowsHide: false });
            child.once('error', (error) => {
                rejectReveal(new Error(`无法打开目录（${command}）: ${error.message}`));
            });
            child.once('spawn', () => {
                child.unref();
                resolveReveal();
            });
        });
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
    /** Resolve the credential of one OJ profile. */
    async requireSecret(profile) {
        const name = profile.credentialEnv;
        if (name === '')
            throw new BadRequestError(`连接 ${profile.name || profile.id} 没有设置凭据名`);
        const secret = await this.credentials.resolve(name);
        if (secret === undefined)
            throw new BadRequestError(`凭据 ${name} 尚未设置，请在 OJ 页填写，或设置同名环境变量后重启`);
        return secret;
    }
    /** Availability of every credential the profiles refer to. */
    async describeCredentials(oj) {
        const names = [...new Set(oj.profiles.map((profile) => profile.credentialEnv).filter((name) => name !== ''))];
        return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await this.credentials.describe(name)])));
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
        const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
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
    return !rel.startsWith('..') && !isAbsolute(rel);
}
/**
 * Replace characters that are unsafe in a single path segment.
 * @param value - raw segment.
 * @returns a filesystem-safe segment.
 */
function sanitizeSegment(value) {
    const safe = value.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    return safe === '' ? 'contest' : safe;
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
    if (kind !== 'hydro' && kind !== 'hoj')
        throw new BadRequestError(`profile.kind 必须是 hydro 或 hoj: ${String(kind)}`);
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
        kind: kind,
        name: typeof value.name === 'string' ? value.name.trim() : '',
        base,
        user: typeof value.user === 'string' ? value.user.trim() : '',
        credentialEnv,
    };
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
    const kind = value.kind === 'hoj' ? 'hoj' : 'hydro';
    return {
        id: value.id,
        kind,
        name: typeof value.name === 'string' ? value.name : '',
        base: typeof value.base === 'string' ? value.base : '',
        user: typeof value.user === 'string' ? value.user : '',
        credentialEnv: typeof value.credentialEnv === 'string' ? value.credentialEnv : '',
    };
}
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
        updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
    };
}
//# sourceMappingURL=service.js.map