#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""检查题解 solution/solution.md 是否符合 specs/solution-style.md。

    python tools/check_solution.py <题目目录> [更多...] [--write-code] [--template <模板>]

没有问题时输出 OK，否则列出 [error] 并以 1 退出；[warn] 需要自行判断。
小节以 --template 为准，缺省为正在使用的模板预设中的题解模板，见 generator/presets.py。
有部分分的题可以写「部分分」一节，按题通过的题不需要，与采用哪套预设无关。
--write-code 先把标程原样写入「参考代码」一节。
证明是否正确、做法能否通过、例子是否算对都检查不了，要按自查清单人工核对。
"""
import argparse
import json
import os
import re
import sys

from consistency import Column, compress, parse_numbers, plain, tables_of  # 同时把 generator/ 加入模块路径
import presets  # noqa: E402
from languages import CPP, language_of  # noqa: E402
from misleading import solution_errors  # noqa: E402
from solutions import main_std  # noqa: E402
from spec_support import resolve_mode  # noqa: E402

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})\s*([\w+]*)\s*$")
HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*$")
PLACEHOLDER = re.compile(r"\{\{.*?\}\}|<[^<>]*>")
# 公式中会有小于号与成对的花括号，只认空的或以中文、省略号开头的占位。
MATH_PLACEHOLDER = re.compile(r"\{\{(?:[\u4e00-\u9fff…][^{}$]*)?\}\}|<(?:[\u4e00-\u9fff…][^<>$]*)?>")
UNFILLED = re.compile(r"\bTODO\b|\bTBD\b|待补充|待完善")
COST = re.compile(r"O\s*(?:\\left|\\[Bb]ig+l?)?\s*\(")
FORBIDDEN = (
    (re.compile(r"显然|众所周知|(?:易|容易|不难|简单)(?:得|知|证明?|发现|看出|得到|想到)|证明略|略证|留给读者|读者自证"), "空话，写出理由"),
    (re.compile(r"[（）]"), "中文括号，改成单独的句子"),
    (re.compile(r"—"), "破折号，改成单独的句子"),
    (re.compile(r"https?://|\]\([^)]*\)"), "链接"),
)
DOUBTFUL = re.compile(r"维护(?:即可|一下)|套路|水题|签到题|好题|乱搞")


class Section:
    """二级标题下的内容；lines 不含代码，blocks 是代码块。"""

    def __init__(self, title):
        self.title, self.lines, self.blocks = title, [], []

    @property
    def text(self):
        return "\n".join(line for _, line in self.lines)


def parse(text):
    """返回 (标题 [(级别, 文字)], 小节)。第一个小节是二级标题之前的内容。"""
    headings, sections, fence = [], [Section("")], None
    for number, line in enumerate(text.splitlines(), 1):
        match = FENCE.match(line)
        if fence is not None:
            if match and match.group(1).startswith(fence) and not match.group(2):
                fence = None
            else:
                sections[-1].blocks[-1].append(line)
            continue
        if match:
            fence = match.group(1)
            sections[-1].blocks.append([])
            continue
        heading = HEADING.match(line)
        if heading:
            headings.append((len(heading.group(1)), heading.group(2)))
            if len(heading.group(1)) == 2:
                sections.append(Section(heading.group(2)))
        sections[-1].lines.append((number, line))
    return headings, sections


def title_pattern(title):
    return re.compile(".+".join(re.escape(part) for part in PLACEHOLDER.split(title)))


def scoring_of(pdir):
    try:
        with open(os.path.join(pdir, "spec.json"), encoding="utf-8-sig") as f:
            return resolve_mode(json.load(f))
    except (OSError, ValueError, AttributeError):
        return "traditional"


def check_headings(template, found, partial=True):
    """一、二级标题必须与模板逐个对应；更低级的标题可以重复，但模板中的每一种至少出现一次。

    「部分分」取决于这道题的计分方式（partial），不取决于模板：预设切换后，已有题目的题解仍然有效。
    """
    expected = [title for level, title in template if level <= 2]
    actual = [title for level, title in found if level <= 2]
    if not partial or "部分分" not in expected:
        expected, actual = ([title for title in titles if title != "部分分"] for titles in (expected, actual))
    errors = []
    if len(expected) != len(actual) or any(not title_pattern(a).fullmatch(b) for a, b in zip(expected, actual)):
        missing = [a for a in expected if not any(title_pattern(a).fullmatch(b) for b in actual)]
        extra = [b for b in actual if not any(title_pattern(a).fullmatch(b) for a in expected)]
        detail = ["缺少「%s」" % "」「".join(missing)] if missing else []
        detail += ["多出「%s」" % "」「".join(extra)] if extra else []
        errors.append("小节与模板不同：%s" % ("，".join(detail) or "次序不同或有重复"))
    low = [title for level, title in found if level > 2]
    kinds = {}
    for level, title in template:
        if level > 2:
            kinds.setdefault(title_pattern(re.sub(r"\d+", "0", title)), title)
    for pattern, title in kinds.items():
        if not any(pattern.fullmatch(re.sub(r"\d+", "0", other)) for other in low):
            errors.append("没有模板中的标题：%s" % title)
    return errors


def check_wording(sections):
    errors, warns = [], []
    for section in sections:
        for number, line in section.lines:
            prose = re.sub(r"`[^`]*`", "", line)
            words = re.sub(r"\$[^$]*\$", "", prose)
            hit = next(filter(None, (PLACEHOLDER.search(words), MATH_PLACEHOLDER.search(prose), UNFILLED.search(words))), None)
            if hit:
                errors.append("第 %d 行：没有填写的占位：%s" % (number, hit.group(0)))
            for pattern, reason in FORBIDDEN:
                hit = pattern.search(words)
                if hit:
                    errors.append("第 %d 行：%s：%s" % (number, reason, hit.group(0)))
            hit = DOUBTFUL.search(words)
            if hit:
                warns.append("第 %d 行：说法空泛或在评价题目，请改写：%s" % (number, hit.group(0)))
    return errors, warns


def items_of(section, marker=r"[-*+]"):
    """顶格的列表项，包括它后面的续行。"""
    items = []
    for _, line in section.lines[1:]:
        if re.match(marker + r"\s+", line):
            items.append(re.sub(r"^\S+\s+", "", line))
        elif items and line.strip():
            items[-1] += "\n" + line
    return items


def check_summary(section, _):
    count = len(re.findall(r"[。！？]", section.text))
    return [] if 2 <= count <= 4 else ["题意简述有 %d 句，应为两到四句" % count]


def check_tiers(section, pdir):
    errors, points, properties = [], set(), set()
    items = items_of(section)
    if not items:
        return ["部分分没有分条说明每一档"]
    for item in items:
        name = re.split(r"[：:]", item, maxsplit=1)[0]
        if not COST.search(item):
            errors.append("部分分没有写时间复杂度：%s" % plain(name)[:40])
        for _, numbers in re.findall(r"(测试点|子任务)((?:\s|\$[^$]*\$|[\d、,，和与及至到~∼～–-])+)", name):
            points.update(parse_numbers(numbers.strip(" 、，,和与及\n")) or [])
        for letters in re.findall(r"性质\s*((?:[A-Z]|\$[A-Z]\$)(?:\s*[、，,和与及]\s*(?:[A-Z]|\$[A-Z]\$))*)", name):
            properties.update(re.findall(r"[A-Z]", letters))
    try:
        with open(os.path.join(pdir, "problem.md"), encoding="utf-8-sig") as f:
            tables = tables_of(f.read())
    except (OSError, UnicodeDecodeError):
        return errors
    for header, rows in tables:
        column = Column(header)
        index = column.points if column.points is not None else column.group
        if index is None:
            continue
        special = next((i for i, cell in enumerate(header) if "性质" in cell), None)
        # 最后一档就是正解，可以不写。
        for row in rows[:-1]:
            numbers = parse_numbers(row[index])
            letters = set(re.findall(r"(?<![A-Za-z])[A-Z](?![A-Za-z])", plain(row[special]))) if special is not None else set()
            if numbers and not set(numbers) <= points and not (letters and letters <= properties):
                errors.append("部分分没有说明测试点 %s" % compress(numbers))
        break
    return errors


def check_observations(section, _):
    errors, current, body = [], None, {}
    for _, line in section.lines[1:]:
        heading = HEADING.match(line)
        if heading:
            current = heading.group(2)
            body[current] = []
        elif current is not None and line.strip():
            body[current].append(line.strip())
    if not body:
        return ["关键观察没有写成「### 观察 1：结论」的形式"]
    for index, (title, lines) in enumerate(body.items(), 1):
        if not re.match(r"观察\s*%d\s*[：:]\s*\S" % index, title):
            errors.append("观察的标题应为「观察 %d：结论」：%s" % (index, title))
        if not lines or not re.match(r"\*\*证明。\*\*\s*\S", lines[0]):
            errors.append("观察后面没有紧接以「**证明。**」开头的证明：%s" % title)
    return errors


def check_steps(section, _):
    return [] if len(items_of(section, r"\d+\.")) >= 2 else ["正解没有用编号分步骤"]


def check_cost(section, _):
    return ["复杂度没有写%s复杂度" % kind for kind in ("时间", "空间")
            if not re.search(kind + r"复杂度[^。]*?" + COST.pattern, section.text)]


def check_pitfalls(section, _):
    count = len(items_of(section))
    return [] if count >= 2 else ["易错点有 %d 条，至少写两条" % count]


SECTION_CHECKS = {"题意简述": check_summary, "部分分": check_tiers, "关键观察": check_observations,
                  "正解": check_steps, "复杂度": check_cost, "易错点": check_pitfalls}


def read_text(path):
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        return f.read().replace("\r\n", "\n")


def check_code(sections, pdir):
    errors = []
    for section in sections:
        if section.blocks and section.title != "参考代码":
            errors.append("「%s」中有代码，代码只能放在参考代码一节" % (section.title or "开头"))
    code = next((section for section in sections if section.title == "参考代码"), None)
    std = main_std(pdir)
    if code is not None and std:
        if ["\n".join(block).rstrip() for block in code.blocks] != [read_text(os.path.join(pdir, std)).rstrip()]:
            errors.append("参考代码与 %s 不完全相同，用 --write-code 写入" % std)
    return errors


def check_code_template(pdir, template):
    """模板中除注释与空行以外的每一行，都要按顺序出现在标程中。没有 main 的函数交互题与 C++ 以外的标程不检查。"""
    std = os.path.join(pdir, "std", "std.cpp")
    if not os.path.isfile(std):
        return []

    def lines_of(text):
        text = re.sub(r"/\*.*?\*/|//[^\n]*", "", text, flags=re.S)
        return [line for line in (re.sub(r"\s+", "", line) for line in text.split("\n")) if line]
    source = read_text(std)
    if not re.search(r"\bmain\s*\(", source):
        return []
    rest = iter(lines_of(source))
    missing = next((line for line in lines_of(template) if line not in rest), None)
    return [] if missing is None else ["标程没有使用你设置的代码模板，缺少或次序不同：%s" % missing]


def check_solution(pdir, template=None, code_template=None):
    """返回 (错误, 提醒)。没有给出模板时不检查小节。"""
    headings, sections = parse(read_text(os.path.join(pdir, "solution", "solution.md")))
    partial = scoring_of(pdir) != "acm"
    errors = check_headings(parse(template)[0], headings, partial) if template is not None else []
    if not partial and any(section.title == "部分分" for section in sections):
        errors.append("这道题按题通过，没有部分分，题解不应有「部分分」一节")
    for section in sections:
        check = SECTION_CHECKS.get(section.title)
        if check:
            errors += check(section, pdir)
    wording, warns = check_wording(sections)
    errors += wording + check_code(sections, pdir) + solution_errors(pdir, "\n".join(section.text for section in sections))
    if code_template is not None:
        errors += check_code_template(pdir, code_template)
    return errors, warns


def write_code(pdir):
    """把标程写入「参考代码」一节的代码块，其余内容不动。返回是否成功。"""
    path = os.path.join(pdir, "solution", "solution.md")
    std = main_std(pdir)
    code, language = read_text(os.path.join(pdir, std)).rstrip(), language_of(std)
    lines, inside, fence, start = read_text(path).split("\n"), False, None, None
    for index, line in enumerate(lines):
        match = FENCE.match(line)
        if fence is not None:
            if match and match.group(1).startswith(fence) and not match.group(2):
                if inside:
                    lines[start + 1:index] = code.split("\n")
                    if language is not CPP:
                        # 题解模板的代码块写的是 cpp，换成标程的语言。
                        lines[start] = fence + language.fence
                    with open(path, "w", encoding="utf-8", newline="\n") as f:
                        f.write("\n".join(lines))
                    return True
                fence = None
        elif match:
            fence, start = match.group(1), index
        else:
            heading = HEADING.match(line)
            if heading and len(heading.group(1)) <= 2:
                inside = heading.group(2) == "参考代码"
    return False


def main():
    parser = argparse.ArgumentParser(description="检查题解是否符合写作标准")
    parser.add_argument("problems", nargs="+", metavar="题目目录")
    parser.add_argument("--template", default=None, help="题解模板，缺省为模板预设中的题解模板")
    parser.add_argument("--preset", default=None, help="模板预设 id，缺省为正在使用的预设")
    parser.add_argument("--write-code", action="store_true", help="先把标程写入参考代码一节")
    args = parser.parse_args()
    try:
        preset = presets.Preset(args.preset)
    except ValueError as error:
        sys.exit("[error] %s" % error)
    template = read_text(args.template) if args.template else preset.text("editorial")
    failed = False
    for pdir in args.problems:
        print("== %s ==" % pdir)
        if not os.path.isfile(os.path.join(pdir, "solution", "solution.md")):
            errors, warns = ["没有 solution/solution.md"], []
        elif args.write_code and not main_std(pdir):
            errors, warns = ["没有标程 std/std.*，不能写入参考代码"], []
        elif args.write_code and not write_code(pdir):
            errors, warns = ["没有找到「参考代码」一节中的代码块，不能写入"], []
        else:
            errors, warns = check_solution(pdir, template, preset.text("code"))
        for entry in errors:
            print("[error] %s" % entry)
        for entry in warns:
            print("[warn] %s" % entry)
        print("共 %d 处不符合" % len(errors) if errors else "OK")
        failed = failed or bool(errors)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
