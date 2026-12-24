/**
 * 一道题走到了流程的哪一步：验题结果是否仍然有效，发布到过哪些 OJ、之后有没有改动。
 *
 * 两者都读题目目录的 `.aho/`。验题记录由 `check_state.py` 写入，这里只判断它是否过期，规则与脚本一致；
 * 发布记录由面板的发布、更新与核对写入，在命令行中发布的题目，核对一次线上题目后也会记下。
 *
 * @module @muyangplus/algohone/api/flow
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stateFolder } from './legacy.js';
import { listNames } from './progress.js';
const PUBLISHED = 'published.json';
const FORMAT = 1;
/** JSON 中的纳秒时间超出双精度的精度，差距小于它时视为相同。 */
const MTIME_TOLERANCE_NS = 2_000;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function readRecord(file) {
    try {
        const value = JSON.parse(readFileSync(file, 'utf8'));
        return isRecord(value) && value.format === FORMAT ? value : undefined;
    }
    catch {
        return undefined;
    }
}
/** 验题记录含有每个测试点的结果，文件不变时不重复解析。 */
const parsed = new Map();
function verifyRecord(dir) {
    const file = join(stateFolder(dir), 'verify.json');
    const modified = statSync(file, { throwIfNoEntry: false })?.mtimeMs;
    if (modified === undefined)
        return undefined;
    const known = parsed.get(file);
    if (known?.modified === modified)
        return known.record;
    const value = readRecord(file);
    const snapshot = value?.snapshot;
    const record = value !== undefined && isRecord(snapshot) && isRecord(snapshot.files) && Array.isArray(snapshot.specKeys) && typeof snapshot.spec === 'string'
        ? {
            ok: value.ok === true,
            pending: value.status === 'pending',
            files: new Map(Object.entries(snapshot.files)),
            specKeys: snapshot.specKeys,
            spec: snapshot.spec,
        }
        : undefined;
    parsed.set(file, { modified, record });
    return record;
}
/** 内容摘要，按大小与修改时间缓存：只改了修改时间的数据文件不必每次重新读取。 */
const digests = new Map();
function digestOf(path, size, modified) {
    const known = digests.get(path);
    if (known?.size === size && known.modified === modified)
        return known.digest;
    const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
    digests.set(path, { size, modified, digest });
    return digest;
}
function isUnchanged(path, [size, modifiedNs, digest]) {
    try {
        const info = statSync(path, { throwIfNoEntry: false });
        if (info === undefined || info.size !== size)
            return false;
        return Math.abs(info.mtimeMs * 1e6 - modifiedNs) < MTIME_TOLERANCE_NS || digestOf(path, size, info.mtimeMs) === digest;
    }
    catch {
        return false;
    }
}
/** 与 Python 的 `json.dumps(value, sort_keys=True, ensure_ascii=False)` 相同的文本。 */
function pythonJson(value) {
    if (Array.isArray(value))
        return `[${value.map(pythonJson).join(', ')}]`;
    if (isRecord(value))
        return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}: ${pythonJson(value[key])}`).join(', ')}}`;
    return JSON.stringify(value);
}
function specDigest(dir, keys) {
    let spec;
    try {
        spec = JSON.parse(readFileSync(join(dir, 'spec.json'), 'utf8'));
    }
    catch {
        spec = {};
    }
    const chosen = isRecord(spec) ? Object.fromEntries(keys.filter((key) => Object.hasOwn(spec, key)).map((key) => [key, spec[key]])) : {};
    return createHash('sha256').update(pythonJson(chosen)).digest('hex');
}
/**
 * 最近一次验题的结论，之后有改动时为 `stale`。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export function verifiedState(dir, dataFiles) {
    const record = verifyRecord(dir);
    if (record === undefined)
        return 'none';
    const added = dataFiles.some((name) => !record.files.has(`data/${name}`) && statSync(join(dir, 'data', name), { throwIfNoEntry: false })?.isFile() === true)
        || listNames(dir).some((name) => /^(?:brute|wrong).*\.(?:cpp|c|java|py|kt)$/.test(name) && !record.files.has(name));
    if (added || specDigest(dir, record.specKeys) !== record.spec)
        return 'stale';
    for (const [name, saved] of record.files)
        if (!isUnchanged(join(dir, name), saved))
            return 'stale';
    return record.ok ? 'ok' : record.pending ? 'pending' : 'failed';
}
function publishedRecords(dir) {
    const targets = readRecord(join(stateFolder(dir), PUBLISHED))?.targets;
    if (!isRecord(targets))
        return {};
    return Object.fromEntries(Object.entries(targets).filter((entry) => {
        const value = entry[1];
        return isRecord(value) && typeof value.pid === 'string' && typeof value.base === 'string' && typeof value.at === 'number';
    }));
}
/**
 * 发布到过哪些 OJ 连接，以及之后本地有没有改动。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export function publicationsOf(dir, dataFiles) {
    const records = Object.entries(publishedRecords(dir));
    if (records.length === 0)
        return [];
    const modified = (path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
    const inside = (folder, names) => [join(dir, folder), ...names.map((name) => join(dir, folder, name))];
    const latest = Math.max(...[
        join(dir, 'problem.md'),
        join(dir, 'spec.json'),
        ...inside('data', dataFiles),
        ...['sample', 'additional_file', 'checker'].flatMap((folder) => inside(folder, listNames(join(dir, folder)))),
    ].map(modified));
    return records.map(([profileId, { pid, base, at }]) => ({
        profileId, pid, base, stale: latest > at, ...(at === 0 ? {} : { at: new Date(at).toISOString() }),
    }));
}
/** 记下一次发布。写不进去时忽略：记录只用于提示，不影响已经完成的发布。 */
export async function recordPublication(dir, profileId, record) {
    const folder = stateFolder(dir);
    const file = join(folder, PUBLISHED);
    try {
        await mkdir(folder, { recursive: true });
        if (!existsSync(join(folder, '.gitignore')))
            await writeFile(join(folder, '.gitignore'), '*\n');
        const temporary = `${file}.${process.pid}.tmp`;
        await writeFile(temporary, JSON.stringify({ format: FORMAT, targets: { ...publishedRecords(dir), [profileId]: record } }));
        await rename(temporary, file);
    }
    catch {
        // 只读目录等情况。
    }
}
//# sourceMappingURL=flow.js.map