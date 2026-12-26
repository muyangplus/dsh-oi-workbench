#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
presets.py —— 读取模板预设：新内容按哪一套默认值与模板来写。

    python generator/presets.py [--preset <id>] [--json]    显示正在使用的（或指定的）预设
    python generator/presets.py --topics [--json]           列出它收录的知识点与难度

只读取，不修改；切换、复制与修改在管理面板或用 algohone preset 完成。规则与 src/api/presets.ts 相同：

  - 内置预设在技能目录的 presets/<id>/，只读；
  - 用户的预设在数据目录：「我的预设」是 templates/，其余是 presets/<id>/。其中只有改过的项目，
    没有的项目沿用 preset.json 的 base 指向的内置预设；
  - 数据目录的 presets.json 记录正在使用哪一套，topics.json 记录改过或新增的知识点，
    topic-groups.json 记录改过或新增的大类。
"""
import argparse
import json
import os
import re
import sys

from legacy import home_dir
from spec_support import CompileOptions, factors_text
from statement_parts import PARTS

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILTIN = ("noi", "xcpc", "ioi")
# 与 src/api/contract.ts 的 SERIES 和 CONTEST_LANGUAGES 一致。
SERIES = {"noi": "NOI 系列", "xcpc": "ICPC / CCPC", "ioi": "IOI", "custom": "自定义"}
LANGUAGES = {"cpp": "C++", "c": "C", "java": "Java", "kotlin": "Kotlin", "python": "Python"}
MINE = "mine"
FILES = {"code": "solution.cpp", "editorial": "solution.md", "statement": "statement.md",
         "requirements": "requirements.md", "misleading": "misleading.md", "contest": "contest.md"}
LABELS = {"code": "代码模板", "editorial": "题解模板", "statement": "题面模板", "requirements": "出题要求", "misleading": "误导向提示词", "contest": "比赛说明"}
SCORING = {"points": "按测试点给分", "subtasks": "按子任务给分", "all": "全部通过才算通过，没有部分分"}
IO = {"file": "文件读写", "standard": "标准输入输出"}


def read_text(path):
    """文件内容；不存在或只有空白时为 None。"""
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        text = f.read().replace("\r\n", "\n")
    return text if text.strip() else None


def read_json(path, kind):
    try:
        with open(path, encoding="utf-8-sig") as f:
            value = json.load(f)
    except (OSError, ValueError):
        return kind()
    return value if isinstance(value, kind) else kind()


def folder_of(preset_id):
    if preset_id in BUILTIN:
        return os.path.join(SKILL, "presets", preset_id)
    return os.path.join(home_dir(), "templates") if preset_id == MINE else os.path.join(home_dir(), "presets", preset_id)


def exists(preset_id):
    return preset_id in BUILTIN or preset_id == MINE or (
        re.fullmatch(r"[a-z0-9][a-z0-9-]*", preset_id or "") is not None
        and os.path.isfile(os.path.join(folder_of(preset_id), "preset.json")))


def current_id():
    value = read_json(os.path.join(home_dir(), "presets.json"), dict).get("current")
    return value if isinstance(value, str) and exists(value) else MINE


class Preset:
    def __init__(self, preset_id=None):
        """preset_id 缺省为正在使用的预设；找不到时抛出 ValueError。"""
        self.id = preset_id or current_id()
        if not exists(self.id):
            raise ValueError("没有这个模板预设：%s" % self.id)
        own = read_json(os.path.join(folder_of(self.id), "preset.json"), dict)
        self.base = self.id if self.id in BUILTIN else own.get("base") if own.get("base") in BUILTIN else "noi"
        base = read_json(os.path.join(folder_of(self.base), "preset.json"), dict)
        self.series = "custom" if own.get("custom") is True and self.id not in BUILTIN else self.base
        self.base_excluded = [] if self.id in BUILTIN else (base.get("topics") or {}).get("excluded", [])
        self.name = own.get("name") or "我的预设"
        self.rules, self.cover, self.parts = ({**base[key], **(own[key] if isinstance(own.get(key), dict) else {})} for key in ("rules", "cover", "parts"))
        self.levels = own["levels"] if isinstance(own.get("levels"), list) else base["levels"]
        self.changes = own["topics"] if isinstance(own.get("topics"), dict) else {}

    def spec_fields(self):
        """新题写进 spec.json 的编译选项、各语言的时限倍数与题面包含的部分。"""
        options = CompileOptions(self.rules["cppStandard"], self.rules["optimize"])
        statement = {**({"hide": self.parts["hide"]} if self.parts["hide"] else {}),
                     **({"misleading": True} if self.parts["misleading"] else {})}
        return {"compile": {"cpp": options.flags}, "timeFactors": self.rules["timeFactors"], **({"statement": statement} if statement else {})}

    def languages_text(self):
        """选手可以使用的语言。"""
        return "、".join(LANGUAGES[name] for name in LANGUAGES if name in self.rules["languages"])

    def parts_text(self):
        """题面写哪些部分、不写哪些部分，各一行。"""
        shown = ["%s，%s" % PARTS[key] for key in PARTS if key not in self.parts["hide"]]
        hidden = [PARTS[key][0] for key in PARTS if key in self.parts["hide"]]
        return "；".join(shown) or "只有固定的部分", "、".join(hidden)

    def path(self, item):
        """一项模板所在的文件；没有设置时为 None，只有代码模板会没有。"""
        name = FILES[item]
        paths = [os.path.join(folder_of(self.id), name), os.path.join(folder_of(self.base), name)]
        if item != "code":
            paths.append(os.path.join(SKILL, "templates", name))
        return next((path for path in paths if read_text(path) is not None), None)

    def text(self, item):
        path = self.path(item)
        return read_text(path) if path else None

    def topics(self):
        """收录的知识点：[{name, aliases, difficulty, group}]。"""
        changed = self.changes.get("difficulty")
        changed = changed if isinstance(changed, dict) else {}
        excluded = self.changes.get("excluded")
        included = self.changes.get("included")
        included = included if isinstance(included, list) else []
        excluded = [*(name for name in self.base_excluded if name not in included), *(excluded if isinstance(excluded, list) else [])]
        return [{**{key: topic[key] for key in ("name", "aliases", "group")}, "difficulty": changed.get(topic["id"], topic["difficulty"])}
                for topic in all_topics() if topic["id"] not in excluded]

    def level_of(self, difficulty):
        return next((level["name"] for level in self.levels if level["min"] <= difficulty <= level["max"]), None)


# 收留大类被删除的知识点，与 src/api/presets.ts 中的一致。
FALLBACK_GROUP = "其他"


def fold(name):
    """比较知识点名称时忽略大小写与空白。"""
    return re.sub(r"\s+", "", name).lower()


def group_names():
    """知识点大类：{标识: 现在的名称}，已合并用户的改名、新增与删除。"""
    edits = {entry["id"]: entry for entry in read_json(os.path.join(home_dir(), "topic-groups.json"), list)
             if isinstance(entry, dict) and isinstance(entry.get("id"), str)}
    names = {group["name"]: group["name"] for group in read_json(os.path.join(SKILL, "knowledge-base", "topic-groups.json"), list)}
    for key, edit in edits.items():
        if edit.get("deleted") is True and key != FALLBACK_GROUP:
            names.pop(key, None)
        elif isinstance(edit.get("name"), str) and edit["name"].strip():
            names[key] = edit["name"]
    return names


def all_topics():
    """全部知识点，已合并用户的改名、别名与新增。名称成为其他知识点别名的，视为已并入。"""
    edits = {entry["id"]: entry for entry in read_json(os.path.join(home_dir(), "topics.json"), list)
             if isinstance(entry, dict) and isinstance(entry.get("id"), str)}
    names = group_names()

    def group_of(edit, standard):
        chosen = edit.get("group")
        chosen = chosen if isinstance(chosen, str) else None
        return names.get(chosen) or names.get(standard) or names.get(FALLBACK_GROUP, FALLBACK_GROUP)

    topics = []
    for builtin in read_json(os.path.join(SKILL, "knowledge-base", "topics.json"), list):
        edit = edits.pop(builtin["name"], {})
        topics.append({**builtin, **edit, "group": group_of(edit, builtin["group"]), "id": builtin["name"]})
    topics += [{"aliases": [], **entry, "group": group_of(entry, "自己添加")} for entry in edits.values() if "name" in entry and "difficulty" in entry]
    aliases = {fold(alias) for topic in topics for alias in topic["aliases"]}
    return [topic for topic in topics if fold(topic["name"]) not in aliases]


def main():
    parser = argparse.ArgumentParser(description="显示模板预设")
    parser.add_argument("--preset", default=None, help="预设 id，缺省为正在使用的预设")
    parser.add_argument("--topics", action="store_true", help="列出收录的知识点与难度")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    try:
        preset = Preset(args.preset)
    except ValueError as error:
        sys.exit("[error] %s" % error)
    if args.topics:
        topics = preset.topics()
        if args.json:
            print(json.dumps(topics, ensure_ascii=False))
            return
        for group in dict.fromkeys(topic["group"] for topic in topics):
            print("%s：%s" % (group, "、".join("%s %g" % (topic["name"], topic["difficulty"]) for topic in topics if topic["group"] == group)))
        return
    files = {item: preset.path(item) for item in FILES}
    if args.json:
        print(json.dumps({"id": preset.id, "name": preset.name, "base": preset.base, "series": preset.series, "rules": preset.rules,
                          "specFields": preset.spec_fields(),
                          "parts": preset.parts, "cover": preset.cover, "levels": preset.levels, "files": files}, ensure_ascii=False))
        return
    print("模板预设：%s（%s）" % (preset.name, preset.id))
    print("赛事系列：%s" % SERIES[preset.series])
    print("计分：%s" % SCORING[preset.rules["scoring"]])
    print("读写：%s" % IO[preset.rules["io"]])
    print("赛制：%s" % preset.rules["contest"])
    print("C++ 编译选项：-std=%s -%s" % (preset.rules["cppStandard"], preset.rules["optimize"]))
    print("其他语言的时限：%s" % factors_text(preset.rules["timeFactors"]))
    print("选手可用的语言：%s" % preset.languages_text())
    print("默认限制：时限 %d 毫秒，空间 %d MB" % (preset.rules["timeMs"], preset.rules["memoryMb"]))
    print("新题写进 spec.json：%s" % json.dumps(preset.spec_fields(), ensure_ascii=False)[1:-1])
    shown, hidden = preset.parts_text()
    print("题面要写的部分：%s" % shown)
    if hidden:
        print("题面不写的部分：%s" % hidden)
    print("误导向样例解释：%s" % ("开启，按「误导向提示词」写" if preset.parts["misleading"] else "关闭"))
    print("难度等级：%s" % "，".join("%s %g–%g" % (level["name"], level["min"], level["max"]) for level in preset.levels))
    for item, path in files.items():
        print("%s：%s" % (LABELS[item], path or "没有设置"))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
