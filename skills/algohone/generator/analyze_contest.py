#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
analyze_contest.py —— 赛后分析：统计每题平均分、得分分布、区分度与各测试点通过率。

用法:
    python generator/analyze_contest.py 成绩.csv
    python generator/analyze_contest.py 成绩.xlsx --problems apple pear plum
    python generator/analyze_contest.py results.json --problems apple pear plum --json report.json

成绩来源:
    .csv / .xlsx  每行一名选手，每题一列得分。Hydro、HOJ、SyncOJ 导出的 OI 成绩表可以直接使用。
                  逐点结果写在「题目#测试点」列中，例如 A#1，通过写 1 或 AC，没有通过写 0。
    .json         hydro-bridge/fetch_results.py 或 hoj-bridge/fetch_results.py 取回的成绩，含逐点结果。

--problems 按比赛顺序给出题目目录，用来取得满分、测试点名称与子任务划分，可以不写。
报告只有统计数字，不包含选手的姓名与账号。

--scores 另外写出每个人每道题的得分率，供面板的「多场分析」使用，其中含有用户名。
从 OJ 取回成绩时要给 fetch_results.py 加 --names，成绩表格用 --account 指定用户名所在的列，可以不写。
"""

import argparse
import csv
import io
import json
import math
import os
import re
import sys
import zipfile
from xml.etree import ElementTree

import spec_support

UNKNOWN = "unknown"          # 交了但没有成绩，例如还没有评测；这一格不参加统计
BUCKETS = 12                 # 得分分布：0 分、十个 10% 的区间、满分
MIN_CONTESTANTS = 10         # 人数更少时不下结论
HARD, EASY = 0.2, 0.85       # 平均得分率低于 / 高于时提示偏难 / 偏易
RARE = 0.05                  # 子任务或测试点的通过率低于它时提示过难
WEAK = 0.2                   # 区分度低于它时提示
MAX_XLSX_BYTES = 64 * 1024 * 1024

# 依次尝试，用来认出每一行是谁；同一个 OJ 上姓名可能重复，所以先找用户名
ACCOUNT_COLUMNS = ("用户名", "username", "user", "账号", "用户", "选手编号", "学号", "studentid", "编号", "选手", "姓名", "name", "名称")
REAL_NAME_COLUMNS = ("姓名", "realname", "name", "名称", "昵称", "nickname")
# 成绩表中不是题目的列，比较时忽略大小写与空白
NAME_COLUMNS = {"user", "username", "name", "用户", "用户名", "选手", "选手编号", "姓名", "名称", "编号", "学号", "账号"}
OTHER_COLUMNS = NAME_COLUMNS | {
    "#", "rank", "排名", "名次", "组内名次", "showname", "realname", "nickname", "昵称", "email", "电子邮件", "邮箱",
    "school", "学校", "studentid", "id", "group", "分组", "组别", "班级", "座位", "备注",
    "total", "totalscore", "score", "总分", "总分数", "有分题数", "待评测", "未解析", "未交", "",
}
ABSENT_CELLS = {"", "-", "--", "未交", "未提交", "缺考"}
UNKNOWN_CELLS = {"待评测", "未解析"}
PASS_CELLS = {"1", "1.0", "ac", "accepted", "通过", "true"}
FAIL_CELLS = {"0", "0.0", "wa", "tle", "mle", "re", "ole", "ce", "未通过", "false"} | ABSENT_CELLS


class AnalysisError(RuntimeError):
    """成绩无法分析；消息直接显示给用户。"""


# ---------- 读取成绩表 ----------

def read_csv(data):
    for encoding in ("utf-8-sig", "gb18030"):
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise AnalysisError("无法识别文件编码，请另存为 UTF-8 编码的 CSV")
    first = text.split("\n", 1)[0]
    delimiter = max(",\t;", key=first.count)
    return [[cell.strip() for cell in row] for row in csv.reader(io.StringIO(text, newline=""), delimiter=delimiter)]


def column_index(reference):
    """B12 -> 1。"""
    index = 0
    for letter in re.match(r"[A-Z]+", reference).group():
        index = index * 26 + ord(letter) - 64
    return index - 1


def read_xlsx(data):
    """读取第一个工作表的文字与数值，不计算公式。"""
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
        if sum(entry.file_size for entry in archive.infolist()) > MAX_XLSX_BYTES:
            raise AnalysisError("表格太大，请只保留成绩后另存")
        parse = lambda name: ElementTree.fromstring(archive.read(name))
        text = lambda node: "".join(part.text or "" for part in node.iterfind(".//{*}t"))
        names = archive.namelist()
        shared = [text(item) for item in parse("xl/sharedStrings.xml").iterfind("{*}si")] if "xl/sharedStrings.xml" in names else []
        relation = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
        wanted = parse("xl/workbook.xml").find("{*}sheets/{*}sheet").get(relation)
        target = next(item.get("Target") for item in parse("xl/_rels/workbook.xml.rels") if item.get("Id") == wanted)
        sheet = parse(target.lstrip("/") if target.startswith("/") else "xl/" + target)
        rows = []
        for row in sheet.iterfind("{*}sheetData/{*}row"):
            cells = []
            for cell in row.iterfind("{*}c"):
                index = column_index(cell.get("r")) if cell.get("r") else len(cells)
                kind, value = cell.get("t"), cell.findtext("{*}v") or ""
                if kind == "s":
                    value = shared[int(value)]
                elif kind == "inlineStr":
                    value = text(cell)
                cells += [""] * (index + 1 - len(cells))
                cells[index] = value.strip()
            rows.append(cells)
    except (zipfile.BadZipFile, KeyError, IndexError, ValueError, AttributeError, StopIteration, ElementTree.ParseError) as error:
        raise AnalysisError("无法读取这个 xlsx 文件，请用 Excel 或 WPS 另存为 CSV 再试") from error
    # 行尾的空单元格不会写进文件，这里补齐
    width = max(map(len, rows), default=0)
    return [row + [""] * (width - len(row)) for row in rows]


def plain(header):
    return re.sub(r"\s", "", header).lower()


def parse_score(text, where):
    if text in ABSENT_CELLS:
        return None
    if text in UNKNOWN_CELLS:
        return UNKNOWN
    try:
        value = float(text)
    except ValueError:
        value = math.nan
    if not math.isfinite(value) or value < 0:
        raise AnalysisError("%s 的内容「%s」不是得分" % (where, text[:20]))
    return value


def find_column(header, wanted):
    """第一个能对上的列，没有时返回 None。"""
    names = [plain(name) for name in header]
    return next((names.index(name) for name in wanted if name in names), None)


def from_table(rows, columns=None, account=None):
    """把成绩表整理成与 fetch_results.py 相同的结构。"""
    rows = [(number, row) for number, row in enumerate(rows, 1) if any(row)]
    if len(rows) < 2:
        raise AnalysisError("成绩表没有内容，第一行应为列名，之后每行一名选手")
    header = rows[0][1]
    for number, row in rows[1:]:
        if len(row) != len(header):
            raise AnalysisError("第 %d 行有 %d 列，列名有 %d 列。列名或内容中有逗号时要加引号" % (number, len(row), len(header)))
    if any(plain(name) in ("ac", "solved", "totalpenaltytime") or "penalty" in plain(name) or "罚时" in name for name in header):
        raise AnalysisError("这是 ACM 赛制的榜单，没有每题得分，请改用 OJ 连接读取成绩")

    if account:
        if header.count(account) != 1:
            raise AnalysisError("成绩表中没有「%s」这一列，或者有重复" % account)
        who = header.index(account)
    else:
        who = find_column(header, ACCOUNT_COLUMNS)
    real_name = find_column(header, REAL_NAME_COLUMNS)

    if columns:
        missing = [name for name in columns if name not in header]
        if missing:
            raise AnalysisError("成绩表没有这些列：%s" % "、".join(missing))
        labels = list(columns)
    else:
        # Hydro 导出的题目列都写作「#序号 标题」
        numbered = [name for name in header if re.match(r"#\d+ ", name)]
        labels = numbered or [name for name in header if plain(name) not in OTHER_COLUMNS and name != account and not re.fullmatch(r".+#\d+", name)]
    if not labels:
        raise AnalysisError("没有找到题目的得分列")
    repeated = next((name for name in labels if header.count(name) > 1), None)
    if repeated:
        raise AnalysisError("列名重复：%s" % repeated)

    problems, positions, case_columns = [], [], []
    for label in labels:
        found = [(int(match.group(1)), index) for index, name in enumerate(header)
                 for match in [re.fullmatch(re.escape(label) + r"#(\d+)", name)] if match]
        case_columns.append(sorted(found))
        positions.append(header.index(label))
        problems.append({"label": label, "title": "", "full": None, "cases": [{"id": str(case)} for case, _ in sorted(found)]})
    orphan = next((name for index, name in enumerate(header) if re.fullmatch(r".+#\d+", name) and not columns
                   and index not in positions and all(index != at for found in case_columns for _, at in found)), None)
    if orphan:
        raise AnalysisError("有逐点结果「%s」，但没有「%s」的得分列" % (orphan, orphan.rsplit("#", 1)[0]))

    contestants = []
    for number, row in rows[1:]:
        scores, cases = [], []
        for label, position, found in zip(labels, positions, case_columns):
            scores.append(parse_score(row[position], "第 %d 行 %s" % (number, label)))
            result = {}
            for case, index in found:
                cell = row[index].lower()
                if cell not in PASS_CELLS and cell not in FAIL_CELLS:
                    raise AnalysisError("第 %d 行 %s#%d 的内容「%s」无法识别，通过写 1，没有通过写 0" % (number, label, case, row[index][:20]))
                result[str(case)] = 1 if cell in PASS_CELLS else 0
            cases.append(result or None)
        contestants.append({"scores": scores, "cases": cases, "account": "" if who is None else row[who],
                            "name": "" if real_name is None else row[real_name]})
    return {"problems": problems, "contestants": contestants, "warnings": []}


def load_results(path, columns=None, account=None):
    with open(path, "rb") as f:
        data = f.read()
    extension = os.path.splitext(path)[1].lower()
    if extension == ".json":
        try:
            return json.loads(data)
        except ValueError as error:
            raise AnalysisError("成绩文件不是有效的 JSON") from error
    if extension in (".csv", ".tsv", ".txt"):
        return from_table(read_csv(data), columns, account)
    if extension == ".xlsx":
        return from_table(read_xlsx(data), columns, account)
    raise AnalysisError("只支持 .csv、.xlsx 与 .json 文件，旧版 .xls 请先另存为 .xlsx")


# ---------- 与本地题目对应 ----------

def load_local(folder):
    """题目目录中的满分、测试点名称与子任务。"""
    try:
        with open(os.path.join(folder, "spec.json"), encoding="utf-8") as f:
            spec = json.load(f)
    except (OSError, ValueError) as error:
        raise AnalysisError("无法读取 %s 的 spec.json" % folder) from error
    name = lambda case: os.path.splitext(os.path.basename(str(case.get("input", ""))))[0]
    subtasks = [] if spec_support.resolve_mode(spec) == "acm" else spec.get("subtasks") or []
    cases, groups = [], []
    for index, subtask in enumerate(subtasks, 1):
        names = [name(case) for case in subtask.get("cases") or []]
        groups.append({"label": "子任务 %d" % index, "score": subtask.get("score"), "cases": names})
        cases += names
    if not subtasks:
        cases = [name(case) for case in spec.get("cases") or [c for s in spec.get("subtasks") or [] for c in s.get("cases") or []]]
    return {"title": str(spec.get("title") or ""), "keys": {os.path.basename(os.path.normpath(folder)), str(spec.get("pid") or "")} - {""},
            "cases": cases, "groups": groups}


def match_problems(problems, folders, warnings):
    """每道题对应的本地题目：能用编号或目录名对上时按名称，否则按顺序。"""
    local = [load_local(folder) for folder in folders]
    for index, entry in enumerate(local):
        entry["index"] = index
    if not local:
        return [None] * len(problems)
    if len(local) != len(problems):
        raise AnalysisError("成绩中有 %d 道题，比赛计划中有 %d 道题，请核对是不是同一场比赛" % (len(problems), len(local)))
    matched = []
    for problem in problems:
        # SyncOJ 的列名是「标题(标识)」
        words = {problem["label"], problem.get("title"), *re.findall(r"\(([^()]*)\)$", problem["label"])}
        titles = words | {re.sub(r"^#\d+ ", "", problem["label"])}
        found = [entry for entry in local if entry["keys"] & words or entry["title"] in titles]
        matched.append(found[0] if len(found) == 1 else None)
    if all(matched) and len({id(entry) for entry in matched}) == len(local):
        return matched
    warnings.append("成绩中的题目名称与本地题目对不上，按比赛顺序逐一对应，请核对")
    return local


# ---------- 统计 ----------

def mean(values):
    return sum(values) / len(values)


def correlation(xs, ys):
    """相关系数；有一方完全相同时没有意义，返回 None。"""
    if len(xs) < 2:
        return None
    mx, my = mean(xs), mean(ys)
    vx, vy = sum((x - mx) ** 2 for x in xs), sum((y - my) ** 2 for y in ys)
    if vx < 1e-9 or vy < 1e-9:
        return None
    return sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / math.sqrt(vx * vy)


def bucket(score, full):
    if score <= 0:
        return 0
    if score >= full:
        return BUCKETS - 1
    return 1 + min(9, int(score / full * 10 + 1e-9))


def score_stats(scores, full):
    histogram = [0] * BUCKETS
    for score in scores:
        histogram[bucket(score, full)] += 1
    ordered = sorted(scores)
    count = len(ordered)
    if count == 0:
        return {"full": full, "count": 0, "mean": None, "median": None, "stdev": None, "max": None, "histogram": histogram}
    average = mean(ordered)
    return {
        "full": full, "count": count, "mean": round(average, 2),
        "median": round((ordered[(count - 1) // 2] + ordered[count // 2]) / 2, 2),
        "stdev": round(math.sqrt(mean([(score - average) ** 2 for score in ordered])), 2),
        "max": ordered[-1], "histogram": histogram,
    }


def case_stats(problem, local, results, warnings):
    """(测试点, 子任务, 每个子任务的通过者)。results 是 [(选手, {测试点: 1 通过 / 0 未通过 / -1 未运行})]，没有提交时为空字典。"""
    ids = [case["id"] for case in problem.get("cases") or []]
    if not ids or not results:
        return [], [], []
    names = {case["id"]: case.get("name") or case["id"] for case in problem["cases"]}
    group_of = {case["id"]: case.get("group") for case in problem["cases"]}
    groups = [{"label": "子任务 %s" % key, "score": None, "ids": [i for i in ids if group_of[i] == key]}
              for key in dict.fromkeys(group_of.values()) if key is not None]
    if local and local["cases"]:
        if len(local["cases"]) == len(ids):
            # 成绩里带有数据文件名时按名称对应，否则按评测顺序
            if len(set(names.values())) == len(ids) and set(names.values()) == set(local["cases"]):
                id_of = {name: i for i, name in names.items()}
                ids = [id_of[name] for name in local["cases"]]
            names = dict(zip(ids, local["cases"]))
            if local["groups"]:
                groups, start = [], 0
                for group in local["groups"]:
                    end = start + len(group["cases"])
                    groups.append({"label": group["label"], "score": group["score"], "ids": ids[start:end]})
                    start = end
        else:
            warnings.append("%s：成绩中有 %d 个测试点，本地有 %d 个，题目可能在赛后改过，按成绩中的编号显示" % (
                problem["label"], len(ids), len(local["cases"])))
    # 空字典表示没有提交或编译失败，每个点都算没有通过；其余情况下缺少的点算没有运行
    value = lambda result, i: result.get(i, -1) if result else 0
    cases = []
    for i in ids:
        values = [value(result, i) for _, result in results]
        ran = sum(v >= 0 for v in values)
        passed = sum(v == 1 for v in values)
        cases.append({"name": names[i], "passed": passed, "ran": ran, "rate": round(passed / ran, 4) if ran else None})
    summary, winners = [], []
    for group in groups:
        if not group["ids"]:
            continue
        winners.append({who for who, result in results if all(value(result, i) == 1 for i in group["ids"])})
        summary.append({"label": group["label"], "score": group["score"], "cases": [names[i] for i in group["ids"]],
                        "passed": len(winners[-1]), "ran": len(results), "rate": round(len(winners[-1]) / len(results), 4)})
    return cases, summary, winners


def percent(rate):
    return "%.0f%%" % (rate * 100)


def judge_problem(report, winners):
    """值得留意的地方。阈值是经验值，见文件开头。"""
    findings = []
    if report["count"] < MIN_CONTESTANTS:
        return findings
    rate = report["mean"] / report["full"]
    if rate < HARD:
        findings.append("偏难：平均只得到满分的 %s" % percent(rate))
    elif rate > EASY:
        findings.append("偏易：平均得到满分的 %s" % percent(rate))
    if report["stdev"] == 0:
        findings.append("没有区分度：所有人得分相同")
    elif report["discrimination"] is not None and report["discrimination"] < WEAK:
        findings.append("区分度低（%.2f）：这道题的得分与其他题的总分关系不大" % report["discrimination"])

    tiers, groups = report["groups"] or report["cases"], report["groups"]
    ran = [tier for tier in tiers if tier["ran"] >= MIN_CONTESTANTS]
    label = lambda tier: tier.get("label") or tier["name"]
    listed = lambda chosen: ("" if groups else "测试点 ") + "、".join(map(label, chosen))
    for text, chosen in (
        ("无人通过", [tier for tier in ran if tier["passed"] == 0]),
        ("过难，通过率低于 %s" % percent(RARE), [tier for tier in ran if 0 < tier["rate"] < RARE]),
        ("没有区分度，全部通过", [tier for tier in ran if tier["rate"] == 1]),
    ):
        if chosen:
            findings.append("%s：%s" % (text, listed(chosen)))
    # 逐点计分时同一档的测试点本来就应该一起通过，所以只比较子任务
    for index in range(1, len(groups)):
        if 0 < groups[index]["passed"] < groups[index]["ran"] and winners[index] == winners[index - 1]:
            findings.append("%s 与%s 的通过者完全相同，没有拉开差距" % (label(groups[index - 1]), label(groups[index])))
    return findings


def analyze(results, folders=(), full=None):
    problems = results["problems"]
    if not problems:
        raise AnalysisError("成绩中没有题目")
    warnings = list(results.get("warnings") or [])
    locals_ = match_problems(problems, folders, warnings)
    everyone = results["contestants"]
    present = [c for c in everyone if any(score is not None for score in c["scores"])]
    if not present:
        raise AnalysisError("没有人提交，无法分析")
    if len(present) < MIN_CONTESTANTS:
        warnings.append("只有 %d 人参赛，数字仅供参考，不给出难度与区分度的结论" % len(present))

    if full and len(full) not in (1, len(problems)):
        raise AnalysisError("满分写了 %d 个，成绩中有 %d 道题" % (len(full), len(problems)))
    fulls = [(full[index if len(full) > 1 else 0] if full else problem.get("full")) or 100 for index, problem in enumerate(problems)]
    # 没有提交算 0 分；没有成绩的格子不参加统计
    scores = [[0 if score is None else score for score in c["scores"]] for c in present]
    for index, problem in enumerate(problems):
        column = [row[index] for row in scores if row[index] != UNKNOWN]
        if column and max(column) > fulls[index]:
            raise AnalysisError("%s 的最高得分 %g 超过满分 %g，请用 --full 写明满分" % (problem["label"], max(column), fulls[index]))
        if len(column) < len(scores):
            warnings.append("%s 有 %d 人没有成绩（待评测或未解析），没有计入这道题" % (problem["label"], len(scores) - len(column)))

    reports = []
    for index, (problem, local) in enumerate(zip(problems, locals_)):
        known = [row for row in scores if row[index] != UNKNOWN]
        paired = [row for row in known if UNKNOWN not in row] if len(problems) > 1 else []
        relation = correlation([row[index] for row in paired], [sum(row) - row[index] for row in paired])
        attempts = [(who, {} if c["scores"][index] is None else c["cases"][index]) for who, c in enumerate(present)]
        attempts = [(who, result) for who, result in attempts if result is not None]
        cases, groups, winners = case_stats(problem, local, attempts, warnings)
        report = {
            "label": problem["label"], "title": problem.get("title") or (local["title"] if local else ""),
            **score_stats([row[index] for row in known], fulls[index]),
            "submitted": sum(c["scores"][index] is not None for c in present),
            "discrimination": None if relation is None else round(relation, 2),
            "cases": cases, "groups": groups,
        }
        report["findings"] = judge_problem(report, winners)
        reports.append(report)
    return {
        "title": results.get("title") or "", "contestants": len(present), "absent": len(everyone) - len(present),
        "total": score_stats([sum(row) for row in scores if UNKNOWN not in row], sum(fulls)),
        "problems": reports, "warnings": warnings,
    }


def personal_scores(results, folders, report):
    """每个参赛者每道题的得分率，题目次序与 folders 相同；没有成绩的格子为 None，没有提交算 0。"""
    problems = results["problems"]
    places = list(range(len(problems)))
    if folders:
        order = [entry["index"] for entry in match_problems(problems, folders, [])]
        places = [order.index(index) for index in range(len(folders))]
    rows = []
    for contestant in results["contestants"]:
        scores = contestant["scores"]
        if all(score is None for score in scores):
            continue
        rates = [None if scores[i] == UNKNOWN else round((scores[i] or 0) / report["problems"][i]["full"], 4) for i in places]
        rows.append({"account": str(contestant.get("account") or "").strip(), "name": str(contestant.get("name") or "").strip(), "rates": rates})
    unnamed = sum(not row["account"] for row in rows)
    if unnamed:
        raise AnalysisError("有 %d 人没有用户名，无法保存每个人的成绩。请核对用户名所在的列" % unnamed)
    if len({row["account"] for row in rows}) < len(rows):
        raise AnalysisError("有几行的用户名相同，无法区分是谁。请换用没有重复的列")
    return {"date": results.get("date") or "", "contestants": rows}


# ---------- 输出 ----------

def print_stats(stats):
    if stats["count"] == 0:
        print("  没有成绩")
        return
    print("  平均 %g / %g，中位数 %g，标准差 %g，最高 %g，满分 %d 人，零分 %d 人" % (
        stats["mean"], stats["full"], stats["median"], stats["stdev"], stats["max"], stats["histogram"][-1], stats["histogram"][0]))
    print("  分布（0 分 | 每 10%% 一档 | 满分）：%d | %s | %d" % (
        stats["histogram"][0], " ".join(map(str, stats["histogram"][1:-1])), stats["histogram"][-1]))


def print_report(report):
    print("%s%d 人参赛%s" % (report["title"] and report["title"] + "：", report["contestants"],
                          "，另有 %d 人没有提交，不计入" % report["absent"] if report["absent"] else ""))
    print("总分")
    print_stats(report["total"])
    for problem in report["problems"]:
        print("\n%s %s" % (problem["label"], problem["title"]))
        print_stats(problem)
        print("  提交 %d 人，区分度 %s" % (problem["submitted"], "无" if problem["discrimination"] is None else "%.2f" % problem["discrimination"]))
        for tier in problem["groups"]:
            print("  %s 通过 %d/%d（%s）" % (tier["label"], tier["passed"], tier["ran"], percent(tier["rate"])))
        if problem["cases"]:
            print("  测试点通过率 " + "  ".join("%s:%s" % (c["name"], "未运行" if c["rate"] is None else percent(c["rate"])) for c in problem["cases"]))
        for text in problem["findings"]:
            print("  [note] %s" % text)
    print()
    for text in report["warnings"]:
        print("[warn] %s" % text)


def main():
    ap = argparse.ArgumentParser(description="赛后分析：每题平均分、得分分布、区分度与各测试点通过率")
    ap.add_argument("results", help="成绩表（.csv、.xlsx）或 fetch_results.py 取回的 .json")
    ap.add_argument("--problems", nargs="+", default=[], metavar="题目目录", help="本地题目，按比赛顺序")
    ap.add_argument("--columns", nargs="+", metavar="列名", help="成绩表中的得分列，缺省自动识别")
    ap.add_argument("--full", nargs="+", type=float, metavar="满分", help="每题满分，只写一个时用于全部题目，缺省 100")
    ap.add_argument("--json", metavar="文件", help="把完整结果写入 JSON 文件")
    ap.add_argument("--scores", metavar="文件", help="另外写出每个人每道题的得分率，含用户名")
    ap.add_argument("--account", metavar="列名", help="成绩表中用户名所在的列，缺省自动识别")
    args = ap.parse_args()
    if args.full and min(args.full) <= 0:
        ap.error("满分必须大于 0")
    try:
        results = load_results(args.results, args.columns, args.account)
        report = analyze(results, args.problems, args.full)
        personal = personal_scores(results, args.problems, report) if args.scores else None
    except AnalysisError as error:
        sys.exit("[error] %s" % error)
    except OSError as error:
        sys.exit("[error] 无法读取 %s：%s" % (args.results, error.strerror))
    print_report(report)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False)
    if args.scores:
        with open(args.scores, "w", encoding="utf-8") as f:
            json.dump(personal, f, ensure_ascii=False)
    flagged = sum(bool(problem["findings"]) for problem in report["problems"])
    print("[ok] 已分析 %d 人、%d 道题%s" % (report["contestants"], len(report["problems"]), "，%d 道题有需要留意的地方" % flagged if flagged else ""))


if __name__ == "__main__":
    main()
