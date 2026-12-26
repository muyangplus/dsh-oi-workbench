#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
update_problem.py —— 核对或更新 HOJ 上已发布的题目。

用法:
    export HOJ_PASSWORD='你的密码'

    # 取回线上题目，列出与本地的差异，不改动线上内容
    python update_problem.py --problem-dir apple --base https://hoj.example.com --user root

    # 核对无误后更新，确认码由上一条命令给出
    python update_problem.py --problem-dir apple --base https://hoj.example.com --user root \\
        --apply --expect <确认码>

说明:
    - 更新标题、题面、标签、评测设置、分值与测试数据。编号、可见性、语言、代码模板与提交记录不变。
    - 更新前把线上原内容存到 ~/.algohone/backups。
    - HOJ 更新数据时会整套替换，线上多出的测试数据文件一定会被删除。
    - 需要超级管理员或题目管理员权限，或者是题目的作者。
    - 题目在团队中时加 --gid <团队 ID>，需要是题目的作者或团队的超级管理员。
    - HOJ 不会自动重测已有的提交，需要时请到后台重测。
"""

import argparse
import itertools
import os
import sys
import tempfile

from hoj_api import HojError
from publish_problem import add_account_arguments, connect
from remote_problem import back_up, examine, load_local, problem_diff, update
from team import add_team_argument

STEPS = 5


def run(args, tmp):
    print(f"[step 1/{STEPS}] 校验题目")
    spec, _, _ = load_local(args.problem_dir, args.problem_id)
    if not spec.get("pid"):
        sys.exit("[error] 不知道线上的题目编号：请在 spec.json 填写 pid，或用 --problem-id 指定")
    print(f"[step 2/{STEPS}] 登录")
    oj = connect(args)
    serial = itertools.count()

    def look():
        return examine(oj, args.problem_dir, args.problem_id, os.path.join(tmp, "look-%d" % next(serial)), args.gid)

    def first_look():
        print(f"[step 3/{STEPS}] 取回线上题目并比较")
        return look()

    def apply(sides, result):
        print(f"[step 4/{STEPS}] 备份并更新")
        remote = sides[0]
        if remote.failure:
            sys.exit(f"[error] 没有取回线上的测试数据，无法备份，未更新。原因: {remote.failure}")
        backup = back_up(remote, args.backup_dir or problem_diff.default_backup_dir(), result["pid"])
        print(f"[info] 原内容已备份: {backup}")
        try:
            update(sides, args.problem_dir, result, tmp)
        except HojError as e:
            sys.exit(f"[error] 更新失败，请重新查看差异；原内容备份在 {backup}。原因: {e}")
        return backup

    problem_diff.run_update(args, STEPS, first_look, look, apply)


def main():
    ap = argparse.ArgumentParser(description="核对或更新 HOJ 上已发布的题目")
    add_account_arguments(ap)
    ap.add_argument("--problem-dir", required=True, help="题目目录")
    ap.add_argument("--problem-id", default=None, help="线上的题目 ID，缺省用 spec.json 的 pid")
    add_team_argument(ap)
    problem_diff.add_update_arguments(ap)
    args = ap.parse_args()
    try:
        with tempfile.TemporaryDirectory(prefix="hoj-update-") as tmp:
            run(args, tmp)
    except HojError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
