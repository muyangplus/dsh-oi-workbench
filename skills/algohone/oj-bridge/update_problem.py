#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
update_problem.py —— 核对或更新 DOMjudge、QDUOJ 或 UOJ 上已发布的题目。

用法:
    export QDUOJ_PASSWORD='你的密码'          # DOMjudge 用 DOMJUDGE_PASSWORD，UOJ 用 UOJ_PASSWORD

    # 取回线上题目，列出与本地的差异，不改动线上内容
    python update_problem.py --oj qduoj --base https://oj.example.com --user admin --problem-dir apple

    # 核对无误后更新，确认码由上一条命令给出
    python update_problem.py --oj qduoj --base https://oj.example.com --user admin --problem-dir apple \\
        --apply --expect <确认码>

说明:
    - 更新会用本地的标题、题面、标签、评测设置与测试数据整体替换线上内容。编号、可见性与提交记录不变。
    - 更新前把线上原内容存到 ~/.algohone/backups。UOJ 不提供数据下载，它的备份不含测试数据。
    - 已有的提交不会自动重测。
"""

import argparse
import itertools
import os
import sys
import tempfile

from oj_session import OjError
from publish_problem import CLIENTS, add_account_arguments, build, connect
from remote_problem import back_up, examine, problem_diff

STEPS = 5


def run(args, tmp):
    print("[step 1/%d] 打包" % STEPS, flush=True)
    problem, files, content = build(args.problem_dir, args.oj)
    kind = CLIENTS[args.oj]
    if kind.ASSIGNS_ID and not args.problem_id:
        raise OjError("需要用 --problem-id 写明 %s 上的题目编号" % kind.LABEL)
    pid = kind.check(problem, files, args.problem_id or problem.code)
    print("[step 2/%d] 登录" % STEPS, flush=True)
    oj = connect(args)
    serial = itertools.count()

    def look():
        return examine(oj, problem, files, pid, os.path.join(tmp, "look-%d" % next(serial)))

    def first_look():
        print("[step 3/%d] 取回线上题目并比较" % STEPS, flush=True)
        return look()

    def apply(online, result):
        print("[step 4/%d] 备份并更新" % STEPS, flush=True)
        backup = back_up(oj, online, pid, args.backup_dir or problem_diff.default_backup_dir(), tmp)
        print("[info] 原内容已备份: %s" % backup)
        try:
            notes = oj.replace(problem, files, content, pid)
        except OjError as err:
            raise OjError("更新中断，线上可能只更新了一部分。请重新查看差异后再更新；原内容备份在 %s。原因: %s" % (backup, err)) from None
        for note in notes:
            print("[note] " + note)
        return backup

    problem_diff.run_update(args, STEPS, first_look, look, apply)


def main():
    ap = argparse.ArgumentParser(description="核对或更新 DOMjudge、QDUOJ 或 UOJ 上已发布的题目")
    add_account_arguments(ap)
    ap.add_argument("--problem-dir", required=True, help="题目目录")
    ap.add_argument("--problem-id", default=None, help="线上的题目编号，默认取 spec.json 的 pid；UOJ 必须填写")
    problem_diff.add_update_arguments(ap)
    args = ap.parse_args()
    try:
        with tempfile.TemporaryDirectory(prefix="oj-update-") as tmp:
            run(args, tmp)
    except OjError as err:
        sys.exit("[error] %s" % err)


if __name__ == "__main__":
    main()
