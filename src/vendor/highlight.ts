/**
 * 代码高亮的唯一入口。面板直接打包它；宿主渲染 Markdown 中的代码块时经 `markdown.ts` 使用。
 * 只输出带类名的 HTML，颜色在 `client/styles.ts` 的 `--aho-hl-*` 中定义。
 */
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import cpp from 'highlight.js/lib/languages/cpp'
import diff from 'highlight.js/lib/languages/diff'
import java from 'highlight.js/lib/languages/java'
import json from 'highlight.js/lib/languages/json'
import kotlin from 'highlight.js/lib/languages/kotlin'
import python from 'highlight.js/lib/languages/python'
import yaml from 'highlight.js/lib/languages/yaml'

/** 更长的文本不高亮，避免卡住界面。 */
const MAX_LENGTH = 200_000

const EXTENSIONS: Readonly<Record<string, string>> = {
  c: 'cpp', cc: 'cpp', cpp: 'cpp', cxx: 'cpp', h: 'cpp', hpp: 'cpp', py: 'python', java: 'java', kt: 'kotlin',
  json: 'json', yaml: 'yaml', yml: 'yaml', sh: 'bash', md: 'markdown', diff: 'diff', patch: 'diff',
}

const highlighter = hljs.newInstance()
highlighter.configure({ classPrefix: 'aho-hl-' })
for (const [name, language] of Object.entries({ bash, cpp, diff, java, json, kotlin, python, yaml })) highlighter.registerLanguage(name, language)

// 自带的 Markdown 语法不认识公式，会把 `$x_i, y_i$` 中的下划线当作斜体。
highlighter.registerLanguage('markdown', () => {
  const inline = [
    { scope: 'comment', begin: /<!--/, end: /-->/ },
    { scope: 'code', begin: /`[^`\n]+`/ },
    { scope: 'formula', begin: /\$\$/, end: /\$\$/ },
    { scope: 'formula', begin: /\$(?=\S)(?:\\.|[^$\\\n])+\$/ },
    { scope: 'strong', begin: /\*\*(?=\S)[^*\n]+\*\*/ },
    { scope: 'link', begin: /!?\[[^\]\n]*\]\([^)\n]*\)/ },
  ]
  const fence = (begin: RegExp, subLanguage?: string) => ({ begin, end: /^[ \t]*```[ \t]*$/, beginScope: 'meta', endScope: 'meta', ...(subLanguage === undefined ? {} : { subLanguage }) })
  return {
    name: 'Markdown',
    contains: [
      fence(/^[ \t]*```(?:cpp|c\+\+|c)[ \t]*$/, 'cpp'),
      fence(/^[ \t]*```(?:python|py)[ \t]*$/, 'python'),
      fence(/^[ \t]*```.*$/),
      { scope: 'section', begin: /^#{1,6}[ \t]/, end: /$/, contains: inline },
      { scope: 'bullet', begin: /^[ \t]*(?:[-*+]|\d+\.)(?=[ \t])/ },
      { scope: 'quote', begin: /^>/, end: /$/, contains: inline },
      ...inline,
    ],
  }
})

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')

/** 文件用哪种语言高亮；不认识的返回 undefined。 */
export function languageOf(path: string): string | undefined {
  return EXTENSIONS[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]
}

/**
 * 高亮一段代码。
 * @param code - 代码原文。
 * @param language - 语言名或常见别名；不认识时只转义。
 * @returns 可以直接放进 `<pre>` 的 HTML，去掉标签后与原文相同。
 */
export function highlight(code: string, language: string | undefined): string {
  if (language === undefined || code.length > MAX_LENGTH || highlighter.getLanguage(language) === undefined) return escape(code)
  return highlighter.highlight(code, { language, ignoreIllegals: true }).value
}

/**
 * 标出 `{{ }}` 填写说明。
 * @param html - `highlight` 的结果。
 * @param source - 是否为模板原文：原文保留花括号；预览中的代码去掉花括号，并跳过不含汉字的，那可能是 `{{1, 2}}` 这样的代码。
 */
export function markSlots(html: string, source: boolean): string {
  return html.replace(/\{\{([^{}<>]+)\}\}/g, (slot, text: string) => (source || /\p{Script=Han}/u.test(text) ? `<span class="aho-slot">${source ? slot : text}</span>` : slot))
}
