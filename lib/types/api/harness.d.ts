import type { HarnessEntry } from './contract.js';
export declare const HARNESS_ID = "dsh";
export declare const HARNESS_LABEL = "DeepSeek Harness";
/** 作为 DeepSeek Harness 插件安装时所在的 profile。 */
export declare function currentProfile(): {
    readonly name: string;
    readonly fromRegistry: boolean;
} | undefined;
/** 正在运行本程序的 `dsh` 脚本；不是由 `dsh` 命令启动时为 `undefined`。 */
export declare function runningLauncher(): string | undefined;
/** 查询、安装与移除 DeepSeek Harness 中的本插件。 */
export declare class HarnessPlugin {
    private readonly profiles;
    /** 接入状态；只读本地文件。 */
    entry(): HarnessEntry;
    /**
     * 安装或更新插件。
     * @param flags 附加给 pnpm 的参数，用于指定源与代理。
     * @returns 逐条可读的结果。
     */
    install(flags?: readonly string[], options?: {
        readonly dryRun?: boolean;
    }): Promise<string[]>;
    /**
     * 移除插件，包括旧名的。
     * @returns 逐条可读的结果。
     */
    uninstall(options?: {
        readonly dryRun?: boolean;
    }): Promise<string[]>;
    /** 要处理的 profile：正在运行的、已经装有本插件的，最后是默认的。 */
    private profile;
    private path;
    /** profile 中登记的本插件，包括旧名的。 */
    private installed;
    private status;
    /** 从 GitHub 等位置安装的沿用原来的来源，其余安装与当前程序相同的版本。 */
    private addArgs;
    private call;
}
