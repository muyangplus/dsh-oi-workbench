#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
remote_problem.py —— 取回 DOMjudge、QDUOJ 或 UOJ 上的题目，与本地题目比较。

供 publish_problem.py（发布后核对）与 update_problem.py（更新已发布的题目）使用。
各客户端的 local() 与 online() 把两边整理成 Side，这里只负责比较。
"""

import hashlib
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
import problem_diff  # noqa: E402

DATA = "测试数据"


class Side:
    """一边的题目内容。files 是 {文件名: 内容}；其余字段与 problem_diff.Snapshot 相同。"""

    def __init__(self, fields, texts, files, cases=None):
        self.fields, self.texts, self.files, self.cases = fields, texts, files, cases

    def digest(self):
        files = {name: hashlib.sha256(content).hexdigest() for name, content in self.files.items()}
        return [self.fields, self.texts, self.cases, files]

    def snapshot(self, folder):
        os.makedirs(folder)
        paths = {}
        for index, name in enumerate(sorted(self.files)):
            # 线上的文件名不直接用作本地路径
            paths[name] = os.path.join(folder, "%d.bin" % index)
            with open(paths[name], "wb") as f:
                f.write(self.files[name])
        return problem_diff.Snapshot(self.fields, self.texts, self.cases, {DATA: paths})


class Online(Side):
    """线上的题目。hidden 为 None 表示这种 OJ 没有可见性设置；backup 是更新前要保存的 {文件名: 内容}。"""

    def __init__(self, fields, texts, files, cases=None, hidden=None, facts=(), warnings=(), backup=None):
        super().__init__(fields, texts, files, cases)
        self.hidden, self.warnings, self.backup = hidden, list(warnings), backup or {}
        self.facts = [{"label": label, "value": str(value)} for label, value in facts]
        if hidden is not None:
            self.facts.insert(0, {"label": "可见性", "value": "对选手隐藏" if hidden else "公开"})


def examine(oj, problem, files, pid, folder):
    """取回题目并比较，返回 (核对结果, Online)。folder 是还不存在的临时目录。"""
    mine = oj.local(problem, files)
    online = oj.online(pid, mine)
    changes, extras = problem_diff.compare(online.snapshot(os.path.join(folder, "online")), mine.snapshot(os.path.join(folder, "local")), newlines=True)
    mark = problem_diff.fingerprint(pid, online.hidden, online.digest(), mine.digest())
    return problem_diff.report(pid, oj.link(pid), changes, extras[DATA], online.facts, online.warnings, mark, len(mine.files), True), online


def back_up(oj, online, pid, folder, scratch):
    """保存线上原内容，返回备份的路径。"""
    source = os.path.join(scratch, "backup")
    os.makedirs(source)
    documents, files = {}, {}
    for index, (name, content) in enumerate(online.backup.items()):
        if isinstance(content, bytes):
            files[name] = os.path.join(source, "%d.bin" % index)
            with open(files[name], "wb") as f:
                f.write(content)
        else:
            documents[name] = content
    return problem_diff.write_backup(folder, "%s-%s" % (oj.LABEL.lower(), pid), documents, files)
