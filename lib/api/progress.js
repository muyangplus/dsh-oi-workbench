/**
 * 单题出题进度。只看题目目录里的产物，因此无论由 agent、脚本还是手工完成都一致。
 *
 * @module @muyangplus/dsh-oi-workbench/api/progress
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { PACKAGE_LABELS } from './contract.js';
function modifiedAt(path) {
    try {
        return statSync(path).mtimeMs;
    }
    catch {
        return 0;
    }
}
function list(dir) {
    try {
        return readdirSync(dir);
    }
    catch {
        return [];
    }
}
/** 题目包的输出位置：Hydro 包与目录同名，其余加 OJ 后缀。 */
export function packagePath(dir, kind) {
    return join(dirname(dir), `${basename(dir)}${kind === 'hydro' ? '' : `-${kind}`}.zip`);
}
/** 题目包在目录旁边，且不早于题面、配置与数据。 */
function isPackaged(dir) {
    const packages = Object.keys(PACKAGE_LABELS).map((kind) => modifiedAt(packagePath(dir, kind)));
    const data = join(dir, 'data');
    const sources = [join(dir, 'problem.md'), join(dir, 'spec.json'), data, ...list(data).map((name) => join(data, name))];
    return Math.max(...packages) >= Math.max(1, ...sources.map(modifiedAt));
}
/** 按出题顺序列出各阶段是否完成。 */
export function problemStages(dir, badges) {
    const inputs = list(join(dir, 'data')).filter((name) => name.endsWith('.in'));
    const dataReady = inputs.length > 0 && inputs.length >= badges.caseCount
        && inputs.every((name) => existsSync(join(dir, 'data', `${name.slice(0, -3)}.out`)));
    return [
        { label: '题面', done: badges.hasProblemMd },
        { label: '标程', done: badges.hasStd },
        { label: '数据', done: dataReady },
        { label: '样例', done: list(join(dir, 'sample')).some((name) => name.endsWith('.in')) },
        { label: '题解', done: badges.hasSolution },
        { label: '打包', done: isPackaged(dir) },
    ];
}
/** 供会话显示的一行进度，例如 `demo  ■■■■■□ 5/6  待完成：打包`。 */
export function progressLine({ name, stages }) {
    const pending = stages.filter((stage) => !stage.done).map((stage) => stage.label);
    const bar = stages.map((stage) => (stage.done ? '■' : '□')).join('');
    return `${name}  ${bar} ${stages.length - pending.length}/${stages.length}  ${pending.length === 0 ? '已完成' : `待完成：${pending.join('、')}`}`;
}
//# sourceMappingURL=progress.js.map