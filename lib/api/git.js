/**
 * 用 git 保存题目的版本。只做这些事：查看改动、保存、退回、推送到远程仓库，以及更换远程地址与版本记录的位置。
 * 分支、合并与冲突交给 agent 或 git 自己处理，这里遇到时停下并说明。
 *
 * 登录沿用本机 git 的配置，不读取也不保存账号和令牌。
 *
 * @module @muyangplus/algohone/api/git
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { listNames } from './progress.js';
/** 无法完成的操作；消息直接显示给用户。 */
export class GitError extends Error {
}
/** `--pathspec-from-file` 从这个版本开始提供。 */
const MINIMUM = [2, 26];
/** GitHub 拒收更大的文件，一旦进入历史就很难去掉。 */
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_DIFF_CHARS = 200_000;
const MAX_LISTED_FILES = 200;
const MAX_NAMED_FILES = 12;
const MAX_VERSIONS = 100;
const LOCAL_TIMEOUT_MS = 60_000;
const NETWORK_TIMEOUT_MS = 10 * 60_000;
const VISIBILITY_TIMEOUT_MS = 20_000;
/** 记录第二份位置的 git 设置；放在仓库里，搬动后仍然有效。 */
const COPY_KEY = 'algohone.copy';
/** 整个题库搬走后留在旧目录的标记。 */
const SUCCESSOR = '.aho/moved.json';
/** 复制与核对很大的版本记录。 */
const MOVE_TIMEOUT_MS = 15 * 60_000;
/** 可以重新生成的内容，没有版本记录时不保存。 */
const GENERATED = /(?:^|\/)(?:data-backup|\.aho|__pycache__)\/|\.(?:exe|o|obj|py[cod])$/i;
/** `data/` 中除此之外的文件都算测试数据；checker 等源码与配置是题目的一部分，照常保存。 */
const DATA_SOURCE = /(?:^|\/)\.[^/]*$|\.(?:c|cc|cpp|cxx|h|hpp|py|java|ya?ml|json|md)$/i;
/** 新仓库的 `.gitignore`。测试数据由面板按题决定是否保存，写在这里可以避免 agent 顺手提交。 */
const IGNORE = `# 可以重新生成的内容
data/
data-backup/
.aho/
__pycache__/
*.exe
*.o
`;
/** 换行符属于数据的一部分，不能让 git 转换。 */
const ATTRIBUTES = `*.in  -text
*.out -text
*.ans -text
`;
/** 去掉地址里的账号与令牌。 */
function hideCredentials(text) {
    return text.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^/\s@]+@/gi, '$1');
}
/** 执行 git。不等待输入：需要密码时直接失败，而不是挂起。 */
function git(args, options) {
    const env = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1', ...options.env };
    // 从 git 钩子里启动时会带上这些变量，指向别的仓库。
    for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_PREFIX'])
        delete env[name];
    return new Promise((done) => {
        const child = execFile('git', ['--no-optional-locks', '-c', 'core.quotePath=false', ...args], {
            cwd: options.cwd, env, timeout: options.timeoutMs ?? LOCAL_TIMEOUT_MS, maxBuffer: 256 * 1024 * 1024, encoding: 'utf8', windowsHide: true,
        }, (error, stdout, stderr) => {
            const timedOut = error !== null && error.killed === true;
            const reason = timedOut ? '操作超时' : stderr.trim() || error?.message || '';
            done({ ok: error === null, stdout, stderr: hideCredentials(reason) });
        });
        child.stdin?.on('error', () => undefined);
        child.stdin?.end(options.input ?? '');
    });
}
const lines = (text) => text.split('\0').filter((item) => item !== '');
const pathList = (files) => files.map((file) => `${file}\0`).join('');
const FROM_STDIN = ['--pathspec-from-file=-', '--pathspec-file-nul'];
/** 题目有没有生成器，规则与 `make_data.py` 相同。 */
async function hasGenerator(dir) {
    if (listNames(join(dir, 'generator')).some((name) => /^gen.*\.(?:py|cpp)$/.test(name) && !name.startsWith('gen_small.')))
        return true;
    try {
        return Boolean(JSON.parse(await readFile(join(dir, 'spec.json'), 'utf8')).generator);
    }
    catch {
        return false;
    }
}
/** `data/` 中的全部文件，相对题目目录。 */
function dataFiles(dir, folder = 'data') {
    let entries;
    try {
        entries = readdirSync(join(dir, folder), { withFileTypes: true });
    }
    catch {
        return [];
    }
    return entries.flatMap((entry) => (entry.isDirectory() ? dataFiles(dir, `${folder}/${entry.name}`) : [`${folder}/${entry.name}`]));
}
/** 把路径按所属题目分组；题目不会互相嵌套。一次分好，避免每道题都把整个仓库的文件看一遍。 */
function groupByPrefix(items, pathOf, prefixes) {
    const groups = new Map(prefixes.map((prefix) => [prefix, []]));
    for (const item of items) {
        const path = pathOf(item);
        for (let end = path.indexOf('/'); end >= 0; end = path.indexOf('/', end + 1)) {
            const group = groups.get(path.slice(0, end + 1));
            if (group === undefined)
                continue;
            group.push(item);
            break;
        }
    }
    return groups;
}
/** 同一进程内的写操作依次执行，避免争用 git 的锁。 */
let queue = Promise.resolve();
function exclusive(run) {
    const result = queue.then(run);
    queue = result.catch(() => undefined);
    return result;
}
export class ProblemHistory {
    rootDir;
    constructor(rootDir) {
        this.rootDir = rootDir;
    }
    /**
     * 工作台的仓库与各题的改动。
     * @param problems - 题目相对工作台根目录的路径。
     */
    async state(problems) {
        const unavailable = await this.unavailable();
        if (unavailable !== undefined)
            return { status: 'unavailable', reason: unavailable, problems: [] };
        const lost = this.lostRecords();
        if (lost !== undefined)
            return { status: 'unavailable', reason: lostReason(lost), lost, problems: [] };
        const repo = await this.find(this.rootDir);
        if (repo === undefined)
            return { status: 'none', problems: [] };
        const scope = repo.prefix === '' ? '.' : repo.prefix;
        const [changes, tracked, branch, blocked, remote, records, copy, successor] = await Promise.all([
            this.changes(repo, scope), this.tracked(repo, scope), this.branch(repo), this.blocked(repo), this.remote(repo), this.records(repo), this.copy(repo), this.successor(),
        ]);
        const prefixes = problems.map((name) => `${repo.prefix}${name}/`);
        const [changesOf, trackedOf] = [groupByPrefix(changes, ({ path }) => path, prefixes), groupByPrefix(tracked, (path) => path, prefixes)];
        const entries = await Promise.all(problems.map(async (name, index) => {
            const prefix = prefixes[index];
            const own = new Set(trackedOf.get(prefix));
            const files = this.select(prefix, changesOf.get(prefix), own);
            const data = dataFiles(join(this.rootDir, name));
            const { leftOut, ignored } = this.unsavedData(repo, prefix, changesOf.get(prefix), own, files);
            return {
                name,
                saved: own.size > 0,
                changed: files.length,
                files: files.slice(0, MAX_LISTED_FILES).map((file) => ({ ...file, path: file.path.slice(prefix.length) })),
                data: leftOut.length > 0 ? 'unsaved' : data.length > 0 ? 'saved' : 'none',
                ignored: ignored.length,
                ignoredFiles: ignored.slice(0, MAX_NAMED_FILES).map((path) => path.slice(prefix.length)),
                generator: await hasGenerator(join(this.rootDir, name)),
            };
        }));
        return {
            status: 'ready',
            top: repo.top,
            ...(typeof records === 'string' ? {} : { records: records.dir, moved: records.moved }),
            ...(copy === undefined ? {} : { copy }),
            ...(successor === undefined ? {} : { successor }),
            ...(branch === undefined ? {} : { branch }),
            ...(blocked === undefined ? {} : { blocked }),
            ...(remote === undefined ? {} : { remote, outgoing: await this.outgoing(repo, remote) }),
            problems: entries,
        };
    }
    /** 把工作台根目录变成 git 仓库。 */
    init() {
        return exclusive(async () => {
            const unavailable = await this.unavailable();
            if (unavailable !== undefined)
                throw new GitError(unavailable);
            this.requireRecords();
            if (await this.find(this.rootDir) !== undefined)
                throw new GitError('工作台目录已经在 git 仓库中');
            await this.requireIdentity(this.rootDir);
            const configured = (await git(['config', '--get', 'init.defaultBranch'], { cwd: this.rootDir })).stdout.trim();
            await this.must([...(configured === '' ? ['-c', 'init.defaultBranch=main'] : []), 'init'], this.rootDir, '无法创建 git 仓库');
            const created = [];
            for (const [name, text] of [['.gitignore', IGNORE], ['.gitattributes', ATTRIBUTES]]) {
                if (existsSync(join(this.rootDir, name)))
                    continue;
                await writeFile(join(this.rootDir, name), text, 'utf8');
                created.push(name);
            }
            if (created.length > 0)
                await this.commit(await realpath(this.rootDir), created, '开始记录版本');
            return '已创建 git 仓库，现在可以保存题目的版本';
        });
    }
    /**
     * 保存一道或多道题的当前内容。
     * @param dirs - 题目目录的真实路径。
     * @param options.data - 连同测试数据保存。
     * @param options.ignored - 用户看过并同意提交的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
     * @param options.all - 保存全部题目：不归这个仓库管理的跳过并说明，不影响其余题目。
     */
    save(dirs, options = {}) {
        return exclusive(async () => {
            const skipped = [];
            const { repo, prefixes } = await this.locate(dirs, options.all === true ? skipped : undefined);
            await this.requireWritable(repo);
            const saved = await this.saveFiles(repo, prefixes, options.message, options.data === true, options.ignored);
            const note = skipped.length === 0 ? '' : `。没有保存${skipped.join('、')}：不属于工作台的仓库，请在 agent 里管理它的版本`;
            if (saved === undefined)
                throw new GitError(`没有需要保存的改动${note}`);
            return `${saved}${await this.updateCopy(repo)}${note}`;
        });
    }
    /** 改动过这道题的版本，从新到旧。 */
    async versions(dir) {
        const { repo, prefixes: [prefix] } = await this.locate([dir]);
        if (!await this.hasCommits(repo))
            return [];
        const format = '--format=%H%x00%h%x00%an%x00%aI%x00%s';
        const log = await this.must(['log', '--no-color', '--no-show-signature', format, '-n', String(MAX_VERSIONS), '--', prefix], repo.top, '无法读取历史版本');
        return log.split('\n').filter((line) => line !== '').map((line) => {
            const [id, short, author, at, message] = line.split('\0');
            return { id, short, author, at, message };
        });
    }
    /** 一个版本改了什么；不给版本时为尚未保存的改动。 */
    async diff(dir, version) {
        const { repo, prefixes: [prefix] } = await this.locate([dir]);
        const options = ['--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--stat=100', '--patch', `--relative=${prefix}`];
        let text = '';
        if (version !== undefined) {
            const id = await this.requireVersion(repo, version);
            text = await this.must(['show', '--no-show-signature', '--first-parent', '-m', '--format=', ...options, id, '--', prefix], repo.top, '无法读取这个版本');
        }
        else {
            const created = this.select(prefix, await this.changes(repo, prefix), await this.tracked(repo, prefix))
                .filter((file) => file.state === 'new');
            if (created.length > 0)
                text = `新文件：\n${created.slice(0, MAX_LISTED_FILES).map((file) => `  ${file.path.slice(prefix.length)}`).join('\n')}\n\n`;
            if (await this.hasCommits(repo))
                text += await this.must(['diff', ...options, 'HEAD', '--', prefix], repo.top, '无法比较改动');
        }
        return { text: text.slice(0, MAX_DIFF_CHARS).trim(), truncated: text.length > MAX_DIFF_CHARS };
    }
    /** 把一道题退回到旧版本。先保存当前内容，因此退回本身也能撤销。 */
    restore(dir, version) {
        return exclusive(async () => {
            const { repo, prefixes: [prefix] } = await this.locate([dir]);
            await this.requireWritable(repo);
            const id = await this.requireVersion(repo, version);
            const target = lines(await this.must(['ls-tree', '-r', '-z', '--name-only', id, '--', prefix], repo.top, '无法读取这个版本'));
            if (!target.includes(`${prefix}spec.json`))
                throw new GitError('这个版本中还没有这道题，或者题目已被删除');
            const wanted = new Set(target);
            const before = await this.tracked(repo, prefix);
            const pending = new Set(this.select(prefix, await this.changes(repo, prefix), before).map((file) => file.path));
            const unprotected = target.filter((file) => !before.has(file) && !pending.has(file) && existsSync(join(repo.top, file)));
            if (unprotected.length > 0) {
                const names = unprotected.slice(0, 5).map((file) => file.slice(prefix.length)).join('、');
                throw new GitError(`退回会覆盖没有保存过的文件：${names}${unprotected.length > 5 ? ` 等 ${unprotected.length} 个` : ''}。请先把它们移走，或勾选「包含测试数据」保存一次`);
            }
            const backup = await this.saveFiles(repo, [prefix], '退回前自动保存', false);
            const restoresData = this.keepsData(prefix, wanted);
            const current = await this.tracked(repo, prefix);
            const removed = [...current].filter((file) => !wanted.has(file) && (restoresData || !this.isData(prefix, file)));
            await this.must(['checkout', '--quiet', id, ...FROM_STDIN], repo.top, '无法取回旧版本', pathList(target));
            if (removed.length > 0)
                await this.must(['rm', '--quiet', ...FROM_STDIN], repo.top, '无法移除旧版本中没有的文件', pathList(removed));
            const committed = await this.commit(repo.top, [...target, ...removed], `${basename(dir)} 退回到 ${id.slice(0, 7)}`);
            if (!committed && backup === undefined)
                throw new GitError('当前内容与这个版本相同');
            const data = restoresData ? '' : '。这个版本不含测试数据，data/ 没有改动，标程或生成器有变化时请重造数据';
            return `已退回到 ${id.slice(0, 7)}${backup === undefined ? '' : '，退回前的内容已自动保存为一个版本'}${data}${await this.updateCopy(repo)}`;
        });
    }
    /** 推送前的核对：推到哪里、推送什么、仓库是否公开。 */
    async pushPlan() {
        const { repo, remote, branch, target } = await this.pushTarget();
        const urls = (await this.must(['remote', 'get-url', '--push', '--all', remote.name], repo.top, '无法读取远程仓库地址')).trim().split(/\r?\n/);
        const levels = await Promise.all(urls.map((url) => visibilityOf(url, repo.top)));
        const visibility = ['public', 'unknown', 'private', 'local'].find((level) => levels.includes(level));
        const versions = await this.outgoing(repo, remote);
        const names = await this.hasCommits(repo)
            ? lines(await this.must(['log', '--format=', '--name-only', '--diff-filter=d', '-z', 'HEAD', '--not', `--remotes=${remote.name}`], repo.top, '无法列出要推送的内容'))
            : [];
        const files = [...new Set(names.map((file) => file.trim()).filter(Boolean))];
        const ignored = await this.ignored(repo, files);
        return {
            remote: remote.name, urls: urls.map(hideCredentials), branch, target, visibility, versions, files: files.length,
            ignored: ignored.length, ignoredFiles: ignored.slice(0, MAX_NAMED_FILES),
        };
    }
    /**
     * 推送当前分支，不强制覆盖。
     * @param accepted - 用户在核对时看到并同意的可见性。推送前重新检查，变得更公开时拒绝。
     * @param ignored - 用户看过并同意推送的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
     */
    push(accepted, ignored = 0) {
        return exclusive(async () => {
            const plan = await this.pushPlan();
            const risky = plan.visibility === 'public' || plan.visibility === 'unknown';
            if (risky && accepted !== plan.visibility) {
                throw new GitError(plan.visibility === 'public' ? '远程仓库是公开的，推送后任何人都能看到题目。没有推送，请重新核对' : '无法确认远程仓库是否公开。没有推送，请重新核对');
            }
            if (plan.ignored > ignored) {
                throw new GitError(`要推送的版本中有 ${plan.ignored} 个被 .gitignore 忽略的文件，例如 ${plan.ignoredFiles.slice(0, 3).join('、')}。没有推送，请重新核对`);
            }
            const { repo, remote, branch, target, upstream } = await this.pushTarget();
            const env = await sshWithoutPrompt(repo.top);
            const result = await git(['push', '--porcelain', ...(upstream ? [] : ['--set-upstream']), remote.name, `refs/heads/${branch}:refs/heads/${target}`], {
                cwd: repo.top, timeoutMs: NETWORK_TIMEOUT_MS, env,
            });
            if (!result.ok)
                throw new GitError(pushFailure(`${result.stderr}\n${hideCredentials(result.stdout)}`));
            return `已推送到 ${remote.name} 的 ${target} 分支`;
        });
    }
    /** 更换远程地址之前的检查：能不能访问、里面有什么、是否公开。 */
    async checkRemote(text) {
        return (await this.inspectRemote(await this.repository(), text)).check;
    }
    /** 更换推送到的远程仓库；`text` 为空时停用。只改本机的设置，不动原来的远程仓库。 */
    setRemote(text) {
        return exclusive(async () => {
            const repo = await this.repository();
            const current = await this.remote(repo);
            if (text.trim() === '') {
                if (current === undefined)
                    throw new GitError('没有配置远程仓库');
                await this.must(['remote', 'remove', current.name], repo.top, '无法停用远程仓库');
                const next = await this.remote(repo);
                return `已停用远程仓库 ${current.url}，里面的内容没有变化${next === undefined ? '' : `。仓库里还配置了 ${next.name}，之后会推送到 ${next.url}`}`;
            }
            const { check, heads } = await this.inspectRemote(repo, text);
            const { url } = check;
            if (check.content === 'new') {
                await mkdir(url, { recursive: true });
                await this.must(['init', '--quiet', '--bare', url], repo.top, '无法在这个文件夹中创建仓库');
            }
            if (current === undefined) {
                const names = (await git(['remote'], { cwd: repo.top })).stdout.split('\n');
                const name = names.includes('origin') ? 'algohone' : 'origin';
                await this.must(['remote', 'add', name, url], repo.top, '无法设置远程仓库');
                await this.rememberHeads(repo, name, heads);
                return `已设置远程仓库 ${url}，还没有推送`;
            }
            const { name } = current;
            await this.must(['config', '--replace-all', `remote.${name}.url`, url], repo.top, '无法更换远程仓库');
            await git(['config', '--unset-all', `remote.${name}.pushurl`], { cwd: repo.top });
            // 上次联系旧仓库时的记录不适用于新仓库，留着会以为版本已经推送。
            const branch = await this.branch(repo);
            if (branch !== undefined && (await git(['config', '--get', `branch.${branch}.remote`], { cwd: repo.top })).stdout.trim() === name) {
                for (const key of ['remote', 'merge'])
                    await git(['config', '--unset-all', `branch.${branch}.${key}`], { cwd: repo.top });
            }
            await git(['remote', 'set-head', name, '--delete'], { cwd: repo.top });
            const known = (await this.must(['for-each-ref', '--format=%(refname)', `refs/remotes/${name}/`], repo.top, '无法读取 git 仓库')).split('\n').filter(Boolean);
            if (known.length > 0)
                await this.must(['update-ref', '--stdin'], repo.top, '无法更换远程仓库', known.map((ref) => `delete ${ref}\n`).join(''));
            await this.rememberHeads(repo, name, heads);
            return `已更换为 ${url}，还没有推送。原来的地址是 ${current.url}，里面的内容没有变化`;
        });
    }
    /**
     * 把版本记录搬到另一个目录，题目留在原处；`text` 为空时搬回默认位置。
     * 先复制并核对，确认完整后才切换，最后删除原来的一份。记录丢失时改为重新指定位置。
     */
    move(text) {
        return exclusive(async () => {
            const unavailable = await this.unavailable();
            if (unavailable !== undefined)
                throw new GitError(unavailable);
            const link = join(await realpath(this.rootDir), '.git');
            if (this.lostRecords() !== undefined)
                return this.relink(link, text);
            const repo = await this.repository();
            const records = await this.records(repo);
            if (typeof records === 'string')
                throw new GitError(records);
            if (existsSync(join(records.dir, 'index.lock')))
                throw new GitError('git 正在使用这个仓库，请稍后再试');
            const blocked = await this.blocked(repo);
            if (blocked !== undefined)
                throw new GitError(blocked);
            const home = text.trim() === '';
            if (home && !records.moved)
                throw new GitError('版本记录已经在默认位置');
            const target = home ? link : await this.moveTarget(repo, records.dir, text);
            if (!home)
                await mkdir(dirname(target), { recursive: true }).catch((error) => { throw new GitError(`无法创建文件夹：${messageOf(error)}`); });
            const copy = `${target}.copy-${process.pid}`;
            const old = `${link}.old-${process.pid}`;
            const before = await this.fingerprint(records.dir);
            try {
                await cp(records.dir, copy, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true, errorOnExist: true, force: false });
                const check = await git([`--git-dir=${copy}`, 'fsck', '--connectivity-only', '--no-dangling', '--no-progress'], { cwd: repo.top, timeoutMs: MOVE_TIMEOUT_MS });
                if (!check.ok)
                    throw new GitError(`复制后的版本记录不完整：${check.stderr}`);
                if (await this.fingerprint(copy) !== before || await this.fingerprint(records.dir) !== before)
                    throw new GitError('复制时版本记录有变化，请稍后再试');
                if (!home)
                    await rm(target, { recursive: true, force: true });
                // 旧的入口先改名，切换后不能正常读取时可以换回来。
                await rename(link, old);
                try {
                    await rename(copy, target);
                    if (!home)
                        await writeFile(link, `gitdir: ${target}\n`, 'utf8');
                    await this.must(['status', '--porcelain', '--untracked-files=no'], repo.top, '搬动后无法读取');
                    if (await this.fingerprint(target) !== before)
                        throw new GitError('搬动后的版本记录与原来不同');
                }
                catch (error) {
                    if (home)
                        await rename(link, copy).catch(() => undefined);
                    else
                        await rm(link, { force: true });
                    await rename(old, link);
                    if (!home)
                        await rm(target, { recursive: true, force: true });
                    throw error;
                }
            }
            catch (error) {
                await rm(copy, { recursive: true, force: true }).catch(() => undefined);
                throw new GitError(`没有搬动，版本记录仍在 ${records.dir}。${messageOf(error)}`);
            }
            // 从默认位置搬走时 old 是原来的记录；否则它只是指向记录的小文件。
            const left = [];
            for (const path of records.moved ? [old, records.dir] : [old])
                await rm(path, { recursive: true, force: true }).catch(() => left.push(path));
            return `版本记录已${home ? '搬回' : '搬到'} ${target}，题目没有移动${left.length === 0 ? '' : `。原来的一份没有删干净，可以手工删除：${left.join('、')}`}`;
        });
    }
    /** 每次保存后另存一份到这个文件夹，并立即同步；`text` 为空时停止。 */
    setCopy(text) {
        return exclusive(async () => {
            const repo = await this.repository();
            const current = await this.copy(repo);
            if (text.trim() === '') {
                if (current === undefined)
                    throw new GitError('没有设置另存的位置');
                await this.must(['config', '--unset-all', COPY_KEY], repo.top, '无法停止另存');
                return `已停止另存，${current.path} 中已有的一份保留着`;
            }
            const { check: { url: path, content } } = await this.inspectRemote(repo, await localPath(text));
            // 历史被改写后，已经在用的这一份看起来也像别的仓库。
            if ((content === 'other' && path !== current?.path) || content === 'unreachable')
                throw new GitError(`这个文件夹里是别的仓库，请写一个新的，例如 ${join(dirname(path), `${basename(repo.top)}-版本.git`)}`);
            if (content === 'new') {
                await mkdir(path, { recursive: true }).catch((error) => { throw new GitError(`无法创建文件夹：${messageOf(error)}`); });
                await this.must(['init', '--quiet', '--bare', path], repo.top, '无法在这个文件夹中创建仓库');
            }
            const failure = await this.syncCopy(repo, path);
            if (failure !== undefined)
                throw new GitError(`没有设置，无法另存到 ${path}：${failure}`);
            await this.must(['config', '--replace-all', COPY_KEY, path], repo.top, '无法保存设置');
            return `已另存一份到 ${path}，之后每次保存版本都会同步`;
        });
    }
    /** 把题目和版本一起复制到新目录。原目录保留，由用户确认后自己删除：可能还有 agent 在里面工作。 */
    relocate(text) {
        return exclusive(async () => {
            const repo = await this.repository();
            const records = await this.records(repo);
            if (typeof records === 'string')
                throw new GitError(records);
            if (text.trim() === '')
                throw new GitError('请填写新的题库目录');
            const target = await this.moveTarget(repo, records.dir, text);
            const copy = `${target}.copy-${process.pid}`;
            const link = join(repo.top, '.git');
            const status = (dir) => this.must(['status', '--porcelain', '-z', '--ignored=no'], dir, '无法读取 git 仓库');
            const options = { recursive: true, preserveTimestamps: true, verbatimSymlinks: true, errorOnExist: true, force: false };
            try {
                await mkdir(dirname(target), { recursive: true });
                const before = [await this.fingerprint(records.dir), await status(repo.top)].join('\n');
                await cp(repo.top, copy, { ...options, filter: (source) => source !== link });
                await cp(records.dir, join(copy, '.git'), options);
                await rm(join(copy, SUCCESSOR), { force: true });
                const check = await git(['fsck', '--connectivity-only', '--no-dangling', '--no-progress'], { cwd: copy, timeoutMs: MOVE_TIMEOUT_MS });
                if (!check.ok)
                    throw new GitError(`复制后的版本记录不完整：${check.stderr}`);
                const left = listing(repo.top);
                const right = listing(copy);
                const missing = [...left].find(([path, size]) => right.get(path) !== size);
                if (missing !== undefined)
                    throw new GitError(`复制后的文件与原来不同：${missing[0]}。复制时请不要修改题目`);
                if ([await this.fingerprint(join(copy, '.git')), await status(copy)].join('\n') !== before)
                    throw new GitError('复制时版本记录有变化，请稍后再试');
                await rm(target, { recursive: true, force: true });
                await rename(copy, target);
            }
            catch (error) {
                await rm(copy, { recursive: true, force: true }).catch(() => undefined);
                throw new GitError(`没有搬动，题库仍在 ${repo.top}。${messageOf(error)}`);
            }
            await mkdir(dirname(join(repo.top, SUCCESSOR)), { recursive: true });
            await writeFile(join(repo.top, SUCCESSOR), `${JSON.stringify({ to: target, at: new Date().toISOString() })}\n`, 'utf8');
            return `题库已完整复制到 ${target}。请在新目录重新打开面板与 agent；原目录保留着，确认没有问题后可以自己删除`;
        });
    }
    // ── 仓库 ─────────────────────────────────────────────────────────────────
    async copy(repo) {
        const path = (await git(['config', '--get', COPY_KEY], { cwd: repo.top })).stdout.trim();
        if (path === '')
            return undefined;
        if (!existsSync(join(path, 'HEAD')))
            return { path, status: 'missing' };
        const branch = await this.branch(repo);
        if (branch === undefined || !await this.hasCommits(repo))
            return { path, status: 'current' };
        const [mine, theirs] = await Promise.all([
            git(['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: repo.top }),
            git([`--git-dir=${path}`, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: repo.top }),
        ]);
        return { path, status: mine.stdout === theirs.stdout ? 'current' : 'behind' };
    }
    /** 保存之后同步第二份；失败不影响已经保存的版本，返回要附在结果后面的话。 */
    async updateCopy(repo) {
        const copy = await this.copy(repo);
        if (copy === undefined)
            return '';
        const failure = copy.status === 'missing' ? '现在读不到这个文件夹' : await this.syncCopy(repo, copy.path);
        return failure === undefined ? '，并已同步到另存的一份' : `。另存的一份没有更新（${copy.path}）：${failure}`;
    }
    /** 同步全部分支与标签，返回失败的原因。历史被改写时，第二份里原来的版本改记在 `refs/replaced/` 下，不会丢。 */
    async syncCopy(repo, path) {
        if (!await this.hasCommits(repo))
            return undefined;
        const theirs = await git([`--git-dir=${path}`, 'for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads/', 'refs/tags/'], { cwd: repo.top });
        if (!theirs.ok)
            return theirs.stderr;
        for (const line of theirs.stdout.split('\n').filter(Boolean)) {
            const [id, ref] = [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)];
            const mine = (await git(['rev-parse', '--verify', '--quiet', ref], { cwd: repo.top })).stdout.trim();
            if (mine === '' || mine === id || (await git(['merge-base', '--is-ancestor', id, mine], { cwd: repo.top })).ok)
                continue;
            const kept = await git([`--git-dir=${path}`, 'update-ref', `refs/replaced/${id.slice(0, 12)}/${ref.slice('refs/'.length)}`, id], { cwd: repo.top });
            if (!kept.ok)
                return kept.stderr;
        }
        const pushed = await git(['push', '--quiet', '--force', '--no-verify', path, 'refs/heads/*:refs/heads/*', 'refs/tags/*:refs/tags/*'], { cwd: repo.top, timeoutMs: MOVE_TIMEOUT_MS });
        if (!pushed.ok)
            return pushed.stderr;
        const branch = await this.branch(repo);
        if (branch !== undefined)
            await git([`--git-dir=${path}`, 'symbolic-ref', 'HEAD', `refs/heads/${branch}`], { cwd: repo.top });
        return undefined;
    }
    /** 整个题库已经搬到的新目录；那里不在了就不再提示。 */
    async successor() {
        try {
            const { to } = JSON.parse(await readFile(join(this.rootDir, SUCCESSOR), 'utf8'));
            return typeof to === 'string' && existsSync(to) ? to : undefined;
        }
        catch {
            return undefined;
        }
    }
    async repository() {
        return (await this.locate([])).repo;
    }
    /** 版本记录搬走后所在的目录现在读不到时，返回那个目录。 */
    lostRecords() {
        const link = join(this.rootDir, '.git');
        if (statSync(link, { throwIfNoEntry: false })?.isFile() !== true)
            return undefined;
        const path = /^gitdir: (.+?)\r?\n?$/.exec(readFileSync(link, 'utf8'))?.[1];
        if (path === undefined)
            return undefined;
        const dir = resolve(this.rootDir, path);
        return existsSync(join(dir, 'HEAD')) ? undefined : dir;
    }
    /** 版本记录所在的目录；不能搬动时返回原因。 */
    async records(repo) {
        const text = await this.must(['rev-parse', '--absolute-git-dir', '--git-common-dir'], repo.top, '无法读取 git 仓库');
        const [dir, common] = text.split(/\r?\n/);
        if (repo.prefix !== '')
            return `仓库在上级目录 ${repo.top}，里面还有工作台以外的内容，请在 agent 里搬动`;
        const [real, shared] = await Promise.all([realpath(dir), realpath(resolve(repo.top, common))]);
        if (real !== shared || listNames(join(real, 'worktrees')).length > 0)
            return '这个仓库有多个工作目录（git worktree），不能在面板中搬动';
        if ((await git(['config', '--get', 'core.worktree'], { cwd: repo.top })).ok)
            return '这个仓库属于另一个 git 仓库，不能在面板中搬动';
        if (listNames(join(real, 'modules')).length > 0)
            return '这个仓库包含子模块，不能在面板中搬动';
        const link = join(repo.top, '.git');
        return { dir: real, moved: statSync(link, { throwIfNoEntry: false })?.isFile() === true || real !== await realpath(link) };
    }
    /** 搬动的目的地：不存在或空的目录，不能在题库与原来的记录里面。 */
    async moveTarget(repo, records, text) {
        const target = await localPath(text);
        if (target === records)
            throw new GitError('版本记录已经在这个文件夹');
        if (isInside(target, repo.top))
            throw new GitError('请选择题库以外的文件夹');
        if (isInside(target, records) || isInside(records, target))
            throw new GitError('不能搬到现在这份记录的里面或上级，请另选一个文件夹');
        const info = statSync(target, { throwIfNoEntry: false });
        if (info !== undefined && !info.isDirectory())
            throw new GitError('这个位置已经有一个文件，请另选一个文件夹');
        if (info !== undefined && readdirSync(target).length > 0)
            throw new GitError(`这个文件夹里已有内容，请写一个新的，例如 ${join(target, `${basename(repo.top)}.git`)}`);
        return target;
    }
    /** 记录所在的盘换了路径时，指向新的位置。只认能读出本机题目版本的目录。 */
    async relink(link, text) {
        if (text.trim() === '')
            throw new GitError('请填写版本记录现在所在的文件夹');
        const target = await localPath(text);
        const { ok, stdout } = existsSync(target) ? await git([`--git-dir=${target}`, 'rev-parse', '--is-bare-repository'], { cwd: dirname(link) }) : { ok: false, stdout: '' };
        if (!ok || stdout.trim() !== 'false')
            throw new GitError('这个文件夹里没有找到搬走的版本记录');
        const before = await readFile(link, 'utf8');
        await writeFile(link, `gitdir: ${target}\n`, 'utf8');
        const { ok: readable, stderr } = await git(['status', '--porcelain', '--untracked-files=no'], { cwd: dirname(link) });
        if (!readable) {
            await writeFile(link, before, 'utf8');
            throw new GitError(`无法读取这个文件夹中的版本记录：${stderr}`);
        }
        return `已重新连接到 ${target} 中的版本记录`;
    }
    /** 版本记录的摘要：全部分支与标签、当前分支、暂存区。用来核对复制前后相同。 */
    async fingerprint(dir) {
        const refs = await this.must([`--git-dir=${dir}`, 'for-each-ref', '--format=%(objectname) %(refname)'], this.rootDir, '无法读取版本记录');
        const index = existsSync(join(dir, 'index')) ? createHash('sha256').update(await readFile(join(dir, 'index'))).digest('hex') : '';
        return [refs, await readFile(join(dir, 'HEAD'), 'utf8'), index].join('\n');
    }
    async unavailable() {
        if (!existsSync(this.rootDir))
            return `工作台目录不存在：${this.rootDir}`;
        const { ok, stdout } = await git(['--version'], { cwd: this.rootDir });
        if (!ok)
            return '没有找到 git，安装后重新打开面板';
        const [, major, minor] = /(\d+)\.(\d+)/.exec(stdout) ?? [];
        const old = Number(major) < MINIMUM[0] || (Number(major) === MINIMUM[0] && Number(minor) < MINIMUM[1]);
        return old ? `git 版本过低（${stdout.trim()}），需要 ${MINIMUM.join('.')} 或更高版本` : undefined;
    }
    async find(dir) {
        const { ok, stdout, stderr } = await git(['rev-parse', '--show-toplevel'], { cwd: dir });
        if (!ok) {
            if (/not a git repository/i.test(stderr))
                return undefined;
            throw new GitError(`无法读取 git 仓库：${stderr}`);
        }
        const top = await realpath(stdout.replace(/\r?\n$/, ''));
        const prefix = relative(top, await realpath(this.rootDir)).split(sep).join('/');
        return { top, prefix: prefix === '' ? '' : `${prefix}/` };
    }
    /**
     * 题目所在的仓库与题目在其中的前缀。
     * @param skipped - 给出时，不属于这个仓库的题目记在这里并略过，否则报错。
     */
    async locate(dirs, skipped) {
        const unavailable = await this.unavailable();
        if (unavailable !== undefined)
            throw new GitError(unavailable);
        this.requireRecords();
        const repo = await this.find(this.rootDir);
        if (repo === undefined)
            throw new GitError('工作台目录还不是 git 仓库，请先开始记录版本');
        const prefixes = await Promise.all(dirs.map(async (dir) => {
            const path = relative(repo.top, dir).split(sep).join('/');
            const problem = (await this.find(dir))?.top !== repo.top ? `${basename(dir)} 自己是另一个 git 仓库，请在 agent 里管理它的版本`
                : path === '' || path.startsWith('../') ? `题目需要放在工作台目录的子目录中：${dir}` : undefined;
            if (problem === undefined)
                return `${path}/`;
            if (skipped === undefined)
                throw new GitError(problem);
            skipped.push(basename(dir));
            return undefined;
        }));
        return { repo, prefixes: prefixes.filter((prefix) => prefix !== undefined) };
    }
    requireRecords() {
        const lost = this.lostRecords();
        if (lost !== undefined)
            throw new GitError(lostReason(lost));
    }
    async hasCommits(repo) {
        return (await git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { cwd: repo.top })).ok;
    }
    async branch(repo) {
        const { ok, stdout } = await git(['symbolic-ref', '--quiet', '--short', 'HEAD'], { cwd: repo.top });
        return ok ? stdout.trim() : undefined;
    }
    /** 仓库处于合并等中间状态时不能保存。 */
    async blocked(repo) {
        const names = [['MERGE_HEAD', '合并'], ['CHERRY_PICK_HEAD', '拣选'], ['REVERT_HEAD', '还原'], ['rebase-merge', '变基'], ['rebase-apply', '变基']];
        const paths = (await git(['rev-parse', ...names.flatMap(([name]) => ['--git-path', name])], { cwd: repo.top })).stdout.split('\n');
        for (const [index, [, label]] of names.entries()) {
            const path = paths[index]?.trim() ?? '';
            if (path !== '' && existsSync(resolve(repo.top, path)))
                return `仓库里有一次没有完成的${label}，请先在 agent 里处理完`;
        }
        if (await this.branch(repo) === undefined)
            return '当前不在任何分支上，保存的版本可能丢失，请先在 agent 里切换到一个分支';
        return undefined;
    }
    async requireWritable(repo) {
        const blocked = await this.blocked(repo);
        if (blocked !== undefined)
            throw new GitError(blocked);
        await this.requireIdentity(repo.top);
    }
    async requireIdentity(cwd) {
        if ((await git(['var', 'GIT_COMMITTER_IDENT'], { cwd })).ok)
            return;
        throw new GitError('git 还不知道作者是谁，请先运行 git config --global user.name "你的名字" 与 git config --global user.email "你的邮箱"');
    }
    async requireVersion(repo, version) {
        if (!/^[0-9a-f]{7,64}$/.test(version))
            throw new GitError('版本编号无效');
        const { ok, stdout } = await git(['rev-parse', '--verify', '--quiet', `${version}^{commit}`], { cwd: repo.top });
        if (!ok)
            throw new GitError('没有找到这个版本');
        return stdout.trim();
    }
    // ── 改动 ─────────────────────────────────────────────────────────────────
    async tracked(repo, scope) {
        return new Set(lines(await this.must(['ls-files', '-z', '--', scope], repo.top, '无法读取 git 仓库')));
    }
    async changes(repo, scope) {
        const text = await this.must(['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', scope], repo.top, '无法读取 git 仓库');
        return lines(text).map((item) => {
            const [code, path] = [item.slice(0, 2), item.slice(3)];
            return { path, state: code === '??' || code.includes('A') ? 'new' : code.includes('D') ? 'deleted' : 'modified' };
        });
    }
    /** 测试数据，不含放在 `data/` 中的 checker 等源码与配置。 */
    isData(prefix, path) {
        return path.startsWith(`${prefix}data/`) && !DATA_SOURCE.test(path);
    }
    keepsData(prefix, tracked) {
        for (const file of tracked)
            if (this.isData(prefix, file))
                return true;
        return false;
    }
    /**
     * 一道题中要保存的改动：已经保存过的文件，与没有被忽略的新文件。
     * 新的测试数据只在以前保存过数据时包含；被忽略的文件从不包含，由 {@link unsavedData} 列出。
     */
    select(prefix, changes, tracked) {
        const keepsData = this.keepsData(prefix, tracked);
        return changes.filter(({ path }) => path.startsWith(prefix)
            // 以 / 结尾的是嵌套的仓库。
            && !path.endsWith('/')
            && (tracked.has(path) || (!GENERATED.test(path.slice(prefix.length)) && (keepsData || !this.isData(prefix, path)))));
    }
    /** `data/` 中既没有保存过、这次也不会保存的文件，以及其中被 `.gitignore` 忽略的。 */
    unsavedData(repo, prefix, changes, tracked, selected) {
        const chosen = new Set(selected.map(({ path }) => path));
        const leftOut = dataFiles(join(repo.top, prefix)).map((file) => `${prefix}${file}`)
            .filter((path) => !tracked.has(path) && !chosen.has(path) && !GENERATED.test(path.slice(prefix.length)));
        // git status 列出全部没有被忽略的新文件。
        const visible = new Set(changes.map(({ path }) => path));
        return { leftOut, ignored: leftOut.filter((path) => !visible.has(path)) };
    }
    /** 给出的文件中被 `.gitignore` 忽略的，不论是否已经提交。 */
    async ignored(repo, files) {
        if (files.length === 0)
            return [];
        // 这个命令不接受 GIT_LITERAL_PATHSPECS；没有匹配时退出码是 1，不算出错。
        const { ok, stdout, stderr } = await git(['check-ignore', '--no-index', '--stdin', '-z'], { cwd: repo.top, input: pathList(files), env: { GIT_LITERAL_PATHSPECS: undefined } });
        if (!ok && /^(?:fatal|error):/m.test(stderr))
            throw new GitError(`无法核对忽略规则：${stderr}`);
        return lines(stdout);
    }
    async saveFiles(repo, prefixes, message, withData, accepted = 0) {
        const [changes, tracked] = await Promise.all([this.changes(repo, '.'), this.tracked(repo, '.')]);
        const [changesOf, trackedOf] = [groupByPrefix(changes, ({ path }) => path, prefixes), groupByPrefix(tracked, (path) => path, prefixes)];
        const ignored = [];
        const groups = prefixes.map((prefix) => {
            const [own, known] = [changesOf.get(prefix), new Set(trackedOf.get(prefix))];
            const files = this.select(prefix, own, known);
            if (withData) {
                const data = this.unsavedData(repo, prefix, own, known, files);
                files.push(...data.leftOut.map((path) => ({ path, state: 'new' })));
                ignored.push(...data.ignored);
            }
            return { name: basename(prefix), files };
        }).filter(({ files }) => files.length > 0);
        if (ignored.length > accepted) {
            throw new GitError(`有 ${ignored.length} 个文件被 .gitignore 忽略：${ignored.slice(0, 5).join('、')}${ignored.length > 5 ? ' 等' : ''}。没有保存，确认要提交它们时再保存一次`);
        }
        const files = groups.flatMap((group) => group.files);
        if (files.length === 0)
            return undefined;
        const large = files.filter(({ path, state }) => state !== 'deleted' && (statSync(join(repo.top, path), { throwIfNoEntry: false })?.size ?? 0) > MAX_FILE_BYTES);
        if (large.length > 0) {
            throw new GitError(`文件超过 100 MB，GitHub 不接收：${large.slice(0, 5).map(({ path }) => path).join('、')}。没有保存，请改用生成器，或单独保存这些文件`);
        }
        const names = groups.map(({ name }) => name);
        const title = message?.trim() || `更新 ${names.length > 3 ? `${names.slice(0, 3).join('、')} 等 ${names.length} 道题` : names.join('、')}`;
        if (!await this.commit(repo.top, files.map(({ path }) => path), title, ignored.length > 0))
            return undefined;
        return `已保存 ${names.length === 1 ? `${names[0]} ` : `${names.length} 道题`}的 ${files.length} 个文件`;
    }
    /** 只提交给出的文件，用户已经暂存的其他内容保持原样。没有变化时返回 false。只有 `force` 时才接受被忽略的新文件。 */
    async commit(top, files, message, force = false) {
        // 已经从暂存区删除的文件，再次添加时 git 会报告找不到。
        const tracked = new Set(lines(await this.must(['ls-files', '-z'], top, '无法读取 git 仓库')));
        const [known, created] = [files.filter((file) => tracked.has(file)), files.filter((file) => !tracked.has(file) && existsSync(join(top, file)))];
        // --update 只更新已经保存过的文件，它们在被忽略的目录中时也可以；新文件由 git 再核对一次忽略规则。
        if (known.length > 0)
            await this.must(['add', '--update', ...FROM_STDIN], top, '无法保存', pathList(known));
        if (created.length > 0)
            await this.must(['add', ...(force ? ['--force'] : []), ...FROM_STDIN], top, '无法保存', pathList(created));
        const chosen = new Set(files);
        const staged = lines(await this.must(['diff', '--cached', '--name-only', '--no-renames', '-z'], top, '无法保存')).filter((file) => chosen.has(file));
        if (staged.length === 0)
            return false;
        await this.must(['commit', '--quiet', '--only', '-m', message, ...FROM_STDIN], top, '无法保存', pathList(staged));
        return true;
    }
    // ── 远程 ─────────────────────────────────────────────────────────────────
    /** 当前分支推送到的远程仓库；有多个又没有指定时为 undefined。 */
    async remote(repo) {
        const names = (await git(['remote'], { cwd: repo.top })).stdout.split('\n').filter((name) => name !== '');
        const branch = await this.branch(repo);
        const keys = [...(branch === undefined ? [] : [`branch.${branch}.pushRemote`]), 'remote.pushDefault', ...(branch === undefined ? [] : [`branch.${branch}.remote`])];
        const configured = await Promise.all(keys.map(async (key) => (await git(['config', '--get', key], { cwd: repo.top })).stdout.trim()));
        const name = configured.find((value) => names.includes(value)) ?? (names.length === 1 ? names[0] : names.find((value) => value === 'origin'));
        if (name === undefined)
            return undefined;
        return { name, url: hideCredentials((await git(['remote', 'get-url', '--push', name], { cwd: repo.top })).stdout.trim()) };
    }
    async inspectRemote(repo, text) {
        const url = await remoteAddress(text);
        const local = isAbsolute(url);
        if (local) {
            if (isInside(url, repo.top))
                throw new GitError('请选择题库以外的文件夹');
            const info = statSync(url, { throwIfNoEntry: false });
            if (info !== undefined && !info.isDirectory())
                throw new GitError('这个位置已经有一个文件，请另选一个文件夹');
            if (info === undefined || readdirSync(url).length === 0)
                return { check: { url, visibility: 'local', content: 'new' }, heads: new Map() };
            const bare = await git([`--git-dir=${url}`, 'rev-parse', '--is-bare-repository'], { cwd: repo.top });
            if (!bare.ok || bare.stdout.trim() !== 'true') {
                throw new GitError(`这个文件夹里已有内容，又不是用来接收推送的仓库。请写一个新的，例如 ${join(url, `${basename(repo.top)}.git`)}`);
            }
        }
        const [visibility, listed] = await Promise.all([
            visibilityOf(url, repo.top),
            sshWithoutPrompt(repo.top).then((env) => git(['ls-remote', '--heads', '--', url], { cwd: repo.top, timeoutMs: VISIBILITY_TIMEOUT_MS, env })),
        ]);
        if (!listed.ok)
            return { check: { url, visibility, content: 'unreachable', reason: remoteFailure(listed.stderr) }, heads: new Map() };
        const heads = new Map(listed.stdout.split('\n').flatMap((line) => {
            const [, id, ref] = /^([0-9a-f]+)\trefs\/heads\/(.+)$/.exec(line) ?? [];
            return id === undefined || ref === undefined ? [] : [[ref, id]];
        }));
        if (heads.size === 0)
            return { check: { url, visibility, content: 'empty' }, heads };
        const branch = await this.branch(repo);
        const same = branch === undefined ? undefined : heads.get(branch);
        // 同名分支能直接接着推送才算同一份版本；没有同名分支时推送会新建一个。
        const related = same === undefined
            ? (await Promise.all([...heads.values()].map((id) => this.knows(repo, id)))).some(Boolean)
            : (await git(['merge-base', '--is-ancestor', same, 'HEAD'], { cwd: repo.top })).ok;
        return { check: { url, visibility, content: related ? 'related' : 'other' }, heads };
    }
    async knows(repo, id) {
        return (await git(['cat-file', '-e', `${id}^{commit}`], { cwd: repo.top })).ok;
    }
    /** 记下远程仓库已有的版本，只提示真正需要推送的数量。 */
    async rememberHeads(repo, remote, heads) {
        for (const [name, id] of heads) {
            if (await this.knows(repo, id))
                await git(['update-ref', `refs/remotes/${remote}/${name}`, id], { cwd: repo.top });
        }
    }
    async pushTarget() {
        const { repo } = await this.locate([]);
        const [remote, branch] = await Promise.all([this.remote(repo), this.branch(repo)]);
        if (branch === undefined)
            throw new GitError('当前不在任何分支上，请先在 agent 里切换到一个分支');
        if (remote === undefined)
            throw new GitError('还没有配置远程仓库。先建一个私有仓库，再在「版本」页填写它的地址');
        if (!await this.hasCommits(repo))
            throw new GitError('还没有保存过版本');
        const [from, merge] = await Promise.all(['remote', 'merge'].map(async (key) => (await git(['config', '--get', `branch.${branch}.${key}`], { cwd: repo.top })).stdout.trim()));
        const upstream = from !== '';
        return { repo, remote, branch, upstream, target: from === remote.name && merge.startsWith('refs/heads/') ? merge.slice('refs/heads/'.length) : branch };
    }
    /** 远程仓库还没有的版本数，按上次与它联系时的情况计算。 */
    async outgoing(repo, remote) {
        return Number((await git(['rev-list', '--count', 'HEAD', '--not', `--remotes=${remote.name}`], { cwd: repo.top })).stdout.trim() || 0);
    }
    async must(args, cwd, failure, input) {
        const result = await git(args, { cwd, ...(input === undefined ? {} : { input }) });
        if (!result.ok)
            throw new GitError(`${failure}：${result.stderr}`);
        return result.stdout;
    }
}
const messageOf = (error) => (error instanceof Error ? error.message : String(error));
const lostReason = (dir) => `版本记录保存在 ${dir}，现在读不到。请接上那块硬盘后刷新；题目本身不受影响`;
/** 目录中除 `.git` 外的全部文件与大小，用来核对复制是否完整。 */
function listing(dir, folder = '') {
    const found = new Map();
    for (const entry of readdirSync(join(dir, folder), { withFileTypes: true })) {
        const path = folder === '' ? entry.name : `${folder}/${entry.name}`;
        if (path === '.git' || path === SUCCESSOR)
            continue;
        if (entry.isDirectory())
            for (const [name, size] of listing(dir, path))
                found.set(name, size);
        else
            found.set(path, lstatSync(join(dir, path)).size);
    }
    return found;
}
/** `path` 是 `dir` 本身或在它里面。 */
function isInside(path, dir) {
    const way = relative(dir, path);
    return way === '' || (way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way));
}
/** 用户填写的本机文件夹。已经存在的上级目录换成真实路径，避免经过链接绕回题库里。 */
async function localPath(text) {
    const value = text.trim().replace(/^~(?=$|[\\/])/, homedir());
    if (/[\0-\x1f]/.test(value))
        throw new GitError('文件夹的路径无效');
    if (process.platform !== 'win32' && /^[a-z]:[\\/]/i.test(value)) {
        throw new GitError(`这是 Windows 的写法，在 WSL 中请写成 /mnt/${value[0].toLowerCase()}/${value.slice(3).replaceAll('\\', '/')}`);
    }
    if (!isAbsolute(value))
        throw new GitError('请填写完整的路径，例如 /mnt/d/题库版本');
    const path = resolve(value);
    let known = path;
    while (!existsSync(known) && dirname(known) !== known)
        known = dirname(known);
    return join(await realpath(known), relative(known, path));
}
/** 核对用户填写的远程地址，返回要保存的写法。出错时不重复地址，里面可能有密码。 */
export async function remoteAddress(text) {
    const value = text.trim();
    if (value === '' || /[\0-\x20]/.test(value) && !/^(?:~?[\\/]|[a-z]:[\\/])/i.test(value))
        throw new GitError('远程仓库地址无效');
    if (/^(?:~?[\\/]|[a-z]:[\\/])/i.test(value))
        return localPath(value);
    if (/^file:/i.test(value))
        throw new GitError('本机的文件夹请直接填写路径');
    if (/^https?:\/\//i.test(value)) {
        if (!URL.canParse(value))
            throw new GitError('远程仓库地址无效');
        const { username, password, pathname } = new URL(value);
        if (username !== '' || password !== '')
            throw new GitError('地址里带有账号或密码，没有保存。请去掉 @ 和它前面的部分，登录交给本机的 git');
        if (pathname === '/')
            throw new GitError('地址里缺少仓库名');
        return value;
    }
    if (/^ssh:\/\/[^/@]*:[^/@]*@/i.test(value))
        throw new GitError('地址里带有密码，没有保存。请改用 SSH 密钥登录');
    if (value.startsWith('-') || await anonymousUrl(value) === undefined || /^\.{1,2}[\\/]/.test(value)) {
        throw new GitError('认不出这个地址。可以填写 https:// 开头的地址、git@ 开头的 SSH 地址，或本机文件夹的完整路径');
    }
    return value;
}
function remoteFailure(text) {
    if (/could not read (?:Username|Password)|Authentication failed|Permission denied|terminal prompts disabled/i.test(text))
        return '本机的 git 没有登录，或者账号没有权限';
    if (/not found|does not exist|does not appear to be a git repository/i.test(text))
        return '没有找到这个仓库，或者账号没有权限';
    if (/Host key verification failed/i.test(text))
        return '还没有信任这台主机，请先在终端里连接一次';
    return text.trim().split('\n').at(-1) ?? '';
}
/** 密钥需要口令时直接失败。用户自己配置了 ssh 命令时不改动。 */
async function sshWithoutPrompt(cwd) {
    if (process.env.GIT_SSH_COMMAND || process.env.GIT_SSH)
        return {};
    if ((await git(['config', '--get', 'core.sshCommand'], { cwd })).stdout.trim() !== '')
        return {};
    return { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' };
}
function pushFailure(text) {
    const detail = text.trim();
    if (/\[rejected\]|non-fast-forward|fetch first/i.test(detail))
        return `远程仓库里有本机没有的版本。没有推送，请让 agent 拉取并合并后再推送\n${detail}`;
    if (/could not read (?:Username|Password)|Authentication failed|Permission denied|terminal prompts disabled/i.test(detail)) {
        return `本机的 git 没有登录这个远程仓库。请先在终端里成功运行一次 git push\n${detail}`;
    }
    if (/Host key verification failed/i.test(detail))
        return `还没有信任这个远程仓库的主机。请先在终端里成功运行一次 git push\n${detail}`;
    return `推送失败：${detail}`;
}
/**
 * 把远程地址换成不登录也能访问的网页地址；本机目录返回 `local`，认不出时为 undefined。
 */
export async function anonymousUrl(url) {
    if (/^https?:\/\//i.test(url)) {
        const parsed = new URL(url);
        parsed.username = '';
        parsed.password = '';
        return parsed.href;
    }
    if (/^file:\/\//i.test(url) || /^(?:[a-z]:)?[\\/]|^\.{1,2}[\\/]/i.test(url))
        return 'local';
    const [, host, path] = /^ssh:\/\/(?:[^/@]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(url) ?? /^(?:[^/@:]+@)?([^/:]+):(?!:|\/\/)(.+)$/.exec(url) ?? [];
    if (host === undefined || path === undefined || !/^[a-z0-9][a-z0-9.-]*$/i.test(host))
        return undefined;
    // 主机名可能是 ~/.ssh/config 里的别名。
    const real = await new Promise((done) => {
        execFile('ssh', ['-G', host], { timeout: 5_000, windowsHide: true }, (error, stdout) => done(error === null ? /^hostname (\S+)$/m.exec(stdout)?.[1] ?? host : host));
    });
    // 这两个域名用 443 端口提供 SSH，网页在主域名上。
    const web = { 'ssh.github.com': 'github.com', 'altssh.gitlab.com': 'gitlab.com' }[real] ?? real;
    return `https://${web}/${path.replace(/^\/+/, '')}`;
}
/**
 * 仓库是否公开：不带任何登录信息读取一次。能读到就是公开的，要求登录就是没有公开，其他情况都算无法确认。
 */
export async function visibilityOf(url, cwd) {
    const address = await anonymousUrl(url).catch(() => undefined);
    if (address === undefined)
        return 'unknown';
    if (address === 'local')
        return 'local';
    // 换成空的主目录，避免用到已保存的登录、.netrc 与地址改写；网络设置单独带上。
    const home = await mkdtemp(join(tmpdir(), 'aho-git-'));
    try {
        const settings = [];
        for (const key of ['http.proxy', 'http.sslCAInfo', 'http.sslBackend', 'http.sslVerify']) {
            const value = (await git(['config', '--get-urlmatch', key, address], { cwd })).stdout.trim();
            if (value !== '')
                settings.push('-c', `${key}=${value}`);
        }
        const { ok, stderr } = await git([...settings, 'ls-remote', address, 'HEAD'], {
            cwd: home,
            timeoutMs: VISIBILITY_TIMEOUT_MS,
            env: { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_GLOBAL: join(home, 'none'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_PARAMETERS: undefined, GIT_CONFIG_COUNT: undefined, GIT_CEILING_DIRECTORIES: dirname(home), GIT_ASKPASS: '', SSH_ASKPASS: '' },
        });
        if (ok)
            return 'public';
        return /could not read (?:Username|Password)|Authentication failed/i.test(stderr) ? 'private' : 'unknown';
    }
    finally {
        await rm(home, { recursive: true, force: true });
    }
}
//# sourceMappingURL=git.js.map