#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_solutions.py —— 一键验题：运行标程、暴力与全部错解，核对每份解法的预期结果。

用法:
    python generator/verify_solutions.py <题目目录> [--json <文件>]
        [--no-stress] [--stress-seconds 20] [--jobs 线程数]

依次做这些事：
    1. 逐点评测每份解法，列出它在哪些测试点上没有通过；
    2. 与预期结果对照。解法怎么查找、预期怎么写，见 solutions.py；
    3. 检查标程最慢的测试点是否不超过时限的三分之一，按换算后的用时，见 benchmark.py。
       每份解法按它的语言放宽时限，见 spec_support.resolve_time_factors；
    4. 单独列出得分过高的错解，并自动拿它与标程对拍，反例存入 stress/。各类错解最多得多少分见 solutions.py；
    5. 交互题：试一次选手程序立即退出，interactor 应正常判错；
    6. 填写了 answer 时核对答案上界，见 answer_bound.py。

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

from answer_bound import check_answer
from check_state import Recorder
from local_judge import Evaluator, load_spec
from solutions import KINDS, ROLES, UNLABELED_LIMIT, VERDICTS, SolutionError, load_solutions
from stress_test import find_counterexample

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
              "declared": solution.declared, "kind": solution.kind, "keep": solution.keep, "score": None, "maxMs": None, "convertedMs": None,
              "timeMs": evaluator.time_of(solution.source), "timeFactor": evaluator.factor_of(solution.source),
              "cases": {}, "problems": [], "warnings": []}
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

    if solution.role == "wrong" and solution.kind is None and report["score"] > UNLABELED_LIMIT:
        report["warnings"].append("得分 %d，超过 %d。请在 spec.json 的 solutions 中用 kind 写明错在哪里：只错一处少见的细节写 detail，其余都应补数据卡掉" % (
            report["score"], UNLABELED_LIMIT))
    if solution.role == "brute" and solution.kind is None and report["score"] == 100:
        report["warnings"].append("暴力得了满分，没有和正解拉开差距，建议扩大数据范围或收紧时限")
    late = [case for case in results if case.verdict == "TLE"]
    if solution.role == "wrong" and verdicts <= {"AC", "TLE"} and late and all(case.elapsed_ms is not None for case in late):
        report["warnings"].append("只比时限慢一点，最慢 %.0fms，换一台更快的评测机可能会通过" % max(case.elapsed_ms for case in late))
    return report


def print_solution(report):
    score = "" if report["score"] is None else "%d 分" % report["score"]
    slowest = "" if report["maxMs"] is None else "，最慢 %.0fms（%s）" % (report["maxMs"], report["maxCase"])
    expect = "" if report["role"] == "std" and not report["declared"] else "，预期 %s" % "/".join(report["expect"])
    limit = "" if report["timeFactor"] == 1 else "，时限 %dms（C++ 的 %g 倍）" % (report["timeMs"], report["timeFactor"])
    print("  %s%s%s%s" % (score, slowest, limit, expect))
    for verdict in VERDICTS[1:]:
        names = [name for name, case in report["cases"].items() if case["verdict"] == verdict]
        if names:
            print("  %s %d 个：%s" % (verdict, len(names), case_list(names)))
    if report["keep"]:
        print("  [keep] 允许满分，理由：%s" % report["keep"])
    for text in report["warnings"]:
        print("  [warn] %s" % text)
    for text in report["problems"]:
        print("  [FAIL] %s" % text)
    if not report["problems"]:
        print("  [ok] 符合预期")


def convert_times(report, machine):
    """全部评测结束后填写换算用时，并检查标程离时限的距离。"""
    if report["maxMs"] is None:
        return
    local = converted = report["maxMs"]
    time_ms = report["timeMs"]
    text = "%.0fms" % local
    if machine:
        converted = report["convertedMs"] = round(local * machine["factor"], 1)
        text += "，换算后约 %.0fms" % converted
    if report["role"] != "std":
        return
    if local > time_ms:
        if converted <= time_ms:
            report["warnings"].append("最慢的测试点用时 %s。本机较慢或正忙，建议空闲后重跑" % text)
    elif converted > time_ms / TIME_RATIO:
        report["warnings"].append("最慢的测试点用时 %s，超过时限 %dms 的三分之一，建议放宽时限或减小数据" % (text, time_ms))


def find_overscored(pdir, spec, solutions, reports, args):
    """得分过高的错解，思路或细节有错的逐份与标程对拍。"""
    found, std = [], reports[0]
    for solution, report in zip(solutions, reports):
        if solution.limit is None or report["score"] is None or report["score"] <= solution.limit:
            continue
        if solution.kind in ("slow", "close") or "WA" not in solution.expect:
            stress = {"status": "skipped", "message": "答案正确只是较慢，对拍找不到反例，需要扩大数据范围、补最坏数据或收紧时限"
                      + ("；会误伤正解时用 keep 写明理由" if solution.kind == "close" else "")}
        elif args.no_stress:
            stress = {"status": "skipped", "message": "没有对拍"}
        elif std["problems"]:
            stress = {"status": "skipped", "message": "没有对拍：标程没有通过"}
        else:
            print("[step %d/%d] 为 %s 寻找反例" % (len(solutions), len(solutions), solution.source), flush=True)
            stress = find_counterexample(pdir, spec, solution.source, std["source"], args.stress_seconds, args.jobs)
            if stress["status"] == "found":
                stress["message"] += "，确认后加入测试数据，再重新验题"
            elif stress["status"] == "none":
                stress["message"] += "，可能只是较慢，或只在大数据与特殊形态上出错，需要针对它构造数据"
        found.append({"source": solution.source, "kind": solution.kind, "score": report["score"],
                      "limit": solution.limit, "stress": stress})
    return found


