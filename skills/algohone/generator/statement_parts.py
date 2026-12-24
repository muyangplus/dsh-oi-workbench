#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
statement_parts.py —— 题面包含哪些部分：按 spec.json 的 statement 去掉不要的部分，problem.md 本身不改。

用法:
    python statement_parts.py <题目目录> [--json <文件>]     列出题面的各部分，核对误导向样例解释

spec.json 的 statement，都可以省略：
    "statement": {
        "hide": ["explanation", "来源"],     不显示的部分：PARTS 中的名称，或自己增加的小节的标题
        "misleading": true,                  样例解释顺着错误做法讲，规则见 specs/statement-style.md 第 7 节
        "trap": "wrong_greedy.cpp"           被引向的错解，要写在 solutions 中
    }

题面预览、整卷 PDF、各 OJ 的题目包与盲审都使用去掉以后的题面。题目描述、输入格式、输出格式、样例与数据范围不能去掉。
没有 statement 时原样使用 problem.md，不受模板预设影响；预设只决定新题写什么，见 presets.py 的 spec_fields()。

用法（供其他脚本使用）:
    from statement_parts import read_statement, visible_text
    visible_text(text, spec)          选手能看到的题面
    read_statement(pdir, spec)        读取 problem.md 并去掉不显示的部分；没有这个文件时抛出 OSError
    setting_errors(spec)              statement 写错的地方
