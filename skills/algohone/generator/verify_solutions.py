#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_solutions.py —— 一键验题：运行标程、暴力与全部错解，核对每份解法的预期结果。

用法:
    python generator/verify_solutions.py <题目目录> [--json <文件>]
        [--rerun] [--full] [--on-timeout <源码>=<方式>] [--no-stress] [--stress-seconds 20] [--jobs 线程数]

依次做这些事：
    1. 逐点评测每份解法，列出它在哪些测试点上没有通过；
    2. 与预期结果对照。解法怎么查找、预期怎么写，见 solutions.py；
    3. 检查标程最慢的测试点是否不超过时限的三分之一，设置了标准环境时按换算后的用时，见 benchmark.py。
       每份解法按它的语言放宽时限，见 spec_support.resolve_time_factors；
    4. 单独列出得分过高的错解，并自动拿它与标程对拍，反例存入 stress/。各类错解最多得多少分见 solutions.py；
    5. 交互题：试一次选手程序立即退出，interactor 应正常判错；
    6. 填写了 answer 时核对答案上界，见 answer_bound.py。

机器正忙时（见 benchmark.py），对错与得分照常保留，只有可能受影响的结果记为“待复测”：
    超时的测试点，除非用时远超时限，为此这时会多等一会儿才终止；还要这些测试点会改变结论，不影响的不必重测；
    标程用时超过时限三分之一的测试点，只重测用时。
这时先马上复测一次，仍然忙就留到下次。题目没有改动时再次验题，只重跑待复测的测试点；要全部重做时加 --rerun。
用时超过时限就算超时，到时限的 1.2 倍还没有跑完就强制结束，倍数可以修改；设置了标准环境时用换算后的用时，见 benchmark.py。
在时限与 1.2 倍之间跑完的测试点，如果通过与否会决定这份解法是否符合预期，就自动重测，最多 10 次，
有一次没有超过时限就算通过，并提醒时限偏紧；有一个每次都超时，其他的不再重测。被强制结束的不重测。
预期会答错的错解已经答错，这些测试点无论答对还是答错都符合预期时，也不重测。
预期就会超时的解法不重测，不会因为碰巧压线通过而误判。
仍待复测的测试点等机器空闲后再说，不在这时重测。开关与次数见 local_judge.retest_rule。

不该超时的解法超时后怎么办，可以在偏好设置中选，也可以用 --on-timeout 为一份解法选，之后验题沿用：
    strict   按平常的时限判断，超时就不符合预期，缺省
    wide     放宽时限（缺省为 3 倍），按真实的对错判断；题目没有改动时只重跑超时的测试点
    accept   错解与暴力超时只提醒，不算不符合预期；标程不能选
    default  清除为这份解法做的选择，按偏好设置
预期会答错的错解已经在其他测试点上答错，并且把超时的测试点都按答对计算，得分仍符合预期得分与上限时，超时只提醒，不用选择。
只写方式、不写源码时，用于上次验题中有测试点意外超时的全部解法。选择保存在 .aho/timeouts.json，只对这台电脑有效。

为了节省时间：
    错解出现超时，并且剩下的测试点无论结果如何都不会让它得分过高时，不再运行剩下的，得分显示为“不超过 N 分”；
加 --full 时全部运行，超时后多等一会儿，测出实际用时，并提醒哪些错解只比时限慢一点。

