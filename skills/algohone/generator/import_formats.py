#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
import_formats.py —— 读取 Hydro、HOJ 与 Polygon 题目包的规则（纯标准库）。

格式依据 Hydro 与 HOJ 的导入导出源码，以及 Polygon 的包结构。
工作台不能正确评测的题目直接报错；只影响部分功能的差异记为提示。
"""

import json
import os
import re
import xml.etree.ElementTree as ElementTree

from import_draft import (Case, Draft, Folder, Group, ImportFailure, add_judge_source, decode_text, drop_empty,
                          natural, safe_name, sample_sections, with_newline)
from languages import NAMES, SUFFIXES
from spec_support import resolve_time_factors
from tex_markdown import convert as tex_to_markdown
from yaml_lite import YamlError, load as load_yaml

SOURCE = re.compile(r"\.(cpp|cc|cxx|c\+\+)$", re.I)


def source_suffix(name):
    """解法在题目目录中使用的扩展名；工作台不能运行这种语言时返回 None。"""
    if SOURCE.search(name):
        return ".cpp"
    suffix = os.path.splitext(name)[1].lower()
    return suffix if suffix in SUFFIXES else None


def pick_language(available, wanted):
    """从 {语言: 内容} 中选一种：指定的语言，其次中文、英文、第一种。"""
    def rank(language):
        name = language.lower().replace("-", "_")
        if wanted and (name == wanted.lower().replace("-", "_") or name.split("_")[0] == wanted.lower()):
            return 0
        if name in ("zh", "zh_cn", "chinese"):
            return 1
        return 2 if name.startswith(("zh", "chinese")) else 3 if name in ("en", "english") else 4
    chosen = min(available, key=rank)
    if wanted and rank(chosen) != 0:
        raise ImportFailure("没有 %s 的题面，可选: %s" % (wanted, "、".join(available)))
    return chosen


def whole(value, name):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        try:
            value = float(str(value))
        except ValueError:
            raise ImportFailure("%s 不是数字: %s" % (name, value)) from None
    if value != value or abs(value) > 10 ** 12:
        raise ImportFailure("%s 超出范围: %s" % (name, value))
    return int(value) if value == int(value) else value


# ---------- 题面 ----------

HEADINGS = {
    "题目描述": "description|problem description|题面|描述|题目背景与描述|statement",
    "输入格式": "input|input format|输入|输入描述|输入说明",
    "输出格式": "output|output format|输出|输出描述|输出说明",
    "数据范围": "constraints|limits|数据规模|数据范围与约定|数据范围与提示|数据规模与约定|limits and constraints",
    "提示": "hint|hints|note|notes",
    "来源": "source",
    "样例": "samples|examples|sample|example",
}
HEADING_NAMES = {alias: title for title, aliases in HEADINGS.items() for alias in aliases.split("|")}


def normalize_statement(text, title):
    """统一小节标题并提取样例，返回 (Markdown, [(输入, 输出)])。代码块之外只改标题。"""
    lines, samples, fence, block = [], {}, None, None
    pending = None
    levels = [len(m.group(1)) for m in re.finditer(r"^(#{1,6})\s+(.+?)\s*#*\s*$", re.sub(r"(?ms)^```.*?^```", "", text), re.M)
              if m.group(2).strip().lower() in HEADING_NAMES or m.group(2).strip() in HEADINGS]
    shift = 2 - min(levels) if levels else 0
    for line in text.replace("\r\n", "\n").split("\n"):
        if fence:
            if line.strip().startswith(fence) and not line.strip().strip("`"):
                body = "\n".join(block[1])
                if block[0]:
                    samples.setdefault(int(block[0][1]), {})[block[0][0]] = body
                lines.append(fence)
                fence = None
            else:
                block[1].append(line)
                lines.append(line)
            continue
        opened = re.match(r"\s*(`{3,})\s*(.*)$", line)
        if opened and "`" not in opened.group(2):
            fence = opened.group(1)
            tagged = re.match(r"(input|output)(\d+)\b", opened.group(2))
            if tagged:
                kind = "输入" if tagged.group(1) == "input" else "输出"
                lines += ["## 样例%s %s" % (kind, tagged.group(2)), "", fence]
                block = ((tagged.group(1), tagged.group(2)), [])
            else:
                lines.append(line.strip() if pending else line)
                block = (pending, [])
            pending = None
            continue
        heading = re.match(r"(#{1,6})\s+(.+?)\s*#*\s*$", line)
        if heading:
            name = heading.group(2).strip()
            name = HEADING_NAMES.get(name.lower(), name)
            sample = re.match(r"(?:(?:样例|sample|示例)\s*(输入|输出|input|output)|(输入|输出|input|output)\s*(?:样例|sample|示例))\s*#?(\d*)$", name, re.I)
            level = max(1, min(6, len(heading.group(1)) + shift))
            pending = None
            if sample:
                kind = "input" if (sample.group(1) or sample.group(2)).lower() in ("输入", "input") else "output"
                pending = (kind, sample.group(3) or "1")
                name, level = "样例%s %s" % ("输入" if kind == "input" else "输出", pending[1]), 2
            lines.append("%s %s" % ("#" * level, name))
            continue
        if line.strip():
            pending = None
        lines.append(line)
    text = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    # 只有样例的标题下面已经没有内容。
    text = re.sub(r"(?m)^#{1,6} 样例\n+(?=## 样例输入)", "", text)
    if text and not re.match(r"#{1,2} ", text):
        text = "## 题目描述\n\n" + text
    if not re.match(r"# ", text):
        text = "# %s\n\n%s" % (title, text)
    pairs = [(with_newline(pair["input"]), with_newline(pair["output"]))
             for _, pair in sorted(samples.items()) if len(pair) == 2]
    return text, pairs


# ---------- Hydro ----------

TOKEN_CHECKERS = ("wcmp", "ncmp", "icmp", "hcmp")

BUILTIN_CHECKER = """// 等价于 testlib 自带的 %s：%s。
#include "testlib.h"
#include <cmath>

