#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
update_problem.py —— 核对或更新 Hydro 上已发布的题目。

用法:
    export HYDRO_PASSWORD='你的密码'

    # 取回线上题目，列出与本地的差异，不改动线上内容
    python update_problem.py --problem-dir apple --base https://hydro.example.com --user root

    # 核对无误后更新，确认码由上一条命令给出
    python update_problem.py --problem-dir apple --base https://hydro.example.com --user root \\
        --apply --expect <确认码>

说明:
    - 更新标题、题面、标签、难度、评测设置、测试数据与附加文件。编号、可见性、提交记录与网页上的其他设置不变。
    - 更新前把线上原内容存到 ~/.algohone/backups。
    - 线上多出的测试数据文件默认保留，加 --delete-extra 才删除。
    - Hydro 不会自动重测已有的提交，需要时请到网页上重测。
"""

import argparse
import itertools
import os
import sys
import tempfile

from hydro_api import HydroError
from publish_problem import add_account_arguments, client, oj_languages, package_problem
from remote_problem import back_up, examine, problem_diff, update

STEPS = 5


def run(args, tmp):
    print(f"[step 1/{STEPS}] 打包")
    package, _, pid = package_problem(args, tmp, {"pid": args.pid} if args.pid else {})
    if not pid:
        sys.exit("[error] 不知道线上的题目编号：请在 spec.json 填写 pid，或用 --pid 指定")
    print(f"[step 2/{STEPS}] 登录")
    oj = client(args)
    serial = itertools.count()

    def look():
        folder = os.path.join(tmp, "look-%d" % next(serial))
        return examine(oj, package, pid, folder)

    def first_look():
        print(f"[step 3/{STEPS}] 取回线上题目并比较")
        return look()

    def apply(sides, result):
        remote, local = sides
        print(f"[step 4/{STEPS}] 备份并更新")
        backup = back_up(remote, result, args.delete_extra, args.backup_dir or problem_diff.default_backup_dir())
        print(f"[info] 原内容已备份: {backup}")
        try:
            update(remote, local, result, args.delete_extra, tmp)
        except HydroError as e:
            sys.exit(f"[error] 更新中断，线上可能只更新了一部分。请重新查看差异后再更新；原内容备份在 {backup}。原因: {e}")
        return backup

    problem_diff.run_update(args, STEPS, first_look, look, apply)


def main():
    ap = argparse.ArgumentParser(description="核对或更新 Hydro 上已发布的题目")
    ap.add_argument("zip_path", nargs="?", help="build_package.py 生成的题目包")
    ap.add_argument("--problem-dir", default=None, help="题目目录（自动打包）")
    add_account_arguments(ap)
    ap.add_argument("--pid", default=None, help="线上的题目编号，缺省用 spec.json 的 pid")
    oj_languages.add_argument(ap)
    problem_diff.add_update_arguments(ap)
    args = ap.parse_args()
    if bool(args.zip_path) == bool(args.problem_dir):
        ap.error("需要题目包路径或 --problem-dir，二选一")
    if args.languages and not args.problem_dir:
        ap.error("--languages 需要与 --problem-dir 一起使用")
    try:
        with tempfile.TemporaryDirectory(prefix="hydro-update-") as tmp:
            run(args, tmp)
    except HydroError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
