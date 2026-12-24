#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
review_problem.py —— 题目审查：取得审查要求，保存与查看审查结果。

用法:
    python review_problem.py <题目目录>                              查看上次的审查结果
    python review_problem.py <题目目录> --plan [--items <项,项>]     输出审查要求、题目现状与报告格式
    python review_problem.py <题目目录> --plan --items blind [--out <目录>]   盲审：只导出题面，缺省放进新建的临时目录
    python review_problem.py <题目目录> --save <报告.json>           保存审查结果，写 - 时从标准输入读取
    以上都可以加 --json <文件>，把审查结果写入文件

审查是可选的，由 agent 或出题人按 specs/problem-review.md 进行，脚本本身不判断题目好坏，也不改动题目。
可选的项：statement 题面打磨、difficulty 难度评估、mistakes 可能的错解、idea 选题判断、scores 部分分、
limits 时限与数据范围、blind 盲审。不写 --items 时为前三项。

报告是一个 JSON 对象，只写这次审查的项：
    {
      "statement": {
        "summary": "一两句结论",
        "findings": [{"level": "must", "where": "数据范围", "issue": "没有写 m 的下界", "suggestion": "改为 $1\\\\le m\\\\le n$"}]
      },
      "difficulty": {"summary": "...", "difficulty": 4, "reasons": ["思维：...", "实现：..."], "expected": "多数人 60"},
      "mistakes": {"summary": "...", "mistakes": [{"layer": "思路", "idea": "每次取最大的两堆", "source": "wrong_max.cpp"}]}
    }
    summary     每一项必填
    findings    意见，可以省略。level 为 must（会造成误解或误判）或 should（改了更好），suggestion 可以省略
    difficulty  只用于难度评估，1 到 10 的整数；reasons 必填，expected 是预计得分，可以省略
    mistakes    只用于可能的错解；layer 为 思路、复杂度 或 实现，source 可以省略

盲审的报告由看不到标程与难度的审题者填写，格式写在导出目录的 README.md 中。其中的 id 对应最近一次导出，
没有导出过或 id 不符时不能保存；结果是否过期与导出时的题面比较。

结果保存在题目目录的 .aho/review.json，按项合并：没有审查的项保留上次的结果。之后改动过相关文件会标为过期。
每种错解是否被数据卡住，从最近一次验题的结果中读取，见 verify_solutions.py。

