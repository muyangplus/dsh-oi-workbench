import type { ProblemPublication, TeamRef, VerifiedState } from './contract.js';
/** 一次发布的记录；`at` 是开始发布的时间，为 0 时表示核对过、线上与本地不同。 */
interface PublishedRecord {
    readonly pid: string;
    readonly base: string;
    readonly at: number;
    /** 发布到团队时写明连接与团队：同一连接的全站与各个团队分开记录。 */
    readonly profileId?: string;
    readonly team?: TeamRef;
}
/**
 * 最近一次验题的结论，之后有改动时为 `stale`。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export declare function verifiedState(dir: string, dataFiles: readonly string[]): Promise<VerifiedState>;
/**
 * 发布到过哪些 OJ 连接，以及之后本地有没有改动。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export declare function publicationsOf(dir: string, dataFiles: readonly string[]): ProblemPublication[];
/** 记下一次发布。 */
export declare function recordPublication(dir: string, profileId: string, record: Omit<PublishedRecord, 'profileId'>): Promise<void>;
export {};
