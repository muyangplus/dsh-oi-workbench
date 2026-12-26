/**
 * HTTP routes behind the AlgoHone panel.
 *
 * Every route answers JSON under the shared {@link API_PREFIX}; the panel is
 * the only expected caller. Path arguments are validated by the service, which
 * keeps every filesystem effect inside the workbench root.
 *
 * @module @muyangplus/algohone/api/routes
 */
import { createWriteStream, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { isIP } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { API_PREFIX } from './contract.js';
import { BadRequestError } from './service.js';
import { renderTemplate } from './statement.js';
/** Largest accepted `/action` request body, in bytes. */
const ACTION_BODY_LIMIT = 4 * 1024 * 1024;
/** Largest accepted `/preview` request body, in bytes. */
const PREVIEW_BODY_LIMIT = 1024 * 1024;
/** Largest accepted problem package, in bytes. */
const PACKAGE_LIMIT = 1024 * 1024 * 1024;
/** Stylesheet and fonts of the statement preview, copied here by the build. */
const KATEX_DIR = fileURLToPath(new URL('../vendor/katex/', import.meta.url));
/** Every action a request may name. The type makes the compiler report one that is missing here; packages have a route of their own. */
const ACTION_KINDS = {
    'problem-create': true,
    check: true,
    build: true,
    judge: true,
    verify: true,
    'code-theme': true,
    'retest-save': true,
    'judging-save': true,
    'speed-check': true,
    'guide-done': true,
    'machine-use': true,
    'machine-add': true,
    'machine-remove': true,
    'series-use': true,
    validate: true,
    stress: true,
    generate: true,
    'batch-check': true,
    'batch-build': true,
    'batch-publish-plan': true,
    'batch-publish': true,
    'batch-contest-build': true,
    'batch-stop': true,
    'batch-view': true,
    'knowledge-view': true,
    'batch-jobs': true,
    'problems-edit': true,
    'blind-export': true,
    similar: true,
    review: true,
    doctor: true,
    'statement-save': true,
    'preset-use': true,
    'preset-copy': true,
    'preset-rename': true,
    'preset-delete': true,
    'preset-save': true,
    'topic-save': true,
    'topic-merge': true,
    'tag-settle': true,
    'topics-include': true,
    'topic-delete': true,
    'topic-group-save': true,
    'topic-group-delete': true,
    'topic-group-reset': true,
    open: true,
    'oj-save': true,
    'oj-delete': true,
    'oj-set-active': true,
    'oj-test': true,
    'oj-exposed-clear': true,
    'oj-languages': true,
    'oj-languages-save': true,
    'oj-login': true,
    'oj-sign-in': true,
    'oj-credential-set': true,
    'oj-credential-clear': true,
    publish: true,
    'oj-next-ids': true,
    'oj-compare': true,
    'oj-update': true,
    'oj-teams': true,
    'syncoj-contests': true,
    'syncoj-publish': true,
    'contest-save': true,
    'contest-pick': true,
    'contest-delete': true,
    'contest-build': true,
    'contest-solutions': true,
    'contest-publish': true,
    'contest-analyze': true,
    'scores-delete': true,
    'scores-date': true,
    'people-rename': true,
    'people-merge': true,
    'people-distinct': true,
    'people-split': true,
    'people-import': true,
    'env-install': true,
    'env-uninstall': true,
    'git-init': true,
    'git-save': true,
    'git-restore': true,
    'git-push': true,
    'git-remote': true,
    'git-move': true,
    'git-copy': true,
    'git-relocate': true,
    'inbox-send': true,
    'inbox-remove': true,
    'inbox-confirm': true,
    'proposal-apply': true,
    'proposal-edit': true,
    'proposal-dismiss': true,
    'update-check': true,
    'update-install': true,
    'update-restart': true,
    'update-later': true,
    'update-settings': true,
};
/** Raised internally when a request body crosses {@link ACTION_BODY_LIMIT}. */
class BodyTooLargeError extends Error {
    constructor() {
        super('request body too large');
        this.name = 'BodyTooLargeError';
    }
}
/**
 * Write one JSON response with the cache headers the panel expects.
 * @param res - the response being owned by this handler.
 * @param status - HTTP status code.
 * @param value - JSON-serializable payload.
 */
function writeJson(res, status, value) {
    const text = JSON.stringify(value);
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
    });
    res.end(text);
}
/**
 * Send one envelope failure.
 * @param res - the response.
 * @param status - HTTP status code.
 * @param error - readable, stack-free failure reason.
 */
function writeError(res, status, error) {
    writeJson(res, status, { ok: false, error });
}
/**
 * Read the complete request body, enforcing one byte limit.
 * @param req - the incoming request.
 * @param limit - maximum accepted body size in bytes.
 * @returns the UTF-8 body text.
 * @throws {BodyTooLargeError} when the limit is exceeded.
 */
