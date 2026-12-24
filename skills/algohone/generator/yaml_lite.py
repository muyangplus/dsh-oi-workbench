#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
yaml_lite.py —— 读取题目包里的 YAML（纯标准库）。

支持 problem.yaml 与 config.yaml 会用到的写法：块状与行内的映射和列表、三种标量、
| 与 > 文本块、注释、锚点与引用。遇到不支持的写法抛出 YamlError，不猜测含义。

用法（供其他脚本使用）:
    from yaml_lite import load
    load(text)      返回由 dict / list / str / int / float / bool / None 组成的数据
"""

import re

MAX_DEPTH = 50

_INT = re.compile(r"[-+]?[0-9]+$")
_FLOAT = re.compile(r"[-+]?(?:[0-9]+\.[0-9]*|\.[0-9]+|[0-9]+(?=[eE]))(?:[eE][-+]?[0-9]+)?$")
_KEY = re.compile(r"""("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s"'\[\]{},#&*!|>%@`](?:[^#:]|:(?=\S)|(?<!\s)#)*?)\s*:(?=\s|$)""")
_BLOCK = re.compile(r"([|>])(?:([+-])([1-9])?|([1-9])([+-])?)?(?:\s+#.*)?$")
_ESCAPES = {"0": "\0", "a": "\a", "b": "\b", "t": "\t", "\t": "\t", "n": "\n", "v": "\v", "f": "\f", "r": "\r",
            "e": "\x1b", " ": " ", '"': '"', "/": "/", "\\": "\\", "N": "\x85", "_": "\xa0", "L": "\u2028", "P": "\u2029"}


class YamlError(ValueError):
    """不是合法的 YAML，或使用了不支持的写法。"""


def _scalar(text):
    """按 YAML 1.2 的核心规则识别没有引号的标量。"""
    if text in ("", "~", "null", "Null", "NULL"):
        return None
    if text in ("true", "True", "TRUE"):
        return True
    if text in ("false", "False", "FALSE"):
        return False
    if _INT.match(text):
        return int(text)
    if _FLOAT.match(text):
        return float(text)
    return text


def _fold(lines):
    """折行：单个换行变成空格，空行保留为换行。"""
    out, blanks = lines[0], 0
    for line in lines[1:]:
        if not line:
            blanks += 1
            continue
        out += "\n" * blanks if blanks else " "
        out, blanks = out + line, 0
    return out + "\n" * blanks


class _Parser:
    def __init__(self, text):
        self.lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        if not self.lines[-1]:
            self.lines.pop()
        self.row = 0
        self.anchors = {}
        self.depth = 0

    def fail(self, message, row=None):
        raise YamlError("第 %d 行：%s" % ((self.row if row is None else row) + 1, message))

    # ---------- 行 ----------

    def skip(self):
        """跳过空行与注释，返回下一行的缩进；没有内容时返回 -1。"""
        while self.row < len(self.lines):
            line = self.lines[self.row]
            body = line.lstrip(" ")
            if body.strip() and not body.startswith("#"):
                if body.startswith("\t"):
                    self.fail("缩进不能使用制表符")
                return len(line) - len(body)
            self.row += 1
        return -1

    def document(self):
        while self.skip() == 0 and self.lines[self.row].startswith("%"):
            self.row += 1
        if self.skip() == 0 and re.match(r"---(\s|$)", self.lines[self.row]):
            self.lines[self.row] = "   " + self.lines[self.row][3:]
        end = next((i for i in range(self.row, len(self.lines)) if re.match(r"(---|\.\.\.)(\s|$)", self.lines[i])), None)
        if end is not None:
            if any(line.strip() and not re.match(r"\s*#|(---|\.\.\.)\s*$", line) for line in self.lines[end:]):
                self.fail("只支持一个文档", end)
            del self.lines[end:]
        indent = self.skip()
        value = None if indent < 0 else self.node(indent)
        if self.skip() >= 0:
            self.fail("缩进不正确")
        return value

    # ---------- 块状结构 ----------

    def node(self, indent):
        """解析从当前行 indent 列开始的一个值。"""
        self.depth += 1
        if self.depth > MAX_DEPTH:
            self.fail("嵌套太深")
        rest = self.lines[self.row][indent:]
        if re.match(r"-(\s|$)", rest):
            value = self.sequence(indent)
        elif rest.startswith("? "):
            self.fail("不支持 ? 形式的键")
        elif _KEY.match(rest):
            value = self.mapping(indent)
        else:
            value = self.value(indent, indent - 1)
        self.depth -= 1
        return value

    def sequence(self, indent):
        items = []
        while self.skip() == indent and re.match(r"-(\s|$)", self.lines[self.row][indent:]):
            line = self.lines[self.row]
            rest = line[indent + 1:]
            body = rest.lstrip(" ")
            if not body or body.startswith("#"):
                self.row += 1
                items.append(self.nested(indent))
                continue
            column = len(line) - len(body)
            if re.match(r"-(\s|$)", body) or _KEY.match(body):
                self.lines[self.row] = " " * column + body
                items.append(self.node(column))
            else:
                items.append(self.value(column, indent))
        return items

    def mapping(self, indent):
        result = {}
        while self.skip() == indent:
            line = self.lines[self.row]
            match = _KEY.match(line[indent:])
            if not match:
                self.fail("应为「键: 值」")
            raw = match.group(1)
            key = self.quoted_line(raw) if raw[0] in "\"'" else _scalar(raw)
            if key == "<<":
                self.fail("不支持合并键 <<")
            if key in result:
                self.fail("键重复：%s" % key)
            column = indent + match.end()
            column += len(line[column:]) - len(line[column:].lstrip(" \t"))
            if column >= len(line) or line[column] == "#":
                self.row += 1
                result[key] = self.nested(indent, True)
            else:
                result[key] = self.value(column, indent, True)
        return result

    def nested(self, indent, in_mapping=False):
        """「键:」或「-」后面没有内容时，值写在后面更深的行；映射里的列表可以不缩进。"""
        inner = self.skip()
        if inner > indent or (in_mapping and inner == indent and re.match(r"-(\s|$)", self.lines[self.row][indent:])):
            return self.node(inner)
        return None

    def value(self, column, indent, in_mapping=False):
        """解析同一行上从 column 开始的值，indent 是所属键的缩进。"""
        line = self.lines[self.row]
        rest = line[column:].rstrip()
        head = rest[0]
        if head == "&":
            name, _, body = rest[1:].partition(" ")
            body = body.lstrip(" ")
            if not body or body.startswith("#"):
                self.row += 1
                value = self.nested(indent, in_mapping)
            else:
                value = self.value(len(line.rstrip()) - len(body), indent, in_mapping)
            self.anchors[name] = value
            return value
        if head == "*":
            name = rest[1:].split(" #")[0].strip()
            if name not in self.anchors:
                self.fail("没有定义的引用 *%s" % name)
            self.row += 1
            return self.anchors[name]
        if head in "|>":
            return self.block(rest, indent)
        if head in "\"'[{":
            return self.inline(column, indent)
        if head in "!%@`":
            self.fail("不支持以 %s 开头的写法" % head)
        return self.plain(rest, indent)

    def plain(self, rest, indent):
        def clean(text):
            return re.split(r"\s#", text, maxsplit=1)[0].strip()
        lines, commented = [clean(rest)], clean(rest) != rest.strip()
        if re.search(r":(\s|$)", lines[0]):
            self.fail("值里的冒号需要加引号")
        self.row += 1
        while self.row < len(self.lines) and not commented:
            line = self.lines[self.row]
            if not line.strip():
                lines.append("")
            elif len(line) - len(line.lstrip(" ")) <= indent or line.lstrip().startswith("#"):
                break
            else:
                text = clean(line)
                if re.search(r":(\s|$)", text):
                    self.fail("缩进不正确")
                commented = text != line.strip()
                lines.append(text)
            self.row += 1
        while not lines[-1] and len(lines) > 1:
            lines.pop()
        return _scalar(lines[0]) if len(lines) == 1 else _fold(lines)

    def block(self, rest, indent):
        match = _BLOCK.match(rest)
        if not match:
            self.fail("文本块的写法不正确")
        style, chomp, width = match.group(1), match.group(2) or match.group(5), match.group(3) or match.group(4)
        self.row += 1
        margin = max(indent, 0) + int(width) if width else None
        lines = []
        while self.row < len(self.lines):
            line = self.lines[self.row]
            lead = len(line) - len(line.lstrip(" "))
            if line.strip(" "):
                if margin is None:
                    margin = lead
                if lead < margin or lead <= indent:
                    break
            lines.append(line)
            self.row += 1
        if margin is None or margin <= indent:
            margin = len(max(lines, key=len, default=""))
        lines = [line[margin:] for line in lines]
        tail = 0
        while lines and not lines[-1]:
            lines.pop()
            tail += 1
        if style == "|" or not lines:
            text = "\n".join(lines)
        else:
            text = self.fold_block(lines)
        if chomp == "+":
            return text + "\n" * (tail + (1 if lines else 0))
        return text + "\n" if lines and chomp != "-" else text

    @staticmethod
    def fold_block(lines):
        """> 文本块：普通行之间折行，缩进更深的行原样保留。"""
        out, blanks, previous = "", 0, None
        for line in lines:
            if not line:
                blanks += 1
                continue
            deeper = line[0] in " \t"
            if previous is None:
                out = "\n" * blanks
            elif deeper or previous:
                out += "\n" * (blanks + 1)
            else:
                out += "\n" * blanks if blanks else " "
            out, blanks, previous = out + line, 0, deeper
        return out

    # ---------- 引号与行内结构 ----------

    def quoted_line(self, raw):
        value, end = self.quoted(raw, 0)
        if end != len(raw):
            self.fail("引号不匹配")
        return value

    def quoted(self, text, start):
        """返回 (字符串, 结束位置)；text 可以跨行。引号没有结束时返回 (None, 0)。"""
        quote, i, out, literal = text[start], start + 1, [], 0
        while i < len(text):
            ch = text[i]
            if ch == quote:
                if quote == "'" and text[i + 1:i + 2] == "'":
                    out.append("'")
                    i += 2
                    continue
                return "".join(out), i + 1
            if ch == "\n":
                gap = re.compile(r"[ \t]*(?:\n[ \t]*)+").match(text, i)
                kept = "".join(out[literal:]).rstrip(" \t")
                out[literal:] = [kept]
                newlines = gap.group().count("\n") - 1
                out.append("\n" * newlines if newlines else " ")
                literal = len(out)
                i = gap.end()
            elif ch == "\\" and quote == '"':
                code = text[i + 1:i + 2]
                if code == "\n":
                    i = re.compile(r"\n[ \t]*").match(text, i + 1).end()
                    literal = len(out)
                    continue
                size = {"x": 2, "u": 4, "U": 8}.get(code)
                if size:
                    digits = text[i + 2:i + 2 + size]
                    if not re.match(r"[0-9a-fA-F]{%d}$" % size, digits) or int(digits, 16) > 0x10FFFF:
                        self.fail("转义写法不正确")
                    out.append(chr(int(digits, 16)))
                    i += 2 + size
                elif code in _ESCAPES and code:
                    out.append(_ESCAPES[code])
                    i += 2
                elif not code:
                    return None, 0
                else:
                    self.fail("不支持的转义 \\%s" % code)
                literal = len(out)
            else:
                out.append(ch)
                i += 1
        return None, 0

    def inline(self, column, indent):
        """引号字符串或行内的 [] {}，可以跨行。"""
        first = self.row
        text = "\n".join([self.lines[first][column:]] + self.lines[first + 1:])
        if text[0] in "\"'":
            value, end = self.quoted(text, 0)
            if not end:
                self.fail("引号没有结束")
        else:
            value, end = self.flow(text, 0, 0)
        self.row = first + text.count("\n", 0, end)
        tail = text[end:].split("\n", 1)[0]
        if tail.strip() and not re.match(r"\s+#", tail):
            self.fail("值后面有多余的内容")
        for line in self.lines[first + 1:self.row + 1]:
            if line.strip() and len(line) - len(line.lstrip(" ")) <= indent and line.strip() not in ("]", "}"):
                self.fail("缩进不正确")
        self.row += 1
        return value

    def flow(self, text, i, depth):
        space = re.compile(r"(?:\s|(?<=\s)#[^\n]*)*")
        if depth > MAX_DEPTH:
            self.fail("嵌套太深")
        if i >= len(text):
            self.fail("括号没有结束")
        ch = text[i]
        if ch in "\"'":
            value, end = self.quoted(text, i)
            if not end:
                self.fail("引号没有结束")
            return value, end
        if ch == "&":
            name = re.compile(r"&([^\s,\[\]{}]+)\s+").match(text, i)
            if not name:
                self.fail("锚点的写法不正确")
            value, end = self.flow(text, name.end(), depth + 1)
            self.anchors[name.group(1)] = value
            return value, end
        if ch not in "[{":
            match = re.compile(r"(?:[^,\[\]{}:#\n]|:(?=[^\s,\[\]{}])|(?<=\S)#)*").match(text, i)
            raw = match.group().strip()
            if raw[:1] == "*":
                if raw[1:] not in self.anchors:
                    self.fail("没有定义的引用 %s" % raw)
                return self.anchors[raw[1:]], match.end()
            if raw[:1] in tuple("!|>%@`"):
                self.fail("行内结构里不支持 %s" % raw[:1])
            return _scalar(raw), match.end()
        close = "]" if ch == "[" else "}"
        result = [] if ch == "[" else {}
        i = space.match(text, i + 1).end()
        while True:
            if i >= len(text):
                self.fail("括号没有结束")
            if text[i] == close:
                return result, i + 1
            start = i
            item, i = self.flow(text, i, depth + 1)
            i = space.match(text, i).end()
            if ch == "{":
                if text[i:i + 1] == ":":
                    i = space.match(text, i + 1).end()
                    key = item
                    item, i = (None, i) if text[i:i + 1] in (",", "}") else self.flow(text, i, depth + 1)
                    i = space.match(text, i).end()
                else:
                    key, item = item, None
                if isinstance(key, (dict, list)) or key in result:
                    self.fail("行内映射的键不正确")
                result[key] = item
            elif text[i:i + 1] == ":":
                self.fail("行内列表里不支持键值对")
            else:
                result.append(item)
            if text[i:i + 1] == ",":
                i = space.match(text, i + 1).end()
            elif text[i:i + 1] != close or i == start:
                self.fail("行内结构缺少逗号或括号")


def load(text):
    """解析一个 YAML 文档。"""
    return _Parser(text.lstrip("\ufeff")).document()
