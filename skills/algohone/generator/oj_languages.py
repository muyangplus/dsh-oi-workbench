#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
oj_languages.py —— 本地语言与 OJ 上的语言怎样对应。

对应关系由发布脚本的 --languages 给出，是一段 JSON：
    {"submit": ["cpp", "python"], "ids": {"cpp": ["C++ With O2"], "python": ["PyPy3", "Python3"]}}

submit 是新题目允许选手提交的本地语言，ids 是每种本地语言在 OJ 上的编号，两处都使用 languages.py 中的 key。
可用的编号由各 OJ 目录中的 list_languages.py 列出。没有给出 --languages 时，发布的结果不变。

用法（供其他脚本使用）:
    chosen = parse('{"submit": ["cpp"], "ids": {"cpp": ["C++ With O2"]}}')
    chosen.allowed("std/std.cpp")        ["C++ With O2"]
"""

import argparse
import json
from dataclasses import dataclass

from languages import LANGUAGES, language_of

KEYS = tuple(language.key for language in LANGUAGES)


@dataclass(frozen=True)
class LanguageMap:
    submit: tuple
    ids: dict

    def allowed(self, std=None):
        """新题目允许提交的 OJ 语言，不重复。标程的语言总是允许，否则标程自己也无法提交。"""
        language = language_of(std) if std else None
        wanted = [key for key in KEYS if key in self.submit or (language is not None and key == language.key)]
        return list(dict.fromkeys(name for key in wanted for name in self.ids.get(key, ())))

    def translate(self, names):
        """题目自己写明的语言。与本地语言同名的换成映射中的编号，其余是 OJ 上的名称，保持不变。"""
        keys = {language.name: language.key for language in LANGUAGES}
        return list(dict.fromkeys(name for wanted in names for name in self.ids.get(keys.get(wanted)) or (wanted,)))

    def notes(self, allowed, std, options, expected):
        """映射与题目不相配的地方。expected 是与编译选项一致的 C++ 编号，OJ 上没有时为 None。"""
        notes = []
        language = language_of(std) if std else None
        if language is not None and not self.ids.get(language.key):
            notes.append("标程使用 %s，但连接的语言映射中没有对应的语言，标程将无法提交" % language.name)
        if not options.usual and expected and expected not in allowed:
            notes.append("题目按 -std=%s -%s 验证，允许提交的语言中没有与它一致的 %s" % (options.standard, options.optimize, expected))
        return notes


def parse(text):
    """命令行参数的内容转成 LanguageMap，供 argparse 使用。"""
    try:
        value = json.loads(text)
        submit, ids = value["submit"], value["ids"]
        valid = isinstance(submit, list) and isinstance(ids, dict) and set(submit) | set(ids) <= set(KEYS) and all(
            isinstance(names, list) and all(isinstance(name, str) and name for name in names) for names in ids.values())
    except (ValueError, KeyError, TypeError):
        valid = False
    if not valid:
        raise argparse.ArgumentTypeError('应为 {"submit": ["cpp"], "ids": {"cpp": ["OJ 上的编号"]}}，语言可以是 %s' % "、".join(KEYS))
    return LanguageMap(tuple(submit), {key: tuple(names) for key, names in ids.items()})


def add_argument(ap):
    ap.add_argument("--languages", type=parse, default=None, metavar="JSON",
                    help="本地语言与 OJ 语言的对应关系，格式见 generator/oj_languages.py；可用的语言用 list_languages.py 列出")


def missing(names, online):
    """OJ 上已经没有的编号。"""
    known = {entry["id"] for entry in online}
    return [name for name in names if name not in known]


def report(online):
    """list_languages.py 的输出。"""
    print("[languages] " + json.dumps(online, ensure_ascii=False))
    print("[ok] 有 %d 种语言" % len(online))
