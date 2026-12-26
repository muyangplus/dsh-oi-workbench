/**
 * 登记正在运行的面板与任务，供同一数据目录的各个进程互相查看。
 *
 * 更新会替换程序文件，而已经启动的进程仍是旧程序。所以有面板打开时由面板询问，有任务运行时不更新。
 *
 * @module @muyangplus/algohone/api/running
 */
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isObject, parseObject, readText } from './environments.js';
const RENEW_MS = 60_000;
/** 进程异常退出后，它的编号可能被别的程序使用。超过这个时间没有续期的登记作废；电脑休眠期间也不会续期，所以留得长一些。 */
const STALE_MS = 24 * 3_600_000;
/** MCP 服务每次调用都会新建工作台对象，所以登记由整个进程共用。 */
const owned = new Map();
process.once('exit', () => { for (const dir of owned.keys())
    remove(join(dir, `${process.pid}.json`)); });
function remove(file) {
    try {
        rmSync(file, { force: true });
    }
    catch {
        // 留下的登记在进程结束后自动作废。
    }
}
/** 进程是否仍在运行。 */
export function isAlive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (error) {
        return error.code === 'EPERM';
    }
}
/** 一个数据目录中正在运行的面板与任务。 */
export class Running {
    dir;
    constructor(homeDir) {
        this.dir = join(resolve(homeDir), 'cache', 'running');
    }
    /** 登记一个打开的面板。返回取消登记的函数。 */
    panel() {
        this.own.panels += 1;
        this.write();
        return this.once(() => { this.own.panels -= 1; });
    }
    /** 登记一项任务。返回取消登记的函数。 */
    work(label) {
        const entry = { label };
        this.own.work.add(entry);
        this.write();
        return this.once(() => { this.own.work.delete(entry); });
    }
    /** 任务结束后自动取消登记。 */
    async during(label, task) {
        const done = this.work(label);
        try {
            return await task();
        }
        finally {
            done();
        }
    }
    /** 是否有面板打开，含本进程与其他进程的。 */
    hasPanel() {
        return this.all().some(({ panel }) => panel);
    }
    /** 正在运行的任务，相同的只列一次。 */
    tasks() {
        return [...new Set(this.all().flatMap(({ work }) => work))];
    }
    /** 本进程正在运行的任务。 */
    ownTasks() {
        return [...new Set([...this.own.work].map(({ label }) => label))];
    }
    get own() {
        const found = owned.get(this.dir) ?? { panels: 0, work: new Set() };
        owned.set(this.dir, found);
        return found;
    }
    once(change) {
        let done = false;
        return () => {
            if (done)
                return;
            done = true;
            change();
            this.write();
        };
    }
    write() {
        const { own } = this;
        const file = join(this.dir, `${process.pid}.json`);
        if (own.panels === 0 && own.work.size === 0) {
            clearInterval(own.timer);
            own.timer = undefined;
            return remove(file);
        }
        own.timer ??= setInterval(() => this.write(), RENEW_MS).unref();
        try {
            mkdirSync(this.dir, { recursive: true });
            writeFileSync(file, JSON.stringify({ panel: own.panels > 0, work: this.ownTasks() }));
        }
        catch {
            // 数据目录不能写入时也无法更新，登记没有用处。
        }
    }
    all() {
        const { own } = this;
        let names = [];
        try {
            names = readdirSync(this.dir);
        }
        catch {
            // 还没有任何登记。
        }
        const others = names.flatMap((name) => {
            const pid = Number(/^(\d+)\.json$/.exec(name)?.[1] ?? NaN);
            if (!Number.isInteger(pid) || pid === process.pid)
                return [];
            const file = join(this.dir, name);
            const modified = statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
            if (Date.now() - modified > STALE_MS || !isAlive(pid)) {
                remove(file);
                return [];
            }
            let saved;
            try {
                saved = parseObject(readText(file));
            }
            catch {
                // 正好读到一半：按有面板处理，下次再看。
            }
            if (!isObject(saved))
                return [{ panel: true, work: [] }];
            return [{ panel: saved.panel === true, work: Array.isArray(saved.work) ? saved.work.map(String) : [] }];
        });
        return [{ panel: own.panels > 0, work: this.ownTasks() }, ...others];
    }
}
//# sourceMappingURL=running.js.map