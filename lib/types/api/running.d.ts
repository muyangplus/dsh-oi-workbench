/** 进程是否仍在运行。 */
export declare function isAlive(pid: number): boolean;
/** 一个数据目录中正在运行的面板与任务。 */
export declare class Running {
    private readonly dir;
    constructor(homeDir: string);
    /** 登记一个打开的面板。返回取消登记的函数。 */
    panel(): () => void;
    /** 登记一项任务。返回取消登记的函数。 */
    work(label: string): () => void;
    /** 任务结束后自动取消登记。 */
    during<T>(label: string, task: () => Promise<T>): Promise<T>;
    /** 是否有面板打开，含本进程与其他进程的。 */
    hasPanel(): boolean;
    /** 正在运行的任务，相同的只列一次。 */
    tasks(): string[];
    /** 本进程正在运行的任务。 */
    ownTasks(): string[];
    private get own();
    private once;
    private write;
    private all;
}
