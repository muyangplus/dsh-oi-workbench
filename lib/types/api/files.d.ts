import type { ProblemFile, ProblemFileText } from './contract.js';
/**
 * 列出题目目录中的文件，已按显示顺序排好。符号链接不列出，它可能指向题目之外。
 * @param dir - 题目目录的绝对路径。
 * @param spec - `spec.json` 的内容，用来辨认错解；读不出时为 undefined。
 */
export declare function listProblemFiles(dir: string, spec: unknown): Promise<{
    readonly files: readonly ProblemFile[];
    readonly more: boolean;
}>;
/** 读取一个文件的开头；含有空字节的当作二进制文件，不返回内容。 */
export declare function readProblemFile(file: string): Promise<ProblemFileText>;
