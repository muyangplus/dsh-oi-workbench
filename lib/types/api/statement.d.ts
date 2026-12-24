import type { ProblemStatement } from './contract.js';
/**
 * 渲染一份题面。
 * @param text - `problem.md` 的内容。
 * @param dir - 题目目录，用于查找图片。
 */
export declare function renderStatement(text: string, dir: string): Promise<Pick<ProblemStatement, 'html' | 'warnings'>>;
