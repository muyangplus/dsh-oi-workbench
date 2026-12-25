/**
 * Whether the first-start guide was shown on this computer, and the latest speed comparison.
 *
 * @module @muyangplus/algohone/api/guide
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
function read(homeDir) {
    try {
        const value = JSON.parse(readFileSync(join(homeDir, 'guide.json'), 'utf8'));
        if (typeof value === 'object' && value !== null && !Array.isArray(value))
            return value;
    }
    catch { /* first start, or damaged */ }
    return {};
}
/** @param used - whether the workbench already holds problems, contests or OJ connections. */
export function readGuide(homeDir, used) {
    const { done, speed } = read(homeDir);
    const valid = typeof speed?.ratio === 'number' && Array.isArray(speed.parts);
    return { status: done === true ? 'done' : used ? 'news' : 'new', ...(valid ? { speed } : {}) };
}
/** The machine the user chose to compare with, if any. */
export function readMachine(homeDir) {
    const { machine } = read(homeDir);
    return typeof machine === 'string' ? machine : undefined;
}
export function saveGuide(homeDir, change) {
    const next = { ...read(homeDir), ...change };
    mkdirSync(homeDir, { recursive: true });
    const file = join(homeDir, 'guide.json');
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`);
    renameSync(temporary, file);
}
//# sourceMappingURL=guide.js.map