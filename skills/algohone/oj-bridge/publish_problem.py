#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_problem.py —— 把题目发布到 DOMjudge、QDUOJ 或 UOJ 社区版。

用法:
    export DOMJUDGE_PASSWORD='你的密码'          # QDUOJ 用 QDUOJ_PASSWORD，UOJ 用 UOJ_PASSWORD
    python publish_problem.py --oj domjudge --base https://judge.example.com --user admin --check-login
    python publish_problem.py --oj domjudge --base ... --user admin --problem-dir apple --dry-run
    python publish_problem.py --oj domjudge --base ... --user admin --problem-dir apple

    # 覆盖已有的题目；加 --dry-run 时会登录并显示将被覆盖的是哪一道
    python publish_problem.py --oj uoj --base ... --user root --problem-dir apple --problem-id 12 --overwrite --dry-run

流程:
    1. 生成目标 OJ 的题目包
    2. 登录，确认账号有权管理题目
    3. 上传；默认只新建，编号已存在时停止
    4. 取回线上内容，核对各 OJ 能读到的部分

提示:
    - 密码只用环境变量提供。
    - 不带 --overwrite 的 --dry-run 不发送请求，也不需要密码。
    - 覆盖不会备份线上内容。
"""

import argparse
import json
import os
import sys

from domjudge_api import Domjudge
from oj_session import OjError
from qduoj_api import Qduoj
from uoj_api import Uoj

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))

CLIENTS = {"domjudge": Domjudge, "qduoj": Qduoj, "uoj": Uoj}


def password_of(oj):
    # 逐个写出名字，方便查找
    return {"domjudge": os.environ.get("DOMJUDGE_PASSWORD"), "qduoj": os.environ.get("QDUOJ_PASSWORD"),
            "uoj": os.environ.get("UOJ_PASSWORD")}[oj] or ""


def connect(args):
    password = password_of(args.oj)
    if not args.user or not password:
        raise OjError("需要 --user 与环境变量 %s_PASSWORD" % args.oj.upper())
    client = CLIENTS[args.oj](args.base, args.user, password)
    print("[ok] " + client.login(), flush=True)
    return client


def build(problem_dir, target):
    """返回 (题目, {包内路径: 内容}, zip 内容)。"""
    import oj_targets
    import verify_oj_package
    try:
        problem = oj_targets.load_problem(problem_dir)
        files = oj_targets.build_files(problem, target)
    except (oj_targets.PackageError, ValueError, OSError) as err:
        raise OjError("打包失败: %s" % err) from None
    content = oj_targets.zip_bytes(files)
    errors = verify_oj_package.verify(content, target)
    if errors:
        raise OjError("题目包没有通过校验: %s" % "；".join(errors))
    return problem, files, content


def publish(args):
    kind = CLIENTS[args.oj]
    print("[step 1/4] 打包", flush=True)
    problem, files, content = build(args.problem_dir, args.oj)
    if kind.ASSIGNS_ID:
        if args.overwrite and not args.problem_id:
            raise OjError("覆盖 %s 上的题目需要写明编号" % kind.LABEL)
        if args.problem_id and not args.overwrite:
            raise OjError("%s 的新题目由它自己分配编号，请不要填写编号；要修改已有题目请选择覆盖" % kind.LABEL)
    pid = kind.check(problem, files, args.problem_id or ("" if kind.ASSIGNS_ID else problem.code))
    print("[plan] 题目: %s  编号=%s  %d 个测试点  %d ms  %d MB" % (
        problem.title, pid or "(由 %s 分配)" % kind.LABEL, len(problem.cases), problem.time_ms, problem.memory_mb))
    print("[plan] 目标: %s  题目包 %.0f KiB" % (args.base, len(content) / 1024))
    # 这几条是给手动导入的人看的
    for note in problem.notes:
        if "粘贴" not in note:
            print("[note] " + note)
    if args.dry_run and not args.overwrite:
        print("[dry-run] 未发送任何请求")
        return

    print("[step 2/4] 登录", flush=True)
    oj = connect(args)
    if args.overwrite:
        target = oj.describe(pid)
        print("[plan] 将覆盖: " + target)
        if args.dry_run:
            print("[ok] 将覆盖 %s。线上没有改动" % target)
            return

    print("[step 3/4] %s" % ("覆盖" if args.overwrite else "上传"), flush=True)
    if args.overwrite:
        pid, notes = oj.replace(problem, files, content, pid)
    else:
        pid, notes = oj.create(problem, files, content, pid, args.hidden)
    print("[published] " + json.dumps({"pid": pid}, ensure_ascii=False), flush=True)
    for note in notes:
        print("[note] " + note)

    print("[step 4/4] 核对", flush=True)
    hidden = None if args.overwrite else args.hidden
    done = "%s: %s" % ("已覆盖" if args.overwrite else "已发布", oj.link(pid))
    try:
        issues, checked = oj.verify(problem, files, pid, hidden)
    except OjError as err:
        print("[ok] %s，编号 %s。没有完成核对: %s" % (done, pid, err))
        return
    for issue in issues:
        print("[warn] 线上内容与本地不同: " + issue)
    if not args.overwrite:
        hint = oj.next_step(pid, args.hidden)
        if hint:
            print("[note] " + hint)
    print("[ok] %s，编号 %s。%s" % (done, pid, "有 %d 处与本地不同，请到网页核对" % len(issues) if issues else checked))


def main():
    ap = argparse.ArgumentParser(description="发布题目到 DOMjudge、QDUOJ 或 UOJ 社区版")
    ap.add_argument("--oj", required=True, choices=sorted(CLIENTS))
    ap.add_argument("--base", required=True, help="OJ 的首页地址")
    ap.add_argument("--user", default=None, help="管理员账号")
    ap.add_argument("--problem-dir", default=None, help="题目目录")
    ap.add_argument("--problem-id", default=None, help="题目编号，默认取 spec.json 的 pid；UOJ 只在覆盖时使用")
    ap.add_argument("--hidden", action="store_true", help="对选手隐藏；DOMjudge 的题目在加入比赛前总是看不到")
    ap.add_argument("--overwrite", action="store_true", help="覆盖已有题目，编号与可见性不变，不备份")
    ap.add_argument("--check-login", action="store_true", help="只确认账号能否管理题目")
    ap.add_argument("--dry-run", action="store_true", help="不改动线上内容")
    args = ap.parse_args()
    if not args.check_login and not args.problem_dir:
        ap.error("需要 --problem-dir")
    try:
        if args.check_login:
            connect(args)
        else:
            publish(args)
    except OjError as err:
        sys.exit("[error] %s" % err)


if __name__ == "__main__":
    main()
