#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_ids.py —— 列出 HOJ 上已有的题目编号，用来给新题目排号。只读取，不改动线上内容。

用法:
    export HOJ_PASSWORD='你的密码'
    python list_ids.py --base https://hoj.example.com --user root [--gid 1]

从其他 OJ 导入的远程题目不列出。用 --gid 指定团队时，只列出团队中的题目，编号不含团队简称。
"""

import argparse
import json
import sys

from hoj_api import HojError
from publish_problem import add_account_arguments, connect
from team import add_team_argument, open_place


def main():
    ap = argparse.ArgumentParser(description="列出 HOJ 上已有的题目编号")
    add_account_arguments(ap)
    add_team_argument(ap)
    args = ap.parse_args()
    try:
        ids = open_place(connect(args), args.gid).problem_ids()
    except HojError as e:
        sys.exit(f"[error] {e}")
    print("[ids] " + json.dumps(ids, ensure_ascii=False))
    print(f"[ok] 有 {len(ids)} 道题")


if __name__ == "__main__":
    main()
