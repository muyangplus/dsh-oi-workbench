import type { UpdateSettings, UpdateState } from './contract.js';
export interface UpdaterOptions {
    /** 系统数据目录，默认与 {@link EnvironmentManager} 相同。 */
    readonly homeDir?: string;
}
/** 检查更新、安装更新与更新设置。 */
export declare class Updater {
    private readonly homeDir;
    private readonly manager;
    private readonly settingsFile;
    private readonly savedFile;
    private readonly lockDir;
    private readonly downloadDir;
    private active;
    constructor(options?: UpdaterOptions);
    /** 当前设置；文件缺失、损坏或个别字段无效时使用默认值。 */
    settings(): UpdateSettings;
    /** 修改设置。更换通道、来源、镜像或代理后，之前的检查结果作废。 */
    configure(change: {
        readonly [Key in keyof UpdateSettings]?: UpdateSettings[Key] | undefined;
    }): UpdateSettings;
    /** 面板与命令行展示的完整状态；只读本地文件，不联网。 */
    state(): UpdateState;
    /** 查询所选通道的最新版本与更新日志。失败时记录原因并抛出 {@link EnvironmentError}。 */
    check(): Promise<UpdateState>;
    /** 安装最近一次检查到的版本；没有检查过时先检查。 */
    install(): Promise<UpdateState>;
    /** 用最近一次检查到的版本更新一个项目的接入。 */
    installProject(projectDir: string): Promise<void>;
    /**
     * 在后台定期检查，并按设置自动安装。失败只记录在状态里，不影响正在进行的工作。
     * @returns 停止函数。
     */
    start(): () => void;
    private automatic;
    private query;
    /** 依次尝试各个来源，直到有一个成功；全部失败时逐个说明原因。 */
    private firstOf;
    /** 最近一次查到的版本；保存的内容不完整时为 `undefined`，需要重新查询。 */
    private release;
    /** 取得校验过的安装包。先用上次成功的来源；已下载的文件每次使用前都重新核对。 */
    private download;
    private client;
    private installLatest;
    private oldest;
    /** 版本低于 `latest` 的已安装内容。 */
    private outdated;
    /** 正在运行的这一份程序；已经由其他条目覆盖或不该改动时返回 `undefined`。 */
    private ownTarget;
    /** 让新版本自己更新接入内容：技能、程序副本与 MCP 配置。 */
    private installManaged;
    private installGlobal;
    private installDsh;
    private must;
    private fail;
    /** 同一时间只有一个进程检查或安装：多个 agent 会各自启动一个 MCP 服务。 */
    private exclusive;
    private lock;
    private saved;
    private save;
    private read;
}
/** 更新状态的一句话说明。 */
export declare function updateSummary(state: UpdateState): string;
