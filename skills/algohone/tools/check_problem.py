#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_problem.py —— 题目包完整性/配置检查工具。

用法：
    python tools/check_problem.py <题目目录> [<题目目录> ...] [--root <题库目录>]

检查项：
  - problem.md / spec.json / VERIFICATION.md / solution/solution.md
  - sample/1.*、sample/2.*
  - spec.json 的 cases、subtasks 与 data/ 一致，分值合计 100
  - 题面的测试点表、分值、时限、内存、文件名与样例和配置一致（只提醒，见 consistency.py）
  - 数据与样例使用 Linux 换行，输入没有行末空格，末尾有换行（只提醒）
  - 验题、数据校验与对拍的结果没有过期（只提醒，见 generator/check_state.py）
  - 标程 std/std.*、generator、brute/wrong、validator.cpp 是否存在（部分为建议项）
  - 交互题是否有 interactor，SPJ 是否有 checker
  - Markdown 是否为 UTF-8 无 BOM
  - 题库中有没有英文名相同的题目（只提醒）。题库取自 --root 或 AHO_ROOT；没有给出时，题目在当前目录中就查当前目录，
    否则只查题目所在的目录
"""
import argparse
import json
import os
import sys

from consistency import check_config, check_statement, check_text_format
from check_solution import check_solution
from check_state import reminders  # consistency 已把 generator/ 加入模块路径
from languages import SUFFIXES
from solutions import main_std
from misleading import misleading_warnings
from library import find_problems, library_root, same_names
from spec_support import find_checker_source, limit_errors
from statement_parts import setting_errors


def check_utf8_no_bom(path):
    with open(path, "rb") as f:
        raw = f.read(3)
    return not raw.startswith(b"\xef\xbb\xbf")


def name_warnings(pdir, root, problems):
    return ["英文名 %s 与 %s 相同，不能放进同一场比赛，题目包也会重名，建议改名" % (name, os.path.relpath(other, root))
            for name, other in same_names(pdir, problems)]


def check_problem(pdir):
    issues = []
    warns = []
    jtype = "default"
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
            issues += limit_errors(spec) + setting_errors(spec)
            found, notes = check_config(pdir, spec)
            issues += found
            warns += notes + check_statement(pdir, spec) + misleading_warnings(pdir, spec)
        judge = spec.get("judge") or {}
        jtype = judge.get("type") or "default"
        if jtype in ("interactive", "communication") or judge.get("interactor"):
            if not judge.get("interactor"):
                issues.append("交互题未指定 judge.interactor")
            elif not find_checker_source(pdir, judge["interactor"]):
                issues.append("缺少 interactor: %s（应放在 data/ 或 checker/）" % judge["interactor"])
            # 标准输入输出的交互题不需要这两个文件。只有其中一个时，说明想导出到 LemonLime 但还没有写完。
            grader, header = has("data/grader.cpp") or has("data/__grader.cpp"), has("data/interact.h")
            if grader != header:
                warns.append("导出到 LemonLime 还缺少 data/%s" % ("interact.h" if grader else "grader.cpp"))
        if judge.get("spj") or judge.get("checker"):
            if not judge.get("checker"):
                issues.append("SPJ 未指定 judge.checker")
            elif not find_checker_source(pdir, judge["checker"]):
                issues.append("缺少 checker: %s（应放在 data/ 或 checker/）" % judge["checker"])

    warns += check_text_format(pdir)
    for f in ("1.in", "1.out", "2.in", "2.out"):
        if not has(os.path.join("sample", f)):
            warns.append("缺少 sample/%s" % f)
    std = main_std(pdir)
    if std is None:
        issues.append("缺少标程 std/std.cpp，或其他语言的 std/std.*")
    elif jtype == "grader" and not std.endswith(".cpp"):
        issues.append("函数交互题的标程只能用 C++: %s" % std)
    if not has("VERIFICATION.md"):
        warns.append("缺少 VERIFICATION.md")
    if not has("solution/solution.md"):
        warns.append("缺少 solution/solution.md")
    if not has("generator"):
        warns.append("缺少 generator/")
    if not any(has("brute" + suffix) for suffix in SUFFIXES):
        warns.append("缺少暴力 brute.cpp，或其他语言的 brute.*")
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
    parser = argparse.ArgumentParser(description="检查题目目录是否完整，题面、配置与数据是否一致")
    parser.add_argument("problem_dirs", nargs="+", metavar="题目目录")
    parser.add_argument("--root", metavar="题库目录", help="在这个目录中查找英文名相同的题目，缺省见脚本开头的说明")
    args = parser.parse_args()
    if args.root and not os.path.isdir(args.root):
        sys.exit("[error] 题库目录不存在: %s" % args.root)
    all_ok, libraries = True, {}
    for pdir in args.problem_dirs:
        print("== %s ==" % pdir)
        issues, warns = check_problem(pdir)
        root = library_root([pdir], args.root)
        if root not in libraries:
            libraries[root] = find_problems(root)
        warns += name_warnings(pdir, root, libraries[root])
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
