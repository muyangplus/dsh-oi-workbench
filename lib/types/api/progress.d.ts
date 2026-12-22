import { type PackageKind, type ProblemBadges, type ProblemEntry, type ProblemStage } from './contract.js';
/** 题目包的输出位置：Hydro 包与目录同名，其余加 OJ 后缀。 */
export declare function packagePath(dir: string, kind: PackageKind): string;
/** 按出题顺序列出各阶段是否完成。 */
export declare function problemStages(dir: string, badges: ProblemBadges): ProblemStage[];
/** 供会话显示的一行进度，例如 `demo  ■■■■■□ 5/6  待完成：打包`。 */
export declare function progressLine({ name, stages }: Pick<ProblemEntry, 'name' | 'stages'>): string;
