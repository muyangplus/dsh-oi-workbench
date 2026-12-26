#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_languages.py —— 列出 Hydro 上可以提交的语言，用来设置语言映射。只读取，不改动线上内容。

用法:
    export HYDRO_PASSWORD='你的密码'
    python list_languages.py --base https://hydro.example.com --user root

语言来自 Hydro 的「评测机状态」页，管理员设为隐藏的语言不会列出。
"""

import argparse
import sys

from hydro_api import HydroError
from publish_problem import add_account_arguments, client, oj_languages


def main():
    ap = argparse.ArgumentParser(description="列出 Hydro 上可以提交的语言")
    add_account_arguments(ap)
    args = ap.parse_args()
    try:
        oj_languages.report(client(args).list_languages())
    except HydroError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