全部符合预期时退出码为 0，有不符合的为 1，没有不符合、但还有待复测的为 3。[warn] 是需要留意的地方，不影响退出码。
--json 把完整结果写入文件，管理面板用它显示表格。
结果同时保存在题目目录的 .aho/ 中，标程或数据改动后会提示过期，见 check_state.py。
"""

import argparse
import json
import os
import re
import sys
import tempfile
import time

from answer_bound import check_answer
from benchmark import ON_TIMEOUT, busy_reason, conversion, relaxation, rules, wide_factor, widen
from check_state import TIMEOUTS, Recorder, changed_files, input_names, load_record, timeout_choices, tools_digest, write_record
from local_judge import FAR, STOP_SLACK, Evaluator, load_spec, stop_at
from solutions import KINDS, ROLES, UNLABELED_LIMIT, VERDICTS, SolutionError, load_solutions, score_text
from stress_test import find_counterexample

# 标程最慢的测试点应不超过时限的几分之一
TIME_RATIO = 3
# 机器正忙时，用时超过时限乘以“慢的倍数”再乘以它，才确定是真的超时。
BUSY_MARGIN = 1.25
# 机器正忙时最多等到时限的几倍。
BUSY_WAIT = 3
CHOICES = {"wide": "wide 放宽后重测", "accept": "accept 接受超时"}
PENDING_CODE = 3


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


class Verification:
    """一份解法的评测过程。report 是写入报告的字典，待复测时可以带着上次的 report 继续。

    report["cases"] 只含运行过的测试点。待复测的测试点列在 pending，因为得分已有定论而没有运行的列在 skipped。
    settled 为假表示结论还取决于待复测的测试点；retime 列出只需要重测用时的测试点。
    close 列出重测后仍然超时，或者测到只比时限慢一点的测试点。
    """

    def __init__(self, evaluator, solution, full, report=None, choice=None):
        self.evaluator, self.solution, self.full = evaluator, solution, full
        self.mode = solution.on_timeout(choice)
        self.names = sorted((name for name, _ in evaluator.pairs), key=natural_key)
        rule = [self.mode, wide_factor() if self.mode == "wide" else None]
        before = (report or {}).get("rule", rule)
        self.changed = before != rule
        # 以前放宽过，现在的时限不同：结果是按以前的时限得出的，全部重跑。
        self.report = self.blank() if report is None or self.changed and before[0] == "wide" else report
        self.report.update(rule=rule, chosen=choice)
        self.limit = round(self.report["timeMs"] * self.relax([]))
        if self.changed and self.report["cases"]:
            self.reconsider()

    def blank(self):
        evaluator, solution = self.evaluator, self.solution
        return {
            "source": solution.source, "role": solution.role, "expect": list(solution.expect),
            "declared": solution.declared, "kind": solution.kind, "keep": solution.keep, "score": None, "scoreMax": None,
            "maxMs": None, "convertedMs": None, "timeMs": evaluator.time_of(solution.source),
            "timeFactor": evaluator.factor_of(solution.source), "cases": {}, "pending": [], "skipped": [], "retime": [], "close": [],
            "timeouts": [], "choices": [], "relied": False, "retestSeconds": 0, "settled": True, "problems": [], "warnings": []}

    def reconsider(self):
        """换了处理方式，沿用已有的结果重新下结论；放宽时要重跑超时的测试点。"""
        report = self.report
        if self.mode == "wide" and report["timeouts"]:
            # 放宽后可能是任何结果，即使现在看来结论已定也要重跑。
            report["pending"], report["retime"] = list(report["timeouts"]), list(report["timeouts"])
        self.conclude()
        if report["skipped"] and self.mode != "accept":
            report["settled"] = False       # 接受超时的时候提前停止了，没有运行的测试点可能答错，会影响 harmless
        self.summarize(None)

    def relax(self, samples):
        """时限放宽几倍。"""
        relax, _ = relaxation(samples)
        return widen(relax) if self.mode == "wide" else relax

    def fail(self, text):
        self.report["problems"] = [text]

    def todo(self):
        """还要运行的测试点。"""
        report = self.report
        if report["score"] is None and report["problems"]:
            return []
        if not report["cases"]:
            return self.names
        waiting = set(report["retime"])
        if not report["settled"]:
            waiting |= set(report["pending"]) | set(report["skipped"])
        return [name for name in self.names if name in waiting]

    # ── 结论 ────────────────────────────────────────────────────────────

    def bounds(self, pending):
        """不确定的测试点全部取最差与最好的结果时，返回两组 (不符合预期的地方, 得分)。

        没有运行的测试点只考虑得分，不猜测它们会出现哪种错误。
        """
        cases, ends = self.report["cases"], []
        for best in (False, True):
            verdicts = {name: "TLE" if name in pending and not best else
                        "AC" if name in pending and case["verdict"] == "TLE" else case["verdict"] for name, case in cases.items()}
            seen = set(verdicts.values())
            if best:
                verdicts.update({name: "AC" for name in self.names if name not in cases})
            score, _ = self.evaluator.total(verdicts)
            ends.append((self.solution.problems(seen, score, self.mode == "accept" or self.harmless(verdicts)), score))
        return ends

    def harmless(self, verdicts):
        """预期会答错的错解超时了，但已经答错，超时的与没有运行的测试点都按答对计算时也符合预期，因此超时只提醒。"""
        solution = self.solution
        if solution.role != "wrong" or "TLE" in solution.expect or "WA" not in solution.expect:
            return False
        if "TLE" not in verdicts.values() or "WA" not in verdicts.values():
            return False
        score = self.best_score(verdicts)
        seen = set(verdicts.values()) - {"TLE"} | {"AC"}
        return not solution.problems(seen, score) and (solution.limit is None or score <= solution.limit)

    def best_score(self, verdicts):
        """超时的与没有运行的测试点都按答对计算时的得分。"""
        score, _ = self.evaluator.total({name: "AC" if verdicts.get(name, "TLE") == "TLE" else verdicts[name] for name in self.names})
        return score

    def known(self):
        """已经确定的结果，不含待复测的测试点。"""
        return {name: case["verdict"] for name, case in self.report["cases"].items() if name not in self.report["pending"]}

    def sparing(self, late):
        """late 中超时的测试点不重测，结论是否也一样：它们按答对与按答错计算都要符合预期。"""
        verdicts = self.known()
        if self.mode == "accept" or not self.harmless(verdicts):
            return False
        verdicts.update((name, "WA") for name in late)
        score, _ = self.evaluator.total(verdicts)
        return not self.solution.problems(set(verdicts.values()), score, self.harmless(verdicts))

    def decided(self, pending):
        """剩下的测试点与 pending 中的无论结果如何，这份错解都符合预期。"""
        (worst, _), (best, score) = self.bounds(pending)
        limit = self.solution.limit
        return not worst and not best and (limit is None or score <= limit)

    def conclude(self):
        report, pending = self.report, set(self.report["pending"])
        (worst, low), (best, high) = self.bounds(pending)
        limit = self.solution.limit
        sure = [text for item, text in worst.items() if item in best]
        # 错解是否得分过高也要有定论，没有标注类别时只影响提醒。
        report["settled"] = bool(sure) or not (worst or best or (limit is not None and low <= limit < high))
        report["problems"], report["score"], report["scoreMax"] = sure, low, high
        report["skipped"] = [name for name in self.names if name not in report["cases"]]

    # ── 运行 ────────────────────────────────────────────────────────────

    def run(self, program, before):
        """评测 todo() 中的测试点，before 是刚测到的本机速度；返回结束时测到的本机速度。"""
        solution, machine = self.solution, self.evaluator
        names = self.todo()
        relax = self.relax([before])
        # 一定允许超时、也没有写预期得分的暴力，超过多少都不影响结论。
        any_time = solution.role == "brute" and solution.kind is None and solution.score is None and "TLE" in solution.expect
        wait = stop_at(self.full)
        if not self.full and not any_time and before and busy_reason([before]):
            # 只有这时被强制结束还不能确定是超时：多等到即使机器这么慢也应当结束的时候，否则一直忙就一直要复测。
            wait = (max(wait[0], min(BUSY_WAIT, max(1, before.slowest / relax) * BUSY_MARGIN)), STOP_SLACK)
        # 预期中没有超时的，全部运行，才知道其他测试点上是否真的答错。
        may_stop = not self.full and ("TLE" in solution.expect or self.mode == "accept") and solution.role != "std" and (solution.role == "wrong" or solution.kind is not None)
        limit = self.limit = round(self.report["timeMs"] * relax)
        results, uncertain, timed_out = {}, set(self.report["pending"]), False
        for case in machine.run(program, names, relax, wait):
            results[case.name] = case
            self.record(case)
            uncertain.discard(case.name)
            if self.doubtful(case, [before]):
                uncertain.add(case.name)
            timed_out = timed_out or case.verdict == "TLE"
            if may_stop and timed_out and self.decided(uncertain):
                break
        after = machine.measure()
        self.settle(results, [sample for sample in (before, after) if sample])
        late = [name for name, case in results.items() if name not in self.report["pending"] and machine.retestable(case, limit)]
        close = {name for name in self.report["close"] if name not in results}
        close |= {name for name, case in results.items() if name not in self.report["pending"] and case.verdict == "TLE"
                  and case.elapsed_ms is not None and limit < case.elapsed_ms <= limit * FAR}
        relax = self.relax([before, after])
        retested, began = {}, time.monotonic()
        if late and self.sparing(late):
            for name in late:
                self.report["cases"][name]["spared"] = True
            late = []
        while late and self.improvable(late):
            case = machine.retest(program, results[late.pop(0)], relax)
            self.record(case)
            retested[case.name] = case
            if case.verdict == "TLE":
                break
        self.report["retestSeconds"] = round(time.monotonic() - began, 1)
        if retested:
            after, before = machine.measure(), after
            self.settle(retested, [sample for sample in (before, after) if sample])
        close -= set(retested)
        close |= {name for name, case in retested.items() if case.verdict == "TLE"}
        self.report["close"] = [name for name in self.names if name in close and name not in self.report["pending"]]
        self.summarize(busy_reason([sample for sample in (before, after) if sample]))
        return after

    def record(self, case):
        entry = self.report["cases"][case.name] = {
            "verdict": case.verdict, "ms": case.elapsed_ms and round(case.elapsed_ms, 1), "detail": case.detail}
        if case.retests:
            entry["retests"] = case.retests

    def improvable(self, late):
        """这些超时的测试点重测后，是否可能减少不符合预期的地方。"""
        if "TLE" not in self.solution.expect and self.mode != "accept":
            return True         # 本来就不该超时，重测后可能是任何结果，例如错解应有的答错
        (now, _), (then, _) = self.bounds(late)
        return bool(set(now) - set(then)) and set(then) <= set(now)

    def doubtful(self, case, samples):
        """按前后测到的本机速度，这个测试点有没有超时是否还不能确定。"""
        samples = [sample for sample in samples if sample]
        if not samples:
            return False
        relax = self.relax(samples)
        limit = self.report["timeMs"] * relax
        if busy_reason(samples) is None:
            return False
        if case.verdict == "TLE":
            slowest = max(sample.slowest for sample in samples)
            return case.at_least_ms <= max(limit, self.report["timeMs"] * slowest) * BUSY_MARGIN
        return case.elapsed_ms is not None and case.elapsed_ms > limit + 1

    def settle(self, results, samples):
        """记下新的结果，并得出结论。"""
        report = self.report
        factor, busy = conversion(samples), busy_reason(samples)
        pending = [name for name in report["pending"] if name not in results]
        for name, case in results.items():
            entry = report["cases"][name]
            entry["convertedMs"] = round(case.elapsed_ms * factor, 1) if factor and case.elapsed_ms is not None else None
            if self.doubtful(case, samples):
                pending.append(name)
        report["pending"] = [name for name in self.names if name in pending]
        self.conclude()
        slow = [name for name, entry in report["cases"].items() if (entry.get("convertedMs") or entry["ms"] or 0) > report["timeMs"] / TIME_RATIO]
        waiting = [name for name in slow if (busy if name in results else name in report["retime"])]
        report["retime"] = [name for name in self.names if name in waiting] if report["role"] == "std" else []
        self.summarize(busy)

    def summarize(self, busy):
        """填写最慢用时与提醒。"""
        report, solution = self.report, self.solution
        cases = report["cases"]
        timed = [name for name in self.names if name in cases and cases[name]["ms"] is not None]
        # 有测试点超时后被终止时，最慢用时没有测到。
        killed = any(case["verdict"] == "TLE" and case["ms"] is None for case in cases.values())
        report["maxMs"], report["convertedMs"] = None, None
        if timed and not killed:
            slowest = max(timed, key=lambda name: (cases[name]["convertedMs"] or 0, cases[name]["ms"]))
            report["maxMs"], report["maxCase"], report["convertedMs"] = cases[slowest]["ms"], slowest, cases[slowest]["convertedMs"]
        warnings = report["warnings"] = []
        if solution.role == "wrong" and solution.kind is None and report["score"] > UNLABELED_LIMIT:
            warnings.append("得分 %d，超过 %d。请在 spec.json 的 solutions 中用 kind 写明错在哪里：只错一处少见的细节写 detail，其余都应补数据卡掉" % (
                report["score"], UNLABELED_LIMIT))
        if solution.role == "brute" and solution.kind is None and report["score"] == 100:
            warnings.append("暴力得了满分，没有和正解拉开差距，建议扩大数据范围或收紧时限")
        late = [case for case in cases.values() if case["verdict"] == "TLE"]
        report["timeouts"] = [name for name in self.names if name in cases and cases[name]["verdict"] == "TLE"
                              and name not in report["pending"] and "TLE" not in solution.expect]
        report["choices"] = []
        harmless = self.mode != "accept" and self.harmless(self.known())
        if harmless:
            spared, most = [name for name in report["timeouts"] if cases[name].get("spared")], self.best_score(self.known())
            warnings.append("%d 个测试点超时，不影响结论：%s。这份错解已经答错，它们都按答对计算，得分也符合要求。%s%s如果在 OJ 上也超时，请检查是否意外死循环" % (
                len(report["timeouts"]), case_list(report["timeouts"]),
                "其中略超时限的没有重测：%s。" % case_list(spared) if spared else "",
                "它们现在按 0 分计，实际得分可能更高，最多 %d 分。" % most if most > report["score"] else ""))
        if report["timeouts"] and self.mode != "accept" and not harmless:
            report["choices"] = [mode for mode, usable in (("wide", self.mode != "wide"), ("accept", solution.role != "std")) if usable]
        if report["timeouts"] and self.mode == "accept":
            warnings.append("%d 个测试点超时，按选择的方式只提醒：%s。它们按 0 分计，实际得分可能更高" % (len(report["timeouts"]), case_list(report["timeouts"])))
        slower = [name for name in self.names if self.mode == "wide" and name in cases and cases[name]["verdict"] != "TLE" and (
            cases[name]["convertedMs"] > report["timeMs"] if cases[name].get("convertedMs") else (cases[name]["ms"] or 0) > report["timeMs"])]
        if slower:
            warnings.append("%d 个测试点超过了原来的时限，放宽后没有超时：%s" % (len(slower), case_list(slower)))
        report["relied"] = bool(slower or self.mode == "accept" and report["timeouts"])
        tight = self.tight()
        warnings += tight
        if not tight and solution.role == "wrong" and late and not busy and not report["pending"] and all(
                case["verdict"] == "AC" or case["verdict"] == "TLE" and case["ms"] is not None and case["ms"] <= self.limit * FAR for case in cases.values()):
            warnings.append("只比时限慢一点，最慢 %.0fms，换一台更快的评测机可能会通过" % max(case["ms"] for case in late))
        squeezed = [name for name in self.names if name in cases and cases[name].get("retests") and cases[name]["verdict"] == "AC"]
        if squeezed:
            warnings.append("%d 个测试点首次超时，重测后压线通过：%s。时限偏紧，在 OJ 上可能超时，建议放宽时限或减小数据" % (
                len(squeezed), "、".join("%s（第 %d 次）" % (name[:-3], cases[name]["retests"]) for name in squeezed)))
        converted = report["maxMs"] if report["convertedMs"] is None else report["convertedMs"]
        if report["role"] == "std" and not late and not squeezed and not report["retime"] and converted is not None and converted > report["timeMs"] / TIME_RATIO:
            text = "%.0fms" % report["maxMs"] + ("" if report["convertedMs"] is None else "，换算后约 %.0fms" % converted)
            advice = ("这是本机用时，没有换算；以 OJ 上的用时为准，在 OJ 上也超过时，建议放宽时限或减小数据"
                      if report["convertedMs"] is None else "建议放宽时限或减小数据")
            warnings.append("最慢的测试点用时 %s，超过时限 %dms 的三分之一。%s" % (text, report["timeMs"], advice))


    def tight(self):
        """重测仍超时，或只比时限慢一点的测试点值得提醒的地方。"""
        report, cases = self.report, self.report["cases"]
        tried = [name for name in report["close"] if cases[name].get("retests")]
        if tried:
            return ["%d 个测试点重测 %d 次仍然超时：%s" % (len(tried), cases[tried[0]]["retests"], case_list(tried))]
        limit = self.solution.limit
        # 不该超时的解法超时，不知道跑完后是不是答对，不能推断得分。
        if not report["close"] or limit is None or report["pending"] or "TLE" not in self.solution.expect:
            return []
        _, (_, score) = self.bounds(set(report["close"]))
        if score <= limit or report["score"] > limit:
            return []
        return ["%d 个测试点只比时限慢一点：%s。评测机快一点就会通过，得分会达到 %d，超过上限 %d" % (
            len(report["close"]), case_list(report["close"]), score, limit)]


def print_solution(report):
    if report["score"] is not None:
        slowest = "" if report["maxMs"] is None else "，最慢 %.0fms（%s）" % (report["maxMs"], report["maxCase"])
        if slowest and report["convertedMs"] is not None:
            slowest += "，换算后约 %.0fms" % report["convertedMs"]
        expect = "" if report["role"] == "std" and not report["declared"] else "，预期 %s" % "/".join(report["expect"])
        limit = "" if report["timeFactor"] == 1 else "，时限 %dms（C++ 的 %g 倍）" % (report["timeMs"], report["timeFactor"])
        print("  %s%s%s%s" % (score_text(report), slowest, limit, expect))
    for verdict in VERDICTS[1:]:
        names = [name for name, case in report["cases"].items() if case["verdict"] == verdict and name not in report["pending"]]
        if names:
            print("  %s %d 个：%s" % (verdict, len(names), case_list(sorted(names, key=natural_key))))
    retested = {name: case for name, case in report["cases"].items() if case.get("retests")}
    if retested:
        saved = sum(case["verdict"] != "TLE" for case in retested.values())
        print("  [retest] 重测 %d 个测试点，%d 个没有再超时，用时 %.1f 秒：%s" % (len(retested), saved, report["retestSeconds"], "，".join(
            "%s（%s）" % (name[:-3], "%d 次都超时" % case["retests"] if case["verdict"] == "TLE" else "第 %d 次 %s" % (case["retests"], case["verdict"]))
            for name, case in sorted(retested.items(), key=lambda one: natural_key(one[0])))))
    if report["skipped"]:
        print("  没有运行 %d 个，得分已有定论：%s" % (len(report["skipped"]), case_list(report["skipped"])))
    if report["pending"]:
        print("  机器正忙，不能确定是否超时 %d 个%s：%s" % (
            len(report["pending"]), "，不影响结论" if report["settled"] else "", case_list(report["pending"])))
    if report["retime"]:
        print("  机器正忙，需要重测用时 %d 个：%s" % (len(report["retime"]), case_list(report["retime"])))
    if report["keep"]:
        print("  [keep] 允许满分，理由：%s" % report["keep"])
    for text in report["warnings"]:
        print("  [warn] %s" % text)
    for text in report["problems"]:
        print("  [FAIL] %s" % text)
    if report["choices"] and report["settled"]:
        print("  [choose] 可能只是这台电脑较慢。%s：--on-timeout %s=<%s>" % (
            "，或 ".join(CHOICES[mode] for mode in report["choices"]), report["source"], "|".join(report["choices"])))
    if not report["settled"]:
        print("  [retest] 待复测")
    elif not report["problems"]:
        print("  [ok] 符合预期")


def saved_report(pdir, tools, finished=False):
    """上次验题留下待复测的测试点，之后题目与工具都没有改动时，返回当时的报告；否则返回 None。finished 表示没有留下时也返回。"""
    record = load_record(pdir, "verify")
    if record is None or not (finished or record.get("unfinished")) or record.get("tools") != tools:
        return None
    return None if changed_files(pdir, record["snapshot"], input_names(pdir, "verify")) else record["report"]


def choose(pdir, solutions, wanted):
    """按 --on-timeout 更新保存的选择，返回全部选择。写错时退出。"""
    choices, known = timeout_choices(pdir), {solution.source: solution for solution in solutions}
    record = load_record(pdir, "verify") or {}
    last = [one for one in (record.get("report") or {}).get("solutions") or [] if one["source"] in known]
    for text in wanted:
        source, _, mode = text.rpartition("=")
        if mode not in (*ON_TIMEOUT, "default"):
            sys.exit("[error] --on-timeout 的方式应为 %s 或 default" % "、".join(ON_TIMEOUT))
        if source and source not in known:
            sys.exit("[error] 没有这份解法: %s" % source)
        if source and "TLE" in known[source].expect:
            sys.exit("[error] %s 预期就会超时，不用选择" % source)
        if source and mode == "accept" and known[source].role == "std":
            sys.exit("[error] 标程不能接受超时")
        chosen = [source] if source else [one["source"] for one in last if (
            mode in one.get("choices", ()) or mode in ("strict", "default") and one.get("chosen"))]
        for name in chosen:
            choices.pop(name, None)
            if mode != "default":
                choices[name] = mode
        if not chosen:
            print("[note] 上次验题中没有可以这样处理的解法")
    if wanted:
        try:
            write_record(pdir, TIMEOUTS, choices)
        except OSError as error:
            sys.exit("[error] 没有保存选择: %s" % error)
    return choices


def find_overscored(pdir, spec, solutions, reports, args, known):
    """得分过高的错解，思路或细节有错的逐份与标程对拍。known 是上次的结论，这次没有重新评测的解法沿用。"""
    found, std = [], reports[0]
    for solution, report in zip(solutions, reports):
        if solution.limit is None or report["score"] is None or report["score"] <= solution.limit:
            continue
        if solution.source in known:
            found.append(known[solution.source])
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
    ap.add_argument("--rerun", action="store_true", help="全部重做，不沿用上次机器正忙时留下的结果")
    ap.add_argument("--full", action="store_true", help="得分已有定论时也运行剩下的测试点，并测出超时的实际用时")
    ap.add_argument("--on-timeout", action="append", default=[], metavar="[源码=]方式",
                    help="不该超时的解法超时后怎么办：strict、wide、accept 或 default，可以写多次；不写源码时用于上次有测试点意外超时的全部解法")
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

    choices = choose(pdir, solutions, args.on_timeout)
    recorder, tools = Recorder(pdir, "verify"), "%s %s" % (tools_digest(), rules())
    saved = None if args.rerun or args.full else saved_report(pdir, tools, bool(args.on_timeout))
    kept = {report["source"]: report for report in saved["solutions"]} if saved else {}
    with tempfile.TemporaryDirectory(prefix="aho-verify-", ignore_cleanup_errors=True) as folder:
        evaluator = Evaluator(pdir, folder, timing=True)
        runs = [Verification(evaluator, solution, args.full, kept.get(solution.source), choices.get(solution.source)) for solution in solutions]
        chosen = [run for run in runs if run.todo()]
        if saved:
            print("[retest] 题目没有改动，沿用上次的结果，只重跑 %d 份解法的 %d 个测试点；全部重做时加 --rerun" % (
                len(chosen), sum(len(run.todo()) for run in chosen)))
        # 编译可以同时进行；评测逐份进行，避免互相影响计时。
        compiled = evaluator.compile_all([run.solution.path(pdir) for run in chosen], args.jobs)
        programs = {}
        speed = evaluator.measure()

        def judge(run, label):
            nonlocal speed
            print("[step %d/%d] %s%s（%s）" % (runs.index(run) + 1, len(runs), label, run.solution.source, ROLES[run.solution.role]), flush=True)
            speed = run.run(programs[run], speed)
            print_solution(run.report)

        for run, (program, error) in zip(chosen, compiled):
            if program is None:
                print("[step %d/%d] %s（%s）" % (runs.index(run) + 1, len(runs), run.solution.source, ROLES[run.solution.role]), flush=True)
                print(error.strip())
                run.fail("编译失败")
                print_solution(run.report)
                continue
            programs[run] = program
            if not saved or run.changed or not (speed and speed.reason):
                judge(run, "复测 " if saved else "")
        if any(run.todo() for run in programs):
            speed = evaluator.measure()
        for run in programs:        # 刚才只忙了一会儿时，马上就能复测
            if run.todo() and not (speed and speed.reason):
                judge(run, "复测 ")
        early = evaluator.early_exit_problems()
    machine = evaluator.machine.report()
    reports = [run.report for run in runs]
    waiting = {run.solution.source: len(run.todo()) for run in runs if run.todo()}
    undecided = [report["source"] for report in reports if not report["settled"]]

    print()
    if waiting:
        warnings.append("%s待复测 %s。空闲后再次验题，只会重跑这些" % (
            "" if machine is None else "%s。" % machine["message"], "、".join("%s 的 %d 个测试点" % entry for entry in waiting.items())))
    elif machine:
        print("[speed] %s%s" % (machine["message"], "。结论不受影响" if machine["busy"] else ""))
    known = {entry["source"]: entry for entry in saved["overscored"]} if saved else {}
    for run in chosen:
        known.pop(run.solution.source, None)
    overscored = find_overscored(pdir, spec, solutions, reports, args, known)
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
    status = "failed" if failed or problems else "pending" if undecided else "ok"
    if undecided:
        text = "%d 份要等机器空闲后复测：%s" % (len(undecided), "、".join(undecided))
        message = "%s；%s" % (message, text) if status == "failed" else "%d 份解法中有 %s，其余符合预期" % (len(reports), text)
    elif waiting and status == "ok":
        message += "，标程用时要等机器空闲后重测"
    ok = status == "ok"
    result = {"ok": ok, "status": status, "unfinished": bool(waiting), "message": message, "timeMs": evaluator.time_ms, "compile": evaluator.compile_flags,
              "timeFactors": evaluator.factors, "warnings": warnings, "problems": problems,
              "machine": machine, "overscored": overscored, "interactor": interactor,
              "answer": {"ok": not errors, "message": conclusion} if conclusion else None,
              "cases": sorted((name for name, _ in evaluator.pairs), key=natural_key),
              "solutions": reports}
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False)
    recorder.save(ok, message, result, status=status, unfinished=bool(waiting), tools=tools)
    print("[result] %s" % message)
    if not ok:
        sys.exit(PENDING_CODE if status == "pending" else 1)


if __name__ == "__main__":
    main()