"""

import argparse
import json
import os
import re
import sys

# 名称 -> (显示的名字, 新题中选中时怎样写)。次序与题面一致，src/api/contract.ts 有同样的一份。
PARTS = {
    "background": ("题目背景", "有背景故事时单独写成「题目背景」一节，没有就不写"),
    "explanation": ("样例解释", "至少解释样例 1"),
    "bigSamples": ("大样例", "按附件引用"),
    "table": ("测试点表格", "写在数据范围中，包括特殊性质的定义"),
    "limits": ("时间与空间限制", "写在数据范围的末尾，包括编译选项"),
    "notes": ("说明与提示", "有容易误解的概念时写「说明与澄清」，没有就不写"),
}
TITLES = (
    ("explanation", re.compile(r"样例\s*\d*\s*(?:的)?(?:解释|说明)\s*\d*")),
    ("bigSamples", re.compile(r"大样例\s*\d*|样例\s*(?:[3-9]|[1-9]\d+)")),
    ("background", re.compile(r"(?:题目|问题)?背景(?:故事)?")),
    ("notes", re.compile(r"(?:说明|提示|澄清|备注)(?:\s*[与和/]\s*(?:说明|提示|澄清))?")),
)
REQUIRED = re.compile(r"(?:题目)?描述|题面|(?:输入|输出)(?:格式)?|(?:输入|输出)?样例\s*\d*\s*(?:输入|输出)?\s*\d*|数据范围.*|Description|Constraints")
HEADING = re.compile(r"^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$")
HIDDEN_BLOCK = re.compile(r"^ {0,3}(`{3,}|~{3,}).*?^ {0,3}\1[`~]*[ \t]*$|<!--.*?-->", re.M | re.S)
TABLE_HEAD = re.compile(r"测试点|子任务|sub\s*task", re.I)
SEPARATOR = re.compile(r"^\s*\|?[\s:|-]*-[\s:|-]*$")
PROPERTY = re.compile(r"^[\s>*-]*特殊性质\s*\$?\s*[A-Za-z]\s*\$?\**\s*[：:]")
LIMIT = re.compile(r"^[\s>*-]*(?:时间限制|时限|空间限制|内存限制|编译选项)[^，。\n]{0,12}[：:]")


def settings(spec):
    """statement 的内容；没有写或写错时按没有处理，写错的地方由 setting_errors 报告。"""
    value = spec.get("statement")
    value = value if isinstance(value, dict) else {}
    hide = value.get("hide")
    trap = value.get("trap")
    return {"hide": [entry for entry in hide if isinstance(entry, str)] if isinstance(hide, list) else [],
            "misleading": value.get("misleading") is True,
            "trap": trap.replace("\\", "/") if isinstance(trap, str) else ""}


def setting_errors(spec):
    if "statement" not in spec:
        return []
    value = spec["statement"]
    if not isinstance(value, dict):
        return ["spec.json 的 statement 应为对象，例如 {\"hide\": [\"explanation\"]}"]
    errors = ["spec.json 的 statement 有不认识的字段：%s" % key for key in value if key not in ("hide", "misleading", "trap")]
    hide = value.get("hide", [])
    if not isinstance(hide, list) or not all(isinstance(entry, str) for entry in hide):
        errors.append("statement.hide 应为文字的列表，可以写 %s，或自己增加的小节的标题" % "、".join(PARTS))
    else:
        errors += ["statement.hide 中的「%s」不能去掉" % entry for entry in hide if entry not in PARTS and part_of(entry) == ""]
    if not isinstance(value.get("misleading", False), bool):
        errors.append("statement.misleading 应为 true 或 false")
    if not isinstance(value.get("trap", ""), str):
        errors.append("statement.trap 应为错解的源码路径")
    return errors


def part_of(title):
    """小节属于哪一部分：PARTS 中的名称，自己增加的小节为它的标题，不能去掉的为空。"""
    name = title.strip().strip("【】")
    key = next((key for key, pattern in TITLES if pattern.fullmatch(name)), None)
    return key or ("" if REQUIRED.fullmatch(name) else name)


def classify(text):
    """逐行标出属于哪一部分，返回 [(行, 部分)]；部分为空的行总是保留。"""
    lines = text.split("\n")
    # 代码块与注释中的标题、表格不算。
    prose = HIDDEN_BLOCK.sub(lambda match: re.sub(r"[^\n]", "\0", match.group(0)), text).split("\n")
    found, part, level, table = [], "", 0, False
    for index, line in enumerate(prose):
        heading = HEADING.match(line)
        if heading and (not part or len(heading.group(1)) <= level):
            # 一级标题是题名；自己增加的小节只认二级标题，更低的属于它所在的小节。
            depth = len(heading.group(1))
            part = part_of(heading.group(2)) if depth > 1 else ""
            if depth > 2 and part not in PARTS:
                part = ""
            level = depth
        follows = index + 1 < len(prose) and "|" in line and "|" in prose[index + 1] and SEPARATOR.match(prose[index + 1])
        table = "|" in line and (table or bool(follows and TABLE_HEAD.search(line)))
        inner = "table" if table or PROPERTY.match(line) else "limits" if LIMIT.match(line) else ""
        found.append((lines[index], part or inner))
    return found


def visible_text(text, spec):
    hide = set(settings(spec)["hide"])
    if not hide:
        return text
    kept = [line for line, part in classify(text) if not part or part not in hide]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(kept)).rstrip("\n") + "\n" if len(kept) < text.count("\n") + 1 else text


def read_statement(pdir, spec):
    with open(os.path.join(pdir, "problem.md"), encoding="utf-8-sig") as f:
        return visible_text(f.read().replace("\r\n", "\n"), spec)


def hides(spec, part):
    return part in settings(spec)["hide"]


def list_parts(text, spec):
    """各部分：[{key, label, present, shown}]。先列固定的部分，再列自己增加的小节。"""
    present, hide = list(dict.fromkeys(part for _, part in classify(text) if part)), settings(spec)["hide"]
    return [{"key": key, "label": PARTS[key][0] if key in PARTS else key, "present": key in present, "shown": key not in hide}
            for key in [*PARTS, *(key for key in present if key not in PARTS)]]


def main():
    from check_state import read_spec
    from misleading import trap_state

    ap = argparse.ArgumentParser(description="列出题面的各部分，核对误导向样例解释")
    ap.add_argument("problem_dir")
    ap.add_argument("--json", metavar="文件", help="把结果写入 JSON 文件，供管理面板读取")
    args = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    spec = read_spec(args.problem_dir)
    try:
        with open(os.path.join(args.problem_dir, "problem.md"), encoding="utf-8-sig") as f:
            text = f.read().replace("\r\n", "\n")
    except (OSError, UnicodeDecodeError) as error:
        sys.exit("[error] 无法读取 problem.md：%s" % error)
    state = {"text": visible_text(text, spec), "parts": list_parts(text, spec), "misleading": settings(spec)["misleading"],
             "trap": trap_state(args.problem_dir, spec), "errors": setting_errors(spec)}
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(state, f, ensure_ascii=False)
    for error in state["errors"]:
        print("[error] %s" % error)
    for part in state["parts"]:
        print("%s（%s）：%s" % (part["label"], part["key"], "题面中没有" if not part["present"] else "显示" if part["shown"] else "不显示"))
    if state["misleading"]:
        print("误导向样例解释：%s" % state["trap"]["message"])


if __name__ == "__main__":
    main()
