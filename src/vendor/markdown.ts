/**
 * 题面渲染所用第三方库的唯一入口，与 `mcp-sdk.ts` 相同：打成自包含的 `lib/vendor/markdown.js`。
 * KaTeX 的样式与字体由 `scripts/copy-katex.mjs` 复制到 `lib/vendor/katex/`。
 */
export { default as MarkdownIt } from 'markdown-it'
import type { KatexOptions } from 'katex'
import type { PluginWithOptions } from 'markdown-it'
import katexPlugin from '@vscode/markdown-it-katex'

// 插件的类型引用 CommonJS 版的 markdown-it 声明，与这里的 ESM 版不互通，运行时是同一个库。
export const markdownItKatex = katexPlugin.default as unknown as PluginWithOptions<KatexOptions>
export { highlight, markSlots } from './highlight.js'
