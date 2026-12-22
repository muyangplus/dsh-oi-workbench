#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
markdown_html.py —— 把题面 Markdown 转成 HTML（纯标准库）。

只覆盖题面规范会用到的语法：标题、段落、列表、表格、代码块、粗体、行内代码、链接与 $公式$。
math="keep" 原样保留公式，由目标 OJ 的公式插件渲染；
math="html" 把常用公式改写成 HTML，供不渲染公式的 OJ 使用，无法改写的命令由 leftover_tex 找出。
"""

import html
import re

SYMBOLS = {
    "le": "≤", "leq": "≤", "leqslant": "≤", "ge": "≥", "geq": "≥", "geqslant": "≥",
    "ne": "≠", "neq": "≠", "lt": "<", "gt": ">", "times": "×", "cdot": "·", "div": "÷", "pm": "±",
    "dots": "…", "ldots": "…", "cdots": "⋯", "sim": "~", "approx": "≈", "equiv": "≡", "infty": "∞",
    "in": "∈", "notin": "∉", "subseteq": "⊆", "cup": "∪", "cap": "∩", "emptyset": "∅", "forall": "∀", "exists": "∃",
    "sum": "∑", "prod": "∏", "oplus": "⊕", "land": "∧", "lor": "∨", "to": "→", "rightarrow": "→", "leftarrow": "←",
    "lfloor": "⌊", "rfloor": "⌋", "lceil": "⌈", "rceil": "⌉", "mid": "|", "lvert": "|", "rvert": "|", "vert": "|", "alpha": "α", "beta": "β", "gamma": "γ",
    "delta": "δ", "epsilon": "ε", "lambda": "λ", "mu": "μ", "pi": "π", "sigma": "σ", "theta": "θ", "varphi": "φ",
    "bmod": " mod ", "log": "log", "gcd": "gcd", "max": "max", "min": "min", "quad": "  ", "left": "", "right": "",
}
TOKEN = re.compile(r"\\([A-Za-z]+|.)|([_^{}])|(\s+)|([^\\_^{}\s]+)", re.S)


def tex_to_html(tex):
    """改写常用公式；不认识的命令保留反斜杠写法。"""
    tokens = list(TOKEN.finditer(tex))
    pos = 0

    def group():
        """读取一个 {…} 或单个记号。"""
        nonlocal pos
        while pos < len(tokens) and tokens[pos].group(3):
            pos += 1
        if pos < len(tokens) and tokens[pos].group(2) == "{":
            pos += 1
            return sequence(True)
        return atom(single=True)

    def atom(single=False):
        nonlocal pos
        if pos >= len(tokens):
            return ""
        m = tokens[pos]
        pos += 1
        name, mark, space, text = m.groups()
        if name is not None:
            if name in ("text", "mathrm", "mathbf", "mathit", "operatorname", "texttt"):
                return group()
            if name in ("frac", "dfrac", "tfrac"):
                top = group()
                return "(%s)/(%s)" % (top, group())
            if name == "sqrt":
                return "√(%s)" % group()
            if name in SYMBOLS:
                return html.escape(SYMBOLS[name])
            if name in "{}%$&#_":
                return html.escape(name)
            if name in ",;: !":
                return "" if name == "!" else " "
            return "\\" + html.escape(name)
        if mark in ("_", "^"):
            tag = "sub" if mark == "_" else "sup"
            return "<%s>%s</%s>" % (tag, group(), tag)
        if mark == "{":
            return sequence(True)
        if mark:
            return ""
        if space:
            return " "
        if single and len(text) > 1:
            # x^10 只有第一个字符是上标，其余留给后续读取
            tokens.insert(pos, TOKEN.match(text[1:]))
            text = text[0]
        return html.escape(text, quote=False)

    def sequence(nested):
        nonlocal pos
        out = []
        while pos < len(tokens):
            if nested and tokens[pos].group(2) == "}":
                pos += 1
                break
            out.append(atom())
        return "".join(out)

    return sequence(False).strip()


INLINE = re.compile(r"(`[^`\n]+`)|(\$\$.+?\$\$|\$[^$\n]+\$)|!?\[([^\]]*)\]\(([^)\s]+)\)|\*\*(.+?)\*\*", re.S)


def inline(text, math="keep"):
    out, last = [], 0
    for m in INLINE.finditer(text):
        out.append(html.escape(text[last:m.start()], quote=False))
        last = m.end()
        code, formula, label, url, bold = m.groups()
        if code:
            out.append("<code>%s</code>" % html.escape(code[1:-1], quote=False))
        elif formula:
            out.append(tex_to_html(formula.strip("$")) if math == "html" else html.escape(formula, quote=False))
        elif url:
            if re.match(r"https?://", url):
                tag = '<img src="%s" alt="%s">' if m.group(0).startswith("!") else '<a href="%s">%s</a>'
                out.append(tag % (html.escape(url), html.escape(label)))
            else:
                out.append(html.escape(label or url, quote=False))
        else:
            out.append("<strong>%s</strong>" % inline(bold, math))
    out.append(html.escape(text[last:], quote=False))
    return "".join(out)


def split_row(line):
    """按竖线拆分表格行；公式里的竖线与 \\| 不是分隔符。"""
    cells = re.findall(r"((?:\$[^$]*\$|\\\||[^|])*)(?:\||$)", line.strip().removeprefix("|"))
    if cells and not cells[-1].strip():
        cells.pop()
    return [c.strip().replace("\\|", "|") for c in cells]


def to_html(markdown, math="keep"):
    lines = markdown.replace("\r\n", "\n").split("\n")
    out, i = [], 0
    bullet = re.compile(r"^\s*(?:([-*+])|\d+[.)])\s+(.*)$")
    while i < len(lines):
        line = lines[i]
        text = line.strip()
        if not text:
            i += 1
        elif text.startswith("```"):
            i += 1
            code = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            out.append("<pre>%s</pre>" % html.escape("\n".join(code), quote=False))
        elif re.match(r"^#{1,6}\s", text):
            level = len(text) - len(text.lstrip("#"))
            out.append("<h%d>%s</h%d>" % (level, inline(text[level:].strip(), math), level))
            i += 1
        elif text.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            head = len(rows) > 1 and all(re.match(r"^:?-+:?$", c) for c in rows[1])
            if head:
                del rows[1]
            table = []
            for n, row in enumerate(rows):
                tag = "th" if head and n == 0 else "td"
                table.append("<tr>%s</tr>" % "".join("<%s>%s</%s>" % (tag, inline(c, math), tag) for c in row))
            out.append('<table border="1" cellspacing="0" cellpadding="4">%s</table>' % "".join(table))
        elif bullet.match(line):
            tag = "ul" if bullet.match(line).group(1) else "ol"
            items = []
            while i < len(lines) and bullet.match(lines[i]):
                items.append("<li>%s</li>" % inline(bullet.match(lines[i]).group(2), math))
                i += 1
            out.append("<%s>%s</%s>" % (tag, "".join(items), tag))
        else:
            para = [text]
            i += 1
            while i < len(lines) and lines[i].strip() and not re.match(r"^\s*(```|#{1,6}\s|\|)", lines[i]) \
                    and not bullet.match(lines[i]):
                para.append(lines[i].strip())
                i += 1
            out.append("<p>%s</p>" % inline("\n".join(para), math))
    return "\n".join(out)


def leftover_tex(rendered):
    """找出没有改写成功的 TeX 命令。"""
    return sorted(set(re.findall(r"\\[A-Za-z]+", re.sub(r"<(pre|code)>.*?</\1>", "", rendered, flags=re.S))))
