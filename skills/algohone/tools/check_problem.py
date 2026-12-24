#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_problem.py —— 题目包完整性/配置检查工具。

用法：
    python tools/check_problem.py <题目目录> [<题目目录> ...]

检查项：
  - problem.md / spec.json / VERIFICATION.md / solution/solution.md
  - sample/1.*、sample/2.*
  - spec.json 的 cases、subtasks 与 data/ 一致，分值合计 100
  - 题面的测试点表、分值、时限、内存、文件名与样例和配置一致（只提醒，见 consistency.py）
  - 数据与样例使用 Linux 换行，输入没有行末空格，末尾有换行（只提醒）
  - 验题、数据校验与对拍的结果没有过期（只提醒，见 generator/check_state.py）
  - std/std.cpp、generator、brute/wrong、validator.cpp 是否存在（部分为建议项）
  - 交互题是否有 interactor，SPJ 是否有 checker
  - Markdown 是否为 UTF-8 无 BOM
"""
import json
import os
import sys

from consistency import check_config, check_statement, check_text_format
from check_solution import check_solution
from check_state import reminders  # consistency 已把 generator/ 加入模块路径
from spec_support import find_checker_source, limit_errors


def check_utf8_no_bom(path):
    with open(path, "rb") as f:
        raw = f.read(3)
    return not raw.startswith(b"\xef\xbb\xbf")


def check_problem(pdir):
    issues = []
    warns = []
    pdir = os.path.abspath(pdir)

    def has(rel):
        return os.path.exists(os.path.join(pdir, rel))

    # Required
    if not has("problem.md"):
        issues.append("缺少 problem.md")
    if not has("spec.json"):
        issues.append("缺少 spec.json")
    else:
        with open(os.path.join(pdir, "spec.json"), encoding="utf-8") as f:
            try:
                spec = json.load(f)
            except Exception as e:
                issues.append("spec.json 解析失败: %s" % e)
                spec = {}
        if not isinstance(spec, dict):
            issues.append("spec.json 的最外层应为对象")
            spec = {}
        if spec:
            issues += limit_errors(spec)
            found, notes = check_config(pdir, spec)
            issues += found
            warns += notes + check_statement(pdir, spec)
        judge = spec.get("judge") or {}
        jtype = judge.get("type") or "default"
        if jtype in ("interactive", "communication") or judge.get("interactor"):
            if not judge.get("interactor"):
                issues.append("交互题未指定 judge.interactor")
            elif not find_checker_source(pdir, judge["interactor"]):
                issues.append("缺少 interactor: %s（应放在 data/ 或 checker/）" % judge["interactor"])
            if not has("data/grader.cpp"):
                warns.append("交互题缺少 data/grader.cpp（LemonLime NOI 风格）")
            if not has("data/interact.h"):
                warns.append("交互题缺少 data/interact.h")
        if judge.get("spj") or judge.get("checker"):
            if not judge.get("checker"):
                issues.append("SPJ 未指定 judge.checker")
            elif not find_checker_source(pdir, judge["checker"]):
                issues.append("缺少 checker: %s（应放在 data/ 或 checker/）" % judge["checker"])

    warns += check_text_format(pdir)
    for f in ("1.in", "1.out", "2.in", "2.out"):
        if not has(os.path.join("sample", f)):
            warns.append("缺少 sample/%s" % f)
    if not has("std/std.cpp"):
        issues.append("缺少 std/std.cpp")
    if not has("VERIFICATION.md"):
        warns.append("缺少 VERIFICATION.md")
    if not has("solution/solution.md"):
        warns.append("缺少 solution/solution.md")
    if not has("generator"):
        warns.append("缺少 generator/")
    if not has("brute.cpp") and not has("brute.py"):
        warns.append("缺少 brute.cpp/brute.py")
    if not has("validator.cpp"):
        warns.append("缺少 validator.cpp，无法校验数据合法性（不影响打包）")

    for md in ("problem.md", "VERIFICATION.md", "solution/solution.md"):
        p = os.path.join(pdir, md)
        if os.path.exists(p) and not check_utf8_no_bom(p):
            issues.append("%s 含 BOM" % md)
    if has("solution/solution.md"):
        errors, _ = check_solution(pdir)
        if errors:
            warns.append("题解有 %d 处不符合写作标准，运行 tools/check_solution.py 查看" % len(errors))
    warns += reminders(pdir)

    return issues, warns


def main():
    if len(sys.argv) < 2:
        print("用法: python tools/check_problem.py <题目目录> ...")
        sys.exit(1)
    all_ok = True
    for pdir in sys.argv[1:]:
        print("== %s ==" % pdir)
        issues, warns = check_problem(pdir)
        for w in warns:
            print("  [warn] %s" % w)
        for i in issues:
            print("  [error] %s" % i)
        if issues:
            all_ok = False
            print("  结果: FAIL")
        else:
            print("  结果: OK%s" % ("（有警告）" if warns else ""))
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
