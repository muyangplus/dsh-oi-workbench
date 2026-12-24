#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_solutions.py —— 一键验题：运行标程、暴力与全部错解，核对每份解法的预期结果。

用法:
    python generator/verify_solutions.py <题目目录> [--json <文件>]

做三件事：
    1. 逐点评测每份解法，列出它在哪些测试点上没有通过；
    2. 与预期结果对照。解法怎么查找、预期怎么写，见 solutions.py；
    3. 检查标程最慢的测试点是否不超过时限的三分之一。

全部符合预期时退出码为 0，否则为 1。[warn] 是需要留意的地方，不影响退出码。
--json 把完整结果写入文件，管理面板用它显示表格。
结果同时保存在题目目录的 .oiwb/ 中，标程或数据改动后会提示过期，见 check_state.py。
"""

import argparse
import json
import os
import re
import sys
import tempfile

from check_state import Recorder
from local_judge import Evaluator, load_spec
from solutions import ROLES, VERDICTS, SolutionError, load_solutions

# 标程最慢的测试点应不超过时限的几分之一
TIME_RATIO = 3


def natural_key(name):
    return [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", name)]


def ranges(numbers):
    """[1, 2, 3, 5] -> "1-3, 5"。"""
    parts = []
    for n in numbers:
        if parts and n == parts[-1][1] + 1:
            parts[-1][1] = n
        else:
            parts.append([n, n])
    return ", ".join(str(a) if a == b else "%d-%d" % (a, b) for a, b in parts)


def case_list(names):
    """测试点名称列表；都是数字编号时合并连续的编号。"""
    stems = [name[:-3] for name in names]
    if all(stem.isdigit() and str(int(stem)) == stem for stem in stems):
        return ranges([int(stem) for stem in stems])
    return ", ".join(stems)


def verify_one(evaluator, solution, program, error):
    """评测一份编译好的解法，返回写入报告的字典。"""
    report = {"source": solution.source, "role": solution.role, "expect": list(solution.expect),
              "declared": solution.declared, "score": None, "maxMs": None, "cases": {}, "problems": [], "warnings": []}
    if program is None:
        print(error.strip())
        report["problems"].append("编译失败")
        return report
    results = sorted(evaluator.run(program), key=lambda case: natural_key(case.name))
    report["score"], _ = evaluator.total({case.name: case.verdict for case in results})
    report["cases"] = {case.name: {"verdict": case.verdict, "ms": case.elapsed_ms and round(case.elapsed_ms, 1),
                                   "detail": case.detail} for case in results}
    timed = [case for case in results if case.elapsed_ms is not None]
    # 有测试点超时后被终止时，最慢用时没有测到。
    killed = any(case.verdict == "TLE" and case.elapsed_ms is None for case in results)
    slowest = max(timed, key=lambda case: case.elapsed_ms) if timed and not killed else None
    if slowest:
        report["maxMs"], report["maxCase"] = round(slowest.elapsed_ms, 1), slowest.name
    verdicts = {case.verdict for case in results}
    report["problems"] = solution.problems(verdicts, report["score"])

    if solution.role == "std" and slowest and evaluator.time_ms / TIME_RATIO < slowest.elapsed_ms <= evaluator.time_ms:
        report["warnings"].append("最慢的测试点用时 %.0fms，超过时限 %dms 的三分之一，建议放宽时限或减小数据" % (
            slowest.elapsed_ms, evaluator.time_ms))
    late = [case for case in results if case.verdict == "TLE"]
    if solution.role == "wrong" and verdicts <= {"AC", "TLE"} and late and all(case.elapsed_ms is not None for case in late):
        report["warnings"].append("只比时限慢一点，最慢 %.0fms，换一台更快的评测机可能会通过" % max(case.elapsed_ms for case in late))
    return report


def print_solution(report):
    score = "" if report["score"] is None else "%d 分" % report["score"]
    slowest = "" if report["maxMs"] is None else "，最慢 %.0fms（%s）" % (report["maxMs"], report["maxCase"])
    expect = "" if report["role"] == "std" and not report["declared"] else "，预期 %s" % "/".join(report["expect"])
    print("  %s%s%s" % (score, slowest, expect))
    for verdict in VERDICTS[1:]:
        names = [name for name, case in report["cases"].items() if case["verdict"] == verdict]
        if names:
            print("  %s %d 个：%s" % (verdict, len(names), case_list(names)))
    for text in report["warnings"]:
        print("  [warn] %s" % text)
    for text in report["problems"]:
        print("  [FAIL] %s" % text)
    if not report["problems"]:
        print("  [ok] 符合预期")


def main():
    ap = argparse.ArgumentParser(description="一键验题：运行标程、暴力与全部错解，核对预期结果")
    ap.add_argument("problem_dir")
    ap.add_argument("--json", metavar="文件", help="把完整结果写入 JSON 文件")
    args = ap.parse_args()

    pdir = os.path.normpath(args.problem_dir)
    try:
        solutions = load_solutions(pdir, load_spec(pdir))
    except SolutionError as error:
        sys.exit(str(error))
    roles = {solution.role for solution in solutions}
    if "std" not in roles:
        sys.exit("没有找到标程，期望在 std/std.cpp")

    warnings = ["没有%s，这部分没有验证" % ROLES[role] for role in ("brute", "wrong") if role not in roles]
    undeclared = [s.source for s in solutions if s.role == "wrong" and not s.declared]
    if undeclared:
        warnings.append("没有写明预期结果，只确认了不能通过：%s" % "、".join(undeclared))

    recorder = Recorder(pdir, "verify")
    reports = []
    with tempfile.TemporaryDirectory(prefix="oiwb-verify-", ignore_cleanup_errors=True) as folder:
        evaluator = Evaluator(pdir, folder)
        # 编译可以同时进行；评测逐份进行，避免互相影响计时。
        programs = evaluator.compile_all([solution.path(pdir) for solution in solutions])
        for index, (solution, program) in enumerate(zip(solutions, programs), 1):
            print("[step %d/%d] %s（%s）" % (index, len(solutions), solution.source, ROLES[solution.role]), flush=True)
            reports.append(verify_one(evaluator, solution, *program))
            print_solution(reports[-1])

    failed = [report["source"] for report in reports if report["problems"]]
    print()
    for text in warnings:
        print("[warn] %s" % text)
    result = {"ok": not failed, "timeMs": evaluator.time_ms, "warnings": warnings,
              "cases": sorted((name for name, _ in evaluator.pairs), key=natural_key),
              "solutions": reports}
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
    message = "%d 份解法全部符合预期" % len(reports)
    if failed:
        message = "%d 份解法中有 %d 份不符合预期：%s" % (len(reports), len(failed), "、".join(failed))
    recorder.save(not failed, message, result)
    print("[result] %s" % message)
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
