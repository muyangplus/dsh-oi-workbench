/**
 * Changes an agent suggests and the user confirms in the panel.
 *
 * An agent never writes these itself: it hands them in, they wait in the data
 * directory, and only what the user ticks is written. Every kind of change
 * brings a {@link ProposalHandler}; storing, showing and confirming are the same
 * for all of them. Nothing is written to the problem directories before that.
 *
 * @module @muyangplus/algohone/api/proposals
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { realPath, related } from './inbox.js';
/** Most changes in one hand-in, and the longest reason and note, in characters. */
export const ITEM_LIMIT = 1_000;
const REASON_LIMIT = 500;
const NOTE_LIMIT = 2_000;
const ID = /^[0-9a-z]+-[0-9a-f]{8}$/;
/** What an agent writes for each kind; part of the tool description. */
export const PROPOSAL_FORMATS = {
    'problem-facts': '题目的难度与知识点。每条为 {dir: 题目目录, difficulty?: 难度, tags?: 完整的知识点列表, reason: 理由}，难度与知识点至少写一项，不改的不写。知识点只能用 algohone_preset 列出的名称',
    'unlisted-tag': '题目在用、知识点列表里没有的标签。每条为 {tag: 标签, how: 办法, reason: 理由}，按 how 另写：'
        + 'alias（与已有知识点是同一个意思）写 into: 知识点名称；'
        + 'add（确实是列表缺少的知识点）写 name: 名称、group: 大类名称、difficulty: 0 到 10 的难度，aliases?: 同义的其他标签，可以是另一些列表里没有的标签；'
        + 'replace（只改题目，列表不变，适合包含几个知识点或不是知识点的标签）写 topics: 换成哪些已有知识点，空数组表示从题目中去掉',
};
/** What the agent handed in cannot be used as it is. */
export class ProposalError extends Error {
}
/** What the agent reads after handing in. */
export function proposalText({ kept, same }) {
    const skipped = same === 0 ? '' : `另有 ${same} 条与现状相同，已略去。`;
    return kept === 0 ? `这些建议都与现状相同，没有需要确认的。` : `已保存 ${kept} 条建议，还没有写入。${skipped}请告诉用户到算砚面板中核对并确认，不要自行修改这些内容。`;
}
const messageOf = (error) => (error instanceof Error ? error.message : String(error));
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
export class ProposalStore {
    handlers;
    dir;
    root;
    /**
     * @param homeDir - data directory of the system.
     * @param root - workbench root; only its suggestions are visible.
     */
    constructor(homeDir, root, handlers) {
        this.handlers = handlers;
        this.dir = join(homeDir, 'proposals');
        this.root = realPath(root);
    }
    /**
     * Keep the suggestions of an agent. A newer one for the same target replaces the older one.
     * All of them are refused when one is wrong, so that the agent corrects it and hands in the whole list again.
     * @returns how many wait for the user now, and how many would not change anything.
     */
    async add(input) {
        const { note, agent } = input;
        if (typeof input.kind !== 'string' || !Object.hasOwn(this.handlers, input.kind))
            throw new ProposalError(`未知的建议类型，可用：${Object.keys(this.handlers).join('、')}`);
        const kind = input.kind;
        if (!Array.isArray(input.items) || input.items.length === 0)
            throw new ProposalError('items 应为数组，至少有一条建议');
        if (input.items.length > ITEM_LIMIT)
            throw new ProposalError(`一次最多提交 ${ITEM_LIMIT} 条建议，请分几次提交`);
        if (note !== undefined && (typeof note !== 'string' || note.length > NOTE_LIMIT))
            throw new ProposalError(`note 应为不超过 ${NOTE_LIMIT} 个字符的文字`);
        const handler = this.handlers[kind];
        const found = new Map();
        const errors = [];
        let same = 0;
        for (const [index, raw] of input.items.entries()) {
            try {
                if (!isRecord(raw))
                    throw new ProposalError('应为对象');
                const { reason } = raw;
                if (typeof reason !== 'string' || reason.trim() === '' || reason.length > REASON_LIMIT)
                    throw new ProposalError(`缺少 reason，或超过 ${REASON_LIMIT} 个字符`);
                const item = { ...await handler.parse(raw), reason: reason.trim() };
                if (found.has(item.key))
                    throw new ProposalError(`与前面的建议重复：${item.key}`);
                if (await handler.view(item) === undefined)
                    same += 1;
                else
                    found.set(item.key, item);
            }
            catch (error) {
                errors.push(`第 ${index + 1} 条：${messageOf(error)}`);
            }
        }
        if (errors.length > 0)
            throw new ProposalError(`没有保存，请修正后重新提交全部建议。\n${errors.slice(0, 20).join('\n')}${errors.length > 20 ? `\n另有 ${errors.length - 20} 条` : ''}`);
        if (found.size === 0)
            return { kept: 0, same };
        for (const older of this.stored())
            if (older.kind === kind)
                this.keep(older, (item) => !found.has(item.key));
        // The time comes first, so that names sort in the order of arrival.
        const id = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
        this.write({
            id, root: this.root, kind, at: new Date().toISOString(), items: [...found.values()],
            ...(agent === undefined ? {} : { agent }), ...(note === undefined || note.trim() === '' ? {} : { note: note.trim() }),
        });
        return { kept: found.size, same };
    }
    /** Everything that waits for the user, newest first. What was done in the meantime is left out. */
    async list() {
        const found = await Promise.all(this.stored().reverse().map(async ({ root: _, items, ...proposal }) => ({
            ...proposal,
            items: (await Promise.all(items.map(async (item) => {
                const view = await this.view(proposal.kind, item);
                return view === undefined ? [] : [{ key: item.key, data: item.data, ...view, ...(item.reason === undefined ? {} : { reason: item.reason }) }];
            }))).flat(),
        })));
        return found.filter((proposal) => proposal.items.length > 0);
    }
    /**
     * Write the confirmed changes.
     * @param confirmed - what the user saw: a change whose target looks different now is not written.
     */
    async apply(id, confirmed) {
        const proposal = this.require(id);
        const written = new Set();
        const failed = [];
        // One after another: two changes may touch the same file.
        for (const { key, before, after, details = [] } of confirmed) {
            const item = proposal.items.find((entry) => entry.key === key);
            const view = item === undefined ? undefined : await this.view(proposal.kind, item);
            if (item === undefined || view === undefined) {
                failed.push(`${key}：这条建议已经不在了`);
            }
            else if (view.before !== before || view.after !== after || JSON.stringify(view.details ?? []) !== JSON.stringify(details)) {
                failed.push(`${view.title}：内容刚才有变化，请重新核对`);
            }
            else {
                try {
                    await this.handlers[proposal.kind].apply(item);
                    written.add(key);
                }
                catch (error) {
                    failed.push(`${view.title}：${messageOf(error)}`);
                }
            }
        }
        this.keep(this.require(id), (item) => !written.has(item.key));
        return { done: written.size, failed };
    }
    /** Correct one suggestion, still without writing it. It has to stay about the same target. */
    async edit(id, key, data) {
        const parsed = await this.handlers[this.require(id).kind].parse(data);
        // Read again: another suggestion may have been handled in the meantime.
        const proposal = this.require(id);
        if (parsed.key !== key || !proposal.items.some((item) => item.key === key))
            throw new ProposalError('这条建议已经不在了');
        this.write({ ...proposal, items: proposal.items.map((item) => (item.key === key ? { ...item, ...parsed } : item)) });
    }
    /** Drop suggestions without writing them; without `keys` all of this hand-in. */
    dismiss(id, keys) {
        this.keep(this.require(id), (item) => keys !== undefined && !keys.includes(item.key));
    }
    /** A target that cannot be read, such as a deleted problem, leaves nothing to show. */
    async view(kind, item) {
        return this.handlers[kind].view(item).catch(() => undefined);
    }
    require(id) {
        const proposal = this.stored().find((entry) => entry.id === id);
        if (proposal === undefined)
            throw new ProposalError('这些建议已经处理过，或被新的建议代替');
        return proposal;
    }
    /** Keep only some changes of a hand-in; an empty one goes away. */
    keep(proposal, wanted) {
        const items = proposal.items.filter(wanted);
        if (items.length === 0)
            rmSync(join(this.dir, `${proposal.id}.json`), { force: true });
        else if (items.length < proposal.items.length)
            this.write({ ...proposal, items });
    }
    /** Hand-ins of this workbench, oldest first. */
    stored() {
        let names;
        try {
            names = readdirSync(this.dir).filter((name) => name.endsWith('.json')).sort();
        }
        catch {
            return [];
        }
        return names.flatMap((name) => {
            try {
                const value = JSON.parse(readFileSync(join(this.dir, name), 'utf8'));
                const ok = ID.test(value.id) && name === `${value.id}.json` && Object.hasOwn(this.handlers, value.kind) && Array.isArray(value.items) && related(value.root, this.root);
                return ok ? [value] : [];
            }
            catch {
                return [];
            }
        });
    }
    /** Written aside first, so that no other process reads half a file. Reasons may describe unpublished problems: only this user may read them. */
    write(proposal) {
        mkdirSync(this.dir, { recursive: true, mode: 0o700 });
        const file = join(this.dir, `${proposal.id}.json`);
        const temporary = `${file}.${process.pid}.tmp`;
        writeFileSync(temporary, `${JSON.stringify(proposal)}\n`, { mode: 0o600 });
        renameSync(temporary, file);
    }
}
//# sourceMappingURL=proposals.js.map