import type { GitDiff, GitPushPlan, GitRemoteCheck, GitState, GitVersion, GitVisibility } from './contract.js';
/** 无法完成的操作；消息直接显示给用户。 */
export declare class GitError extends Error {
}
export declare class ProblemHistory {
    private readonly rootDir;
    constructor(rootDir: string);
    /**
     * 工作台的仓库与各题的改动。
     * @param problems - 题目相对工作台根目录的路径。
     */
    state(problems: readonly string[]): Promise<GitState>;
    /** 把工作台根目录变成 git 仓库。 */
    init(): Promise<string>;
    /**
     * 保存一道或多道题的当前内容。
     * @param dirs - 题目目录的真实路径。
     * @param options.data - 连同测试数据保存。
     * @param options.ignored - 用户看过并同意提交的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
     * @param options.all - 保存全部题目：不归这个仓库管理的跳过并说明，不影响其余题目。
     */
    save(dirs: readonly string[], options?: {
        readonly message?: string;
        readonly data?: boolean;
        readonly ignored?: number;
        readonly all?: boolean;
    }): Promise<string>;
    /** 改动过这道题的版本，从新到旧。 */
    versions(dir: string): Promise<readonly GitVersion[]>;
    /** 一个版本改了什么；不给版本时为尚未保存的改动。 */
    diff(dir: string, version?: string): Promise<GitDiff>;
    /** 把一道题退回到旧版本。先保存当前内容，因此退回本身也能撤销。 */
    restore(dir: string, version: string): Promise<string>;
    /** 推送前的核对：推到哪里、推送什么、仓库是否公开。 */
    pushPlan(): Promise<GitPushPlan>;
    /**
     * 推送当前分支，不强制覆盖。
     * @param accepted - 用户在核对时看到并同意的可见性。推送前重新检查，变得更公开时拒绝。
     * @param ignored - 用户看过并同意推送的、被 `.gitignore` 忽略的文件数；实际更多时拒绝。
     */
    push(accepted: GitVisibility, ignored?: number): Promise<string>;
    /** 更换远程地址之前的检查：能不能访问、里面有什么、是否公开。 */
    checkRemote(text: string): Promise<GitRemoteCheck>;
    /** 更换推送到的远程仓库；`text` 为空时停用。只改本机的设置，不动原来的远程仓库。 */
    setRemote(text: string): Promise<string>;
    /**
     * 把版本记录搬到另一个目录，题目留在原处；`text` 为空时搬回默认位置。
     * 先复制并核对，确认完整后才切换，最后删除原来的一份。记录丢失时改为重新指定位置。
     */
    move(text: string): Promise<string>;
    /** 每次保存后另存一份到这个文件夹，并立即同步；`text` 为空时停止。 */
    setCopy(text: string): Promise<string>;
    /** 把题目和版本一起复制到新目录。原目录保留，由用户确认后自己删除：可能还有 agent 在里面工作。 */
    relocate(text: string): Promise<string>;
    private copy;
    /** 保存之后同步第二份；失败不影响已经保存的版本，返回要附在结果后面的话。 */
    private updateCopy;
    /** 同步全部分支与标签，返回失败的原因。历史被改写时，第二份里原来的版本改记在 `refs/replaced/` 下，不会丢。 */
    private syncCopy;
    /** 整个题库已经搬到的新目录；那里不在了就不再提示。 */
    private successor;
    private repository;
    /** 版本记录搬走后所在的目录现在读不到时，返回那个目录。 */
    private lostRecords;
    /** 版本记录所在的目录；不能搬动时返回原因。 */
    private records;
    /** 搬动的目的地：不存在或空的目录，不能在题库与原来的记录里面。 */
    private moveTarget;
    /** 记录所在的盘换了路径时，指向新的位置。只认能读出本机题目版本的目录。 */
    private relink;
    /** 版本记录的摘要：全部分支与标签、当前分支、暂存区。用来核对复制前后相同。 */
    private fingerprint;
    private unavailable;
    private find;
    /**
     * 题目所在的仓库与题目在其中的前缀。
     * @param skipped - 给出时，不属于这个仓库的题目记在这里并略过，否则报错。
     */
    private locate;
    private requireRecords;
    private hasCommits;
    private branch;
    /** 仓库处于合并等中间状态时不能保存。 */
    private blocked;
    private requireWritable;
    private requireIdentity;
    private requireVersion;
    private tracked;
    private changes;
    /** 测试数据，不含放在 `data/` 中的 checker 等源码与配置。 */
    private isData;
    private keepsData;
    /**
     * 一道题中要保存的改动：已经保存过的文件，与没有被忽略的新文件。
     * 新的测试数据只在以前保存过数据时包含；被忽略的文件从不包含，由 {@link unsavedData} 列出。
     */
    private select;
    /** `data/` 中既没有保存过、这次也不会保存的文件，以及其中被 `.gitignore` 忽略的。 */
    private unsavedData;
    /** 给出的文件中被 `.gitignore` 忽略的，不论是否已经提交。 */
    private ignored;
    private saveFiles;
    /** 只提交给出的文件，用户已经暂存的其他内容保持原样。没有变化时返回 false。只有 `force` 时才接受被忽略的新文件。 */
    private commit;
    /** 当前分支推送到的远程仓库；有多个又没有指定时为 undefined。 */
    private remote;
    private inspectRemote;
    private knows;
    /** 记下远程仓库已有的版本，只提示真正需要推送的数量。 */
    private rememberHeads;
    private pushTarget;
    /** 远程仓库还没有的版本数，按上次与它联系时的情况计算。 */
    private outgoing;
    private must;
}
/** 核对用户填写的远程地址，返回要保存的写法。出错时不重复地址，里面可能有密码。 */
export declare function remoteAddress(text: string): Promise<string>;
/**
 * 把远程地址换成不登录也能访问的网页地址；本机目录返回 `local`，认不出时为 undefined。
 */
export declare function anonymousUrl(url: string): Promise<string | undefined>;
/**
 * 仓库是否公开：不带任何登录信息读取一次。能读到就是公开的，要求登录就是没有公开，其他情况都算无法确认。
 */
export declare function visibilityOf(url: string, cwd: string): Promise<GitVisibility>;
