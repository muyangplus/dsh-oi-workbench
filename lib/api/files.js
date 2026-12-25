/**
 * 题目目录中的文件：列出并读取，供面板查看，只读。
 *
 * @module @muyangplus/algohone/api/files
 */
import { open, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
/** 最多列出的文件数；再多时面板只说明没有列全。 */
const MAX_FILES = 2000;
/** 向下查看的目录层数。 */
const MAX_DEPTH = 5;
/** 只读取文件开头这么多字节，测试数据可能有几十 MB。 */
const MAX_TEXT_BYTES = 64 * 1024;
/** Markdown 要整份渲染，因此多读一些。 */
const MAX_MARKDOWN_BYTES = 1024 * 1024;
/** 不是题目内容的目录；以点开头的一律跳过。 */
const SKIPPED = new Set(['__pycache__', 'node_modules']);
/** 不折叠的目录：里面通常只有几个文件，要一眼看到。 */
const FLAT = new Set(['std', 'wrong', 'generator', 'solution']);
const SOURCES = new Set(['.cpp', '.cc', '.cxx', '.c', '.java', '.py', '.kt']);
const byName = new Intl.Collator('zh-CN', { numeric: true }).compare;
const GROUPS = ['statement', 'solutions', 'data', 'tools', 'other'];
/** 组内的先后；没有列出的排在后面，按名称排序。 */
const NOTES = ['标程', '暴力', '解法', '错解', '校验器', '题解', '配置'];
/** 一个文件属于哪一组，以及它的作用。 */
function classify(path, solutions) {
    const [top = ''] = path.split('/');
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (path === 'problem.md')
        return { group: 'statement' };
    if (path === 'solution/solution.md')
        return { group: 'other', note: '题解' };
    if (path === 'spec.json')
        return { group: 'other', note: '配置' };
    if (top === 'additional_file')
        return { group: 'statement' };
    if (top === 'sample' || top === 'data')
        return { group: 'data' };
    if (top === 'generator')
        return { group: 'tools' };
    if (SOURCES.has(extname(name).toLowerCase())) {
        if (top === 'std')
            return { group: 'solutions', note: '标程' };
        const wrong = solutions.get(path);
        if (wrong === true || top === 'wrong' || /^wrong/i.test(name))
            return { group: 'solutions', note: '错解' };
        if (/^brute/i.test(name))
            return { group: 'solutions', note: '暴力' };
        if (wrong === false)
            return { group: 'solutions', note: '解法' };
        if (/^(validator|checker|interactor|gen)/i.test(name))
            return { group: 'tools' };
    }
    return { group: 'other' };
}
/**
 * 列出题目目录中的文件，已按显示顺序排好。符号链接不列出，它可能指向题目之外。
 * @param dir - 题目目录的绝对路径。
 * @param spec - `spec.json` 的内容，用来辨认错解；读不出时为 undefined。
 */
export async function listProblemFiles(dir, spec) {
    const declared = spec?.solutions;
    const solutions = new Map();
    for (const entry of Array.isArray(declared) ? declared : []) {
        if (typeof entry?.source === 'string')
            solutions.set(entry.source, typeof entry.expect === 'string' && entry.expect !== 'AC');
    }
    const files = [];
    let more = false;
    const walk = async (folder, depth) => {
        const entries = await readdir(join(dir, folder), { withFileTypes: true }).catch(() => []);
        for (const entry of entries.sort((a, b) => Number(a.isDirectory()) - Number(b.isDirectory()) || byName(a.name, b.name))) {
            if (entry.name.startsWith('.') || SKIPPED.has(entry.name))
                continue;
            const path = folder === '' ? entry.name : `${folder}/${entry.name}`;
            if (entry.isDirectory()) {
                if (depth < MAX_DEPTH)
                    await walk(path, depth + 1);
                else
                    more = true;
            }
            else if (entry.isFile()) {
                if (files.length === MAX_FILES) {
                    more = true;
                    return;
                }
                const top = folder.split('/')[0];
                files.push({ path, ...classify(path, solutions), ...(top === '' || FLAT.has(top) ? {} : { folder: top }) });
            }
        }
    };
    await walk('', 1);
    const rank = ({ note }) => (note === undefined ? NOTES.length : NOTES.indexOf(note));
    // 排序是稳定的，同一位次保持目录中的顺序；样例排在数据前面。
    files.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group)
        || Number(b.folder === 'sample') - Number(a.folder === 'sample')
        || rank(a) - rank(b));
    return { files, more };
}
/** 读取一个文件的开头；含有空字节的当作二进制文件，不返回内容。 */
export async function readProblemFile(file) {
    const limit = extname(file).toLowerCase() === '.md' ? MAX_MARKDOWN_BYTES : MAX_TEXT_BYTES;
    const handle = await open(file, 'r');
    try {
        const { size } = await handle.stat();
        const buffer = Buffer.alloc(Math.min(size, limit));
        let length = 0;
        while (length < buffer.length) {
            const { bytesRead } = await handle.read(buffer, length, buffer.length - length, length);
            if (bytesRead === 0)
                break;
            length += bytesRead;
        }
        const bytes = buffer.subarray(0, length);
        if (bytes.includes(0))
            return { size, text: null, truncated: false };
        const truncated = size > length;
        // 截断处可能是半个汉字；stream 模式不会把它变成乱码。
        return { size, text: new TextDecoder().decode(bytes, { stream: truncated }), truncated };
    }
    finally {
        await handle.close();
    }
}
//# sourceMappingURL=files.js.map