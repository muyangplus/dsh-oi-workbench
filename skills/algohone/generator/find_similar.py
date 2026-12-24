#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
find_similar.py —— 原题查重前的脱敏检查。

用法:
    python find_similar.py <题目目录> [--json]

读取题目目录中的 similar.txt，检查它有没有带出未公开的题面，再列出可以查重的网站。
脚本不联网，也不会替你提交：确认文字可以公开后，由你自己粘贴到网站上搜索。

similar.txt 只写抽象后的题意，一般一到三句话，例如：
    给定 n 个正整数，每次选两个数合并成它们的和，代价为和的大小。求合并成一个数的最小总代价。

不要写题名、背景故事、人物、比赛信息与样例，也不要从题面复制句子。
能发现的问题报 [error]：题名、题目编号、文件名、链接、与题面连续相同的文字。
不足四个字的题名与文件名可能只是常用词，报 [warn]，由你判断。
剩下的背景故事脚本认不出来，提交前必须自己读一遍。

退出码: 0 没有发现问题，1 有问题或还没有写 similar.txt。
"""

import argparse
import json
import os
import re
import sys

from spec_support import resolve_io

QUERY_FILE = "similar.txt"
MIN_CHARS = 15
MAX_CHARS = 600
# 与题面连续相同的字数达到这个值就算复制。汉字按字计，英文单词与数字各算一个。
COPIED_RUN = 12

# 两个网站都没有公开的接口文档，因此只给出网址，由使用者自己提交。
SITES = [
    {"name": "CPRet", "url": "https://www.cpret.online/?lang=zh",
     "note": "收录洛谷、Codeforces、AtCoder 等十多个 OJ；项目声明仅限研究与非商业用途"},
    {"name": "原题机", "url": "https://yuantiji.ac/",
     "note": "收录约 25 万道题；页面显示使用云端模型，文字可能会转交第三方"},
]


def read_text(path):
    try:
        with open(path, encoding="utf-8-sig", errors="replace") as f:
            return f.read()
    except FileNotFoundError:
        return ""


def tokens(text):
    """[(记号, 起点, 终点)]：每个汉字、每个英文单词、每个数字各算一个，忽略标点与空白。"""
    return [(m.group().lower(), m.start(), m.end())
            for m in re.finditer(r"[\u3400-\u9fff]|[A-Za-z]+|\d+", text)]


def copied_runs(query, statement):
    """query 中与题面连续相同、且不短于 COPIED_RUN 的片段，合并重叠部分后按原文返回。"""
    source = [token for token, _, _ in tokens(statement)]
    known = {tuple(source[i:i + COPIED_RUN]) for i in range(len(source) - COPIED_RUN + 1)}
    words, spans = tokens(query), []
    for i in range(len(words) - COPIED_RUN + 1):
        if tuple(token for token, _, _ in words[i:i + COPIED_RUN]) not in known:
            continue
        start, end = words[i][1], words[i + COPIED_RUN - 1][2]
        if spans and start <= spans[-1][1]:
            spans[-1][1] = end
        else:
            spans.append([start, end])
    return [query[start:end] for start, end in spans]


def secret_names(pdir, spec, statement):
    """不能出现在查重文字里的名称：[(说明, 名称)]。"""
    heading = re.search(r"^#\s+(.+?)\s*#*$", statement, re.M)
    _, input_name, output_name = resolve_io(spec)
    names = [("题名", spec.get("title")), ("题名", heading and heading.group(1)), ("题目编号", spec.get("pid")),
             ("题目目录名", os.path.basename(os.path.abspath(pdir))), ("文件名", input_name), ("文件名", output_name)]
    found = {}
    for label, name in names:
        name = str(name or "").strip()
        # 单个字符和纯数字太常见，不能当作名称。
        if len(name) >= 2 and not name.isdigit():
            found.setdefault(name.lower(), (label, name))
    return list(found.values())


def contains(text, name):
    """英文名称按整词匹配，避免 sum 命中 summary；含中文的直接查找。"""
    pattern = re.escape(name)
    if re.match(r"[A-Za-z0-9]", name):
        pattern = r"(?<![A-Za-z0-9])" + pattern
    if re.search(r"[A-Za-z0-9]$", name):
        pattern += r"(?![A-Za-z0-9])"
    return re.search(pattern, text, re.I) is not None


def inspect(pdir):
    """返回 {"ok", "text", "errors", "warnings", "sites"}。"""
    text = read_text(os.path.join(pdir, QUERY_FILE)).strip()
    errors, warnings = [], []
    if not text:
        errors.append("还没有写查重用的题意：%s" % QUERY_FILE)
    else:
        statement = read_text(os.path.join(pdir, "problem.md"))
        with open(os.path.join(pdir, "spec.json"), encoding="utf-8-sig") as f:
            spec = json.load(f)
        for label, name in secret_names(pdir, spec, statement):
            if contains(text, name):
                if len(name) < 4:
                    warnings.append("含有%s「%s」，请确认它只是常用词" % (label, name))
                else:
                    errors.append("含有%s「%s」" % (label, name))
        for run in copied_runs(text, statement):
            errors.append("与题面原文连续相同：「%s」" % (run if len(run) <= 60 else run[:60] + "…"))
        if re.search(r"https?://|www\.|\S+@\S+\.\w+", text, re.I):
            errors.append("含有链接或邮箱")
        if "```" in text or "![" in text:
            errors.append("含有代码块或图片，不要附上样例")
        if len(text) < MIN_CHARS:
            errors.append("太短，写清楚给定什么、求什么")
        if len(text) > MAX_CHARS:
            errors.append("超过 %d 字，只保留抽象后的题意" % MAX_CHARS)
        if not statement.strip():
            warnings.append("没有 problem.md，无法检查是否复制了题面")
    return {"ok": not errors, "text": text, "errors": errors, "warnings": warnings, "sites": SITES}


def main():
    ap = argparse.ArgumentParser(description="检查查重用的题意是否已经脱敏，并列出查重网站；不联网")
    ap.add_argument("problem_dir")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args()
    if not os.path.isfile(os.path.join(args.problem_dir, "spec.json")):
        sys.exit("[error] 不是题目目录（缺少 spec.json）: %s" % args.problem_dir)
    try:
        report = inspect(args.problem_dir)
    except (OSError, ValueError) as error:
        sys.exit("[error] 无法读取题目：%s" % error)
    if args.json:
        print(json.dumps(report, ensure_ascii=False))
        return 0 if report["ok"] else 1
    if report["text"]:
        print("将要公开的文字：\n\n%s\n" % report["text"])
    for text in report["warnings"]:
        print("[warn] %s" % text)
    for text in report["errors"]:
        print("[error] %s" % text)
    if not report["ok"]:
        print("[result] 不能提交，请先修改 %s" % QUERY_FILE)
        return 1
    print("可以查重的网站：")
    for site in report["sites"]:
        print("  %s  %s\n    %s" % (site["name"], site["url"], site["note"]))
    print("[result] 没有发现泄露题面的内容。请再确认没有背景故事与比赛信息，然后自己粘贴到网站上搜索")
    return 0


if __name__ == "__main__":
    sys.exit(main())
