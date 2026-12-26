/**
 * One operation on many problems: at most one batch at a time, with the state of each
 * problem while it runs and afterwards.
 *
 * @module @muyangplus/algohone/api/batch
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BATCH_STEPS } from './contract.js';
/** Failures in a row after which the rest is left alone: the OJ is down or refuses the account. */
const MAX_FAILURES_IN_A_ROW = 3;
/** The running or most recent batch of this workbench. */
export class BatchRunner {
    current = null;
    stopper = new AbortController();
    get job() {
        return this.current;
    }
    get running() {
        return this.current !== null && ['running', 'stopping'].includes(this.current.status);
    }
    /** Fires when the user stops the batch. */
    get signal() {
        return this.stopper.signal;
    }
    /**
     * Start a batch in the background. Callers must not start another one while {@link running}.
     * @param work - does everything, reporting through {@link update} and {@link item}; returns why the batch as a whole failed.
     */
    start(job, names, total, work) {
        this.stopper = new AbortController();
        this.current = {
            ...job, id: randomUUID(), status: 'running', message: '', done: 0, total,
            items: names.map((name) => ({ name, status: 'waiting', message: '' })),
        };
        const finish = (failure) => {
            const stopped = this.stopper.signal.aborted;
            this.update({
                status: stopped ? 'stopped' : failure === undefined ? 'done' : 'failed',
                message: stopped ? '' : failure ?? '',
                items: this.current.items.map((item) => (['waiting', 'running'].includes(item.status) ? { ...item, status: 'skipped', message: [item.message, '没有做完'].filter((text) => text !== '').join('，') } : item)),
            });
        };
        void work().then(finish, (error) => finish(error instanceof Error ? error.message : String(error)));
        return this.current;
    }
    update(change) {
        if (this.current !== null)
            this.current = { ...this.current, ...change };
    }
    item(name, change) {
        this.update({ items: this.current.items.map((item) => (item.name === name ? { ...item, ...change } : item)) });
    }
    stop() {
        if (this.current?.status !== 'running')
            return;
        this.update({ status: 'stopping' });
        this.stopper.abort();
    }
    /** Go through all items one after another, for `work` of {@link start}. A failure does not hold up the others. */
    async each(run, giveUp = false) {
        let failures = 0;
        for (const { name } of this.current.items) {
            if (this.stopper.signal.aborted)
                return undefined;
            this.item(name, { status: 'running' });
            const { local = false, ...result } = await run(name).catch((error) => ({ status: 'failed', message: error instanceof Error ? error.message : String(error) }));
            this.item(name, result);
            this.update({ done: this.current.done + 1 });
            if (!local)
                failures = result.status === 'failed' ? failures + 1 : 0;
            if (giveUp && failures === MAX_FAILURES_IN_A_ROW)
                return `连续 ${failures} 道失败，其余的没有继续`;
        }
        return undefined;
    }
}
/**
 * Turn the output of `batch_check.py --events` into the state of each problem.
 * @param names - name of each problem by its canonical directory.
 * @returns a listener for stdout, however it is split into chunks.
 */
export function checkListener(batch, names, steps) {
    const results = new Map();
    let rest = '';
    const receive = (event) => {
        const name = names.get(event.dir);
        if (name === undefined)
            return;
        const own = results.get(name) ?? new Map();
        results.set(name, own);
        if (event.status !== undefined) {
            if (!own.has(event.step))
                batch.update({ done: batch.job.done + 1 });
            own.set(event.step, event);
        }
        const found = [...own.values()];
        const failed = found.some(({ status }) => status === '未通过' || status === '无法运行');
        const open = found.some(({ status, unfinished }) => status === '待复测' || status === '缺少' || unfinished);
        const running = event.status === undefined;
        const timeouts = own.get('verify')?.timeouts ?? [];
        const message = found.map((one) => describe(one)).join('；');
        batch.update({ step: event.step });
        batch.item(name, {
            status: failed ? 'failed' : running ? 'running' : own.size < steps.length ? 'waiting' : open ? 'warn' : 'ok',
            message: running ? [message, `正在${BATCH_STEPS[event.step]}`].filter((text) => text !== '').join('；') : message,
            ...(timeouts.length === 0 ? {} : { timeouts }),
        });
    };
    return (chunk) => {
        const lines = (rest + chunk).split(/\r?\n/);
        rest = lines.pop();
        for (const line of lines) {
            if (!line.startsWith('[event] '))
                continue;
            let event;
            try {
                event = JSON.parse(line.slice('[event] '.length));
            }
            catch {
                continue; // A damaged line only loses a little progress; an exception here would end the host.
            }
            receive(event);
        }
    };
}
function describe({ step, status, message, warnings = 0, reused }) {
    const label = BATCH_STEPS[step];
    if (status === '通过')
        return `${label}通过${reused === true ? '（没有改动，沿用上次结果）' : ''}${warnings === 0 ? '' : `，${warnings} 条提醒`}`;
    return `${label}${status === '缺少' ? '没有做' : status}${message ? `：${message}` : ''}`;
}
/** Smallest and largest number of problems handled at once. */
export const BATCH_JOBS = [1, 256];
/** Whether a value can be saved as the number of problems handled at once. */
export function isBatchJobs(value) {
    return Number.isInteger(value) && value >= BATCH_JOBS[0] && value <= BATCH_JOBS[1];
}
/** The saved choices; anything missing or invalid gets its default. */
export function readBatchSettings(homeDir) {
    let saved = {};
    try {
        const value = JSON.parse(readFileSync(join(homeDir, 'panel.json'), 'utf8'));
        if (typeof value === 'object' && value !== null)
            saved = value;
    }
    catch { /* never changed, or damaged */ }
    return { batchView: saved.batchView === 'page' ? 'page' : 'bar', topicView: saved.topicView === 'top' ? 'top' : 'side', batchJobs: isBatchJobs(saved.batchJobs) ? saved.batchJobs : null };
}
/** Change some of the choices; the values must be valid. */
export function saveBatchSettings(homeDir, change) {
    const next = { ...readBatchSettings(homeDir), ...change };
    mkdirSync(homeDir, { recursive: true });
    const file = join(homeDir, 'panel.json');
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`);
    renameSync(temporary, file);
}
//# sourceMappingURL=batch.js.map