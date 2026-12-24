#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
problem_diff.py —— 比较本地题目与 OJ 上的题目（纯标准库），供 hydro-bridge 与 hoj-bridge 使用。

两边先整理成 Snapshot，再由 compare 给出差异。本地没有写的设置不参与比较，更新时也保持线上原样。
"""

import difflib
import hashlib
import itertools
import json
import os
import sys
import time
import zipfile

# 每处差异最多给出这么多行说明，完整内容在 OJ 与本地都能看到
DETAIL_LINES = 40
LINE_CHARS = 160
# 逐行比较只用于小文件，大文件只给出大小
TEXT_BYTES = 256 * 1024
CHUNK = 1 << 20
# Snapshot.texts 中属于评测设置的名称，其余是题面
JUDGE_TEXTS = ("checker 或交互程序",)


class Snapshot:
    """一道题的可比较内容。

    fields: {名称: 显示的值}      短设置，例如标题、时限
    texts:  {名称: 正文}          题面与源码，忽略换行符与行末空白
    cases:  [(分组, 分值, 输入, 输出)] 或 None（由 OJ 自动识别）
    files:  {分类: {文件名: 路径}}  路径为 None 表示大小已经不同，没有取回内容
    """

    def __init__(self, fields=None, texts=None, cases=None, files=None):
        self.fields = fields or {}
        self.texts = texts or {}
        self.cases = cases
        self.files = files or {}


def tidy(text):
    return "\n".join(line.rstrip() for line in str(text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")).strip()


def clip(line):
    return line if len(line) <= LINE_CHARS else line[:LINE_CHARS] + "…"


def text_detail(remote, local):
    lines = [clip(line) for line in difflib.unified_diff(tidy(remote).split("\n"), tidy(local).split("\n"), "线上", "本地", "", "", 1, "")][2:]
    more = len(lines) - DETAIL_LINES
    return lines[:DETAIL_LINES] + (["……还有 %d 行" % more] if more > 0 else [])


def normalized(data):
    """与 HOJ 保存测试数据时的处理一致：换行符统一为 \\n。"""
    return data.replace(b"\r\n", b"\n").replace(b"\r", b"\n")


def same_file(first, second, newlines):
    if newlines:
        with open(first, "rb") as a, open(second, "rb") as b:
            return normalized(a.read()) == normalized(b.read())
    if os.path.getsize(first) != os.path.getsize(second):
        return False
    with open(first, "rb") as a, open(second, "rb") as b:
        while True:
            left, right = a.read(CHUNK), b.read(CHUNK)
            if left != right:
                return False
            if not left:
                return True


def size_text(size):
    return "%d B" % size if size < 1024 else "%.1f KiB" % (size / 1024) if size < 1024 ** 2 else "%.1f MiB" % (size / 1024 ** 2)


def first_difference(remote, local):
    """小文本文件第一处不同的位置；二进制或较大的文件返回空列表。"""
    if max(os.path.getsize(remote), os.path.getsize(local)) > TEXT_BYTES:
        return []
    try:
        with open(remote, encoding="utf-8") as a, open(local, encoding="utf-8") as b:
            left, right = a.read().splitlines(), b.read().splitlines()
    except UnicodeDecodeError:
        return []
    for index in range(max(len(left), len(right))):
        old, new = (side[index] if index < len(side) else "（没有这一行）" for side in (left, right))
        if old != new:
            return ["第 %d 行" % (index + 1), "-" + clip(old), "+" + clip(new)]
    return ["只有换行符或文末不同"]


def change(area, name, kind, remote="", local="", detail=()):
    """kind 从更新的角度描述：changed 修改，added 新增到线上，removed 从线上删除。"""
    return {"area": area, "name": name, "kind": kind, "remote": str(remote), "local": str(local), "detail": list(detail)}


def case_text(case):
    group, score, source, answer = case
    return "%s / %s，%s%s" % (source, answer, "分组 %s，" % group if group not in (None, "") else "",
                              "%s 分" % score if score is not None else "均分")


def group_texts(cases):
    """连续的同组测试点合成一行，改分值时不必逐个列出。"""
    rows = []
    for (group, score), members in itertools.groupby(cases, lambda case: case[:2]):
        names = [case[2] for case in members]
        span = names[0] if len(names) == 1 else "%s 至 %s，%d 个测试点" % (names[0], names[-1], len(names))
        rows.append("分组 %s，%s：%s" % (group, "每点 %s 分" % score if score is not None else "均分", span))
    return rows


def compare_cases(remote, local):
    if local is None or remote == local:
        return []
    if remote is None:
        return [change("评测", "测试点与分值", "changed", "由 OJ 自动识别", "%d 个测试点" % len(local))]
    old, new = [case_text(case) for case in remote], [case_text(case) for case in local]
    if all(case[0] not in (None, "") for case in remote + local) and group_texts(remote) != group_texts(local):
        old, new = group_texts(remote), group_texts(local)
    detail = [line for line in difflib.unified_diff(old, new, lineterm="", n=0) if not line.startswith(("---", "+++", "@@"))]
    more = len(detail) - DETAIL_LINES
    return [change("评测", "测试点与分值", "changed", "%d 个测试点" % len(remote), "%d 个测试点" % len(local),
                   detail[:DETAIL_LINES] + (["……还有 %d 行" % more] if more > 0 else []))]


def compare(remote, local, remote_sizes=None, newlines=False):
    """返回 (差异列表, {分类: 只在线上存在的文件})。

    remote_sizes: {分类: {文件名: 大小}}，用于没有取回内容的文件。
    """
    changes = [change("设置", name, "changed", remote.fields.get(name, ""), value)
               for name, value in local.fields.items() if str(remote.fields.get(name, "")) != str(value)]
    for name, text in local.texts.items():
        if tidy(remote.texts.get(name)) != tidy(text):
            changes.append(change("题面" if name not in JUDGE_TEXTS else "评测", name, "changed",
                                  detail=text_detail(remote.texts.get(name), text)))
    changes += compare_cases(remote.cases, local.cases)
    extras = {}
    for area, files in local.files.items():
        online = remote.files.get(area, {})
        for name in sorted(files, key=natural):
            size = os.path.getsize(files[name])
            if name not in online:
                changes.append(change(area, name, "added", local=size_text(size)))
                continue
            path = online[name]
            if path is not None and same_file(path, files[name], newlines):
                continue
            online_size = os.path.getsize(path) if path is not None else (remote_sizes or {}).get(area, {}).get(name, 0)
            changes.append(change(area, name, "changed", size_text(online_size), size_text(size),
                                  first_difference(path, files[name]) if path is not None else []))
        extras[area] = sorted(set(online) - set(files), key=natural)
    return changes, extras


def natural(name):
    digits = "".join(char if char.isdigit() else " " for char in name).split()
    return ([int(part) for part in digits], name)


def digest_files(files):
    """分类与文件名相同、内容也相同时摘要相同；没有取回内容的文件用给定的大小代替。"""
    digest = hashlib.sha256()
    for area in sorted(files):
        for name in sorted(files[area]):
            digest.update(("%s/%s\0" % (area, name)).encode("utf-8"))
            path = files[area][name]
            if isinstance(path, str):
                with open(path, "rb") as f:
                    for block in iter(lambda: f.read(CHUNK), b""):
                        digest.update(block)
            else:
                digest.update(str(path).encode("utf-8"))
            digest.update(b"\0")
    return digest.hexdigest()


def fingerprint(*parts):
    """确认更新时用来判断线上与本地是否和看到差异时一样。"""
    text = json.dumps(parts, ensure_ascii=False, sort_keys=True, default=str)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def report(pid, url, changes, extras, facts, warnings, mark, checked, extras_removed):
    """面板与命令行共用的核对结果。"""
    return {"pid": str(pid), "url": url, "same": not changes, "fingerprint": mark, "changes": changes, "extras": extras,
            "extrasRemoved": extras_removed, "facts": facts, "warnings": warnings, "checked": checked}


KINDS = {"changed": ("修改", "不同"), "added": ("新增", "线上没有"), "removed": ("删除", "只在线上有")}


def print_report(result, planning=True):
    """planning 为真时按“更新会做什么”描述，否则按“哪里不同”描述。"""
    print("[compare] " + json.dumps(result, ensure_ascii=False))
    for entry in result["facts"]:
        print("[info] %s: %s" % (entry["label"], entry["value"]))
    for item in result["changes"]:
        sides = "（线上 %s，本地 %s）" % (item["remote"] or "空", item["local"] or "空") if item["remote"] or (item["local"] and item["kind"] == "changed") else ""
        print("[diff] %s %s %s%s" % (KINDS[item["kind"]][0 if planning else 1], item["area"], item["name"], sides))
        for line in item["detail"]:
            print("       " + line)
    if result["extras"]:
        action = "更新时会删除" if result["extrasRemoved"] else "更新时默认保留"
        print("[info] 线上多出 %d 个测试数据文件（%s）: %s" % (len(result["extras"]), action, "、".join(result["extras"][:20])))
    for line in result["warnings"]:
        print("[warn] " + line)


def summary(result):
    if result["same"]:
        return "与本地一致，核对了 %d 个文件" % result["checked"]
    return "有 %d 处与本地不同" % len(result["changes"])


def default_backup_dir():
    home = os.environ.get("OIWB_HOME")
    if not home:
        user = os.path.expanduser("~")
        legacy = [os.path.join(user, name) for name in (".dsh-oi-workbench", ".oi-workbench")]
        home = next((path for path in legacy if os.path.isdir(path)), os.path.join(user, ".algohone"))
    return os.path.join(home, "backups")


def write_backup(folder, name, documents, files):
    """把更新前的线上内容存成 zip，返回路径。documents: {文件名: 文本或对象}；files: {包内路径: 本地路径}。"""
    os.makedirs(folder, exist_ok=True)
    safe = "".join(char if char.isalnum() or char in "-_." else "_" for char in name)
    base = os.path.join(folder, "%s-%s" % (safe, time.strftime("%Y%m%d-%H%M%S")))
    path, serial = base + ".zip", 1
    while os.path.exists(path):
        serial += 1
        path = "%s-%d.zip" % (base, serial)
    partial = path + ".part"
    with zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as archive:
        for entry, value in documents.items():
            archive.writestr(entry, value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, indent=2))
        for entry, source in files.items():
            archive.write(source, entry)
    os.chmod(partial, 0o600)
    os.replace(partial, path)
    return path


def add_update_arguments(parser):
    parser.add_argument("--apply", action="store_true", help="按差异更新线上题目；需要 --expect")
    parser.add_argument("--expect", default=None, help="查看差异时给出的确认码，线上或本地有变化时会失效")
    parser.add_argument("--delete-extra", action="store_true", help="同时删除线上多出的测试数据文件")
    parser.add_argument("--backup-dir", default=None, help="更新前线上内容的备份位置，缺省为 ~/.algohone/backups")


def run_update(args, steps, first_look, look, apply):
    """两个 OJ 共用的流程：取回并列出差异；确认后备份、更新，再核对一次。

    first_look() 与 look() 返回 (核对结果, 取回的内容)，后者用于更新后的核对；apply(取回的内容, 核对结果) 完成备份与更新。
    """
    if args.apply and not args.expect:
        sys.exit("[error] 更新会覆盖线上内容：请先不加 --apply 查看差异，再把给出的确认码写在 --expect 后面")
    result, remote = first_look()
    if not args.apply:
        print_report(result)
        work = result["changes"] or (args.delete_extra and result["extras"])
        if work:
            print("[next] 确认后加上 --apply --expect %s 更新" % result["fingerprint"])
        print("[ok] %s: %s" % (result["pid"], summary(result)))
        return
    if result["fingerprint"] != args.expect:
        sys.exit("[error] 线上或本地的内容在查看差异之后有变化，没有更新。请重新查看差异")
    if not result["changes"] and not (args.delete_extra and result["extras"]):
        print_report(result)
        print("[ok] 没有需要更新的内容")
        return
    backup = apply(remote, result)
    print("[step %d/%d] 核对结果" % (steps, steps))
    verify_after(look, "已更新: %s，原内容备份在 %s" % (result["url"], backup))


def verify_after(look, done):
    """写入之后重新取回并核对。核对失败不改变写入已经完成的事实，所以不以错误退出。"""
    try:
        result, _ = look()
    except Exception as error:  # noqa: BLE001 —— 写入已完成，任何核对错误都只提示
        print("[warn] 自动核对没有完成: %s" % error)
        print("[ok] %s。自动核对没有完成，请到网页核对" % done)
        return
    print_report(result, planning=False)
    print("[ok] %s。%s" % (done, "核对通过，" + summary(result) if result["same"] else "核对发现" + summary(result)))
