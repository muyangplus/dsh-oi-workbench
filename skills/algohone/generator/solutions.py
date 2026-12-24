#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
solutions.py —— 一道题的解法清单：标程、暴力与错解各在哪里，预期得到什么结果。

不写配置时按文件名查找：
    std/*.cpp、std/*.py        标程，预期全部 AC；std/std.cpp 排在最前
    brute*.cpp、brute*.py      暴力，可以 TLE 或 MLE，不能 WA 或 RE
    wrong*.cpp、wrong*.py      错解，至少在一个测试点上 WA、TLE 或 MLE；RE 不算数

spec.json 的 solutions 补充或覆盖上面的结果，每项只有 source 必填：
    "solutions": [
        {"source": "wrong_int.cpp", "expect": "WA"},
        {"source": "wrong_scan.cpp", "expect": "TLE", "score": 68},
        {"source": "half.cpp", "role": "brute", "expect": ["AC", "TLE"], "score": [40, 60]}
    ]

    role    std | brute | wrong，缺省按文件名判断，都不符合时为 wrong
    expect  预期的结果，一个或多个。出现预期之外的结果算不符合；
            没有写 AC 时，还必须至少在一个测试点上得到其中一种结果
    score   预期得分，一个数或 [最低, 最高]，不写就不检查

用法（供其他脚本使用）:
    from solutions import find_solution, load_solutions
    load_solutions(pdir, spec)            全部解法，按标程、暴力、错解排序
    find_solution(pdir, spec, "brute")    第一份不会答错的暴力，没有时返回 None
"""

import glob
import os

ROLES = {"std": "标程", "brute": "暴力", "wrong": "错解"}
VERDICTS = ("AC", "WA", "TLE", "MLE", "RE")
DEFAULT_EXPECT = {"std": ("AC",), "brute": ("AC", "TLE", "MLE"), "wrong": ("WA", "TLE", "MLE")}
SUFFIXES = (".cpp", ".py")


class SolutionError(ValueError):
    """spec.json 的 solutions 写错了。"""


class Solution:
    """一份解法。source 是相对题目目录的路径，用正斜杠；declared 表示预期结果写在 spec.json 里。"""

    def __init__(self, source, role, expect=None, score=None):
        self.source, self.role = source, role
        self.declared = expect is not None
        self.expect = tuple(expect or DEFAULT_EXPECT[role])
        self.score = score

    def path(self, pdir):
        return os.path.join(pdir, *self.source.split("/"))

    def problems(self, verdicts, score):
        """对照实际结果，返回不符合预期的地方；全部符合时为空列表。"""
        found = []
        unexpected = [v for v in VERDICTS if v != "AC" and v not in self.expect and v in verdicts]
        if unexpected:
            found.append("出现了预期之外的 %s" % "、".join(unexpected))
        if "AC" not in self.expect and not any(v in self.expect for v in verdicts):
            found.append("没有在任何测试点上得到 %s" % " 或 ".join(self.expect))
        if self.score is not None and not self.score[0] <= score <= self.score[1]:
            low, high = self.score
            found.append("得分 %d，预期 %s" % (score, low if low == high else "%d 到 %d" % (low, high)))
        return found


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
        raise SolutionError("solutions: %s 不是 C++ 或 Python 源码" % source)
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
    return Solution(source, role, expect, score)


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
    return sorted(found.values(), key=lambda s: (order.index(s.role), s.source != "std/std.cpp", s.source))


def find_solution(pdir, spec, role):
    """返回第一份指定角色的解法，没有时返回 None。写明会 WA 或 RE 的解法不能作为对照，跳过。"""
    return next((s for s in load_solutions(pdir, spec)
                 if s.role == role and not {"WA", "RE"} & set(s.expect)), None)
