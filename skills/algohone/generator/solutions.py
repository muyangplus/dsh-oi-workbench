#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
solutions.py —— 一道题的解法清单：标程、暴力与错解各在哪里，预期得到什么结果。

不写配置时按文件名查找：
    std/*      标程，预期全部 AC；std/std.cpp 排在最前，其次是其他语言的 std/std.*
    brute*     暴力，可以 TLE 或 MLE，不能 WA 或 RE
    wrong*     错解，至少在一个测试点上 WA、TLE 或 MLE；RE 不算数
语言按扩展名区分，支持 C++、C、Java、Python 与 Kotlin，见 languages.py。

spec.json 的 solutions 补充或覆盖上面的结果，每项只有 source 必填：
    "solutions": [
        {"source": "wrong_int.cpp", "kind": "detail", "expect": "WA"},
        {"source": "wrong_scan.cpp", "kind": "slow", "expect": "TLE", "score": 68},
        {"source": "half.cpp", "role": "brute", "expect": ["AC", "TLE"], "score": [40, 60]}
    ]

    role    std | brute | wrong，缺省按文件名判断，都不符合时为 wrong
    expect  预期的结果，一个或多个。出现预期之外的结果算不符合；
            没有写 AC 时，还必须至少在一个测试点上得到其中一种结果
    score   预期得分，一个数或 [最低, 最高]，不写就不检查
    kind    错在哪里，决定最多能得多少分，见 KINDS 与 specs/data-design.md 的“得分标准”：
                detail  做法基本正确，只错一处少见的细节，可以得高分
                idea    思路错误，不超过 75 分
                slow    做法太慢，不超过 75 分
                close   答案正确，只比正解慢一档，不能满分，预期默认为 AC、TLE 或 MLE
            标程不能写。错解没有写而超过 75 分时，验题会提醒标注
    keep    只用于 close：卡掉它会误伤正解时，写明保留的理由。写了就允许满分，理由显示在验题结果中

用法（供其他脚本使用）:
    from solutions import find_solution, load_solutions, main_std
    load_solutions(pdir, spec)            全部解法，按标程、暴力、错解排序
    find_solution(pdir, spec, "brute")    第一份不会答错的暴力，没有时返回 None
    score_text(report)                    验题报告中一份解法的得分
    main_std(pdir)                        打包与题解使用的标程，std/std.* 中的一份，没有时返回 None
"""

import glob
import os

import benchmark
from languages import NAMES, SUFFIXES

ROLES = {"std": "标程", "brute": "暴力", "wrong": "错解"}
VERDICTS = ("AC", "WA", "TLE", "MLE", "RE")
DEFAULT_EXPECT = {"std": ("AC",), "brute": ("AC", "TLE", "MLE"), "wrong": ("WA", "TLE", "MLE")}
# 类别: (名称, 最高得分)。detail 能否满分由 expect 检查，因此不另设上限。
KINDS = {"detail": ("细节错误", None), "idea": ("思路错误", 75), "slow": ("做法太慢", 75), "close": ("慢一档", 99)}
# 没有写 kind 的错解超过这个分数时，需要标注类别。
UNLABELED_LIMIT = 75
STD_SOURCES = tuple("std/std" + suffix for suffix in SUFFIXES)


class SolutionError(ValueError):
    """spec.json 的 solutions 写错了。"""


class Solution:
    """一份解法。source 是相对题目目录的路径，用正斜杠；declared 表示预期结果写在 spec.json 里。"""

    def __init__(self, source, role, expect=None, score=None, kind=None, keep=None):
        self.source, self.role = source, role
        self.declared = expect is not None
        # 慢一档的解法答案正确，与暴力的预期相同；能否满分由类别的上限检查。
        self.expect = tuple(expect or DEFAULT_EXPECT["brute" if kind == "close" else role])
        self.score, self.kind, self.keep = score, kind, keep

    @property
    def limit(self):
        """不算得分过高的最高分；标程与没有写类别的暴力没有上限，返回 None。"""
        if self.role == "std" or (self.role == "brute" and self.kind is None):
            return None
        if self.keep:
            return self.score[1] if self.score else None
        top = UNLABELED_LIMIT if self.kind is None else KINDS[self.kind][1]
        limits = [99 if top is None else top] + ([self.score[1]] if self.score else [])
        return min(limits)

    def on_timeout(self, choice=None):
        """超时后怎么办：choice 是用户为这份解法做的选择，没有时按偏好设置。预期就会超时的解法总是 strict。

        strict  按平常的时限判断，超时就不符合预期
        wide    放宽时限，按真实的对错判断；仍然超时就不符合预期
        accept  按平常的时限判断，错解与暴力超时只提醒；标程仍不符合预期
        """
        if "TLE" in self.expect:
            return "strict"
        mode = choice if choice in benchmark.ON_TIMEOUT else benchmark.on_timeout()
        return "strict" if mode == "accept" and self.role == "std" else mode

    def path(self, pdir):
        return os.path.join(pdir, *self.source.split("/"))

    def problems(self, verdicts, score, accept=False):
        """对照实际结果，返回不符合预期的地方，{哪一项: 说明}；全部符合时为空。accept 表示超时也算符合预期。"""
        found, expect = {}, self.expect + (("TLE",) if accept else ())
        unexpected = [v for v in VERDICTS if v != "AC" and v not in expect and v in verdicts]
        if unexpected:
            found["verdict"] = "出现了预期之外的 %s" % "、".join(unexpected)
        if "AC" not in self.expect and not any(v in expect for v in verdicts):
            found["missing"] = "没有在任何测试点上得到 %s" % " 或 ".join(self.expect)
        lost = accept and "TLE" in verdicts and score < self.score[0] if self.score else False     # 少的分可能是超时丢的
        if self.score is not None and not lost and not self.score[0] <= score <= self.score[1]:
            low, high = self.score
            found["low" if score < low else "high"] = "得分 %d，预期 %s" % (score, low if low == high else "%d 到 %d" % (low, high))
        name, top = KINDS.get(self.kind, (None, None))
        if top is not None and score > top and not self.keep:
            found["kind"] = "得分 %d，%s的解法%s" % (score, name, "不能满分" if top == 99 else "不应超过 %d 分" % top)
        return found


def score_text(report):
    """验题报告中一份解法的得分。有测试点待复测时只知道至少多少分，有测试点没有运行时只知道不超过多少分。"""
    low, high = report["score"], report.get("scoreMax")
    if high is None or high == low:
        return "%d 分" % low
    pending = report.get("pending")
    return "至少 %d 分，%d 个测试点未确定" % (low, len(pending)) if pending else "不超过 %d 分" % high


def guess_role(source):
    name = os.path.basename(source)
    if source.startswith("std/"):
        return "std"
    return "brute" if name.startswith("brute") else "wrong"


def _parse(pdir, entry):
    if not isinstance(entry, dict) or not isinstance(entry.get("source"), str) or not entry["source"].strip():
        raise SolutionError("solutions 的每一项都要写 source")
    source = os.path.normpath(entry["source"].strip().replace("\\", "/")).replace(os.sep, "/")
    if os.path.isabs(source) or source.split("/")[0] == ".." or ":" in source:
        raise SolutionError("solutions: %s 不在题目目录内" % entry["source"])
    if not source.endswith(SUFFIXES):
        raise SolutionError("solutions: %s 的语言不支持，可以用 %s" % (source, NAMES))
    if not os.path.isfile(os.path.join(pdir, source)):
        raise SolutionError("solutions: %s 不存在" % source)
    role = entry.get("role") or guess_role(source)
    if role not in ROLES:
        raise SolutionError("solutions: %s 的 role 应为 %s" % (source, "、".join(ROLES)))
    expect = entry.get("expect")
    if expect is not None:
        expect = [expect] if isinstance(expect, str) else expect
        if not isinstance(expect, list) or not expect or any(v not in VERDICTS for v in expect):
            raise SolutionError("solutions: %s 的 expect 应为 %s 中的一个或多个" % (source, "、".join(VERDICTS)))
    score = entry.get("score")
    if score is not None:
        score = score if isinstance(score, list) else [score, score]
        if len(score) != 2 or any(isinstance(n, bool) or not isinstance(n, int) for n in score) or score[0] > score[1]:
            raise SolutionError("solutions: %s 的 score 应为整数或 [最低, 最高]" % source)
    kind = entry.get("kind")
    if kind is not None and (not isinstance(kind, str) or kind not in KINDS or role == "std"):
        raise SolutionError("solutions: %s 的 kind 应为 %s，标程不写" % (source, "、".join(KINDS)))
    keep = entry.get("keep")
    if keep is not None and (kind != "close" or not isinstance(keep, str) or not keep.strip()):
        raise SolutionError("solutions: %s 的 keep 应写明保留的理由，并且只能用于 kind 为 close 的解法" % source)
    return Solution(source, role, expect, score, kind, keep and " ".join(keep.split()))


def load_solutions(pdir, spec):
    """返回这道题的全部解法。配置有误时抛出 SolutionError。"""
    entries = spec.get("solutions") or []
    if not isinstance(entries, list):
        raise SolutionError("solutions 应为数组")
    found = {}
    for pattern in ("std/*", "brute*", "wrong*"):
        for path in glob.glob(os.path.join(glob.escape(pdir), *pattern.split("/"))):
            source = os.path.relpath(path, pdir).replace(os.sep, "/")
            # std_lemon.cpp 按 LemonLime 的约定改写，不能在本地单独编译。
            if source.endswith(SUFFIXES) and source != "std/std_lemon.cpp" and os.path.isfile(path):
                found[source] = Solution(source, guess_role(source))
    declared = set()
    for entry in entries:
        solution = _parse(pdir, entry)
        if solution.source in declared:
            raise SolutionError("solutions: %s 写了两次" % solution.source)
        declared.add(solution.source)
        found[solution.source] = solution
    order = list(ROLES)
    return sorted(found.values(), key=lambda s: (order.index(s.role), _std_rank(s.source), s.source))


def _std_rank(source):
    return STD_SOURCES.index(source) if source in STD_SOURCES else len(STD_SOURCES)


def main_std(pdir):
    """打包与题解使用的标程，相对题目目录；没有时返回 None。"""
    return next((source for source in STD_SOURCES if os.path.isfile(os.path.join(pdir, *source.split("/")))), None)


def find_solution(pdir, spec, role):
    """返回第一份指定角色的解法，没有时返回 None。写明会 WA 或 RE 的解法不能作为对照，跳过。"""
    return next((s for s in load_solutions(pdir, spec)
                 if s.role == role and not {"WA", "RE"} & set(s.expect)), None)
