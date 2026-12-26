#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
list_languages.py —— 列出 QDUOJ 上可以提交的语言，用来设置语言映射。只读取，不改动线上内容。

用法:
    export QDUOJ_PASSWORD='你的密码'
    python list_languages.py --oj qduoj --base https://oj.example.com --user root

DOMjudge 与 UOJ 不能随题目写入允许的语言，不需要映射。
"""

import argparse
import sys

from oj_session import OjError
from publish_problem import CLIENTS, add_account_arguments, connect, oj_languages


def main():
    ap = argparse.ArgumentParser(description="列出 QDUOJ 上可以提交的语言")
    add_account_arguments(ap)
    args = ap.parse_args()
    try:
        if not CLIENTS[args.oj].LIMITS_LANGUAGES:
            raise OjError("%s 不能随题目写入允许的语言，不需要映射" % CLIENTS[args.oj].LABEL)
        online = connect(args).languages()
    except OjError as err:
        sys.exit("[error] %s" % err)
    oj_languages.report(online)


if __name__ == "__main__":
    main()
