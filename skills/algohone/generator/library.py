#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
library.py —— 在题库中查找题目，并找出英文名相同的题目，供其他脚本使用。

    library_root(paths, given)       没有指明时，在哪个目录里查找
    find_problems(root)              root 下全部题目目录的绝对路径，查找范围与管理面板相同
    english_names(pdir)              一道题的英文名：目录名，以及文件读写时的文件名
    same_names(pdir, problems)       problems 中与 pdir 英文名相同的其他题目，返回 [(名称, 目录)]
"""

import json
import os

from legacy import setting
from spec_support import resolve_io

# 从题库根目录往下最多找几层，与管理面板一致。
MAX_DEPTH = 4


def library_root(paths, given=None):
    """题库根目录：given、AHO_ROOT、包含 paths 的当前目录，最后是 paths 共同的上级目录。

    当前目录是主目录或磁盘根目录时不用它，那里可能很大。
    """
    given = given or setting("AHO_ROOT")
    if given:
        return os.path.abspath(given)
    here, paths = os.path.realpath(os.getcwd()), [os.path.realpath(path) for path in paths]
    if here not in (os.path.realpath(os.path.expanduser("~")), os.path.dirname(here)):
        if all(path == here or path.startswith(here + os.sep) for path in paths) and here not in find_problems(here):
            return here
    parents = [os.path.dirname(path) if os.path.exists(os.path.join(path, "spec.json")) else path for path in paths]
    try:
        return os.path.commonpath(parents)
    except ValueError:      # Windows 上不在同一个盘
        return parents[0]


def find_problems(root):
    """含有 spec.json 的目录算一道题，不再往里找。隐藏目录与 node_modules 不查找。"""
    found = []

    def walk(folder, depth):
        try:
            entries = sorted((e for e in os.scandir(folder) if e.is_dir(follow_symlinks=False)), key=lambda e: e.name)
        except OSError:
            return
        for entry in entries:
            if entry.name.startswith(".") or entry.name == "node_modules":
                continue
            if os.path.exists(os.path.join(entry.path, "spec.json")):
                found.append(entry.path)
            elif depth < MAX_DEPTH:
                walk(entry.path, depth + 1)

    root = os.path.abspath(root)
    if os.path.exists(os.path.join(root, "spec.json")):
        return [root]
    walk(root, 1)
    return found


def english_names(pdir):
    """题目包与整场交付物用目录名或读写文件名区分题目，任何一个相同都会冲突。"""
    names = [os.path.basename(os.path.abspath(pdir))]
    try:
        with open(os.path.join(pdir, "spec.json"), encoding="utf-8-sig") as f:
            mode, given, _ = resolve_io(json.load(f))
        if mode == "file" and given != "problem.in":     # 没有写文件名时的缺省值，不算英文名
            names.append(os.path.splitext(given)[0])
    except (OSError, ValueError, TypeError, AttributeError):
        pass        # 配置有误时由题目检查报告
    return list(dict.fromkeys(names))


def same_names(pdir, problems):
    """不区分大小写：Windows 与 macOS 上，只有大小写不同的文件名也会互相覆盖。"""
    own = {name.lower(): name for name in english_names(pdir)}
    here, found = os.path.realpath(pdir), []
    for other in problems:
        if os.path.realpath(other) == here:
            continue
        shared = next((own[name.lower()] for name in english_names(other) if name.lower() in own), None)
        if shared:
            found.append((shared, other))
    return found
