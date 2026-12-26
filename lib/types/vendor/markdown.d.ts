/**
 * 题面渲染所用第三方库的唯一入口，与 `mcp-sdk.ts` 相同：打成自包含的 `lib/vendor/markdown.js`。
 * KaTeX 的样式与字体由 `scripts/copy-katex.mjs` 复制到 `lib/vendor/katex/`。
 */
export { default as MarkdownIt } from 'markdown-it';
import type { KatexOptions } from 'katex';
import type { PluginWithOptions } from 'markdown-it';
export declare const markdownItKatex: PluginWithOptions<KatexOptions>;
export { highlight, markSlots } from './highlight.js';
