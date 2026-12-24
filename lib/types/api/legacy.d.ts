/** 0.4.2 至 0.5.x 的项目名，也是当时的技能、MCP 服务与扩展的名字。0.4.1 及更早的技能与服务也用它。 */
export declare const LEGACY_NAME = "oi-workbench";
/** 用过的 npm 包名。 */
export declare const LEGACY_PACKAGES: readonly string[];
/** 用过的系统数据目录，先写的优先。 */
export declare const LEGACY_HOMES: readonly string[];
/** 0.5.x 及更早的命令名，保留为别名。 */
export declare const LEGACY_COMMAND = "oiwb";
/** 当前程序是否用旧命令启动。Windows 的启动脚本不传递命令名，总是返回 false。 */
export declare function calledByLegacyCommand(): boolean;
/** 改名前的 MCP 工具名对应的当前名字；其余名字原样返回。 */
export declare function currentToolName(name: string): string;
/** 启动参数是否指向旧版本写入过的位置：旧的数据目录里的副本，或旧的 npm 包。 */
export declare function isLegacyArgument(argument: string): boolean;
/** 同一处内容改名前的路径：`…/algohone-panel` 对应 `…/oi-workbench-panel`。 */
export declare function legacyPath(path: string): string;
/** 是否为旧版本用 `--link` 建立的技能链接；检出目录更新后，它指向的目录已经不在。 */
export declare function isLegacyLink(path: string): boolean;
