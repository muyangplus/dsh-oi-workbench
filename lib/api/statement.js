/**
 * 题面预览：把 `problem.md` 渲染成可以直接放进面板的 HTML。
 *
 * 题面可能来自别人，因此当作不可信内容：原始 HTML 一律按文字显示，KaTeX 不开放能写入
 * 链接与属性的命令，图片只读取题目目录内的文件，外部地址不加载。
 *
 * @module @muyangplus/oi-workbench/api/statement
 */
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join, extname, sep } from 'node:path';
/** 内嵌图片的大小上限。 */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};
/** 读取题面引用的图片；`file://` 指附加文件，其余相对题目目录。 */
function readImage(dir, source) {
    let name;
    try {
        name = decodeURIComponent(source.replace(/^file:\/\//i, '').replace(/[?#].*$/, ''));
    }
    catch {
        return undefined;
    }
    const type = IMAGE_TYPES[extname(name).toLowerCase()];
    if (type === undefined)
        return undefined;
    const root = realpathSync(dir);
    for (const candidate of [join(root, 'additional_file', name), join(root, name)]) {
        try {
            const file = realpathSync(candidate);
            const info = statSync(file);
            if (!file.startsWith(root + sep) || !info.isFile() || info.size > MAX_IMAGE_BYTES)
                continue;
            return `data:${type};base64,${readFileSync(file).toString('base64')}`;
        }
        catch {
            // 不存在或不可读：试下一个位置。
        }
    }
    return undefined;
}
/**
 * 渲染一份题面。
 * @param text - `problem.md` 的内容。
 * @param dir - 题目目录，用于查找图片。
 */
export async function renderStatement(text, dir) {
    // 首次预览时才加载，不拖慢启动。
    const { MarkdownIt, markdownItKatex } = await import('../vendor/markdown.js');
    const warnings = [];
    const md = new MarkdownIt({ html: true });
    const { escapeHtml } = md.utils;
    // 缺省规则拒绝 `file://`，题面用它引用附件；下面的渲染规则决定哪些真正成为链接。
    const validateLink = md.validateLink.bind(md);
    md.validateLink = (url) => /^file:\/\//i.test(url) || validateLink(url);
    md.use(markdownItKatex, { throwOnError: false, trust: false, strict: 'ignore', maxSize: 50 });
    const literal = (html) => html
        .split(/(<!--[\s\S]*?(?:-->|$)|<br\s*\/?>)/i)
        .map((part) => (part.startsWith('<!--') ? '' : /^<br\s*\/?>$/i.test(part) ? '<br>' : escapeHtml(part)))
        .join('');
    md.renderer.rules.html_inline = (tokens, index) => literal(tokens[index].content);
    md.renderer.rules.html_block = (tokens, index) => {
        const html = literal(tokens[index].content).trim();
        return html === '' ? '' : `<p>${html}</p>\n`;
    };
    md.renderer.rules.link_open = (tokens, index, options, _env, self) => {
        const token = tokens[index];
        const href = String(token.attrGet('href') ?? '');
        if (/^https?:\/\//i.test(href)) {
            token.attrSet('target', '_blank');
            token.attrSet('rel', 'noopener noreferrer');
        }
        else {
            token.tag = 'span';
            token.attrs = [['class', 'oiwb-attachment'], ['title', href]];
            const close = tokens.slice(index).find((next) => next.type === 'link_close' && next.level === token.level);
            if (close !== undefined)
                close.tag = 'span';
        }
        return self.renderToken(tokens, index, options);
    };
    md.renderer.rules.image = (tokens, index) => {
        const token = tokens[index];
        const source = String(token.attrGet('src') ?? '');
        const alt = escapeHtml(token.content);
        const data = /^(?!file:)[a-z][a-z0-9+.-]*:|^\/\//i.test(source) ? undefined : readImage(dir, source);
        if (data !== undefined)
            return `<img src="${data}" alt="${alt}">`;
        warnings.push(`图片没有显示：${source}`);
        return `<span class="oiwb-attachment" title="${escapeHtml(source)}">[图片：${alt === '' ? escapeHtml(source) : alt}]</span>`;
    };
    const html = md.render(text);
    const broken = html.match(/class="katex-error"/g)?.length ?? 0;
    if (broken > 0)
        warnings.unshift(`${broken} 处公式无法识别，已用红色标出`);
    return { html, warnings };
}
//# sourceMappingURL=statement.js.map