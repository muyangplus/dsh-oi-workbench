import type { UpdateSettings, UpdateState } from './contract.js';
export interface UpdaterOptions {
    /** 系统数据目录，默认与 {@link EnvironmentManager} 相同。 */
    readonly homeDir?: string;
}
/** 检查更新、安装更新与更新设置。 */
export declare class Updater {
    private readonly homeDir;
    private readonly running;
    private readonly manager;
    private readonly settingsFile;
    private readonly savedFile;
    private readonly linesFile;
    private readonly speedsFile;
    private readonly lockDir;
    private readonly downloadDir;
    private active;
    constructor(options?: UpdaterOptions);
    /** 当前设置；文件缺失、损坏或个别字段无效时使用默认值。 */
    settings(): UpdateSettings;
    /** 修改设置。只更换来源时，镜像恢复为自动。更换通道、来源、镜像或代理后，之前的检查结果作废。 */
    configure(change: {
        readonly [Key in keyof UpdateSettings]?: UpdateSettings[Key] | undefined;
    }): UpdateSettings;
    /** 面板与命令行展示的完整状态；只读本地文件，不联网。 */
    state(): UpdateState;
    /** 查询所选通道的最新版本与更新日志。失败时记录原因并抛出 {@link EnvironmentError}。 */
    check(): Promise<UpdateState>;
    /**
     * 是否该由面板主动询问用户：自动更新发现了新版本，或者新版本已经装好、只差重启。
     * 用户选择稍后处理后，一段时间内不再询问。
     */
    shouldAsk(state: UpdateState): boolean;
    /** 用户选择稍后处理当前的提示。 */
    postpone(): void;
    /** 安装最近一次检查到的版本；没有检查过时先检查。有任务正在运行时拒绝，避免任务中途换成新版本的脚本。 */
    install(): Promise<UpdateState>;
    /** 用最近一次检查到的版本更新一个项目的接入。 */
    installProject(projectDir: string): Promise<void>;
    /**
     * 在后台定期检查，并按设置自动安装。失败只记录在状态里，不影响正在进行的工作。
     * 有面板打开时不自动安装，由面板询问用户；有任务运行时留到下一次。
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
    /** 按设置可以使用的线路。需要用到清单中的镜像时，先更新线路清单。 */
    private origins;
    /** 本机现有的线路清单，不联网。 */
    private lines;
    /** 从官网更新线路清单，6 小时内取过就不再取。取不到时使用上次保存的或内置的。 */
    private refreshLines;
    /** 把最快的线路排在前面。测速结果在换网络、下载失败或过期之前一直沿用。 */
    private fastest;
    /** 下载失败的线路暂停使用一段时间，并在下次重新测速。 */
    private rest;
    private speeds;
    /** 当前网络的特征：本机地址与代理设置。 */
    private network;
    /** 与 npm 一致的代理：更新设置、环境变量，最后是 npm 配置。 */
    private proxyFor;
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
    /** `dsh plugin` 使用的源与代理，与更新设置一致。 */
    harnessFlags(): string[];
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