async function readBody(req, limit) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        size += buffer.length;
        if (size > limit)
            throw new BodyTooLargeError();
        chunks.push(buffer);
    }
    return Buffer.concat(chunks).toString('utf8');
}
/**
 * Parse and validate an action request body.
 * @param text - raw body text.
 * @returns the action payload.
 * @throws {BadRequestError} when the JSON or its `kind` discriminator is invalid.
 */
function parseAction(text) {
    let value;
    try {
        value = text.trim() === '' ? undefined : JSON.parse(text);
    }
    catch {
        throw new BadRequestError('请求体不是合法 JSON');
    }
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new BadRequestError('请求体必须是 JSON 对象');
    }
    const kind = value.kind;
    if (typeof kind !== 'string' || kind === '') {
        throw new BadRequestError('请求体缺少 kind');
    }
    if (!Object.hasOwn(ACTION_KINDS, kind))
        throw new BadRequestError(`未知的 action kind: ${kind}`);
    return value;
}
/**
 * Whether a `Host` header names an IP address or localhost. A DNS rebinding
 * page always reaches the server under its own domain name.
 * @param host - raw `Host` header.
 */
export function isAddressHost(host) {
    const name = (host ?? '').replace(/:\d+$/, '').replace(/^\[(.*)\]$/, '$1').toLowerCase();
    return name === 'localhost' || name.endsWith('.localhost') || isIP(name) !== 0;
}
/**
 * Guard a route on hosts that neither check `Host` nor require a login.
 * @param route - the route to guard.
 * @returns the same route, answering 403 to requests sent to a domain name.
 */
export function requireAddressHost(route) {
    return {
        ...route,
        handler: async (req, res) => {
            if (!isAddressHost(req.headers.host)) {
                writeError(res, 403, '请用 IP 地址或 localhost 访问；通过域名访问需要 DeepSeek Harness 0.2.3 或更高版本');
                return;
            }
            await route.handler(req, res);
        },
    };
}
/**
 * Build the panel API routes.
 * @param service - the workbench host service the routes drive.
 * @returns one exact-match route per endpoint.
 */
