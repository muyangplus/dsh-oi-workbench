#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_languages.py —— 列出 HOJ 上可以提交的语言，用来设置语言映射。只读取，不改动线上内容。

用法:
    export HOJ_PASSWORD='你的密码'
    python list_languages.py --base https://hoj.example.com --user root

只列出 HOJ 自己的语言，不含远程评测使用的其他 OJ 的语言。
"""

import argparse
import sys

from hoj_api import HojError
from publish_problem import add_account_arguments, connect
from remote_problem import language_ids, oj_languages


def main():
    ap = argparse.ArgumentParser(description="列出 HOJ 上可以提交的语言")
    add_account_arguments(ap)
    args = ap.parse_args()
    try:
        found = language_ids(connect(args))
    except HojError as e:
        sys.exit(f"[error] {e}")
    oj_languages.report([{"id": name, "name": name, "command": entry.get("compileCommand") or ""} for name, entry in found.items()])


if __name__ == "__main__":
    main()
