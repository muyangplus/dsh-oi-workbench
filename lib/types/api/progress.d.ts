import { type PackageKind, type ProblemBadges, type ProblemEntry, type ProblemStage } from './contract.js';
/** 目录中的文件名；目录不存在时为空。 */
export declare function listNames(dir: string): string[];
/** 题目包的输出位置：Hydro 包与目录同名，其余加 OJ 后缀。 */
export declare function packagePath(dir: string, kind: PackageKind): string;
/**
 * 按出题顺序列出各阶段是否完成。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export declare function problemStages(dir: string, badges: ProblemBadges, dataFiles: readonly string[]): ProblemStage[];
/** 下一步要做的阶段，即第一个未完成的；全部完成时为 null。 */
export declare function nextStage(stages: readonly ProblemStage[]): string | null;
/** 供会话显示的一行进度，例如 `demo  ■■■■■□ 5/6  待完成：打包`。 */
export declare function progressLine({ name, stages }: Pick<ProblemEntry, 'name' | 'stages'>): string;
