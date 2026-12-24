/**
 * 改名前的名字。
 *
 * 旧版本留下的技能目录、MCP 配置、面板插件、数据目录、检查结果与环境变量都用旧名，需要认出来继续使用或换成新名。
 * 除这里与 `skills/algohone/generator/legacy.py` 以外，程序与文档只使用当前的名字，两处的规则一致。
 *
 * @module @muyangplus/algohone/api/legacy
 */
import { existsSync, lstatSync, readdirSync, readlinkSync, renameSync, rmdirSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
/** 0.4.2 至 0.5.x 的项目名，也是当时的技能、MCP 服务与扩展的名字。0.4.1 及更早的技能与服务也用它。 */
export const LEGACY_NAME = 'oi-workbench';
/** 0.4.1 及更早的项目名。 */
const OLDEST_NAME = 'dsh-oi-workbench';
/** 用过的 npm 包名。 */
export const LEGACY_PACKAGES = [`@muyangplus/${LEGACY_NAME}`, `@muyangplus/${OLDEST_NAME}`];
/** 用过的系统数据目录，先写的优先。 */
export const LEGACY_HOMES = [`.${OLDEST_NAME}`, `.${LEGACY_NAME}`];
/** 0.6.4 及更早写在安装目录中的版本标记。 */
export const LEGACY_MARKER = '.oiwb-install.json';
/** 0.6.4 及更早保存检查结果的目录。 */
const LEGACY_STATE = '.oiwb';
const LEGACY_ENV = 'OIWB_';
/** 环境变量 `AHO_*` 的值；没有设置时用旧名 `OIWB_*` 的值。0.6.4 及更早的更新程序启动新版本时只会给出旧名。 */
export function setting(name) {
    return process.env[name] ?? process.env[name.replace('AHO_', LEGACY_ENV)];
}
/** 是否为面板以前允许写入的凭据名，已经保存的继续可用。 */
export function isLegacyCredential(name) {
    return /^OIWB_[A-Z0-9_]+$/.test(name);
}
/**
 * 题目目录中保存检查结果的目录。旧版本留下的先搬过来。
 *
 * 更新后仍在运行的旧程序可能又写出旧目录，这时逐个文件比较，留下较新的。
 */
export function stateFolder(dir) {
    const [old, current] = [join(dir, LEGACY_STATE), join(dir, '.aho')];
    if (!existsSync(old))
        return current;
    try {
        renameSync(old, current);
        return current;
    }
    catch {
        // 新目录已经存在，或者题目目录只读。
    }
    if (!existsSync(current))
        return old;
    try {
        for (const name of readdirSync(old)) {
            const [source, target] = [join(old, name), join(current, name)];
            const saved = statSync(target, { throwIfNoEntry: false });
            if (saved === undefined || statSync(source).mtimeMs > saved.mtimeMs)
                renameSync(source, target);
            else
                rmSync(source);
        }
        rmdirSync(old);
    }
    catch {
        // 搬不动的留在原处，下次再试。
    }
    return current;
}
/** 启动参数是否指向旧版本写入过的位置：旧的数据目录里的副本，或旧的 npm 包。 */
export function isLegacyArgument(argument) {
    const path = argument.replaceAll('\\', '/');
    return path.includes(OLDEST_NAME) || path.includes(`/.${LEGACY_NAME}/`) || LEGACY_PACKAGES.some((name) => path.includes(name));
}
/** 同一处内容改名前的路径：`…/algohone-panel` 对应 `…/oi-workbench-panel`。 */
export function legacyPath(path) {
    return join(dirname(path), basename(path).replace('algohone', LEGACY_NAME));
}
/** 是否为旧版本用 `--link` 建立的技能链接；检出目录更新后，它指向的目录已经不在。 */
export function isLegacyLink(path) {
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() !== true)
        return false;
    return /[\\/]skills[\\/]oi-workbench[\\/]?$/.test(readlinkSync(path));
}
//# sourceMappingURL=legacy.js.map