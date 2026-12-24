#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
consistency.py —— 核对题面、spec.json 与实际数据是否一致，由 check_problem.py 调用。

    check_config(pdir, spec)       配置与 data/ 对照，返回 (错误, 提醒)
    check_statement(pdir, spec)    题面与配置、样例对照，返回提醒
    check_text_format(pdir)        数据与样例的换行和行末空格，返回提醒

题面的写法不固定，因此题面的问题一律只提醒，不会让检查失败；读不懂的地方提示人工核对。
各档的数据范围不在这里检查，由题目自带的 validator.cpp 负责。

能识别的题面写法：
    测试点表    表头含“测试点”“子任务”或“Subtask”的 Markdown 表格，编号写成 1,2 或 3~5，可以带 $ 与 \\sim；
                表头含“分值”“分数”或“得分”的列会核对分值
    限制        时间限制：1s；空间限制：512MB。
    文件读写    从文件 a.in 读入、输出到文件 a.out
    样例        标题为“样例输入 1”“输入样例 1”等，下面紧跟一个代码块，与 sample/1.in 对照
"""

import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "generator"))

from answer_bound import check_answer, missing_hint  # noqa: E402
from local_judge import parse_memory_mb, parse_time_ms  # noqa: E402
from spec_support import DEFAULT_MEMORY, case_points, resolve_compile, resolve_io, resolve_judge, resolve_mode, subtask_type  # noqa: E402
from statement_parts import hides  # noqa: E402

FULL_SCORE = 100


def listing(items, limit=5):
    items = [str(item) for item in items]
    return "、".join(items[:limit]) + (" 等 %d 个" % len(items) if len(items) > limit else "")


def names_in(pdir, folder):
    path = os.path.join(pdir, folder)
    return set(os.listdir(path)) if os.path.isdir(path) else set()


def dicts(value):
    return [entry for entry in value if isinstance(entry, dict)] if isinstance(value, list) else []


def groups_of(spec):
    """捆绑计分时的各个子任务；逐点计分时为空。"""
    return dicts(spec.get("subtasks"))


def test_inputs(pdir, spec):
    """按评测顺序列出输入文件名。没有写 cases 时用 data/ 中的全部输入。"""
    groups = groups_of(spec)
    cases = [case for group in groups for case in dicts(group.get("cases"))] if groups else dicts(spec.get("cases"))
    if cases:
        return list(dict.fromkeys(str(case.get("input")) for case in cases))
    return sorted((name for name in names_in(pdir, "data") if name.endswith(".in")),
                  key=lambda name: [(0, int(p), "") if p.isdigit() else (1, 0, p) for p in re.split(r"(\d+)", name)])


def number(value):
    """整数分值；写成 "5" 也可以，其他内容返回 None。"""
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


# ── 配置与数据 ──────────────────────────────────────────────────────────

def check_config(pdir, spec):
    issues, warns = [], []
    data = names_in(pdir, "data")
    inputs = {name for name in data if name.endswith(".in")}
    groups = groups_of(spec)
    where = "subtasks" if groups else "cases"
    cases = [case for group in groups for case in dicts(group.get("cases"))] if groups else dicts(spec.get("cases"))
    judge = resolve_judge(spec)
    answers = judge["type"] not in ("interactive", "answer_only")

    if not inputs:
        return ["data/ 中没有测试数据"], []
    if cases:
        names = [str(case.get("input")) for case in cases]
        lost = [name for name in dict.fromkeys(names) if name not in data]
        if lost:
            issues.append("%s 中的输入在 data/ 中不存在：%s" % (where, listing(lost)))
        lost = [str(case["output"]) for case in cases if case.get("output") and str(case["output"]) not in data]
        if lost and answers:
            issues.append("%s 中的答案在 data/ 中不存在：%s" % (where, listing(dict.fromkeys(lost))))
        repeated = [name for name in dict.fromkeys(names) if names.count(name) > 1]
        if repeated:
            warns.append("%s 中重复写了同一个测试点：%s" % (where, listing(repeated)))
        unused = sorted(inputs - set(names))
        if unused:
            # 旧版本的检查只要求 cases 与数据的数量一致，因此捆绑计分的旧题只提醒。
            (warns if groups else issues).append("data/ 中有输入没有写进 spec.json 的 %s：%s" % (where, listing(unused)))
    if answers:
        alone = sorted(name for name in inputs if not {name[:-3] + ".out", name[:-3] + ".ans"} & data)
        if alone:
            issues.append("data/ 中有输入没有对应的 .out：%s" % listing(alone))

    if resolve_mode(spec) != "acm":
        warns += check_scores(spec, groups)
    for index, group in enumerate(groups, 1):
        if not dicts(group.get("cases")):
            issues.append("子任务 %d 没有测试点" % index)
        depends = group.get("if") or []
        unknown = [value for value in (depends if isinstance(depends, list) else [depends])
                   if number(value) is None or not 1 <= number(value) <= len(groups) or number(value) == index]
        if unknown:
            issues.append("子任务 %d 依赖的子任务不存在：%s" % (index, listing(unknown)))
    errors, notes, _ = check_answer(pdir, spec)
    issues += errors
    warns += notes
    hint = missing_hint(pdir, spec)
    if hint:
        warns.append(hint)
    return issues, warns


def check_scores(spec, groups):
    if not groups:
        scores = [case.get("score") for case in dicts(spec.get("cases"))]
        given = [number(score) for score in scores if score is not None]
        if not given:
            return []  # 不写分值时由各 OJ 均分
        if None in given:
            return ["cases 中有分值不是整数"]
        if len(given) < len(scores):
            return ["cases 中只有 %d 个测试点写了分值，另外 %d 个没有写" % (len(given), len(scores) - len(given))]
        return [] if sum(given) == FULL_SCORE else ["各测试点分值之和为 %d，不是 %d" % (sum(given), FULL_SCORE)]
    scores = [number(group.get("score")) for group in groups]
    if None in scores:
        return ["子任务 %s 没有写分值，或分值不是整数" % listing([i for i, score in enumerate(scores, 1) if score is None])]
    warns = [] if sum(scores) == FULL_SCORE else ["各子任务分值之和为 %d，不是 %d" % (sum(scores), FULL_SCORE)]
    for index, group in enumerate(groups, 1):
        cases = dicts(group.get("cases"))
        if subtask_type(spec, group) == "sum" and cases and all(number(case.get("score")) is not None for case in cases):
            total = sum(number(case["score"]) for case in cases)
            if total != scores[index - 1]:
                warns.append("子任务 %d 的分值为 %d，其中各测试点分值之和为 %d" % (index, scores[index - 1], total))
    return warns


def effective_scores(spec, inputs):
    """每个测试点实际的分值；无法确定时返回 None。"""
    scores = [number(case.get("score")) for case in dicts(spec.get("cases"))]
    if len(scores) == len(inputs) and None not in scores:
        return scores
    if any(score is not None for score in scores) or not inputs:
        return None
    # 各 OJ 分配余数的方式不同，除不尽时不核对。
    return [FULL_SCORE // len(inputs)] * len(inputs) if FULL_SCORE % len(inputs) == 0 else None


def text_problems(path, is_input):
    """一个文件的格式问题。分块读取，数据再大也不占内存。答案的行末空格不影响评测，不检查。"""
    found, last = set(), b""
    with open(path, "rb") as f:
        while True:
            block = f.read(1 << 20)
            if not block:
                break
            joined = last + block
            if b"\r" in block:
                found.add("使用了 Windows 换行")
            if is_input and (b" \n" in joined or b" \r" in joined or b"\t\n" in joined):
                found.add("有行末空格")
            last = block[-1:]
    if is_input and last and last != b"\n":
        found.add("末尾没有换行")
    return found


def check_text_format(pdir):
    warns = []
    for folder in ("data", "sample"):
        bad = {}
        for name in sorted(names_in(pdir, folder)):
            path = os.path.join(pdir, folder, name)
            if name.endswith((".in", ".out", ".ans")) and os.path.isfile(path):
                for problem in text_problems(path, name.endswith(".in")):
                    bad.setdefault(problem, []).append(name)
        warns += ["%s/ 中有文件%s，按字符读入的程序可能出错：%s" % (folder, problem, listing(names)) for problem, names in sorted(bad.items())]
    return warns


# ── 题面 ────────────────────────────────────────────────────────────────

RANGE_MARK = r"\\(?:sim|dots|ldots|cdots|to)(?![A-Za-z])|\.{3,}|…+|[~～∼–—-]+|至|到"


def plain(text):
    """去掉行内的 Markdown 与 LaTeX 标记，便于比较文字。"""
    text = re.sub(r"\\(?:text|mathrm|mathbf|textbf)\s*\{([^{}]*)\}", r"\1", text)
    text = re.sub(r"\\(?:quad|qquad|[,;:! ])", "", text)
    return re.sub(r"[$*`{}]|<br\s*/?>|&nbsp;", "", text).strip()


def parse_numbers(cell):
    """“$1,2$”“$3\\sim 5$”“第 1 至 4 个”等写法对应的编号列表；读不懂时返回 None。"""
    text = plain(cell)
    text = re.sub(r"(?i)sub\s*task|子任务|测试点|[第个号#\s]", "", text)
    text = re.sub(RANGE_MARK, "~", text)
    text = re.sub(r"[，、;；和与&及]|\\&", ",", text)
    text = re.sub(r",*~+,*", "~", text)
    if not re.match(r"^\d+(?:~\d+)?(?:,\d+(?:~\d+)?)*$", text):
        return None
    found = []
    for part in text.split(","):
        first, _, last = part.partition("~")
        low, high = int(first), int(last or first)
        if high < low or high - low > 10000:
            return None
        found += range(low, high + 1)
    return found


def split_row(line):
    """拆开表格的一行。公式与转义中的竖线不是分隔符。"""
    line = re.sub(r"\$[^$]*\$", lambda match: match.group(0).replace("|", "\0"), line.strip().replace("\\|", "\0"))
    return [cell.strip().replace("\0", "|") for cell in line.strip("|").split("|")]


def tables_of(text):
    """题面中的 Markdown 表格：[(表头, 各行)]。"""
    lines, found, index = text.split("\n"), [], 0
    while index + 1 < len(lines):
        if "|" in lines[index] and "-" in lines[index + 1] and re.match(r"^\s*\|?[\s:|-]+$", lines[index + 1]):
            header, rows = split_row(lines[index]), []
            index += 2
            while index < len(lines) and "|" in lines[index]:
                cells = split_row(lines[index])
                rows.append(cells + [""] * (len(header) - len(cells)))
                index += 1
            found.append((header, rows))
        else:
            index += 1
    return found


def compress(numbers):
    parts = []
    for n in sorted(numbers):
        if parts and n == parts[-1][1] + 1:
            parts[-1][1] = n
        else:
            parts.append([n, n])
    return "、".join(str(a) if a == b else "%d~%d" % (a, b) for a, b in parts)


def check_statement(pdir, spec):
    path = os.path.join(pdir, "problem.md")
    try:
        with open(path, encoding="utf-8-sig") as f:
            source = f.read().replace("\r\n", "\n")
    except (OSError, UnicodeDecodeError):
        return []
    source = re.sub(r"<!--.*?-->", "", source, flags=re.S)
    prose = re.sub(r"^ {0,3}(`{3,}|~{3,}).*?^ {0,3}\1[`~]*\s*$", "", source, flags=re.S | re.M)
    return check_limits(prose, spec) + check_files(prose, spec) + check_samples(pdir, source) + check_table(pdir, prose, spec)


def check_limits(prose, spec):
    text, warns = plain(prose), []
    units = {"ms": 1, "毫秒": 1, "s": 1000, "秒": 1000, "m": 1, "mb": 1, "mib": 1, "g": 1024, "gb": 1024, "gib": 1024}
    for label, pattern, key, default, parse, unit in (
            ("时间限制", r"时间限制|时限", "time", "1000ms", parse_time_ms, "ms"),
            ("空间限制", r"空间限制|内存限制", "memory", DEFAULT_MEMORY, parse_memory_mb, "MB")):
        sizes = r"ms|毫秒|s|秒" if key == "time" else r"[MG]i?B|[MG]"
        found = re.findall(r"(?:%s)[^\d\n]{0,12}?(\d+(?:\.\d+)?)\s*(%s)" % (pattern, sizes), text, re.I)
        try:
            actual = parse(spec.get(key, default))
        except ValueError:
            continue  # check_problem.py 已报错
        for value, name in dict.fromkeys(found):
            if abs(float(value) * units[name.lower()] - actual) > 1e-6:
                warns.append("题面写的%s是 %s%s，spec.json %s %d%s" % (
                    label, value, name, "是" if key in spec else "没有写，按缺省的", actual, unit))
    stated = re.findall(r"-O\d\s+-std=[\w+]+|-std=[\w+]+\s+-O\d", prose)
    try:
        options = resolve_compile(spec)
    except ValueError:
        return warns
    for flags in dict.fromkeys(stated):
        if sorted(flags.split()) != sorted(("-" + options.optimize, "-std=" + options.standard)):
            warns.append("题面写的编译选项是 %s，评测使用 -%s -std=%s" % (flags, options.optimize, options.standard))
    return warns


def check_files(prose, spec):
    text = plain(prose)
    stated = {}
    for kind, pattern in (("in", r"从(?:文件)?\s*([\w.-]+\.in)\b"), ("out", r"(?:到|至|入)(?:文件)?\s*([\w.-]+\.out)\b")):
        match = re.search(pattern, text, re.ASCII)
        if match:
            stated[kind] = match.group(1)
    mode, *names = resolve_io(spec)
    if mode == "file":
        return ["题面写的%s文件是 %s，spec.json 是 %s" % (label, stated[kind], name)
                for kind, label, name in (("in", "输入", names[0]), ("out", "输出", names[1]))
                if kind in stated and stated[kind] != name]
    if stated:
        return ["题面要求读写文件 %s，spec.json 没有写 io，评测时使用标准输入输出" % listing(stated.values())]
    return []


def check_samples(pdir, source):
    """题面内联的样例与 sample/ 中的文件对照，忽略行末空白与文末空行。"""
    heading = re.compile(r"^#{1,6}\s*(?:样例\s*(\d*)\s*(输入|输出)|(输入|输出)\s*样例|样例\s*(输入|输出))\s*(\d*)\s*#*\s*$", re.M)
    warns = []

    def tidy(text):
        return "\n".join(line.rstrip() for line in text.split("\n")).rstrip()

    for match in heading.finditer(source):
        kind = match.group(2) or match.group(3) or match.group(4)
        index = match.group(1) or match.group(5) or "1"
        block = re.match(r"\s*^ {0,3}(`{3,}|~{3,})[^\n]*\n(.*?)^ {0,3}\1", source[match.end():], re.S | re.M)
        if not block:
            continue
        for extension in (".in",) if kind == "输入" else (".out", ".ans"):
            path = os.path.join(pdir, "sample", index + extension)
            if os.path.isfile(path):
                with open(path, encoding="utf-8", errors="replace") as f:
                    if tidy(f.read().replace("\r\n", "\n")) != tidy(block.group(2)):
                        warns.append("题面的样例%s %s 与 sample/%s%s 不同" % (kind, index, index, extension))
                break
    return warns


class Column:
    """表格中与计分有关的列。"""

    def __init__(self, header):
        self.points = self.group = self.score = self.count = None
        self.each = False
        for index, cell in enumerate(header):
            title = plain(cell)
            if re.search(r"分值|分数|得分|满分", title):
                if self.score is None:
                    self.score, self.each = index, re.search(r"每|单", title) is not None
            elif re.search(r"测试点(?:个数|数量|数(?!据))", title):
                self.count = index
            elif re.search(r"子任务|sub\s*task", title, re.I):
                self.group = index if self.group is None else self.group
            elif "测试点" in title:
                self.points = index if self.points is None else self.points


def check_table(pdir, prose, spec):
    inputs = test_inputs(pdir, spec)
    if not inputs or resolve_judge(spec)["type"] == "answer_only":
        return []
    groups = groups_of(spec)
    warns = check_totals(prose, spec, inputs)
    tables = [(Column(header), rows) for header, rows in tables_of(prose)]
    tables = [(column, rows) for column, rows in tables if (column.points, column.group) != (None, None) and rows]
    if not tables:
        if resolve_mode(spec) != "acm" and not hides(spec, "table"):
            warns.append("题面中没有找到测试点表，请人工核对数据范围与 %d 个测试点是否对应" % len(inputs))
        return warns
    if len(tables) > 1:
        warns.append("题面中有 %d 张测试点表，只核对了第一张" % len(tables))
    column, rows = tables[0]
    if groups and column.group is None and not re.search(r"捆绑|子任务|sub\s*task", prose, re.I):
        warns.append("spec.json 按子任务捆绑计分，题面没有说明")
    if not groups and column.group is not None and resolve_mode(spec) != "acm":
        warns.append("题面按子任务划分，spec.json 没有写 subtasks，会逐点计分")

    points = parse_column(rows, column.points, "测试点", warns)
    if points is not None:
        warns += compare_numbers("测试点", points, point_numbers(inputs), "评测配置中")
    numbers = parse_column(rows, column.group, "子任务", warns) if groups else None
    if numbers is not None:
        warns += compare_numbers("子任务", numbers, list(range(1, len(groups) + 1)), "spec.json 中")
    if points is not None and numbers is not None:
        warns += compare_groups(spec, inputs, points, numbers)
    if column.count is not None:
        counts = [number(plain(row[column.count])) for row in rows]
        if None not in counts and sum(counts) != len(inputs):
            warns.append("题面表格中的测试点数合计 %d，评测配置中有 %d 个" % (sum(counts), len(inputs)))
    if column.score is not None:
        warns += compare_scores(spec, inputs, rows, column, points, numbers)
    return warns


def point_numbers(inputs):
    """测试点编号：文件名都是数字时用文件名，否则从 1 开始按顺序编号。"""
    stems = [name[:-3] if name.endswith(".in") else name for name in inputs]
    return [int(stem) for stem in stems] if all(re.match(r"^\d+$", stem, re.ASCII) for stem in stems) else list(range(1, len(inputs) + 1))


def parse_column(rows, index, label, warns):
    """一列编号，每行一个列表。这一列不存在或有读不懂的内容时返回 None。"""
    if index is None:
        return None
    parsed = [parse_numbers(row[index]) for row in rows]
    unknown = [plain(row[index]) or "空白" for row, value in zip(rows, parsed) if value is None]
    if unknown:
        warns.append("题面表格的%s编号无法识别，请人工核对：%s" % (label, listing(unknown, 3)))
        return None
    return parsed


def compare_numbers(label, parsed, expected, where):
    stated = [n for row in parsed for n in row]
    warns = []
    repeated = {n for n in stated if stated.count(n) > 1}
    if repeated:
        warns.append("题面表格中%s %s 出现了多次" % (label, compress(repeated)))
    if set(expected) - set(stated):
        warns.append("题面表格缺少%s %s，%s共有 %d 个" % (label, compress(set(expected) - set(stated)), where, len(expected)))
    if set(stated) - set(expected):
        warns.append("题面表格多出%s %s，%s共有 %d 个" % (label, compress(set(stated) - set(expected)), where, len(expected)))
    return warns


def compare_groups(spec, inputs, points, numbers):
    ids = dict(zip(inputs, point_numbers(inputs)))
    groups, warns = groups_of(spec), []
    for row, own in zip(numbers, points):
        if len(row) != 1 or not 1 <= row[0] <= len(groups):
            continue
        actual = {ids[str(case.get("input"))] for case in dicts(groups[row[0] - 1].get("cases"))}
        if actual != set(own):
            warns.append("子任务 %d 在题面中是测试点 %s，在 spec.json 中是 %s" % (row[0], compress(own), compress(actual) or "空"))
    return warns


def compare_scores(spec, inputs, rows, column, points, numbers):
    if resolve_mode(spec) == "acm":
        return []
    cells = [plain(row[column.score]) for row in rows]
    matches = [re.match(r"^(\d+)\s*分?$", cell) for cell in cells]
    if None in matches:
        unknown = [cell or "空白" for cell, match in zip(cells, matches) if match is None]
        return ["题面表格的分值无法识别，请人工核对：%s" % listing(unknown, 3)]
    stated = [int(match.group(1)) for match in matches]
    keyed = points if points is not None else numbers
    each = [score * len(row) for score, row in zip(stated, keyed)] if keyed is not None else None
    # 表头没有说明是每点还是整行的分值时，取合计为 100 的那种。
    if each is not None and (column.each or (sum(stated) != FULL_SCORE and sum(each) == FULL_SCORE)):
        stated = each
    warns = [] if sum(stated) == FULL_SCORE else ["题面表格的分值合计 %d，不是 %d" % (sum(stated), FULL_SCORE)]
    groups = groups_of(spec)
    if groups and numbers is not None:
        actual = {index: number(group.get("score")) for index, group in enumerate(groups, 1)}
        keyed, label = numbers, "子任务"
    else:
        if groups:
            scores = [score for group in groups for score in case_points(spec, group)] if all(
                subtask_type(spec, group) == "sum" and number(group.get("score")) is not None for group in groups) else None
        else:
            scores = effective_scores(spec, inputs)
        if scores is None or points is None or len(scores) != len(inputs):
            return warns
        actual, keyed, label = dict(zip(point_numbers(inputs), scores)), points, "测试点"
    for row, score in zip(keyed, stated):
        values = [actual.get(n) for n in row]
        if None not in values and sum(values) != score:
            warns.append("%s %s 在题面中共 %d 分，在 spec.json 中共 %d 分" % (label, compress(row), score, sum(values)))
    return warns


def check_totals(prose, spec, inputs):
    """“共 25 个测试点，每个测试点 4 分”一类的说明。"""
    text, warns = plain(prose), []
    match = re.search(r"共(?:有|计)?\s*(\d+)\s*[个组]\s*测试(?:点|数据)", text)
    if match and int(match.group(1)) != len(inputs):
        warns.append("题面写共 %s 个测试点，评测配置中有 %d 个" % (match.group(1), len(inputs)))
    match = re.search(r"每个?(?:测试)?点\s*(\d+)\s*分", text)
    scores = None if groups_of(spec) or resolve_mode(spec) == "acm" else effective_scores(spec, inputs)
    if match and scores and set(scores) != {int(match.group(1))}:
        warns.append("题面写每个测试点 %s 分，spec.json 中是 %s 分" % (match.group(1), listing(sorted(set(scores)))))
    return warns
