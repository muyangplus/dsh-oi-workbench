#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_state.py —— 保存验题、数据校验与对拍的结果，并判断之后有没有改动。

用法:
    python check_state.py <题目目录> [--json <文件>]

三项检查在结束时各写一份记录到题目目录的 .aho/ 中，内容是结论与当时各输入文件的指纹。
之后标程、数据等文件改动过，结果就算过期，需要重跑。这里只提醒，退出码总是 0。

.aho/ 是本机的运行记录，自带 .gitignore，不进入题目包，可以随时删除。

用法（供其他脚本使用）:
    from check_state import take_snapshot, changed_files
    snapshot = take_snapshot(pdir, ["std/std.cpp", "data/1.in"], ["time", "judge"])
    changed_files(pdir, snapshot, names)    与快照不同的文件名，相同时为空列表

    文件名相对题目目录，用正斜杠。快照可以直接存成 JSON。names 是现在应当比较的文件，
    用来发现新增的文件，缺省只比较快照中已有的。大小与修改时间都没变时不读内容；
    只有修改时间变了时比较内容，因此原样重新生成的文件不算改动。
"""

import argparse
import datetime
import glob
import hashlib
import json
import os
import re
import sys

from legacy import STATE_FOLDER, adopt_state
from solutions import SolutionError, find_solution, load_solutions
from spec_support import resolve_judge

FOLDER = ".aho"
FORMAT = 1
KINDS = {"verify": "验题", "validate": "数据校验", "stress": "对拍"}
# spec.json 中影响结果的字段。改标题、标签等不会让结果过期。
JUDGE_KEYS = ("time", "timeFactors", "memory", "compile", "type", "judge", "judgeCaseMode", "io", "fileIO", "cases", "subtasks", "solutions", "answer")
SPEC_KEYS = {"verify": JUDGE_KEYS, "validate": (), "stress": ("time", "timeFactors", "memory", "compile", "judge", "io", "fileIO", "solutions")}
CONFIG = "spec.json"


def read_spec(pdir):
    try:
        with open(os.path.join(pdir, CONFIG), encoding="utf-8") as f:
            spec = json.load(f)
    except (OSError, ValueError):
        return {}
    return spec if isinstance(spec, dict) else {}


# ── 快照 ────────────────────────────────────────────────────────────────

def _digest(path):
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def _plain(value):
    """把 1.0 写成 1：面板用 JavaScript 计算同样的摘要，那里不区分两者。"""
    if isinstance(value, dict):
        return {key: _plain(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_plain(item) for item in value]
    return int(value) if isinstance(value, float) and value.is_integer() else value


def _config_digest(pdir, keys):
    spec = read_spec(pdir)
    text = json.dumps({key: _plain(spec[key]) for key in keys if key in spec}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def take_snapshot(pdir, names, spec_keys=()):
    """记录这些文件与 spec.json 中这些字段现在的内容。不存在的文件不记录。"""
    files = {}
    for name in names:
        path = os.path.join(pdir, name)
        try:
            info = os.stat(path)
            files[name] = [info.st_size, info.st_mtime_ns, _digest(path)]
        except OSError:
            continue
    return {"files": files, "specKeys": list(spec_keys), "spec": _config_digest(pdir, spec_keys)}


def _same(pdir, name, saved):
    size, modified, digest = saved
    path = os.path.join(pdir, name)
    try:
        info = os.stat(path)
        return info.st_size == size and (info.st_mtime_ns == modified or _digest(path) == digest)
    except OSError:
        return False


def natural_key(name):
    return [(0, int(part), "") if part.isdigit() else (1, 0, part) for part in re.split(r"(\d+)", name)]


def changed_files(pdir, snapshot, names=None):
    """与快照不同的文件：改动过、删除了，或 names 中新增的。spec.json 只比较快照记录的字段。"""
    files = snapshot["files"]
    added = [name for name in names or () if name not in files and os.path.isfile(os.path.join(pdir, name))]
    found = {name for name, saved in files.items() if not _same(pdir, name, saved)} | set(added)
    config = [CONFIG] if _config_digest(pdir, snapshot["specKeys"]) != snapshot["spec"] else []
    return config + sorted(found, key=natural_key)


def tools_digest():
    """脚本的指纹。更新工具后，以前的结果不再沿用。"""
    digest, here = hashlib.sha256(), os.path.dirname(os.path.abspath(__file__))
    for folder in (here, os.path.join(here, "..", "tools")):
        for name in sorted(os.listdir(folder)):
            if name.endswith((".py", ".cpp")) and name != "batch_check.py":
                with open(os.path.join(folder, name), "rb") as f:
                    digest.update(name.encode("utf-8") + b"\0" + f.read())
    return digest.hexdigest()


# ── 各项检查用到的文件 ──────────────────────────────────────────────────

def match_files(pdir, *patterns):
    """匹配的文件，相对题目目录，用正斜杠。"""
    found = set()
    for pattern in patterns:
        for path in glob.glob(os.path.join(glob.escape(pdir), *pattern.split("/"))):
            if os.path.isfile(path):
                found.add(os.path.relpath(path, pdir).replace(os.sep, "/"))
    return found


def input_names(pdir, kind):
    """一项检查的结果取决于哪些文件。"""
    spec = read_spec(pdir)
    headers = match_files(pdir, "*.h", "*.hpp")
    if kind == "validate":
        return headers | match_files(pdir, "validator.cpp", "data/*.in", "sample/*.in")
    if kind == "verify":
        try:
            sources = {solution.source for solution in load_solutions(pdir, spec)}
        except SolutionError:
            sources = set()
        # data/ 中还可能有 checker、interactor、grader 与它们的头文件。
        return headers | sources | match_files(pdir, "std/*.h", "std/*.hpp", "data/*", "checker/*")
    judge = resolve_judge(spec)
    names = headers | match_files(pdir, "std/*.h", "std/*.hpp", "validator.cpp", "generator/gen_small.py", "generator/gen_small.cpp")
    if judge["checker"]:
        names |= match_files(pdir, *("%s/%s" % (folder, name) for folder in ("data", "checker")
                                     for name in (glob.escape(judge["checker"]), "*.h", "*.hpp")))
    for role, usual in (("std", "std/std.cpp"), ("brute", "brute.cpp")):
        try:
            solution = find_solution(pdir, spec, role)
        except SolutionError:
            solution = None
        names |= {solution.source} if solution else match_files(pdir, usual)
    return names


# ── 记录 ────────────────────────────────────────────────────────────────

def state_path(pdir, *names):
    """.aho/ 或其中一个文件的路径。旧版本保存的结果会先搬过来。"""
    return os.path.join(adopt_state(os.path.join(pdir, STATE_FOLDER), os.path.join(pdir, FOLDER)), *names)


def ignored_folder(folder):
    """建立一个 git 整个忽略的目录并返回它的路径；已有的 .gitignore 不改动。"""
    os.makedirs(folder, exist_ok=True)
    ignore = os.path.join(folder, ".gitignore")
    if not os.path.exists(ignore):
        with open(ignore, "w", encoding="utf-8") as f:
            f.write("*\n")
    return folder


def state_folder(pdir):
    """建立 .aho/ 并返回它的路径。"""
    return ignored_folder(state_path(pdir))


TIMEOUTS = "timeouts"


def timeout_choices(pdir):
    """用户为各份解法选择的超时处理方式，{源码: 方式}，见 solutions.Solution.on_timeout。只对这台电脑有效。"""
    try:
        with open(state_path(pdir, TIMEOUTS + ".json"), encoding="utf-8") as f:
            saved = json.load(f)
    except (OSError, ValueError):
        return {}
    return {source: mode for source, mode in saved.items() if isinstance(mode, str)} if isinstance(saved, dict) else {}


def write_record(pdir, name, record):
    """写入 .aho/<name>.json。先写临时文件再改名，中断时保留原来的记录。"""
    path = os.path.join(state_folder(pdir), name + ".json")
    temporary = "%s.%d.tmp" % (path, os.getpid())
    with open(temporary, "w", encoding="utf-8") as f:
        json.dump(record, f, ensure_ascii=False)
    os.replace(temporary, path)


class Recorder:
    """在检查开始前创建，记下输入文件的指纹；得到结论后调用 save()。

    先记指纹再运行：运行期间改动的文件也会让结果过期。
    """

    def __init__(self, pdir, kind):
        self.pdir, self.kind = pdir, kind
        self.snapshot = take_snapshot(pdir, input_names(pdir, kind), SPEC_KEYS[kind])

    def save(self, ok, message, report=None, **details):
        """保存结论，details 一并写入记录。写不进去时只提示，不影响检查本身。"""
        record = {"format": FORMAT, "ok": ok, "message": message, "finishedAt": now(), "snapshot": self.snapshot, **details}
        if report is not None:
            record["report"] = report
        try:
            write_record(self.pdir, self.kind, record)
        except OSError as error:
            print("[note] 没有保存%s结果: %s" % (KINDS[self.kind], error))


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def load_record(pdir, kind):
    """读取一份记录；没有、损坏或格式不同时返回 None。"""
    try:
        with open(state_path(pdir, kind + ".json"), encoding="utf-8") as f:
            record = json.load(f)
        snapshot = record["snapshot"]
        valid = (record["format"] == FORMAT and isinstance(record["message"], str) and isinstance(record["finishedAt"], str)
                 and isinstance(snapshot["specKeys"], list) and isinstance(snapshot["spec"], str)
                 and all(len(saved) == 3 for saved in snapshot["files"].values()))
        return record if valid else None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def check_states(pdir):
    """有记录的各项检查：{kind, label, ok, pending, message, finishedAt, changed, report?}。

    changed 不为空表示已过期；pending 表示没有不符合预期的，但还有待复测的测试点。
    """
    states = []
    for kind, label in KINDS.items():
        record = load_record(pdir, kind)
        if record is None:
            continue
        state = {"kind": kind, "label": label, "ok": bool(record["ok"]), "pending": record.get("status") == "pending", "message": record["message"],
                 "finishedAt": record["finishedAt"],
                 "changed": changed_files(pdir, record["snapshot"], input_names(pdir, kind))}
        if "report" in record:
            state["report"] = record["report"]
        states.append(state)
    return states


def describe_changes(names):
    """["a", "b", "c", "d"] -> "a、b、c 等 4 个文件"。"""
    return "、".join(names[:3]) + (" 等 %d 个文件" % len(names) if len(names) > 3 else "")


def reminders(pdir):
    """需要在发布前留意的提醒；从未运行过的检查不提醒。"""
    found = []
    for state in check_states(pdir):
        if state["changed"]:
            found.append("%s结果已过期，之后改动过 %s，建议重跑" % (state["label"], describe_changes(state["changed"])))
        elif state["pending"]:
            found.append("最近一次%s还没有完成：%s" % (state["label"], state["message"]))
        elif not state["ok"]:
            found.append("最近一次%s没有通过：%s" % (state["label"], state["message"]))
    return found


def main():
    ap = argparse.ArgumentParser(description="查看验题、数据校验与对拍的结果是否过期")
    ap.add_argument("problem_dir")
    ap.add_argument("--json", metavar="文件", help="把结果写入 JSON 文件，供管理面板读取")
    args = ap.parse_args()
    pdir = os.path.normpath(args.problem_dir)
    if not os.path.isdir(pdir):
        sys.exit("[error] 题目目录不存在: %s" % pdir)
    states = check_states(pdir)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(states, f, ensure_ascii=False)
    for state in states:
        print("%s：%s（%s）" % (state["label"], state["message"], state["finishedAt"]))
    for text in reminders(pdir):
        print("[warn] %s" % text)
    if not states:
        print("[note] 还没有保存过检查结果")


if __name__ == "__main__":
    main()
