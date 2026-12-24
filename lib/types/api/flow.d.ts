import type { ProblemPublication, VerifiedState } from './contract.js';
/** 一次发布的记录；`at` 是开始发布的时间，为 0 时表示核对过、线上与本地不同。 */
interface PublishedRecord {
    readonly pid: string;
    readonly base: string;
    readonly at: number;
}
/**
 * 最近一次验题的结论，之后有改动时为 `stale`。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export declare function verifiedState(dir: string, dataFiles: readonly string[]): VerifiedState;
/**
 * 发布到过哪些 OJ 连接，以及之后本地有没有改动。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export declare function publicationsOf(dir: string, dataFiles: readonly string[]): ProblemPublication[];
/** 记下一次发布。写不进去时忽略：记录只用于提示，不影响已经完成的发布。 */
export declare function recordPublication(dir: string, profileId: string, record: PublishedRecord): Promise<void>;
export {};