export function createRoutes(service) {
    const state = {
        kind: 'exact',
        path: `${API_PREFIX}/state`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            try {
                // In DeepSeek Harness the panel counts as open once a page was shown.
                service.openPanel();
                const value = await service.state();
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                console.error('[algohone] state failed', error);
                writeError(res, 500, '读取工作台状态失败');
            }
        },
    };
    const problems = {
        kind: 'exact',
        path: `${API_PREFIX}/problems`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            try {
                // Legacy shape kept for older panel builds: `{ ok, root, problems }`.
                writeJson(res, 200, { ok: true, root: service.rootDir, problems: await service.problems() });
            }
            catch (error) {
                console.error('[algohone] problems failed', error);
                writeError(res, 500, '扫描题目目录失败');
            }
        },
    };
    const publish = {
        kind: 'exact',
        path: `${API_PREFIX}/publish`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            writeJson(res, 200, { ok: true, value: service.publishJob });
        },
    };
    const statement = {
        kind: 'exact',
        path: `${API_PREFIX}/statement`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            try {
                const value = await service.statement(new URL(req.url ?? '/', 'http://localhost').searchParams.get('dir'));
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error('[algohone] statement failed', error);
                writeError(res, 500, '渲染题面失败');
            }
        },
    };
    const checks = {
        kind: 'exact',
        path: `${API_PREFIX}/checks`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            try {
                const value = await service.savedChecks(new URL(req.url ?? '/', 'http://localhost').searchParams.get('dir'));
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error('[algohone] checks failed', error);
                writeError(res, 500, '读取检查结果失败');
            }
        },
    };
    /** One read-only route; `read` takes the query of the request. */
    const readRoute = (name, failure, read) => ({
        kind: 'exact',
        path: `${API_PREFIX}/${name}`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            try {
                const value = await read(new URL(req.url ?? '/', 'http://localhost').searchParams);
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error(`[algohone] ${name} failed`, error);
                writeError(res, 500, failure);
            }
        },
    });
    const readRoutes = [
        readRoute('preset', '读取模板预设失败', (query) => service.preset(query.get('id') ?? undefined)),
        readRoute('batch', '读取批量操作的进度失败', async () => service.batch.job),
        readRoute('files', '读取题目文件失败', (query) => service.files(query.get('dir'))),
        readRoute('file', '读取文件失败', (query) => service.fileText(query.get('dir'), query.get('path'))),
        readRoute('program', '读取程序失败', (query) => service.program(query.get('name'))),
        readRoute('update', '读取更新状态失败', async () => service.updateState()),
        readRoute('scores', '读取成绩失败', () => service.scores()),
        readRoute('inbox', '读取指令失败', async () => service.inbox.state()),
        readRoute('git', '读取 git 仓库失败', () => service.git()),
        readRoute('git-versions', '读取 git 仓库失败', (query) => service.gitVersions(query.get('dir'))),
        readRoute('git-diff', '读取 git 仓库失败', (query) => service.gitDiff(query.get('dir'), query.get('version') ?? undefined)),
    ];
    /** Renders the text in the request, which may be an unsaved draft. */
    const preview = {
        kind: 'exact',
        path: `${API_PREFIX}/preview`,
        handler: async (req, res) => {
            if (req.method !== 'POST') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            if (!/^application\/json\s*(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
                writeError(res, 415, '请求体必须是 application/json');
                return;
            }
            let text;
            try {
                text = JSON.parse(await readBody(req, PREVIEW_BODY_LIMIT))?.text;
            }
            catch (error) {
                if (error instanceof BodyTooLargeError)
                    writeError(res, 413, '内容过长，无法预览');
                else
                    writeError(res, 400, '无法读取请求体');
                return;
            }
            if (typeof text !== 'string') {
                writeError(res, 400, '请求体缺少 text');
                return;
            }
            try {
                writeJson(res, 200, { ok: true, value: await renderTemplate(text) });
            }
            catch (error) {
                console.error('[algohone] preview failed', error);
                writeError(res, 500, '渲染预览失败');
            }
        },
    };
    const katex = readdirSync(KATEX_DIR).map((name) => ({
        kind: 'exact',
        path: `${API_PREFIX}/katex/${name}`,
        handler: async (_req, res) => {
            const body = await readFile(join(KATEX_DIR, name));
            res.writeHead(200, {
                'content-type': name.endsWith('.css') ? 'text/css; charset=utf-8' : 'font/woff2',
                'cache-control': 'private, max-age=86400',
                'x-content-type-options': 'nosniff',
            });
            res.end(body);
        },
    }));
    const verify = {
        kind: 'exact',
        path: `${API_PREFIX}/verify`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            writeJson(res, 200, { ok: true, value: service.verifyJobs });
        },
    };
    const analysis = {
        kind: 'exact',
        path: `${API_PREFIX}/analysis`,
        handler: async (req, res) => {
            if (req.method !== 'GET') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            const value = await service.analysis(new URL(req.url ?? '/', 'http://localhost').searchParams.get('id') ?? '');
            writeJson(res, 200, { ok: true, value });
        },
    };
    const action = {
        kind: 'exact',
        path: `${API_PREFIX}/action`,
        handler: async (req, res) => {
            if (req.method !== 'POST') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            // A cross-site page can post text/plain without a CORS preflight, but not JSON.
            if (!/^application\/json\s*(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
                writeError(res, 415, '请求体必须是 application/json');
                return;
            }
            let token;
            try {
                token = parseAction(await readBody(req, ACTION_BODY_LIMIT));
            }
            catch (error) {
                if (error instanceof BodyTooLargeError) {
                    writeError(res, 413, `请求体超过 ${ACTION_BODY_LIMIT} 字节`);
                    return;
                }
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error('[algohone] action body failed', error);
                writeError(res, 400, '无法读取请求体');
                return;
            }
            try {
                const value = await service.act(token);
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error(`[algohone] action ${token.kind} failed`, error);
                writeError(res, 500, `执行 ${token.kind} 失败：${error instanceof Error ? error.message : String(error)}`);
            }
        },
    };
    const importPackage = {
        kind: 'exact',
        path: `${API_PREFIX}/import`,
        handler: async (req, res) => {
            if (req.method !== 'POST') {
                writeError(res, 405, 'method-not-allowed');
                return;
            }
            // Like the JSON of `/action`, this type cannot be sent by a cross-site page without a CORS preflight.
            if (!/^application\/zip\s*(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
                writeError(res, 415, '请求体必须是 application/zip');
                return;
            }
            const folder = await mkdtemp(join(tmpdir(), 'aho-upload-'));
            try {
                const file = join(folder, 'package.zip');
                let size = 0;
                await pipeline(req, async function* (source) {
                    for await (const chunk of source) {
                        size += chunk.length;
                        if (size > PACKAGE_LIMIT)
                            throw new BodyTooLargeError();
                        yield chunk;
                    }
                }, createWriteStream(file));
                const value = await service.importPackage(file);
                writeJson(res, 200, { ok: true, value });
            }
            catch (error) {
                if (res.headersSent || res.destroyed)
                    return;
                if (error instanceof BodyTooLargeError) {
                    writeError(res, 413, '题目包超过 1 GB，请用命令 algohone import 导入');
                    return;
                }
                if (error instanceof BadRequestError) {
                    writeError(res, 400, error.message);
                    return;
                }
                console.error('[algohone] import failed', error);
                writeError(res, 500, `导入失败：${error instanceof Error ? error.message : String(error)}`);
            }
            finally {
                await rm(folder, { recursive: true, force: true });
            }
        },
    };
    return [state, problems, statement, preview, checks, publish, verify, analysis, action, importPackage, ...readRoutes, ...katex];
}
//# sourceMappingURL=routes.js.map