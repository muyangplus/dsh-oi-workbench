/** 文件用哪种语言高亮；不认识的返回 undefined。 */
export declare function languageOf(path: string): string | undefined;
/**
 * 高亮一段代码。
 * @param code - 代码原文。
 * @param language - 语言名或常见别名；不认识时只转义。
 * @returns 可以直接放进 `<pre>` 的 HTML，去掉标签后与原文相同。
 */
export declare function highlight(code: string, language: string | undefined): string;
/**
 * 标出 `{{ }}` 填写说明。
 * @param html - `highlight` 的结果。
 * @param source - 是否为模板原文：原文保留花括号；预览中的代码去掉花括号，并跳过不含汉字的，那可能是 `{{1, 2}}` 这样的代码。
 */
export declare function markSlots(html: string, source: boolean): string;