int main(int argc, char *argv[]) {
    registerTestlibCmd(argc, argv);
    int n = 0;
    while (!ans.seekEof() && !ouf.seekEof()) {
        ++n;
%s
    }
    if (!ans.seekEof()) quitf(_wa, "output is shorter than the answer");
    if (!ouf.seekEof()) quitf(_wa, "output is longer than the answer");
    quitf(_ok, "%%d tokens", n);
}
"""


def builtin_checker(name):
    """Hydro 允许只写 testlib 自带 checker 的名字，这里给出等价的源码。"""
    if name in TOKEN_CHECKERS:
        return BUILTIN_CHECKER % (name, "忽略空白，逐个比较", '        if (ans.readToken() != ouf.readToken()) quitf(_wa, "token %d differs", n);')
    digits = {"rcmp4": 4, "rcmp6": 6, "rcmp9": 9}.get(name)
    if digits:
        return BUILTIN_CHECKER % (name, "比较实数，绝对或相对误差不超过 1e-%d" % digits,
                                  '        double expected = ans.readDouble(), found = ouf.readDouble();\n'
                                  '        if (!doubleCompare(expected, found, 1e-%d)) quitf(_wa, "number %%d differs", n);' % digits)
    return None


def hydro_time(value):
    text = str(value).strip()
    match = re.match(r"([0-9]+(?:\.[0-9]*)?)([mu]?)(s?)$", text, re.I)
    if not match:
        raise ImportFailure("无法识别的时限: %s" % value)
    number, unit, second = match.groups()
    if not unit and not second and re.match(r"\d+$", number):
        return max(1, int(number))
    return max(1, int(float(number) * {"": 1000, "m": 1, "u": 0.001}[unit.lower()]))


def hydro_memory(value):
    text = str(value).strip()
    if re.match(r"\d+$", text):
        return max(1, int(text))
    match = re.match(r"([0-9]+(?:\.[0-9]*)?)([kmg])b?$", text, re.I)
    if not match:
        raise ImportFailure("无法识别的内存限制: %s" % value)
    return max(1, -int(-float(match.group(1)) * {"k": 1 / 1024, "m": 1, "g": 1024}[match.group(2).lower()] // 1))


def hydro_scores(total, slots):
    """Hydro 把剩余分值平均分给没有写分值的项，除不尽时后面的多 1 分。"""
    empty = [slot for slot in slots if not slot.score]
    rest = max(total - sum(slot.score or 0 for slot in slots), 0)
    if empty:
        base, extra = int(rest // len(empty)), int(rest % len(empty))
        for i, slot in enumerate(empty):
            slot.score = base + (1 if i >= len(empty) - extra else 0)


def hydro_auto_groups(names):
    """没有写测试点时，Hydro 按文件名配对；带下划线或连字符的前一个数字是子任务。"""
    groups, index = {}, set(names)
    outs = [e for ext in ("out", "ans") for e in (ext, ext.upper(), ext + ".txt", ext.upper() + ".TXT")]
    for name in names:
        number, tries, kind = 1, [], "sum"
        match = re.match(r"(([\w./-]*?)(?:(\d*)[-_])?(\d+))\.(?:in|IN|txt|TXT|in\.txt|IN\.TXT)$", name, re.A)
        if match:
            stem = match.group(1)
            tries = [f for e in outs for f in ("%s.%s" % (stem, e), ("%s.%s" % (stem, e)).replace("input", "output"))]
            if "input" in stem:
                tries.append(stem.replace("input", "output") + ".txt")
            if match.group(3):
                number, kind = int(match.group(3)), "min"
        else:
            match = re.match(r"(\D*)\.(in|IN)(\d+)$", name)
            if match:
                stem, ext, tail = match.groups()
                tries = [f for e in (("ou", "out") if ext == "in" else ("OU", "OUT"))
                         for f in ("%s.%s%s" % (stem, e, tail), ("%s.%s%s" % (stem, e, tail)).replace("input", "output"))]
            else:
                match = re.match(r"([0-9]+[-_].*)\.(?:in|IN)$", name)
                tries = ["%s.%s" % (match.group(1), e) for e in ("out", "ans", "OUT", "ANS")] if match else []
        output = next((f for f in tries if f != name and f in index), None)
        if output:
            groups.setdefault(number, Group([], type=kind)).cases.append(Case("testdata/" + name, "testdata/" + output))
    return [groups[number] for number in sorted(groups)]


def hydro_statement(draft, meta, language):
    """题面可能在清单、problem.md、problem_zh.md 或 problem.yaml 的 content 里。"""
    folder, texts, files = draft.folder, {}, {}
    manifest = meta.get("statements")
    if isinstance(manifest, list):
        for entry in manifest:
            entry = entry if isinstance(entry, dict) else {}
            key = str(entry.get("lang") or entry.get("name") or "")
            source = entry.get("source") and str(entry["source"])
            if source and source in folder and re.search(r"\.(md|markdown|txt|html)$", source, re.I):
                texts.setdefault(key, folder.text(source))
                files.setdefault(key, source)
            elif entry.get("file"):
                texts.setdefault(key, "@[PDF](file://%s)" % entry["file"])
    else:
        for base in ("", "statement/", "problem_statement/"):
            if texts:
                break
            for name in folder.names:
                match = re.match(re.escape(base) + r"problem(?:[_.]([A-Za-z_-]+))?\.(md|pdf)$", name)
                if match and match.group(2) == "md":
                    texts[match.group(1) or ""] = folder.text(name)
                    files[match.group(1) or ""] = name
                elif match:
                    draft.add("additional_file/" + name.split("/")[-1], name)
                    texts.setdefault(match.group(1) or "", "@[PDF](file://%s)" % name.split("/")[-1])
            if "" in texts and files.get("", "").endswith("problem.md"):
                texts = {"": texts[""]}
        content = meta.get("content")
        if not texts and content:
            if isinstance(content, str) and content.lstrip()[:1] in "{[":
                try:
                    content = json.loads(content)
                except ValueError:
                    pass
            texts = content if isinstance(content, dict) else {"": content}
    if not texts:
        return
    texts = {str(key): value for key, value in texts.items()}
    chosen = pick_language(texts, language if len(texts) > 1 or language in texts else None)
    text = texts[chosen]
    if len(texts) > 1:
        draft.note("题面有多种语言（%s），使用了 %s" % ("、".join(texts), chosen or "默认"))
    if chosen in files:
        draft.used.add(files[chosen])
    if isinstance(text, list):
        text = "\n\n".join(hydro_section(part) for part in text if isinstance(part, dict))
    draft.markdown, draft.samples = normalize_statement(str(text or ""), draft.title)
    if "@[PDF]" in draft.markdown:
        draft.note("题面是 PDF，保存在 additional_file/，需要改写成 problem.md")
    if re.search(r"\]\((?!file://)(?:\./|/|\w+/)[^)]*\)", draft.markdown):
        draft.note("题面里有指向原网站的相对链接，请核对并改写")


def hydro_section(part):
    if part.get("type") == "Sample":
        given, expected = (list(part.get("payload") or []) + ["", ""])[:2]
        number = part.get("sampleId") or 1
        return "```input%s\n%s\n```\n\n```output%s\n%s\n```" % (number, str(given).strip("\n"), number, str(expected).strip("\n"))
    title = part.get("sectionTitle")
    return "%s%s" % ("## %s\n\n" % title if title else "", part.get("text") or "")


def read_yaml(folder, name):
    try:
        value = load_yaml(folder.text(name))
    except YamlError as error:
        raise ImportFailure("%s 无法读取: %s" % (name, error)) from error
    if value is not None and not isinstance(value, dict):
        raise ImportFailure("%s 的内容不正确" % name)
    return value or {}


def read_hydro(folder, language=None):
    meta = read_yaml(folder, "problem.yaml")
    title = meta.get("title") or meta.get("name")
    if isinstance(title, dict):
        title = title[pick_language(title, language)]
    if not title:
        raise ImportFailure("problem.yaml 没有 title")
    draft = Draft(str(title).strip(), folder, pid=str(meta.get("pid") or ""))
    draft.used.add("problem.yaml")
    draft.tags = [str(tag) for tag in meta.get("tag") or []]
    if isinstance(meta.get("difficulty"), int) and meta["difficulty"] > 0:
        draft.extra["difficulty"] = meta["difficulty"]
    if meta.get("hidden") is True:
        draft.extra["hidden"] = True
    hydro_statement(draft, meta, language)

    config = {}
    name = next((n for n in ("testdata/config.yaml", "testdata/config.yml", "testdata/Config.yaml", "testdata/Config.yml",
                             "testdata/config.ini") if n in folder), None)
    if name:
        draft.used.add(name)
        config = hydro_ini(folder.text(name)) if name.endswith(".ini") else read_yaml(folder, name)
    if isinstance(meta.get("limits"), dict):
        limits = meta["limits"]
        config = {**config, **({"time": "%ss" % limits["time_limit"]} if limits.get("time_limit") else {}),
                  **({"memory": "%sm" % limits["memory"]} if limits.get("memory") else {})}
    hydro_config(draft, config)

    for name in folder.under("testdata"):
        # 编译评测程序需要的头文件与附带文件留在原处，其余没有用到的文件另外保存。
        if name not in draft.used and re.search(r"\.(h|hpp|cpp|cc|cxx|c|py|pas|java|sh)$", name, re.I) and not name.endswith("/testlib.h"):
            draft.add("data/" + safe_name(name.split("/")[-1]), name)
        elif name.endswith("/testlib.h"):
            draft.used.add(name)
    hydro_samples(draft)
    for name in folder.under("additional_file"):
        if name not in draft.used:
            draft.add("additional_file/" + safe_name(name.split("/")[-1]), name)
    sources = folder.under("std")
    main = next((n for n in sources if n == "std/std.cpp"), next((n for n in sources if SOURCE.search(n)), None))
    main = main or next((n for n in sources if source_suffix(n)), None)
    if main:
        draft.add("std/std" + source_suffix(main), main)
    for name in sources:
        if name != main and name.endswith(SUFFIXES):
            draft.add("std/" + safe_name(name.split("/")[-1]), name)
    solutions = folder.under("solution")
    main = next((n for n in solutions if n == "solution/solution.md"), next((n for n in solutions if n.endswith(".md")), None))
    if main:
        draft.add("solution/solution.md", main)
    return draft


def hydro_ini(text):
    lines = [line.strip() for line in text.strip().split("\n")]
    cases = []
    try:
        for line in lines[1:int(lines[0]) + 1]:
            given, expected, seconds, score = line.split("|")[:4]
            memory = (line.split("|") + [""])[4]
            cases.append({"cases": [{"input": given, "output": expected}], "score": int(score), "time": seconds + "s",
                          "memory": "%dm" % max(1, int(memory) // 1024) if re.match(r"\d+$", memory) else "256m"})
        if len(cases) != int(lines[0]):
            raise ValueError
    except ValueError:
        raise ImportFailure("testdata/config.ini 的内容不正确") from None
    return {"subtasks": cases}


def hydro_config(draft, config):
    folder = draft.folder
    kind = config.get("type") or "default"
    if kind in ("objective", "remote_judge", "communication"):
        label = {"objective": "客观题", "remote_judge": "远程评测题", "communication": "多进程通信题"}[kind]
        raise ImportFailure("这是 Hydro 的%s，工作台不支持" % label)
    if config.get("multi_pass"):
        raise ImportFailure("这道题使用多轮评测（multi_pass），工作台不支持")
    if kind == "submit_answer":
        draft.judge["type"] = "answer_only"
        draft.note("这是提交答案题，工作台只能把它打包到 SyncOJ")
    elif kind not in ("default", "interactive"):
        raise ImportFailure("不支持的题目类型: %s" % kind)

    entries = config.get("subtasks") or []
    if config.get("cases"):
        entries = [{"type": "sum", "cases": config["cases"]}]
    limits = {"time": [], "memory": []}
    parse = {"time": hydro_time, "memory": hydro_memory}
    base = {"time": hydro_time(config.get("time") or "1000ms"), "memory": hydro_memory(config.get("memory") or "256m")}

    def limit(*levels):
        for key in limits:
            value = next((level[key] for level in levels if level.get(key)), None)
            limits[key].append(base[key] if value is None else parse[key](value))

    if any(entry.get("cases") for entry in entries):
        ids = [entry.get("id") for entry in entries]
        if all(isinstance(i, int) for i in ids):
            entries = sorted(entries, key=lambda entry: entry["id"])
        position = {entry.get("id") or i: i for i, entry in enumerate(entries, 1)}
        for i, entry in enumerate(entries, 1):
            group = Group([], entry.get("score") and whole(entry["score"], "score"), entry.get("type") or "min")
            if group.type not in ("min", "max", "sum"):
                raise ImportFailure("不支持的子任务计分方式: %s" % group.type)
            for case in entry.get("cases") or []:
                if not case.get("input") or not case.get("output"):
                    raise ImportFailure("子任务 %d 有测试点没有写输入或输出文件" % i)
                limit(case, entry)
                group.cases.append(Case(*(hydro_file(folder, case[key]) for key in ("input", "output")),
                                        case.get("score") and whole(case["score"], "score")))
            if not group.cases:
                raise ImportFailure("子任务 %d 没有测试点" % i)
            for dependency in entry.get("if") or []:
                if position.get(dependency, i) >= i:
                    raise ImportFailure("子任务 %d 依赖的子任务 %s 不在它之前" % (i, dependency))
                group.depends.append(position[dependency])
            draft.groups.append(group)
    else:
        names = [n[len("testdata/"):] for n in folder.names if re.match(r"testdata/(?:(?:input|output)/)?[^/]+$", n)]
        draft.groups = hydro_auto_groups(names)
        if draft.groups:
            limit({})
            draft.note("题目包没有列出测试点，已按 Hydro 的规则根据文件名识别，共 %d 个" % sum(len(g.cases) for g in draft.groups))
    hydro_scores(100, draft.groups)
    for group in draft.groups:
        if group.type == "sum":
            hydro_scores(group.score, group.cases)
        elif any(case.score not in (None, group.score) for case in group.cases):
            draft.note("捆绑的子任务里给单个测试点写了分值，已忽略，按子任务的分值计分")
    for key, label, unit in (("time", "时限", "ms"), ("memory", "内存限制", "MB")):
        values = sorted(set(limits[key]) or {base[key]})
        if len(values) > 1:
            draft.note("各测试点的%s不同（%d 到 %d%s），工作台每题只有一个，已取最大值" % (label, values[0], values[-1], unit))
        setattr(draft, "time_ms" if key == "time" else "memory_mb", values[-1])
    hydro_rates(draft, config)
    if config.get("filename"):
        stem = str(config["filename"])
        draft.io = (stem + ".in", stem + ".out")
    hydro_judge(draft, config, kind)
    extra = [str(name) for name in config.get("user_extra_files") or []]
    if extra:
        draft.note("原题会把 %s 和选手程序一起编译或运行，可能是函数交互题。工作台没有自动转换，请按 judge.type=grader 手动配置" % "、".join(extra))


def hydro_rates(draft, config):
    """按语言放宽的时限。没有写明的语言，按 Hydro 自带的倍数。"""
    rates = config.get("time_limit_rate")
    if isinstance(rates, dict) and rates:
        factors, used = {}, set()
        for name, ids, usual in (("java", ("java",), 2), ("kotlin", ("kt", "kt.jvm"), 2), ("python", ("py.pypy3", "py.py3", "py", "py.py2"), 1)):
            factors[name] = next((rates[key] for key in ids if key in rates), usual)
            used.update(ids)
        try:
            resolve_time_factors({"timeFactors": factors})
            draft.extra["timeFactors"] = factors
        except ValueError as error:
            draft.note("原题的语言%s，没有导入" % error)
        others = [str(key) for key in rates if key not in used]
        if others:
            draft.note("原题还给这些语言单独设置了时限，工作台没有对应设置: %s" % "、".join(others))
    if config.get("memory_limit_rate"):
        draft.note("原题按语言放宽了内存，工作台没有对应设置")


def hydro_file(folder, name):
    name = str(name).strip()
    path = "testdata/" + name
    if path not in folder:
        # Hydro 查找数据文件时不区分大小写。
        path = next((n for n in folder.names if n.lower() == path.lower()), path)
    return path


def hydro_judge(draft, config, kind):
    folder = draft.folder

    def source_of(value):
        value = value.get("file") if isinstance(value, dict) else value
        return str(value) if value else None

    checker, style = source_of(config.get("checker")), config.get("checker_type") or "default"
    interactor, validator = source_of(config.get("interactor")), source_of(config.get("validator"))
    if kind == "interactive":
        if not interactor:
            raise ImportFailure("交互题没有写 interactor")
        path = hydro_file(folder, interactor)
        if path not in folder:
            raise ImportFailure("缺少交互程序: %s" % interactor)
        add_judge_source(draft, "interactor", path, interactor, folder.text(path))
        if checker and style not in ("default", "strict"):
            draft.note("交互题另外配置了 checker，工作台只使用交互程序的结论")
    elif style == "strict":
        draft.judge["compare"] = "strict"
        draft.note("原题逐字节比较输出，已写成 judge.compare=strict。这个设置只有 SyncOJ 支持，打包到其他 OJ 前要删掉它")
    elif style != "default":
        if not checker:
            raise ImportFailure("没有写 checker 的文件名")
        path = hydro_file(folder, checker)
        if "." not in checker:
            code = builtin_checker(checker)
            if code is None:
                draft.judge["spj"] = True
                draft.note("原题使用 testlib 自带的 %s，包里没有源码。请放进 data/ 并填到 spec.json 的 judge.checker，否则不能评测与打包" % checker)
            else:
                add_judge_source(draft, "checker", code.encode("utf-8"), checker + ".cpp", code)
                draft.note("原题使用 testlib 自带的 %s，已换成等价的 data/%s.cpp" % (checker, checker))
        elif path not in folder:
            raise ImportFailure("缺少 checker: %s" % checker)
        elif style == "testlib":
            add_judge_source(draft, "checker", path, checker, folder.text(path))
        else:
            draft.add("data/" + safe_name(checker), path)
            draft.judge["spj"] = True
            draft.note("checker %s 使用 %s 的调用约定。请用 testlib 改写后填到 spec.json 的 judge.checker，否则不能评测与打包" % (checker, style))
    if validator and hydro_file(folder, validator) in folder and SOURCE.search(validator):
        draft.add("validator.cpp", hydro_file(folder, validator))


def hydro_samples(draft):
    """包里有样例文件时以文件为准，它们可能比题面多。"""
    folder = draft.folder
    names = folder.under("data/sample") or [n for n in folder.under("additional_file")
                                            if re.match(r"additional_file/(?:sample[-_]?)?\d+\.(in|out|ans)$", n)]
    index, pairs = set(names), []
    for name in names:
        if name.endswith(".in"):
            output = next((name[:-3] + ext for ext in (".out", ".ans") if name[:-3] + ext in index), None)
            if output:
                pairs.append((name, output))
    pairs.sort(key=lambda pair: natural(pair[0]))
    if len(pairs) >= len(draft.samples):
        draft.samples = pairs or draft.samples
        # 只作为样例放在附件里的文件不必再留一份，题面引用的除外。
        draft.used |= {name for pair in pairs for name in pair if "file://" + name.split("/")[-1] not in draft.markdown}


# ---------- HOJ ----------

def read_hoj(archive, root):
    """root 是题目 JSON 去掉扩展名后的路径，同名目录是测试数据。"""
    package = Folder(archive, root + "/")
    try:
        data = json.loads(decode_text(archive.read(root + ".json"), root + ".json"))
    except ValueError as error:
        raise ImportFailure("题目 JSON 无法读取: %s" % error) from error
    problem = data.get("problem") if isinstance(data, dict) else None
    if not isinstance(problem, dict) or not problem.get("title"):
        raise ImportFailure("题目 JSON 没有题目信息")
    if problem.get("isRemote") is True:
        raise ImportFailure("这是 HOJ 的远程评测题，包里没有测试数据")
    draft = Draft(str(problem["title"]).strip(), package, pid=str(problem.get("problemId") or ""))
    draft.tags = [str(tag) for tag in data.get("tags") or []]
    draft.time_ms = int(whole(problem.get("timeLimit") or 1000, "timeLimit"))
    draft.memory_mb = int(whole(problem.get("memoryLimit") or 256, "memoryLimit"))
    draft.acm = str(problem.get("type")) == "0"
    if problem.get("stackLimit"):
        draft.extra["stackLimit"] = int(whole(problem["stackLimit"], "stackLimit"))
    if problem.get("difficulty"):
        draft.extra["difficulty"] = int(whole(problem["difficulty"], "difficulty"))
    if problem.get("source"):
        draft.extra["source"] = str(problem["source"])
    if data.get("languages"):
        draft.extra["languages"] = [str(name) for name in data["languages"]]
    if problem.get("isRemoveEndBlank") is False:
        draft.extra["isRemoveEndBlank"] = False
        draft.note("原题不忽略行末空格与文末换行。重新打包到 HOJ 时会保留这个设置，本地评测与其他 OJ 仍会忽略")
    if problem.get("isFileIO"):
        names = [str(problem.get(key) or "").strip() for key in ("ioReadFileName", "ioWriteFileName")]
        if not all(names):
            raise ImportFailure("题目要求读写文件，但没有写文件名")
        draft.io = tuple(names)

    examples = re.findall(r"<input>(.*?)</input>\s*<output>(.*?)</output>", str(problem.get("examples") or ""), re.S)
    draft.samples = [(with_newline(given), with_newline(expected)) for given, expected in examples]
    hint = str(problem.get("hint") or "").strip()
    ranged = re.search(r"数据范围|测试点|子任务|保证|\\le|≤|\\leq|约束", hint)
    if hint and not ranged:
        draft.extra["hint"] = hint
    draft.markdown = "# %s\n\n%s" % (draft.title, drop_empty([
        ("题目描述", str(problem.get("description") or "")), ("输入格式", str(problem.get("input") or "")),
        ("输出格式", str(problem.get("output") or "")), *sample_sections(examples), ("数据范围" if ranged else "提示", hint)]))

    hoj_cases(draft, data, problem)
    hoj_judge(draft, data, problem)
    draft.used.add("info")
    templates = [t for t in data.get("codeTemplates") or [] if isinstance(t, dict) and str(t.get("code") or "").strip()]
    if templates:
        draft.extra["codeTemplates"] = templates
    return draft


def hoj_cases(draft, data, problem):
    package = draft.folder
    listed = data.get("samples") or []
    if not listed and "info" in package:
        try:
            listed = [{**case, "input": case.get("inputName"), "output": case.get("outputName")}
                      for case in json.loads(package.text("info")).get("testCases") or []]
        except (ValueError, AttributeError):
            listed = []
    if not listed:
        names = package.names
        listed = [{"input": n, "output": n[:-3] + ext} for n in names for ext in (".out", ".ans")
                  if n.endswith(".in") and n[:-3] + ext in package]
        if listed:
            draft.note("题目包没有列出测试点，已按文件名识别，共 %d 个" % len(listed))
    mode = str(problem.get("judgeCaseMode") or "default")
    groups = {}
    for i, case in enumerate(listed):
        # HOJ 导出手动录入的测试点时，会写成服务器上的完整路径。
        given, expected = (re.split(r"[/\\]", str(case.get(key) or ""))[-1] for key in ("input", "output"))
        score = case.get("score")
        entry = Case(given, expected, whole(score, "score") if score not in (None, "") else None)
        # 捆绑计分时，没有组号的测试点在 HOJ 里是同一组。
        key = str(case.get("groupNum")) if mode.startswith("subtask") else i
        groups.setdefault(key, []).append(entry)
    if draft.acm:
        for cases in groups.values():
            for case in cases:
                case.score = None
        draft.groups = [Group([case for cases in groups.values() for case in cases])] if groups else []
        return
    if mode not in ("subtask_lowest", "subtask_average"):
        draft.groups = [Group([case for cases in groups.values() for case in cases])] if groups else []
        return
    for cases in groups.values():
        scores = [case.score or 0 for case in cases]
        if mode == "subtask_lowest":
            draft.groups.append(Group(cases, min(scores) or None, "min"))
            continue
        # HOJ 按组内平均分计分并四舍五入。
        draft.average = True
        draft.groups.append(Group(cases, int(sum(scores) / len(scores) + 0.5) or None))
        if len(set(scores)) > 1:
            draft.note("按平均分计分的子任务里各测试点分值不同，已改为平均分配该组的分值")


def hoj_judge(draft, data, problem):
    mode = str(data.get("judgeMode") or problem.get("judgeMode") or "default")
    if mode not in ("default", "spj", "interactive"):
        raise ImportFailure("不支持的评测模式: %s" % mode)
    if mode != "default":
        code = str(problem.get("spjCode") or "")
        if not code.strip():
            raise ImportFailure("特殊评测或交互题没有附带评测程序")
        role = "checker" if mode == "spj" else "interactor"
        language = str(problem.get("spjLanguage") or "C++")
        name = role + (".cpp" if language.startswith("C++") else "." + (safe_name(language.lower().split(" ")[0])))
        add_judge_source(draft, role, code.replace("\r\n", "\n").encode("utf-8"), name, code)
    for key in ("userExtraFile", "judgeExtraFile"):
        files = data.get(key) or problem.get(key)
        if isinstance(files, str):
            try:
                files = json.loads(files)
            except ValueError:
                files = None
        if not isinstance(files, dict) or not files:
            continue
        for name, text in files.items():
            if name != "testlib.h":
                draft.add("data/" + safe_name(name), str(text).encode("utf-8"))
        draft.extra[key] = {str(name): str(text) for name, text in files.items()}
        if key == "userExtraFile":
            draft.note("原题会把 %s 和选手程序一起编译，可能是函数交互题。工作台没有自动转换，请按 judge.type=grader 手动配置" % "、".join(files))


# ---------- Polygon ----------

EXPECT = {
    "main": (None, "AC"), "accepted": ("std", ["AC"]), "wrong-answer": ("wrong", ["WA"]),
    "presentation-error": ("wrong", ["WA"]), "time-limit-exceeded": ("wrong", ["TLE"]),
    "memory-limit-exceeded": ("wrong", ["MLE"]), "time-limit-exceeded-or-accepted": ("brute", ["AC", "TLE"]),
    "time-limit-exceeded-or-memory-limit-exceeded": ("wrong", ["TLE", "MLE"]),
    "rejected": ("wrong", ["WA", "TLE", "MLE", "RE"]), "failed": ("wrong", ["RE"]), "runtime-error": ("wrong", ["RE"]),
}


def read_xml(folder, name):
    raw = folder.read(name)
    if re.search(rb"<!(DOCTYPE|ENTITY)", raw, re.I):
        raise ImportFailure("%s 含有不支持的声明" % name)
    try:
        return ElementTree.fromstring(raw)
    except ElementTree.ParseError as error:
        raise ImportFailure("%s 无法读取: %s" % (name, error)) from error


def read_polygon(folder, language=None):
    root = read_xml(folder, "problem.xml")
    draft = Draft(root.get("short-name") or "problem", folder)
    draft.pid = root.get("short-name") or ""
    draft.unix_newlines = True
    draft.used |= {"problem.xml", "files/testlib.h", "files/olymp.sty", "files/problem.tex", "files/statements.ftl"}
    draft.used |= {n for n in folder.names if re.match(r"(?:doall|wipe|check-tests|run-.*|gen-.*)\.(sh|bat)$|scripts/|statements/|.*\.exe$", n)}
    draft.tags = [tag.get("value") for tag in root.findall("tags/tag") if tag.get("value")]
    names = {name.get("language") or "": name.get("value") for name in root.findall("names/name") if name.get("value")}
    chosen = polygon_statement(draft, root, names, language)
    if names:
        draft.title = names.get(chosen) or names[pick_language(names, None)]
    draft.markdown = "# %s\n\n%s" % (draft.title, draft.markdown) if draft.markdown else ""

    judging = root.find("judging")
    testsets = judging.findall("testset") if judging is not None else []
    if not testsets:
        raise ImportFailure("problem.xml 没有测试数据")
    testset = next((t for t in testsets if t.get("name") == "tests"), testsets[0])
    if len(testsets) > 1:
        others = "、".join(t.get("name") or "?" for t in testsets if t is not testset)
        draft.note("包里有多组测试数据，使用了 %s，没有使用 %s" % (testset.get("name"), others))
    if judging.get("input-file") or judging.get("output-file"):
        if not (judging.get("input-file") and judging.get("output-file")):
            raise ImportFailure("题目只有输入或只有输出使用文件，工作台不支持")
        draft.io = (judging.get("input-file"), judging.get("output-file"))
    draft.time_ms = max(1, int(whole(testset.findtext("time-limit") or 1000, "time-limit")))
    draft.memory_mb = max(1, int(whole(testset.findtext("memory-limit") or 256 << 20, "memory-limit")) >> 20)
    polygon_tests(draft, testset)
    polygon_assets(draft, root)
    return draft


def polygon_statement(draft, root, names, language):
    folder = draft.folder
    sections = {}
    for name in folder.names:
        match = re.match(r"statement-sections/([^/]+)/(name|legend|input|output|interaction|scoring|notes|tutorial)\.tex$", name)
        if match:
            sections.setdefault(match.group(1), {})[match.group(2)] = name
    if not sections:
        if language and names:
            return pick_language(names, language)
        return pick_language(names, None) if names else ""
    chosen = pick_language(sections, language)
    if len(sections) > 1:
        draft.note("题面有多种语言（%s），使用了 %s" % ("、".join(sections), chosen))
    draft.used |= {n for n in folder.names if re.match(r"statement-sections/%s/(?:[a-z]+\.tex|example\.\d+(\.a)?)$" % re.escape(chosen), n)}
    parts, unknown = {}, set()
    for key, name in sections[chosen].items():
        parts[key], strange = tex_to_markdown(folder.text(name))
        unknown.update(strange)
    # 题面样例可能由出题人单独填写，与测试数据里的不同。
    base = "statement-sections/%s/example." % chosen
    examples = [(folder.text(n), folder.text(n + ".a")) for n in folder.names
                if re.match(re.escape(base) + r"\d+$", n) and n + ".a" in folder]
    draft.samples = [(with_newline(given), with_newline(expected)) for given, expected in examples]
    draft.markdown = drop_empty([
        ("题目描述", parts.get("legend")), ("输入格式", parts.get("input")), ("输出格式", parts.get("output")),
        ("交互说明", parts.get("interaction")), *sample_sections(examples),
        ("样例解释", parts.get("notes")), ("计分方式", parts.get("scoring"))])
    if parts.get("tutorial"):
        draft.add("solution/solution.md", ("# 题解\n\n%s\n" % parts["tutorial"]).encode("utf-8"))
    for name in folder.under("statement-sections/" + chosen):
        if re.search(r"\.(png|jpe?g|gif|svg|webp|eps|pdf|mps)$", name, re.I):
            draft.add("additional_file/" + safe_name(name.split("/")[-1]), name)
            if re.search(r"\.(eps|pdf|mps)$", name, re.I):
                draft.note("题面图片 %s 不能在网页中显示，请转成 PNG 或 SVG" % name.split("/")[-1])
    draft.markdown = re.sub(r"!\[\]\(file://([^)./]+)\)", lambda m: "![](file://%s)" % next(
        (n.split("/")[-1] for n in folder.under("statement-sections/" + chosen) if n.split("/")[-1].startswith(m.group(1) + ".")),
        m.group(1)), draft.markdown)
    if unknown:
        draft.note("题面里有没有转换的 TeX 命令，请核对 problem.md: %s" % "、".join(sorted(unknown)))
    draft.note("题面由 TeX 自动转换，请预览一遍公式、列表与表格")
    return chosen


def polygon_tests(draft, testset):
    folder = draft.folder
    patterns = [testset.findtext(key) for key in ("input-path-pattern", "answer-path-pattern")]
    if not all(p and re.match(r"[^%]*%0?\d?d[^%]*$", p) for p in patterns):
        raise ImportFailure("problem.xml 的测试数据路径写法不支持")
    tests = testset.findall("tests/test")
    cases, commands = [], []
    for number, test in enumerate(tests, 1):
        points = test.get("points")
        cases.append(Case(patterns[0] % number, patterns[1] % number, whole(points, "points") if points else None))
        if test.get("cmd"):
            commands.append("%d: %s" % (number, test.get("cmd")))
    missing = [i for i, case in enumerate(cases, 1) if case.input not in folder or case.output not in folder]
    if missing:
        raise ImportFailure("包里缺少 %d 个测试点的输入或答案（例如第 %d 个）。标准包不含生成的数据，请在 Polygon 的 Packages 页构建 full 包，"
                            "再下载 Linux 或 Windows 版本" % (len(missing), missing[0]))
    if commands:
        draft.add("import/polygon-tests.txt", ("\n".join(["各测试点的生成命令:", *commands]) + "\n").encode("utf-8"))
        draft.note("生成器在 generator/，各测试点的生成命令在 import/polygon-tests.txt")
    if not draft.samples:
        draft.samples = [(case.input, case.output) for case, test in zip(cases, tests) if test.get("sample") == "true"]

    policies = {g.get("name"): g for g in testset.findall("groups/group")}
    if not any(case.score for case in cases):
        draft.acm = True
        draft.groups = [Group(cases)] if cases else []
        for case in cases:
            case.score = None
        if policies:
            draft.note("原题分了测试组但没有分值，已按全部通过才得分处理")
        return
    order, members = [], {}
    for case, test in zip(cases, tests):
        name = test.get("group") or ""
        if name not in members:
            members[name] = []
            order.append(name)
        members[name].append(case)
    needs = {name: [d.get("group") for d in policies[name].findall("dependencies/dependency")] if name in policies else [] for name in order}
    # 依赖的组要排在前面，其余保持原顺序。
    done = []
    while len(done) < len(order):
        ready = next((n for n in order if n not in done and all(d in done or d not in members for d in needs[n])), None)
        if ready is None:
            raise ImportFailure("测试组的依赖有循环")
        done.append(ready)
    if any(d not in members for name in order for d in needs[name]):
        draft.note("有测试组依赖了没有测试点的组，这些依赖已忽略")
    for name in done:
        group = Group(members[name], depends=[done.index(d) + 1 for d in needs[name] if d in members])
        policy = policies[name].get("points-policy") if name in policies else None
        if policy == "complete-group":
            group.type, group.score = "min", sum(case.score or 0 for case in group.cases)
        draft.groups.append(group)
    if any(not any(case.score for case in members[name]) for name in done):
        draft.note("有测试组是 0 分（通常是样例），已保留。Hydro 会把 0 分当作没有写分值，打包到 Hydro 前请核对总分")


def polygon_assets(draft, root):
    folder = draft.folder

    def path_of(node):
        source = node.find("source") if node is not None else None
        path = source.get("path") if source is not None else None
        return path if path and path in folder else None

    interactor, checker = root.find("assets/interactor"), root.find("assets/checker")
    path = path_of(interactor)
    if interactor is not None and not path:
        raise ImportFailure("缺少交互程序的源码")
    if path:
        add_judge_source(draft, "interactor", path, path.split("/")[-1], folder.text(path))
        if path_of(checker):
            draft.add("checker/" + safe_name(path_of(checker).split("/")[-1]), path_of(checker))
            draft.note("交互题在交互结束后还会运行 checker，工作台只使用交互程序的结论；checker 保存在 checker/")
    elif checker is not None:
        path = path_of(checker)
        if not path:
            raise ImportFailure("缺少 checker 的源码")
        add_judge_source(draft, "checker", path, path.split("/")[-1], folder.text(path))

    validators = [path_of(node) for node in root.findall("assets/validators/validator")]
    validators = [path for path in validators if path]
    if validators and SOURCE.search(validators[0]):
        draft.add("validator.cpp", validators[0])
    if len(validators) > 1:
        draft.note("原题有 %d 个校验程序，只使用了第一个" % len(validators))
    polygon_solutions(draft, root)
    for node in root.findall("files/executables/executable"):
        path = path_of(node)
        if path and path not in draft.used:
            draft.add("generator/" + safe_name(path.split("/")[-1]), path)
    for node in root.findall("files/resources/file"):
        path = node.get("path") or ""
        if path in folder and path not in draft.used and re.search(r"\.(h|hpp)$", path):
            # checker、校验程序与生成器都可能引用它。
            name = safe_name(path.split("/")[-1])
            for place in ("data/", "generator/", ""):
                draft.add(place + name, path)
    for node in root.findall("materials/material") + root.findall("assets/attachments/attachment"):
        path = node.get("path") or node.get("location") or ""
        if path in folder:
            draft.add("additional_file/" + safe_name(path.split("/")[-1]), path)


def polygon_solutions(draft, root):
    folder, modern = draft.folder, []
    for node in root.findall("assets/solutions/solution"):
        source, tag = node.find("source"), node.get("tag") or "rejected"
        path = source.get("path") if source is not None else None
        if not path or path not in folder:
            continue
        name = safe_name(path.split("/")[-1])
        stem, suffix = os.path.splitext(name)[0], source_suffix(name)
        if tag == "main" and suffix:
            draft.add("std/std" + suffix, path)
            standard = re.search(r"g\+\+(\d\d)", source.get("type") or "")
            if standard and int(standard.group(1)) in (17, 20, 23):
                modern.append(standard.group(1))
            continue
        if not suffix:
            draft.note("解法 %s 的语言不支持（可以用 %s），工作台不能运行，保存在 import/files/" % (name, NAMES))
            continue
        if tag == "do-not-run":
            continue
        role, expect = EXPECT.get(tag, EXPECT["rejected"])
        role = role or "std"
        target = "solutions/%s%s" % (stem, suffix)
        if not draft.add(target, path):
            continue
        draft.solutions.append({"source": target, "role": role, "expect": expect if isinstance(expect, list) else [expect]})
        if node.find("extra-tags") is not None and len(node.find("extra-tags")):
            draft.note("解法 %s 对部分测试组另有预期结果，工作台只保留了整体预期" % name)
    if modern:
        draft.extra["compile"] = {"cpp": "-O2 -std=c++%s -static" % modern[0]}
        draft.note("标程原来用 C++%s 编译，已写入 spec.json 的 compile.cpp" % modern[0])
