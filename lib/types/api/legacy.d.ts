/** 0.4.2 至 0.5.x 的项目名，也是当时的技能、MCP 服务与扩展的名字。0.4.1 及更早的技能与服务也用它。 */
export declare const LEGACY_NAME = "oi-workbench";
/** 用过的 npm 包名。 */
export declare const LEGACY_PACKAGES: readonly string[];
/** 用过的系统数据目录，先写的优先。 */
export declare const LEGACY_HOMES: readonly string[];
/** 0.6.4 及更早写在安装目录中的版本标记。 */
export declare const LEGACY_MARKER = ".oiwb-install.json";
/** 环境变量 `AHO_*` 的值；没有设置时用旧名 `OIWB_*` 的值。0.6.4 及更早的更新程序启动新版本时只会给出旧名。 */
export declare function setting(name: `AHO_${string}`): string | undefined;
/** 是否为面板以前允许写入的凭据名，已经保存的继续可用。 */
export declare function isLegacyCredential(name: string): boolean;
/**
 * 题目目录中保存检查结果的目录。旧版本留下的先搬过来。
 *
 * 更新后仍在运行的旧程序可能又写出旧目录，这时逐个文件比较，留下较新的。
 */
export declare function stateFolder(dir: string): string;
/** 启动参数是否指向旧版本写入过的位置：旧的数据目录里的副本，或旧的 npm 包。 */
export declare function isLegacyArgument(argument: string): boolean;
/** 同一处内容改名前的路径：`…/algohone-panel` 对应 `…/oi-workbench-panel`。 */
export declare function legacyPath(path: string): string;
/** 是否为旧版本用 `--link` 建立的技能链接；检出目录更新后，它指向的目录已经不在。 */
export declare function isLegacyLink(path: string): boolean;
