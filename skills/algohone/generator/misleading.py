# -*- coding: utf-8 -*-
"""
misleading.py —— 核对误导向的样例解释：引向的错解有没有被数据卡住，题解有没有点明陷阱。

    trap_state(pdir, spec)            {"source", "status", "message"}，status 见 trap_state
    misleading_warnings(pdir, spec)   检查题目时的提醒；没有开启时为空
    solution_errors(pdir, text)       检查题解时的问题；没有开启时为空

只能核对这些事实。解释中的每句话是否属实、会不会让题意产生歧义，由写的人与题目审查负责，见 specs/statement-style.md 第 7 节。
"""

import os

from check_state import changed_files, input_names, load_record, read_spec
from solutions import SolutionError, load_solutions, score_text
from statement_parts import list_parts, settings

CAUGHT = ("WA", "TLE", "MLE")


def enabled(spec):
    """开启了误导向，并且样例解释会显示。"""
    chosen = settings(spec)
    return chosen["misleading"] and "explanation" not in chosen["hide"]


def verified_solutions(pdir):
    """最近一次验题的 {源码: 结果}；没有验过或已过期时为 None。"""
    record = load_record(pdir, "verify")
    if record is None or changed_files(pdir, record["snapshot"], input_names(pdir, "verify")):
        return None
    report = record.get("report")
    return {entry["source"]: entry for entry in report["solutions"]} if isinstance(report, dict) else None


def trap_state(pdir, spec):
    """被引向的错解的状态。

    status: unset 没有写 trap，unknown 不在解法清单的错解中，unverified 没有验题或已过期，
            alive 没有被数据卡住，caught 已被卡住。是否卡住沿用验题的得分标准，见 solutions.py。
    """
    source = settings(spec)["trap"]

    def state(status, message):
        return {"source": source, "status": status, "message": message}

    if not source:
        return state("unset", "没有写明引向哪份错解，请在 spec.json 的 statement.trap 填写它的源码。没有自然的错解时不适合误导，应当关闭")
    try:
        solution = next((entry for entry in load_solutions(pdir, spec) if entry.source == source), None)
    except SolutionError as error:
        return state("unknown", str(error))
    if solution is None or solution.role != "wrong":
        return state("unknown", "%s 不是解法清单中的错解，请写成代码并加入 spec.json 的 solutions" % source)
    results = verified_solutions(pdir)
    result = None if results is None else results.get(source)
    if result is None or not result["cases"]:
        return state("unverified", "还不能确认 %s 被数据卡住，请重新验题" % source)
    if result.get("settled") is False:
        return state("unverified", "验题时机器正忙，还不能确认 %s 被数据卡住，请在空闲后重新验题" % source)
    failed = [name for name, case in result["cases"].items() if case["verdict"] in CAUGHT]
    if not failed:
        return state("alive", "%s 没有被数据卡住，请补数据" % source)
    if result["score"] > solution.limit if solution.limit is not None else False:
        return state("alive", "%s 得了 %d 分，超过上限 %d 分，请补数据" % (source, result["score"], solution.limit))
    if result["problems"]:
        return state("alive", "%s 的验题结果不符合预期：%s" % (source, result["problems"][0]))
    return state("caught", "%s 已被数据卡住（%s）" % (source, score_text(result)))


def misleading_warnings(pdir, spec):
    if not settings(spec)["misleading"]:
        return []
    if not enabled(spec):
        return ["开启了误导向样例解释，但样例解释设为不显示"]
    try:
        with open(os.path.join(pdir, "problem.md"), encoding="utf-8-sig") as f:
            written = any(part["key"] == "explanation" and part["present"] for part in list_parts(f.read(), spec))
    except (OSError, UnicodeDecodeError):
        return []
    trap = trap_state(pdir, spec)
    return ([] if written else ["开启了误导向样例解释，但题面中没有样例解释"]) \
        + ([] if trap["status"] == "caught" else ["误导向样例解释：%s" % trap["message"]])


def solution_errors(pdir, text):
    if not enabled(read_spec(pdir)) or "样例解释" in text:
        return []
    return ["题面的样例解释是误导向的，题解没有点明这个陷阱。请写明样例解释顺着哪种错误做法，以及它错在哪里"]