退出码: 0 成功，1 报告有误或无法读取题目。审查出问题不影响退出码。
"""

import argparse
import json
import os
import re
import sys
import uuid

from check_state import FORMAT, changed_files, load_record, match_files, now, read_spec, state_path, take_snapshot, write_record
from misleading import enabled, trap_state, verified_solutions
from presets import Preset, SKILL, fold
from solutions import SUFFIXES
from statement_pack import export_pack
from statement_parts import list_parts

RECORD = "review"
BLIND = "blind"        # 也是最近一次导出的记录名
SPEC_FILE = os.path.join(SKILL, "specs", "problem-review.md")

# 项 -> (名称, 说明, 缺省是否选中, 影响结论的文件, spec.json 中影响结论的字段)
ITEMS = {
    "statement": ("题面打磨", "歧义、漏写的约束、做法提示与语句", True, ("problem.md",), ("title", "io", "judge", "statement")),
    "difficulty": ("难度评估", "估计难度系数与预计得分，和现有设置对照", True, ("problem.md", "std/*"), ("difficulty", "tags")),
    "mistakes": ("可能的错解", "选手容易写出的错误做法，以及数据能否卡住", True, ("problem.md", "std/*"), ()),
    "idea": ("选题判断", "关键的一步、是否拼凑、适合放在什么位置", False, ("problem.md", "std/*"), ()),
    "scores": ("部分分", "每一档对应的做法与区分度", False, ("problem.md",), ("judge", "judgeCaseMode", "cases", "subtasks")),
    "limits": ("时限与数据范围", "时限能否分开正解与次优做法，溢出与空间", False, ("problem.md", "std/*"), ("time", "memory")),
    BLIND: ("盲审", "只把题面交给独立的审题者，交回后再与现有难度、标签和标程对照", False, ("problem.md",),
            ("time", "memory", "io", "fileIO", "judge", "statement")),
}
LEVELS = {"must": "需要修改", "should": "建议"}
# 错解的类型 -> 怎样才算被数据卡住，见 data-design.md
LAYERS = {"思路": ("WA",), "复杂度": ("TLE", "MLE"), "实现": ("WA",)}
STATUS = {"killed": "已被卡住", "alive": "仍能得满分", "weak": "没有按预期的方式出错", "unknown": "需要重新验题", "missing": "没有代码"}
MAX_TEXT = 2000
MAX_ENTRIES = 50


class ReviewError(ValueError):
    """报告或选项写错了。每一处问题各占一行。"""


# ── 读取与检查报告 ──────────────────────────────────────────────────────

def parse_items(text):
    names = [name.strip() for name in text.split(",") if name.strip()]
    unknown = [name for name in names if name not in ITEMS]
    if unknown or not names:
        raise ReviewError("没有这一项：%s，可选 %s" % ("、".join(unknown) or "（空）", "、".join(ITEMS)))
    return [key for key in ITEMS if key in names]


class Checker:
    """逐项检查报告，收集全部问题，一次报完。"""

    def __init__(self, pdir):
        self.pdir, self.errors = pdir, []

    def text(self, value, where, required=True):
        if value is None and not required:
            return ""
        if not isinstance(value, str) or (required and not value.strip()):
            self.errors.append("%s 应为%s文字" % (where, "非空的" if required else ""))
            return ""
        if len(value) > MAX_TEXT:
            self.errors.append("%s 超过 %d 字" % (where, MAX_TEXT))
        return value.strip()

    def entries(self, value, where):
        if value is None:
            return []
        if not isinstance(value, list) or len(value) > MAX_ENTRIES:
            self.errors.append("%s 应为数组，最多 %d 项" % (where, MAX_ENTRIES))
            return []
        return value

    def objects(self, value, where):
        """[(位置, 对象)]，不是对象的记为问题。"""
        found = []
        for number, entry in enumerate(self.entries(value, where), 1):
            place = "%s 第 %d 项" % (where, number)
            if isinstance(entry, dict):
                found.append((place, entry))
            else:
                self.errors.append("%s 应为对象" % place)
        return found

    def choice(self, value, options, where):
        if isinstance(value, str) and value in options:
            return value
        self.errors.append("%s 应为 %s" % (where, "、".join(options)))
        return next(iter(options))

    def source(self, value, where):
        """题目目录中的一份源码；没有写时为空。"""
        source = self.text(value, where, required=False).replace("\\", "/")
        if source == "":
            return ""
        source = os.path.normpath(source).replace(os.sep, "/")
        if os.path.isabs(source) or ":" in source or source.split("/")[0] == "..":
            self.errors.append("%s 不在题目目录内：%s" % (where, source))
        elif not source.endswith(SUFFIXES) or not os.path.isfile(os.path.join(self.pdir, source)):
            self.errors.append("%s 不存在或不是源码：%s。还没有写代码时留空" % (where, source))
        return source

    def item(self, key, value):
        if not isinstance(value, dict):
            self.errors.append("%s 应为对象" % key)
            return {}
        result = {
            "summary": self.text(value.get("summary"), key + ".summary"),
            "findings": [{
                "level": self.choice(entry.get("level"), LEVELS, where + "的 level"),
                "where": self.text(entry.get("where"), where + "的 where", required=False),
                "issue": self.text(entry.get("issue"), where + "的 issue"),
                "suggestion": self.text(entry.get("suggestion"), where + "的 suggestion", required=False),
            } for where, entry in self.objects(value.get("findings"), key + ".findings")],
        }
        known = {"summary", "findings"}
        if key == BLIND:
            known |= {"id", "solved", "solution", "complexity", "tags"}
            if not isinstance(value.get("solved"), bool):
                self.errors.append("blind.solved 应为 true 或 false")
            result["solved"] = value.get("solved")
            result["solution"] = self.text(value.get("solution"), "blind.solution")
            result["complexity"] = self.text(value.get("complexity"), "blind.complexity", required=False)
            result["tags"] = [self.text(entry, "blind.tags 的每一项") for entry in self.entries(value.get("tags"), "blind.tags")]
        if key in ("difficulty", BLIND):
            known |= {"difficulty", "reasons", "expected"}
            number = value.get("difficulty")
            if isinstance(number, bool) or not isinstance(number, int) or not 1 <= number <= 10:
                self.errors.append("%s.difficulty 应为 1 到 10 的整数" % key)
            result["difficulty"] = number
            result["reasons"] = [self.text(entry, key + ".reasons 的每一项") for entry in self.entries(value.get("reasons"), key + ".reasons")]
            if not result["reasons"]:
                self.errors.append("%s.reasons 至少写一条理由" % key)
            result["expected"] = self.text(value.get("expected"), key + ".expected", required=False)
        if key in ("mistakes", BLIND):
            known.add("mistakes")
            result["mistakes"] = [{
                "layer": self.choice(entry.get("layer"), LAYERS, where + "的 layer"),
                "idea": self.text(entry.get("idea"), where + "的 idea"),
                "source": self.source(entry.get("source"), where + "的 source"),
            } for where, entry in self.objects(value.get("mistakes"), key + ".mistakes")]
            if not result["mistakes"]:
                self.errors.append("%s.mistakes 至少写一种错解" % key)
        extra = sorted(set(value) - known)
        if extra:
            self.errors.append("%s 有不认识的字段：%s" % (key, "、".join(extra)))
        return result


def check_report(pdir, report):
    """返回整理后的各项；有问题时抛出 ReviewError。"""
    if not isinstance(report, dict) or not report:
        raise ReviewError("报告应为 JSON 对象，至少含有一项")
    unknown = [key for key in report if key not in ITEMS]
    if unknown:
        raise ReviewError("报告中没有这一项：%s，可选 %s" % ("、".join(unknown), "、".join(ITEMS)))
    checker = Checker(pdir)
    result = {key: checker.item(key, report[key]) for key in ITEMS if key in report}
    if checker.errors:
        raise ReviewError("\n".join(checker.errors))
    return result


# ── 保存与读取 ──────────────────────────────────────────────────────────

def _names(pdir, key):
    return match_files(pdir, *ITEMS[key][3])


def load_items(pdir):
    """已保存的各项；没有、损坏或格式不同时为空。"""
    try:
        with open(state_path(pdir, RECORD + ".json"), encoding="utf-8") as f:
            record = json.load(f)
        if record["format"] != FORMAT:
            return {}
        return {key: value for key, value in record["items"].items() if key in ITEMS
                and isinstance(value["finishedAt"], str) and isinstance(value["snapshot"]["files"], dict)
                and check_shape(key, value["result"])}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}


def check_shape(key, result):
    """保存时已经检查过内容，这里只防止手工改坏的记录让面板出错。"""
    parts = {"difficulty": ("reasons",), "mistakes": ("mistakes",), BLIND: ("reasons", "mistakes", "tags")}.get(key, ())
    return isinstance(result["summary"], str) and all(isinstance(result[name], list) for name in ("findings", *parts))


def exported_snapshot(pdir, report):
    """盲审的报告对应的那次导出时的快照。没有导出过或不是最近一次时报错。"""
    record = load_record(pdir, BLIND)
    if record is None:
        raise ReviewError("还没有导出过题面，盲审的报告不能直接保存。先用 --plan --items blind 导出，再交给独立的审题者")
    if report.get("id") != record.get("id"):
        raise ReviewError("blind.id 与最近一次导出不符，应为 README.md 中写明的 id。重新导出以后，之前的报告不能再保存")
    return record["snapshot"]


def save_report(pdir, report):
    result, finished = check_report(pdir, report), now()
    snapshots = {key: exported_snapshot(pdir, report[key]) if key == BLIND else take_snapshot(pdir, _names(pdir, key), ITEMS[key][4]) for key in result}
    items = load_items(pdir)
    for key, value in result.items():
        items[key] = {"finishedAt": finished, "snapshot": snapshots[key], "result": value}
    write_record(pdir, RECORD, {"format": FORMAT, "items": items})
    return list(result)


def mistake_status(mistake, results):
    """(状态, 出错的测试点)。状态见 STATUS。"""
    if not mistake["source"]:
        return "missing", []
    result = results.get(mistake["source"])
    if result is None or not result["cases"] or result.get("settled") is False:
        return "unknown", []
    failed = {name: case["verdict"] for name, case in result["cases"].items() if case["verdict"] != "AC"}
    if not failed:
        return "alive", []
    hits = [name for name, verdict in failed.items() if verdict in LAYERS[mistake["layer"]]]
    return ("killed", hits) if hits else ("weak", list(failed))


def level_name(value):
    return Preset().level_of(value) if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def compare_tags(tags, current):
    """审题者写的知识点与现有标签的差别：(只有现有标签中有的, 只有审题者写了的)。别名视为相同。"""
    names = {fold(name): topic["name"] for topic in Preset().topics() for name in (topic["name"], *topic["aliases"])}
    mine, theirs = ({fold(names.get(fold(tag), tag)): tag for tag in group} for group in (current, tags))
    return [tag for key, tag in mine.items() if key not in theirs], [tag for key, tag in theirs.items() if key not in mine]


def review_state(pdir):
    """全部审查项与上次的结果，供面板与 agent 显示。"""
    saved, spec, states = load_items(pdir), read_spec(pdir), []
    for key, (label, hint, default, _, _) in ITEMS.items():
        state = {"key": key, "label": label, "hint": hint, "default": default}
        entry = saved.get(key)
        if entry is not None:
            result = dict(entry["result"])
            if key in ("difficulty", BLIND):
                result.update(level=level_name(result["difficulty"]), current=spec.get("difficulty"), currentLevel=level_name(spec.get("difficulty")))
            if key == BLIND:
                current = [str(tag) for tag in spec["tags"]] if isinstance(spec.get("tags"), list) else []
                result.update(zip(("tagsMissed", "tagsAdded"), compare_tags(result["tags"], current)))
            if key == "mistakes":
                results = verified_solutions(pdir) or {}
                result["mistakes"] = [dict(mistake, **dict(zip(("status", "cases"), mistake_status(mistake, results)))) for mistake in result["mistakes"]]
            state.update(finishedAt=entry["finishedAt"], changed=changed_files(pdir, entry["snapshot"], _names(pdir, key)), result=result)
        states.append(state)
    return {"items": states}


# ── 输出 ────────────────────────────────────────────────────────────────

def sections():
    """审查规范中的各小节：{标题: 正文}。"""
    with open(SPEC_FILE, encoding="utf-8") as f:
        parts = re.split(r"^## (.+)$", f.read(), flags=re.M)
    return {title.strip(): body.strip() for title, body in zip(parts[1::2], parts[2::2])}


def shown_parts(pdir, spec):
    try:
        with open(os.path.join(pdir, "problem.md"), encoding="utf-8-sig") as f:
            return list_parts(f.read(), spec)
    except (OSError, UnicodeDecodeError):
        return []


def facts(pdir, items):
    """题目现状，只列与所选各项有关的内容。"""
    spec, preset, lines = read_spec(pdir), Preset(), []
    results = verified_solutions(pdir) or {}
    if "statement" in items:
        hidden = [part["label"] for part in shown_parts(pdir, spec) if part["present"] and not part["shown"]]
        if hidden:
            lines.append("题面不显示这些部分，选手看不到，不必审查：%s" % "、".join(hidden))
        if enabled(spec):
            lines.append("样例解释是有意误导的，引向 %s。引偏做法不算问题，仍要逐句核对是否属实、是否与题面矛盾、会不会让题意有歧义，"
                         "有就写成 must。%s" % (trap_state(pdir, spec)["source"] or "（没有写明）", trap_state(pdir, spec)["message"]))
    if "difficulty" in items:
        # 不列现有难度：先看到它，估计就会向它靠拢。保存以后再对照。
        lines.append("难度等级：%s" % "，".join("%s %g–%g" % (entry["name"], entry["min"], entry["max"]) for entry in preset.levels))
        known = {fold(name): topic for topic in preset.topics() for name in (topic["name"], *topic["aliases"])}
        tags = spec.get("tags") if isinstance(spec.get("tags"), list) else []
        shown = ["%s %s" % (tag, "%g" % known[fold(tag)]["difficulty"] if fold(tag) in known else "（不在知识点列表中）") for tag in map(str, tags)]
        lines.append("知识点与参考难度：%s" % ("、".join(shown) or "没有设置"))
    if "mistakes" in items or "limits" in items:
        if not results:
            lines.append("验题结果：没有或已过期，请先运行一键验题")
        for source, entry in results.items():
            if entry["role"] == "wrong" and "mistakes" not in items:
                continue
            failed = ["%s %s" % (name, case["verdict"]) for name, case in entry["cases"].items() if case["verdict"] != "AC"]
            time = "" if entry.get("maxMs") is None else "，最慢 %d ms" % round(entry["maxMs"])
            lines.append("验题结果 %s：%s%s" % (source, "没有通过 %s" % "、".join(failed[:8]) + (" 等 %d 个" % len(failed) if len(failed) > 8 else "") if failed else "全部通过", time))
    if "limits" in items:
        lines.append("时限 %s，内存 %s" % (spec.get("time", "没有设置"), spec.get("memory", "没有设置")))
    for item in ("statement", "requirements") if "statement" in items else ():
        lines.append("%s：%s" % ({"statement": "题面模板", "requirements": "出题要求"}[item], preset.path(item) or "没有设置"))
    return lines


def print_plan(pdir, items):
    body = sections()
    print("# 审查要求：%s\n" % os.path.basename(os.path.abspath(pdir)))
    print(body["流程"])
    for key in items:
        print("\n## %s（%s）\n\n%s" % (ITEMS[key][0], key, body[ITEMS[key][0]]))
    found = facts(pdir, items)
    if found:
        print("\n## 题目现状\n\n%s" % "\n".join("- " + line for line in found))
    print("\n## 报告格式\n\n%s" % __doc__[__doc__.index("报告是一个"):__doc__.index("结果保存在")].strip())


def blind_guide(token, limits):
    """写给审题者的说明。不出现题目目录的位置。"""
    preset = Preset()
    groups = {}
    for topic in preset.topics():
        groups.setdefault(topic["group"], []).append("%s %g" % (topic["name"], topic["difficulty"]))
    example = {BLIND: {
        "id": token, "solved": True, "summary": "一两句结论", "solution": "关键步骤，以及为什么正确", "complexity": "时间 O(n log n)，空间 O(n)",
        "tags": ["用到的知识点"], "difficulty": 5, "reasons": ["思维：...", "知识：...", "实现：...", "得分：..."], "expected": "多数人 60，前 10% 满分",
        "findings": [{"level": "must", "where": "数据范围", "issue": "没有写 m 的下界", "suggestion": "改为 1≤m≤n"}],
        "mistakes": [{"layer": "思路", "idea": "每次取最大的两堆，在 ... 时出错"}],
    }}
    return "\n\n".join([
        "# 审题说明", sections()["审题者须知"], "## 评测设置", "\n".join("- " + line for line in limits),
        "## 报告格式", "写成 `report.json`，`id` 原样保留：", "```json\n%s\n```" % json.dumps(example, ensure_ascii=False, indent=2),
        "- `solved`：是否想出能得满分的做法。没有想出时写 `false`，并在 `solution` 中写清想到哪一步。\n"
        "- `tags`：没有把握时可以是空数组。\n"
        "- `findings`：题面的问题，没有时写空数组。`level` 为 `must`（会造成误解或误判）或 `should`（改了更好），`suggestion` 可以省略。\n"
        "- `mistakes`：至少一种，`layer` 为 `思路`、`复杂度` 或 `实现`。",
        "## 难度尺度", "难度是 1 到 10 的整数：%s。" % "，".join("%s %g–%g" % (level["name"], level["min"], level["max"]) for level in preset.levels),
        "下面是通用的知识点与参考难度，只用来统一名称和尺度，与这道题无关：",
        "\n".join("- %s：%s" % (group, "、".join(names)) for group, names in groups.items()),
    ])


def export_blind(pdir, folder):
    """导出题面并记下这次导出，返回 export_pack 的结果。之前的导出从此作废。"""
    token = uuid.uuid4().hex[:12]
    snapshot = take_snapshot(pdir, _names(pdir, BLIND), ITEMS[BLIND][4])
    pack = export_pack(pdir, folder, lambda limits: blind_guide(token, limits))
    write_record(pdir, BLIND, {"format": FORMAT, "id": token, "folder": pack["folder"], "message": "已导出题面", "finishedAt": now(), "snapshot": snapshot})
    return pack


def reviewer_prompt(folder, several=False):
    """交给审题者的话。several 为 True 时，folder 中每个子目录是一道题。"""
    task = ("其中每个子目录是一道题，彼此无关。逐题从 README.md 开始，按其中的要求审题，把结果写到同一子目录的 report.json。"
            "各题的 README.md 只有评测设置与报告的 id 不同。做完一题就写好报告，再看下一题，每题都要认真想，不要赶进度。"
            if several else "从 README.md 开始，按其中的要求审题，把结果写到 %s。" % os.path.join(folder, "report.json"))
    return ("> 你是独立的审题者。只阅读 %s 目录中的文件。%s不要打开其他目录，不要联网搜索%s。"
            % (folder, task, "这些题" if several else "这道题"))


def print_blind(pdir, folder, rest):
    """导出题面，并说明怎样交给审题者。"""
    pack = export_blind(pdir, folder)
    folder = pack["folder"]
    print("# 盲审：%s\n\n%s" % (os.path.basename(os.path.abspath(pdir)), sections()["盲审"]))
    print("\n## 这次导出\n\n- 题面目录：%s" % folder)
    for note in pack["notes"]:
        print("- 注意：%s" % note)
    if rest:
        print("- 其余的项（%s）等盲审结果保存以后，再用 --items %s 取得要求" % ("、".join(ITEMS[key][0] for key in rest), ",".join(rest)))
    print("\n交给审题者的话，原样使用，不要补充对题目的看法：\n")
    print(reviewer_prompt(folder))


def print_state(state):
    done = [item for item in state["items"] if "result" in item]
    if not done:
        print("[note] 还没有审查过。审查是可选的，用 --plan 查看要求")
    for item in done:
        result = item["result"]
        print("%s：%s（%s）" % (item["label"], result["summary"], item["finishedAt"]))
        if item["changed"]:
            print("  [warn] 结果已过期，之后改动过 %s" % "、".join(item["changed"][:3]))
        if item["key"] == BLIND:
            print("  %s：%s" % ("想出的做法" if result["solved"] else "没有想出满分做法", result["solution"]))
            if result["complexity"]:
                print("  复杂度：%s" % result["complexity"])
            for label, tags in (("现有标签中有、审题者没有写", result["tagsMissed"]), ("审题者写了、现有标签中没有", result["tagsAdded"])):
                if tags:
                    print("  %s：%s" % (label, "、".join(tags)))
        if item["key"] in ("difficulty", BLIND):
            current = result["current"]
            print("  估计难度 %d，现有设置 %s" % (result["difficulty"], "没有" if current is None else current))
            for reason in result["reasons"] + (["预计得分：" + result["expected"]] if result["expected"] else []):
                print("  - %s" % reason)
        for mistake in result.get("mistakes", ()):
            if item["key"] == BLIND:
                print("  - [%s] %s" % (mistake["layer"], mistake["idea"]))
                continue
            print("  - [%s] %s：%s%s" % (mistake["layer"], mistake["idea"], STATUS[mistake["status"]], "，%s" % mistake["source"] if mistake["source"] else ""))
        for finding in result["findings"]:
            print("  - [%s] %s%s%s" % (LEVELS[finding["level"]], finding["where"] + "：" if finding["where"] else "", finding["issue"],
                                       "\n    改法：%s" % finding["suggestion"] if finding["suggestion"] else ""))


def main():
    ap = argparse.ArgumentParser(description="题目审查：取得审查要求，保存与查看结果")
    ap.add_argument("problem_dir")
    ap.add_argument("--plan", action="store_true", help="输出审查要求、题目现状与报告格式")
    ap.add_argument("--items", help="审查哪几项，用逗号分隔：%s" % "、".join(ITEMS))
    ap.add_argument("--out", metavar="目录", help="盲审时导出题面的目录，须为空，并在题目目录之外；缺省新建临时目录")
    ap.add_argument("--save", metavar="报告.json", help="检查并保存审查结果，- 表示标准输入")
    ap.add_argument("--json", metavar="文件", help="把审查结果写入 JSON 文件，供管理面板读取")
    args = ap.parse_args()
    for stream in (sys.stdin, sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    pdir = os.path.normpath(args.problem_dir)
    if not os.path.isfile(os.path.join(pdir, "spec.json")):
        sys.exit("[error] 不是题目目录（缺少 spec.json）: %s" % pdir)
    try:
        if args.items is not None and not args.plan:
            raise ReviewError("--items 只能与 --plan 一起使用")
        items = parse_items(args.items) if args.items is not None else [key for key in ITEMS if ITEMS[key][2]]
        if args.out is not None and not (args.plan and BLIND in items):
            raise ReviewError("--out 只能与 --plan --items blind 一起使用")
        if args.plan and BLIND in items:
            print_blind(pdir, args.out, [key for key in items if key != BLIND])
        elif args.plan:
            print_plan(pdir, items)
        elif args.save:
            if args.save == "-":
                report = json.load(sys.stdin)
            else:
                with open(args.save, encoding="utf-8-sig") as f:
                    report = json.load(f)
            saved = save_report(pdir, report)
            print("[result] 已保存 %s 的审查结果" % "、".join(ITEMS[key][0] for key in saved))
        state = review_state(pdir)
        if not args.plan:
            print_state(state)
        if args.json:
            with open(args.json, "w", encoding="utf-8") as f:
                json.dump(state, f, ensure_ascii=False)
    except ReviewError as error:
        sys.exit("\n".join("[error] %s" % line for line in str(error).split("\n")))
    except (OSError, ValueError) as error:
        sys.exit("[error] 无法完成：%s" % error)
    return 0


if __name__ == "__main__":
    sys.exit(main())
