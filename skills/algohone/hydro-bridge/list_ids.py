#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_ids.py —— 列出 Hydro 一个域中已有的题目编号，用来给新题目排号。只读取，不改动线上内容。

用法:
    export HYDRO_PASSWORD='你的密码'
    python list_ids.py --base https://hydro.example.com --user root

没有自定义编号的题目不列出。账号看不到的隐藏题目也不会列出，发布时仍会再检查一次编号是否被占用。
"""

import argparse
import json
import sys

from hydro_api import HydroError
from publish_problem import add_account_arguments, client


def main():
    ap = argparse.ArgumentParser(description="列出 Hydro 上已有的题目编号")
    add_account_arguments(ap)
    args = ap.parse_args()
    try:
        oj = client(args)
        oj.check_access()
        ids = oj.list_pids()
    except HydroError as e:
        sys.exit(f"[error] {e}")
    print("[ids] " + json.dumps(ids, ensure_ascii=False))
    print(f"[ok] 域 {oj.domain} 中有 {len(ids)} 个自定义编号")


if __name__ == "__main__":
    main()
