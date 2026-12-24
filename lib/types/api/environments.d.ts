import type { AgentId, EnvironmentEntry, EnvironmentScope } from './contract.js';
/** 包根目录，从 `lib/api/environments.js` 推出。 */
export declare const PACKAGE_ROOT: string;
export declare const PACKAGE_NAME = "@muyangplus/algohone";
/**
 * 默认的系统数据目录。改名前的目录只要还在就继续使用，已有的数据与 MCP 配置不需要搬动；
 * 技能文本按同一条规则告诉 agent 去哪里找用户内容。
 */
export declare function defaultHomeDir(userDir?: string): string;
/** 可以直接展示给用户的失败；其余异常视为程序错误。 */
export declare class EnvironmentError extends Error {
    constructor(message: string);
}
export declare const AGENT_IDS: readonly AgentId[];
/** agent 的显示名。 */
export declare function agentLabel(id: AgentId): string;
export interface EnvironmentManagerOptions {
    /** 项目级安装的根目录。 */
    readonly projectDir: string;
    /** 用户主目录；仅测试需要覆盖。 */
    readonly userDir?: string;
    /** 系统数据目录，默认见 {@link defaultHomeDir}（环境变量 `OIWB_HOME` 优先）。 */
    readonly homeDir?: string;
}
export interface InstallOptions {
    /** 只安装技能，不写 MCP 配置。 */
    readonly skillOnly?: boolean;
    /** 覆盖来源不明的同名目录或服务。 */
    readonly force?: boolean;
    /** 用链接指向当前包，并让 MCP 直接运行当前包，适合开发。 */
    readonly link?: boolean;
    readonly dryRun?: boolean;
}
type JsonObject = Record<string, unknown>;
export declare function isObject(value: unknown): value is JsonObject;
export declare function readText(file: string): string | undefined;
export declare function parseObject(text: string | undefined): JsonObject | undefined;
/** 经同级临时文件替换；保留原文件权限，并写穿符号链接而不是替换它。 */
export declare function writeAtomic(file: string, text: string): void;
/** 当前包的版本号。 */
export declare function packageVersion(): string;
/** 按 SemVer 比较两个版本号；无法解析的版本视为最旧，以便被更新。 */
export declare function compareVersions(left: string, right: string): number;
/** 查询并修改各 agent 环境的接入状态。 */
export declare class EnvironmentManager {
    private readonly projectDir;
    private readonly userDir;
    private readonly appDir;
    constructor(options: EnvironmentManagerOptions);
    /** 两个范围内全部 agent 的接入状态；项目就是用户主目录时只返回用户级。 */
    list(): EnvironmentEntry[];
    /** 单个环境的接入状态。 */
    entry(agent: AgentId, scope: EnvironmentScope): EnvironmentEntry;
    /**
     * 安装或更新若干环境。全部前置检查通过后才开始写入。
     * @returns 逐条可读的结果。
     */
    install(agents: readonly AgentId[], scope: EnvironmentScope, options?: InstallOptions): string[];
    /** 把已接入但版本落后的环境更新到当前版本。 */
    update(scope: EnvironmentScope): string[];
    /**
     * 卸载若干环境。多个 agent 共用的落点，只要还有未被选中的 agent 在用就保留。
     * @returns 逐条可读的结果。
     */
    uninstall(agents: readonly AgentId[], scope: EnvironmentScope, options?: {
        readonly dryRun?: boolean;
    }): string[];
    /** 用户级接入中由本系统写入的各份内容的版本；链接到其他位置的不算。 */
    managedVersions(): string[];
    /** 当前程序是否就是用户级接入使用的系统副本。 */
    isAppCopy(): boolean;
    /** Claude Code 插件的完整名字，含它来自的市场。 */
    claudePluginId(): string;
    /** Gemini CLI 扩展的名字；还没有更新过的扩展用旧名。 */
    geminiExtension(): string;
    private target;
    /**
     * 启动 MCP 服务的命令。用户级指向本机的系统副本，离线可用；项目级配置会随仓库
     * 共享，不能含本机路径，因此用固定版本的 npx。
     */
    private launch;
    /** MCP 服务是否直接运行当前安装位置的程序。 */
    private isLinked;
    /** 由旧版本写入、还没有换成新名的内容。 */
    private legacyVersion;
    /** 新名的内容写好后，移除旧名的那一份，避免 agent 看到两份同名功能。 */
    private removeLegacy;
    private markerVersion;
    private skillStatus;
    private panelStatus;
    /** 面板落后，或 MCP 服务是还没有面板的旧版本接入的。 */
    private panelNeedsUpdate;
    private mcpStatus;
    /** agent 自带的插件或扩展机制已安装的版本。 */
    private nativeVersion;
    private writeSkill;
    /** 面板插件只负责显示，数据与操作都通过安装时记下的命令交给 `algohone`。 */
    private writePanel;
    private fillPanel;
    /** 没有任何用户级环境再指向系统副本时把它一并移除；用户数据在同级其他目录，不受影响。 */
    private removeUnusedApp;
    private installApp;
}
export {};
