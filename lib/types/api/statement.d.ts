import type { RenderedMarkdown } from './contract.js';
/**
 * 渲染一份题面。
 * @param text - `problem.md` 的内容。
 * @param dir - 题目目录，用于查找图片。
 */
export declare function renderStatement(text: string, dir: string): Promise<RenderedMarkdown>;
/**
 * 渲染一份 Markdown 模板，标出其中 `{{ }}` 的填写说明。模板不属于任何题目，不显示本地图片。
 * @param text - 模板的内容。
 */
export declare function renderTemplate(text: string): Promise<RenderedMarkdown>;
