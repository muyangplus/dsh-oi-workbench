#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
blind_batch.py —— 批量盲审：一次导出多道题的题面，收回报告后给出汇总表。

用法:
    python blind_batch.py export [<题库目录或题目目录> ...] [--out <目录>] [--group 5] [--redo]
    python blind_batch.py save [<题库目录或题目目录> ...] [--from <目录>]
    python blind_batch.py summary [<题库目录或题目目录> ...] [--json <文件>]

    没有写目录时处理 AHO_ROOT 或当前目录中的全部题目，查找范围与管理面板相同。

导出（export）:
    每组 --group 道题放在一个目录中，交给一位审题者。题目次序打乱，目录只用编号，不出现题目目录名。
    各组要说的话写入导出目录的 prompts.md，可以原样交给审题者。编号对应哪道题只显示给出题人。
    已有盲审结果且题面没有改动的跳过；已经导出、还在等报告的也跳过，因为重新导出后旧报告就不能保存。
    全部重新导出时加 --redo。缺省导出到新建的临时目录，--out 指定的目录须为空，并在题库之外。

收回（save）:
    读取每道题导出目录中的 report.json，检查后保存，可以多次运行，每次只保存新交回的。
    报告有误的列出原因，不影响其他题目。导出目录移动过，或报告由别人发回时，用 --from 指明在哪里查找。

汇总（summary）:
    列出估计难度与现有难度、题面问题和没有想出做法的题目。save 结束时也会给出，保存在 <题库>/.aho/blind.md。
    汇总只用已保存的结果；做法与错解要由 agent 逐题对照标程，见 specs/problem-review.md 的“盲审”。

