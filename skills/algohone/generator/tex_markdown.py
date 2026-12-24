#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tex_markdown.py —— 把 Polygon 题面使用的 TeX 子集转成 Markdown（纯标准库）。

公式原样保留；常用的字体、列表、链接、图片、居中与表格会转换；其余命令去掉命令名、保留参数中的文字，
并把命令名放进返回的列表，供调用者提示人工核对。

用法（供其他脚本使用）:
    from tex_markdown import convert
    convert(text)      返回 (Markdown, 没有转换的命令名列表)
"""

import re

_MATH = re.compile(r"(?<!\\)(\$\$\$\$\$\$|\$\$\$|\$\$|\$)(.+?)(?<!\\)\1|\\\[(.+?)\\\]|\\\((.+?)\\\)", re.S)
_VERBATIM = re.compile(r"\\begin\{(verbatim|lstlisting)\}(?:\[[^\]]*\])?\n?(.*?)\n?[ \t]*\\end\{\1\}", re.S)
_COMMENT = re.compile(r"(?<!\\)%.*(?:\n[ \t]*(?=\S))?")

_WRAP = {"textbf": "**", "bf": "**", "bfseries": "**", "textit": "*", "it": "*", "emph": "*", "itshape": "*", "textsl": "*",
         "texttt": "`", "tt": "`", "t": "`", "ttfamily": "`"}
_PLAIN = {"underline", "textrm", "textsf", "textsc", "mbox", "text", "textnormal", "small", "large", "Large", "footnotesize",
          "normalsize", "rm", "sf", "centering", "noindent", "relax", "sout", "textup", "par", "leavevmode", "scriptsize", "tiny"}
_SYMBOLS = {"ldots": "…", "dots": "…", "textbackslash": "\\", "textasciitilde": "~", "textasciicircum": "^", "quad": " ", "qquad": " ",
            "textless": "<", "textgreater": ">", "S": "§", "copyright": "©", "textemdash": "—", "textendash": "–", "newline": "\n\n",
            "bigskip": "\n\n", "medskip": "\n\n", "smallskip": "\n\n", "hline": "", "LaTeX": "LaTeX", "TeX": "TeX", "item": ""}
_MARK = "\ue000%d\ue001"
_MARKED = re.compile("\ue000(\\d+)\ue001")


class _Converter:
    def __init__(self):
        self.kept, self.unknown = [], []

    def keep(self, text):
        """把不能再处理的内容换成占位符。"""
        self.kept.append(text)
        return _MARK % (len(self.kept) - 1)

    def restore(self, text):
        while _MARKED.search(text):
            text = _MARKED.sub(lambda m: self.kept[int(m.group(1))], text)
        return text

    def math(self, match):
        body = next(g for g in match.groups()[1:] if g is not None).strip()
        display = match.group(1) in ("$$", "$$$$$$") or match.group(3) is not None
        return self.keep("\n\n$$\n%s\n$$\n\n" % body if display else "$%s$" % " ".join(body.split()))

    def argument(self, text, i):
        """读取 i 处的 {…}，返回 (内容, 结束位置)；不是花括号时返回 (None, i)。"""
        start = re.compile(r"[ \t]*\n?[ \t]*").match(text, i).end()
        if text[start:start + 1] != "{":
            return None, i
        depth = 0
        for j in range(start, len(text)):
            if text[j] == "\\":
                continue
            if text[j] in "{}" and text[j - 1] != "\\":
                depth += 1 if text[j] == "{" else -1
                if depth == 0:
                    return text[start + 1:j], j + 1
        return text[start + 1:], len(text)

    def wrap(self, mark, body):
        body = self.inline(body)
        if mark == "`":
            plain = re.sub(r"\\([_$*])", r"\1", self.restore(body)).strip()
            if not plain:
                return ""
            if "$" in plain or "\n" in plain:
                return body
            fence = "``" if "`" in plain else "`"
            return self.keep(fence + plain + fence)
        lead, core, tail = re.match(r"(\s*)(.*?)(\s*)$", body, re.S).groups()
        return lead + mark + core + mark + tail if core else body

    def inline(self, text):
        """转换命令与转义字符。"""
        out, i = [], 0
        while i < len(text):
            ch = text[i]
            if ch == "{":
                body, end = self.argument(text, i)
                switch = re.match(r"\s*\\([A-Za-z]+)(?![A-Za-z])\s*", body)
                if switch and switch.group(1) in _WRAP and body[switch.end():switch.end() + 1] != "{":
                    out.append(self.wrap(_WRAP[switch.group(1)], body[switch.end():]))
                else:
                    out.append(self.inline(body))
                i = end
            elif ch == "}":
                i += 1
            elif ch == "~":
                out.append(" ")
                i += 1
            elif ch != "\\":
                out.append(ch)
                i += 1
            else:
                name = re.compile(r"\\([A-Za-z]+)\*?|\\(.)", re.S).match(text, i)
                if not name:
                    i += 1
                    continue
                i = name.end()
                if name.group(2):
                    symbol = name.group(2)
                    if symbol == "\\":
                        i = re.compile(r"(?:\[[^\]\n]*\])?").match(text, i).end()
                        out.append("\n\n")
                    else:
                        out.append({"_": "\\_", "#": "#", "$": "\\$", ",": " ", ";": " ", "!": "", "-": "", "/": "", " ": " ", "\n": " "}.get(symbol, symbol))
                    continue
                piece, i = self.command(name.group(1), text, i)
                out.append(piece)
        return "".join(out)

    def command(self, name, text, i):
        if name in _WRAP:
            body, end = self.argument(text, i)
            return (self.wrap(_WRAP[name], body), end) if body is not None else ("", i)
        if name in _SYMBOLS:
            end = re.compile(r"\{\}|[ \t]*").match(text, i).end()
            return _SYMBOLS[name] + (" " if text[i:end].strip(" \t") == "" and end > i and _SYMBOLS[name].strip() else ""), end
        if name in ("href", "url"):
            target, i = self.argument(text, i)
            target = (target or "").replace("\\", "")
            if name == "url":
                return self.keep("<%s>" % target), i
            label, i = self.argument(text, i)
            return "[%s](%s)" % (self.inline(label or target), self.keep(target)), i
        if name == "includegraphics":
            i = re.compile(r"\s*(?:\[[^\]]*\])?").match(text, i).end()
            target, i = self.argument(text, i)
            return self.keep("![](file://%s)" % (target or "").strip().split("/")[-1]), i
        if name in ("vspace", "hspace", "label", "setlength", "caption", "epigraph"):
            body, i = self.argument(text, i)
            if name in ("caption", "epigraph"):
                other, end = self.argument(text, i) if name == "epigraph" else (None, i)
                return "\n\n" + "\n\n".join("*%s*" % self.inline(part).strip() for part in (body, other) if part) + "\n\n", end
            return "", i
        if name in ("begin", "end"):
            body, i = self.argument(text, i)
            if body not in ("center", "flushleft", "flushright", "figure", "problem", "document"):
                self.unknown.append("%s{%s}" % (name, body))
            return "\n\n", i
        if name in _PLAIN:
            body, end = self.argument(text, i)
            return (self.inline(body), end) if body is not None else ("", re.compile(r"[ \t]*").match(text, i).end())
        self.unknown.append(name)
        body, end = self.argument(text, i)
        return (self.inline(body), end) if body is not None else ("", i)

    def environments(self, text):
        """由内向外转换列表与表格。"""
        innermost = re.compile(r"\\begin\{(itemize|enumerate|tabular)\}((?:(?!\\begin\{(?:itemize|enumerate|tabular)\}).)*?)\\end\{\1\}", re.S)
        while True:
            match = innermost.search(text)
            if not match:
                return text
            kind, body = match.groups()
            block = self.table(body) if kind == "tabular" else self.items(kind, body)
            text = text[:match.start()] + "\n\n" + self.keep("\n\n%s\n\n" % block) + "\n\n" + text[match.end():]

    def items(self, kind, body):
        parts = re.split(r"\\item(?![A-Za-z])", re.sub(r"^\s*\[[^\]]*\]", "", body))[1:]
        lines = []
        for number, part in enumerate(parts, 1):
            mark = "- " if kind == "itemize" else "%d. " % number
            text = tidy(self.restore(self.inline(part)))
            lines.append(mark + text.replace("\n", "\n" + " " * len(mark)))
        return re.sub(r"[ \t]+$", "", "\n".join(lines), flags=re.M)

    def table(self, body):
        _, start = self.argument(body, 0)
        if re.search(r"\\(multicolumn|multirow)\b", body):
            self.unknown.append("multicolumn")
        body = re.sub(r"\\(?:hline|toprule|midrule|bottomrule)(?![A-Za-z])|\\cline\{[^}]*\}", "", body[start:])
        rows = []
        for row in re.split(r"\\\\(?:\[[^\]]*\])?", body):
            if row.strip():
                cells = re.split(r"(?<!\\)&", row)
                rows.append([" ".join(self.restore(self.inline(cell)).split()).replace("|", "\\|") for cell in cells])
        if not rows:
            return ""
        width = max(map(len, rows))
        rows = [row + [""] * (width - len(row)) for row in rows]
        rows.insert(1, ["---"] * width)
        return "\n".join("| %s |" % " | ".join(row) for row in rows)


def tidy(text):
    """去掉多余的空行与行首尾空白，代码块除外。"""
    out, fenced = [], False
    for line in text.split("\n"):
        if line.strip().startswith("```"):
            fenced = not fenced
        out.append(line if fenced else re.sub(r"^ (?! )", "", line.rstrip()))
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()


def convert(text):
    """转换一段题面，返回 (Markdown, 没有转换的命令名列表)。"""
    converter = _Converter()
    text = text.replace("\r\n", "\n").replace("\ue000", "").replace("\ue001", "")
    text = _VERBATIM.sub(lambda m: converter.keep("\n\n```text\n%s\n```\n\n" % m.group(2)), text)
    text = _COMMENT.sub("", text)
    text = _MATH.sub(converter.math, text)
    text = converter.environments(text)
    text = text.replace("``", "“").replace("''", "”").replace("<<", "“").replace(">>", "”")
    text = re.sub(r"(?<!-)---(?!-)", "—", text)
    text = re.sub(r"(?<!-)--(?!-)", "–", text)
    # 源码里的单个换行只是折行，行首缩进没有意义，否则会变成 Markdown 的代码块。
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"(?<![\\\w])\*(?=\S)", r"\\*", text)
    text = converter.inline(text)
    return tidy(converter.restore(text)), sorted(set(converter.unknown))
