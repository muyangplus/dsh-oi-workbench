#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_ids.py —— 列出 DOMjudge 或 QDUOJ 上已有的题目编号，用来给新题目排号。只读取，不改动线上内容。

用法:
    export DOMJUDGE_PASSWORD='你的密码'          # QDUOJ 用 QDUOJ_PASSWORD
    python list_ids.py --oj domjudge --base https://judge.example.com --user admin

UOJ 自己分配编号，不需要排号。
"""

import argparse
import json
import sys

from oj_session import OjError
from publish_problem import CLIENTS, add_account_arguments, connect


def main():
    ap = argparse.ArgumentParser(description="列出 DOMjudge 或 QDUOJ 上已有的题目编号")
    add_account_arguments(ap)
    args = ap.parse_args()
    try:
        if CLIENTS[args.oj].ASSIGNS_ID:
            raise OjError("%s 自己分配编号，不需要排号" % CLIENTS[args.oj].LABEL)
        ids = connect(args).ids()
    except OjError as err:
        sys.exit("[error] %s" % err)
    print("[ids] " + json.dumps(ids, ensure_ascii=False))
    print("[ok] 有 %d 道题" % len(ids))


if __name__ == "__main__":
    main()
