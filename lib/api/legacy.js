/**
 * 改名前的名字。
 *
 * 旧版本留下的技能目录、MCP 配置、面板插件与数据目录都用旧名，用当前版本更新或重新安装时，需要认出来再换成新名。
 * 除这里以外，程序与文档只使用当前的名字。
 *
 * @module @muyangplus/algohone/api/legacy
 */
import { lstatSync, readlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
/** 0.4.2 至 0.5.x 的项目名，也是当时的技能、MCP 服务与扩展的名字。0.4.1 及更早的技能与服务也用它。 */
export const LEGACY_NAME = 'oi-workbench';
/** 0.4.1 及更早的项目名。 */
const OLDEST_NAME = 'dsh-oi-workbench';
/** 用过的 npm 包名。 */
export const LEGACY_PACKAGES = [`@muyangplus/${LEGACY_NAME}`, `@muyangplus/${OLDEST_NAME}`];
/** 用过的系统数据目录，先写的优先。 */
export const LEGACY_HOMES = [`.${OLDEST_NAME}`, `.${LEGACY_NAME}`];
/** 0.5.x 及更早的命令名，保留为别名。 */
export const LEGACY_COMMAND = 'oiwb';
/** 当前程序是否用旧命令启动。Windows 的启动脚本不传递命令名，总是返回 false。 */
export function calledByLegacyCommand() {
    return basename(process.argv[1] ?? '') === LEGACY_COMMAND;
}
/** 改名前的 MCP 工具名对应的当前名字；其余名字原样返回。 */
export function currentToolName(name) {
    return name.startsWith(`${LEGACY_COMMAND}_`) ? name.replace(LEGACY_COMMAND, 'algohone') : name;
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