def print_overscored(entries):
    if entries:
        print("得分过高的解法 %d 份：" % len(entries))
    for entry in entries:
        kind = KINDS[entry["kind"]][0] if entry["kind"] else "没有标注类别"
        print("  %s：%d 分，上限 %d 分（%s）。%s" % (
            entry["source"], entry["score"], entry["limit"], kind, entry["stress"]["message"]))


def main():
    ap = argparse.ArgumentParser(description="一键验题：运行标程、暴力与全部错解，核对预期结果")
    ap.add_argument("problem_dir")
    ap.add_argument("--json", metavar="文件", help="把完整结果写入 JSON 文件")
    ap.add_argument("--no-stress", action="store_true", help="错解得分过高时不自动对拍")
    ap.add_argument("--stress-seconds", type=float, default=20, help="每份得分过高的错解最多对拍多少秒，缺省 20")
    ap.add_argument("--jobs", type=int, help="编译与对拍的线程数，缺省按核心数；评测总是逐份进行")
    args = ap.parse_args()
    if args.stress_seconds <= 0 or (args.jobs is not None and args.jobs < 1):
        ap.error("--stress-seconds 与 --jobs 必须大于 0")

    pdir = os.path.normpath(args.problem_dir)
    spec = load_spec(pdir)
    try:
        solutions = load_solutions(pdir, spec)
    except SolutionError as error:
        sys.exit(str(error))
    roles = {solution.role for solution in solutions}
    if "std" not in roles:
        sys.exit("没有找到标程，期望在 std/std.cpp，或其他语言的 std/std.*")

    warnings = ["没有%s，这部分没有验证" % ROLES[role] for role in ("brute", "wrong") if role not in roles]
    undeclared = [s.source for s in solutions if s.role == "wrong" and not s.declared and s.kind != "close"]
    if undeclared:
        warnings.append("没有写明预期结果，只确认了不能通过：%s" % "、".join(undeclared))

    recorder = Recorder(pdir, "verify")
    reports = []
    with tempfile.TemporaryDirectory(prefix="oiwb-verify-", ignore_cleanup_errors=True) as folder:
        evaluator = Evaluator(pdir, folder, timing=True)
        # 编译可以同时进行；评测逐份进行，避免互相影响计时。
        programs = evaluator.compile_all([solution.path(pdir) for solution in solutions], args.jobs)
        evaluator.measure()
        for index, (solution, program) in enumerate(zip(solutions, programs), 1):
            print("[step %d/%d] %s（%s）" % (index, len(solutions), solution.source, ROLES[solution.role]), flush=True)
            reports.append(verify_one(evaluator, solution, *program))
            print_solution(reports[-1])
        evaluator.measure()
        early = evaluator.early_exit_problems()
    machine = evaluator.machine.report()

    print()
    if machine:
        if machine["busy"]:
            warnings.append(machine["message"])
        else:
            print("[speed] %s" % machine["message"])
    for report in reports:
        known = len(report["warnings"])
        convert_times(report, machine)
        if report["convertedMs"] is not None:
            print("  %s 最慢 %.0fms，换算后约 %.0fms" % (report["source"], report["maxMs"], report["convertedMs"]))
        for text in report["warnings"][known:]:
            print("  [warn] %s" % text)
    overscored = find_overscored(pdir, spec, solutions, reports, args)
    print_overscored(overscored)

    problems = ["%s：选手程序立即退出时，interactor %s" % entry for entry in early]
    interactor = None
    if evaluator.judge["interactor"]:
        interactor = {"ok": not early, "message": problems[0] if early else "选手程序立即退出时，interactor 正常判错"}
    errors, notes, conclusion = check_answer(pdir, spec)
    problems += errors
    warnings += notes
    for text in warnings:
        print("[warn] %s" % text)
    for text in problems:
        print("[FAIL] %s" % text)

    failed = [report["source"] for report in reports if report["problems"]]
    message = "%d 份解法全部符合预期" % len(reports)
    if failed:
        message = "%d 份解法中有 %d 份不符合预期：%s" % (len(reports), len(failed), "、".join(failed))
    if early:
        message += "；interactor 不能处理选手提前退出"
    if errors:
        message += "；答案上界没有通过核对"
    ok = not failed and not problems
    result = {"ok": ok, "message": message, "timeMs": evaluator.time_ms, "compile": evaluator.compile_flags,
              "timeFactors": evaluator.factors, "warnings": warnings, "problems": problems,
              "machine": machine, "overscored": overscored, "interactor": interactor,
              "answer": {"ok": not errors, "message": conclusion} if conclusion else None,
              "cases": sorted((name for name, _ in evaluator.pairs), key=natural_key),
              "solutions": reports}
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
    recorder.save(ok, message, result)
    print("[result] %s" % message)
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