退出码: 0 成功，1 有题目不能导出或报告有误。还没有交回报告不算失败。
"""

import argparse
import json
import os
import random
import sys
import tempfile

from batch_check import table
from check_state import changed_files, load_record, now, state_folder
from legacy import setting
from library import find_problems, library_root
from review_problem import BLIND, ITEMS, LEVELS, ReviewError, export_blind, load_items, match_files, review_state, reviewer_prompt, save_report
from statement_pack import is_inside

REPORT = "report.json"
PROMPTS = "prompts.md"
# 估计难度与现有难度相差多少时单独列出
FAR = 2


class Problem:
    """一道题的盲审进度。"""

    def __init__(self, pdir, root):
        self.pdir = pdir
        self.name = os.path.relpath(pdir, root).replace(os.sep, "/") if pdir != root else os.path.basename(pdir)
        self.export = load_record(pdir, BLIND)
        self.saved = load_items(pdir).get(BLIND)

    def _changed(self, snapshot):
        return changed_files(self.pdir, snapshot, match_files(self.pdir, *ITEMS[BLIND][3]))

    @property
    def waiting(self):
        """导出以后还没有保存过报告。"""
        return self.export is not None and (self.saved is None or self.saved["finishedAt"] < self.export["finishedAt"])

    @property
    def usable(self):
        """等待中的导出仍然有效：题面没有改动，目录也还在。"""
        return self.waiting and os.path.isdir(self.export.get("folder", "")) and not self._changed(self.export["snapshot"])

    @property
    def done(self):
        return self.saved is not None and not self._changed(self.saved["snapshot"])


# ── 导出 ────────────────────────────────────────────────────────────────

def export_all(problems, root, args):
    """返回是否全部成功。"""
    chosen, skipped = [], {}
    for problem in problems:
        reason = None if args.redo else "正在等报告" if problem.usable else "已有结果，题面没有改动" if problem.done and not problem.waiting else None
        if reason:
            skipped.setdefault(reason, []).append(problem.name)
        else:
            chosen.append(problem)
    for reason, names in skipped.items():
        print("[note] 跳过 %d 题，%s：%s" % (len(names), reason, "、".join(names)))
    if not chosen:
        print("[result] 没有需要导出的题目，全部重新导出时加 --redo")
        return True
    folder = new_folder(args.out, root)
    # 题库常按难度排列，打乱以后审题者不能从次序猜出难度。
    random.shuffle(chosen)
    rows, notes, failed, done = [["编号", "题目"]], [], [], 0
    for problem in chosen:
        place = "%02d/%d" % (done // args.group + 1, done % args.group + 1)
        try:
            pack = export_blind(problem.pdir, os.path.join(folder, *place.split("/")))
        except (OSError, ValueError) as error:
            failed.append("%s：%s" % (problem.name, error))
            continue
        rows.append([place, problem.name])
        notes += ["%s：%s" % (problem.name, note) for note in pack["notes"]]
        done += 1
    groups = sorted({row[0].split("/")[0] for row in rows[1:]})
    if done:
        prompts = "\n\n".join("## 第 %d 组\n\n%s" % (int(group), reviewer_prompt(os.path.join(folder, group), True)) for group in groups)
        with open(os.path.join(folder, PROMPTS), "w", encoding="utf-8", newline="\n") as f:
            f.write("# 交给审题者的话\n\n每组交给一位没有看过这些题的审题者，原样使用，不要补充对题目的看法。\n\n%s\n" % prompts)
        print("\n" + "\n".join(table(rows)))
    for note in notes:
        print("[warn] %s" % note)
    for text in failed:
        print("[error] 没有导出 %s" % text)
    if done:
        print("\n导出目录：%s\n交给审题者的话：%s\n上面的对应表只给出题人看。审题者各看一组，不能是看过标程、标签或现有难度的会话。"
              "\n报告陆续交回后运行 save，可以多次运行。" % (folder, os.path.join(folder, PROMPTS)))
    print("[result] 导出 %d 题，分为 %d 组%s" % (done, len(groups), "，%d 题没有导出" % len(failed) if failed else ""))
    return not failed


def new_folder(given, root):
    if given is None:
        return tempfile.mkdtemp(prefix="algohone-blind-")
    folder = os.path.abspath(given)
    if is_inside(folder, root):
        raise ReviewError("导出目录不能放在题库中，审题者会看到其他内容：%s" % folder)
    if os.path.exists(folder) and (not os.path.isdir(folder) or os.listdir(folder)):
        raise ReviewError("导出目录已存在且不为空：%s" % folder)
    os.makedirs(folder, exist_ok=True)
    return folder


# ── 收回 ────────────────────────────────────────────────────────────────

def read_report(path):
    with open(path, encoding="utf-8-sig") as f:
        return json.load(f)


def report_id(report):
    entry = report.get(BLIND) if isinstance(report, dict) else None
    return entry.get("id") if isinstance(entry, dict) else None


def reports_under(folder):
    """目录中的全部报告：({id: 路径}, 读不出的路径)。同一个 id 有多份时取最新的。"""
    found, broken = {}, []
    for parent, _, names in os.walk(folder):
        for name in names:
            if not name.endswith(".json"):
                continue
            path = os.path.join(parent, name)
            try:
                token = report_id(read_report(path))
            except (OSError, ValueError) as error:
                if name == REPORT:
                    broken.append("%s：无法读取，%s" % (path, error))
                continue
            if isinstance(token, str) and (token not in found or os.path.getmtime(path) > os.path.getmtime(found[token])):
                found[token] = path
    return found, broken


def save_all(problems, source):
    """保存新交回的报告，返回有误的 [说明]。"""
    found, wrong = reports_under(source) if source else (None, [])
    saved = 0
    for problem in problems:
        if not problem.waiting:
            continue
        path = found.get(problem.export.get("id")) if source else os.path.join(problem.export.get("folder", ""), REPORT)
        if not path or not os.path.isfile(path):
            continue
        try:
            report = read_report(path)
            if not isinstance(report, dict) or set(report) != {BLIND}:
                raise ReviewError("报告应只含 %s 一项" % BLIND)
            save_report(problem.pdir, report)
            saved += 1
        except (OSError, ValueError) as error:
            wrong.append("%s（%s）：%s" % (problem.name, path, "；".join(str(error).split("\n"))))
    print("[result] 新保存 %d 题%s" % (saved, "，%d 份报告有误" % len(wrong) if wrong else ""))
    for text in wrong:
        print("[error] %s" % text)
    if wrong:
        print("[note] 请审题者改正后再运行 save，不要代他填写")
    return wrong


# ── 汇总 ────────────────────────────────────────────────────────────────

def summarize(problems):
    """返回 (汇总的各行, 结论, 供程序读取的各题结果)。"""
    rows, entries = [["题目", "状态", "估计难度", "现有难度", "想出满分做法", "题面问题"]], []
    sections = {"难度相差 %d 以上：" % FAR: [], "没有想出满分做法：": [], "题面需要修改：": [], "标签不同：": [], "还没有交回：": [], "结果已过期，需要重新导出：": []}
    far, unsolved, must, tags, waiting, stale = sections.values()
    for problem in problems:
        item = next(item for item in review_state(problem.pdir)["items"] if item["key"] == BLIND)
        result = item.get("result")
        status = "等待报告" if problem.waiting else "没有盲审" if result is None else "已过期" if item["changed"] else "已交回"
        entries.append({"dir": problem.name, "status": status, **{key: item[key] for key in ("finishedAt", "changed", "result") if key in item}})
        if problem.waiting:
            waiting.append("%s：%s" % (problem.name, problem.export.get("folder", "")))
        if result is None:
            rows.append([problem.name, status, "", "", "", ""])
            continue
        if status == "已过期":
            stale.append("%s，之后改动过 %s" % (problem.name, "、".join(item["changed"])))
        value, current = result["difficulty"], result["current"]
        counts = ["%d 处%s" % (count, LEVELS[level]) for level in LEVELS for count in [sum(one["level"] == level for one in result["findings"])] if count]
        rows.append([problem.name, status, str(value), "没有设置" if current is None else str(current), "是" if result["solved"] else "否", "，".join(counts) or "没有"])
        if isinstance(current, (int, float)) and abs(current - value) >= FAR:
            far.append("%s：估计 %d，现有 %s。%s" % (problem.name, value, current, result["summary"]))
        if not result["solved"]:
            unsolved.append("%s：%s" % (problem.name, result["solution"]))
        must += ["%s，%s%s%s" % (problem.name, one["where"] + "：" if one["where"] else "", one["issue"], "。改法：" + one["suggestion"] if one["suggestion"] else "")
                 for one in result["findings"] if one["level"] == "must"]
        parts = ["%s %s" % (label, "、".join(names)) for label, names in (("审题者没有写", result["tagsMissed"]), ("审题者另外写了", result["tagsAdded"])) if names]
        if parts:
            tags.append("%s：%s" % (problem.name, "；".join(parts)))
    lines = table(rows)
    for title, texts in sections.items():
        if texts:
            lines += ["", title, ""] + ["- " + " ".join(text.split()) for text in texts]
    names = ["已交回", "等待报告", "已过期", "没有盲审"]
    counts = {name: sum(entry["status"] == name for entry in entries) for name in names}
    message = "共 %d 题：%s" % (len(problems), "，".join("%d 题%s" % (counts[name], name) for name in names if counts[name]))
    return lines, message, entries


def report_all(problems, root, output):
    lines, message, entries = summarize(problems)
    print("\n" + "\n".join(lines))
    try:
        path = os.path.join(state_folder(root), "blind.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write("# 盲审汇总\n\n%s\n\n%s\n" % (message, "\n".join(lines)))
        print("\n汇总表已保存到 %s" % path)
    except OSError as error:
        print("\n[note] 没有保存汇总表: %s" % error)
    if output:
        with open(output, "w", encoding="utf-8") as f:
            json.dump({"message": message, "finishedAt": now(), "root": root, "problems": entries}, f, ensure_ascii=False)
    print("[result] %s" % message)


def parse_args():
    parser = argparse.ArgumentParser(description="批量盲审：导出多道题的题面，收回报告后给出汇总表")
    actions = parser.add_subparsers(dest="action", required=True, metavar="export|save|summary")
    for name, text in (("export", "导出题面，分组交给审题者"), ("save", "保存交回的报告，并给出汇总表"), ("summary", "只给出汇总表")):
        action = actions.add_parser(name, help=text, description=text)
        action.add_argument("paths", nargs="*", metavar="目录", help="题库目录或题目目录，缺省为 AHO_ROOT 或当前目录")
        action.add_argument("--root", metavar="题库目录", help="汇总表保存在这个目录的 .aho/ 中")
        if name == "export":
            action.add_argument("--out", metavar="目录", help="导出到哪里，须为空，并在题库之外；缺省新建临时目录")
            action.add_argument("--group", type=int, default=5, metavar="N", help="每位审题者几道题，缺省 5")
            action.add_argument("--redo", action="store_true", help="已有结果和正在等报告的也重新导出，旧报告不能再保存")
        else:
            action.add_argument("--json", metavar="文件", help="把汇总写入 JSON 文件")
        if name == "save":
            action.add_argument("--from", dest="source", metavar="目录", help="在这个目录中查找报告，按其中的 id 对应题目")
    args = parser.parse_args()
    if args.action == "export" and args.group < 1:
        parser.error("--group 必须大于 0")
    args.paths = args.paths or [args.root or setting("AHO_ROOT") or os.getcwd()]
    for path in [*args.paths, args.root, getattr(args, "source", None)]:
        if path and not os.path.isdir(path):
            sys.exit("[error] 目录不存在: %s" % path)
    return args


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")        # 题名中可能有终端编码写不出的字
    args = parse_args()
    found = list(dict.fromkeys(os.path.realpath(pdir) for path in args.paths for pdir in find_problems(path)))
    if not found:
        sys.exit("[error] 没有找到题目，题目目录中要有 spec.json: %s" % "、".join(args.paths))
    root = os.path.realpath(library_root(args.paths, args.root))
    problems = [Problem(pdir, root) for pdir in found]
    try:
        if args.action == "export":
            return 0 if export_all(problems, root, args) else 1
        wrong = save_all(problems, args.source) if args.action == "save" else []
        report_all([Problem(pdir, root) for pdir in found], root, args.json)
        return 1 if wrong else 0
    except (OSError, ReviewError) as error:
        sys.exit("[error] %s" % error)


if __name__ == "__main__":
    sys.exit(main())
