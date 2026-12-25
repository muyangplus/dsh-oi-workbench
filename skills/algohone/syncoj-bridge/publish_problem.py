#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_problem.py —— 把一道或多道题发布到 SyncOJ 的一个场次。

用法:
    export SYNCOJ_TOKEN='syncoj_……'
    python publish_problem.py --base http://192.168.1.10:8000 --check-login
    python publish_problem.py --base ... --list-contests
    python publish_problem.py --base ... --contest 3 --problem-dir apple pear --dry-run
    python publish_problem.py --base ... --contest 3 --problem-dir apple pear

流程:
    1. 生成 SyncOJ 原生包，多道题合成一个包
    2. 连接，确认服务器版本与场次
    3. 上传题目包，取得 SyncOJ 的导入预览并核对
    4. 写入场次，全部成功或全部不写

提示:
    - 访问令牌在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发，只用环境变量 SYNCOJ_TOKEN 提供。
    - --dry-run 会上传题目包来取得预览，SyncOJ 只暂存文件，不改动场次。
    - 场次里已有同名题目时需要 --allow-overwrite，场次进行中时需要 --allow-running，否则停止。
    - SyncOJ 不保存题面、样例与附件，请另行分发。
"""

import argparse
import json
import os
import re
import sys

from syncoj_api import TOKEN_DAYS, SyncojClient, SyncojError

HERE = os.path.dirname(os.path.abspath(__file__))
IDENT = re.compile(r"[A-Za-z0-9_-]{1,64}")
STATUS = {"draft": "未开始", "running": "进行中", "frozen": "封榜", "closed": "已结束", "finished": "已结束"}
KINDS = {"traditional": "传统题", "grader": "函数交互", "interactive": "交互题", "answer_only": "提交答案"}


class Refused(Exception):
    """不满足发布条件。"""


def connect(args):
    """返回 (客户端, 服务器版本)。"""
    token, password = os.environ.get("SYNCOJ_TOKEN", "").strip(), os.environ.get("SYNCOJ_PASSWORD", "")
    if args.print_login and args.user and password and not token:
        oj = SyncojClient(args.base, "")
        version = oj.require_integration()
        oj.sign_in(args.user, password)
        return oj, version
    if not token:
        raise Refused("需要环境变量 SYNCOJ_TOKEN，在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发")
    if not (token.isascii() and token.isprintable()):
        raise Refused("访问令牌含有无效字符，请重新复制")
    oj = SyncojClient(args.base, token)
    return oj, oj.require_integration()


def contest_row(contest):
    return {"id": contest["id"], "name": str(contest.get("name") or contest.get("slug") or contest["id"]),
            "status": str(contest.get("status") or "")}


def status_name(contest):
    return STATUS.get(contest["status"], contest["status"] or "状态未知")


def build(dirs):
    """返回 (打包提示, zip 内容)。"""
    sys.path.insert(0, os.path.join(HERE, "..", "generator"))
    from oj_targets import PackageError, build_syncoj_contest
    try:
        problems, content = build_syncoj_contest(dirs)
    except (PackageError, ValueError, OSError) as err:
        raise Refused("打包失败: %s" % err)
    # 最低版本由 require_integration 保证，不必再提示。
    return list(dict.fromkeys(note for p in problems for note in p.notes if not note.startswith("需要 SyncOJ"))), content


def review(preview, ident):
    """核对 SyncOJ 的预览，返回每道题的计划。"""
    problems, existing = preview.get("problems") or [], set(preview.get("existing_idents") or [])
    if not problems:
        raise Refused("SyncOJ 没有在题目包中找到题目")
    rows, broken = [], []
    for item in problems:
        name = ident or item["ident"]
        broken += ["%s: %s" % (name, entry["message"]) for entry in item.get("errors") or []]
        rows.append({
            "key": item["key"], "ident": name, "title": item.get("title") or "", "exists": name in existing,
            "kind": KINDS.get(item.get("problem_type"), item.get("problem_type") or ""),
            "timeMs": item.get("time_limit_ms"), "memoryMb": item.get("memory_limit_mb"),
            "cases": item.get("cases") or 0, "score": item.get("total_score") or 0,
            "warnings": [entry["message"] for entry in item.get("warnings") or []],
        })
    if broken:
        raise Refused("SyncOJ 无法导入: %s" % "；".join(broken))
    return rows


def describe(row):
    limits = [] if row["timeMs"] is None else ["%d ms" % row["timeMs"], "%s MB" % row["memoryMb"]]
    return "%s %s（%s）" % (row["ident"], row["title"], "，".join(
        [row["kind"], *limits, "%d 个测试点" % row["cases"], "%d 分" % row["score"], "覆盖已有题目" if row["exists"] else "新建"]))


def publish(args):
    print("[step 1/4] 生成题目包", flush=True)
    notes, content = build(args.problem_dir)
    print("[step 2/4] 连接 SyncOJ", flush=True)
    oj, _version = connect(args)
    contest = next((contest_row(c) for c in oj.contests() if c.get("id") == args.contest), None)
    if contest is None:
        raise Refused("没有找到场次 %d，它可能已被删除或归档，或者不在令牌的范围内" % args.contest)
    print("[step 3/4] 上传并核对", flush=True)
    preview = oj.preview(args.contest, "algohone.zip", content)
    rows = review(preview, args.ident)
    notes += [entry["message"] for entry in preview.get("warnings") or []]
    running = bool(preview.get("contest_in_progress"))

    print("场次: %s（%s）" % (contest["name"], "进行中" if running else status_name(contest)))
    for row in rows:
        print("  " + describe(row))
        for warning in row["warnings"]:
            print("    提示: " + warning)
    for note in notes:
        print("提示: " + note)
    if args.dry_run:
        plan = {"contest": contest, "inProgress": running, "problems": rows, "notes": notes}
        print("[preview] " + json.dumps(plan, ensure_ascii=False))
        print("[ok] 预演完成，场次没有改动")
        return
    overwritten = [row["ident"] for row in rows if row["exists"]]
    if overwritten and not args.allow_overwrite:
        raise Refused("场次中已有题目 %s，确认要覆盖时再加 --allow-overwrite" % "、".join(overwritten))
    if running and not args.allow_running:
        raise Refused("场次「%s」正在进行，确认要修改时再加 --allow-running" % contest["name"])

    print("[step 4/4] 写入场次", flush=True)
    items = [{"key": row["key"], "ident": row["ident"], "action": "update" if row["exists"] else "create"} for row in rows]
    try:
        result = oj.apply(args.contest, preview["token"], items, args.allow_overwrite and args.allow_running) or {}
    except SyncojError as err:
        if err.status is None:
            raise Refused("写入时连接中断，结果未知，请先到 SyncOJ 核对再重试: %s" % err)
        if err.code == "contest_in_progress":
            raise Refused("场次刚刚开始，没有写入。请重新预演，确认要修改进行中的场次后再发布")
        raise
    print("[ok] 已写入场次「%s」: 新建 %d 道，覆盖 %d 道" % (contest["name"], result.get("created", 0), result.get("updated", 0)))


def run(args):
    if args.check_login or args.list_contests:
        oj, version = connect(args)
        contests = [contest_row(c) for c in oj.contests()]
        if args.check_login:
            print("[ok] 令牌有效，SyncOJ %s，可以访问 %d 个场次" % (version, len(contests)))
            if args.print_login:
                print("[login] " + json.dumps({"token": oj.token}))
            return
        for contest in contests:
            print("%s\t%s\t%s" % (contest["id"], status_name(contest), contest["name"]))
        print("[contests] " + json.dumps(contests, ensure_ascii=False))
        print("[ok] 共 %d 个场次" % len(contests) if contests else "[ok] 没有可用的场次，请先在 SyncOJ 新建，并确认令牌包含它")
        return
    if not args.problem_dir or args.contest is None:
        raise Refused("需要 --problem-dir 与 --contest，场次 id 用 --list-contests 查看")
    if args.ident and len(args.problem_dir) > 1:
        raise Refused("--ident 只能用于一道题")
    if args.ident and not IDENT.fullmatch(args.ident):
        raise Refused("题目标识只能用字母、数字、_ 与 -: %s" % args.ident)
    publish(args)


def main():
    ap = argparse.ArgumentParser(description="发布题目到 SyncOJ 的场次")
    ap.add_argument("--base", required=True, help="SyncOJ 地址，用管理端口（默认 8000）")
    ap.add_argument("--problem-dir", nargs="+", default=None, help="题目目录，可以有多个")
    ap.add_argument("--contest", type=int, default=None, help="目标场次 id")
    ap.add_argument("--ident", default=None, help="覆盖题目标识，只用于一道题")
    ap.add_argument("--allow-overwrite", action="store_true", help="允许覆盖场次中的同名题目")
    ap.add_argument("--allow-running", action="store_true", help="允许修改正在进行的场次")
    ap.add_argument("--check-login", action="store_true", help="只确认令牌是否有效")
    ap.add_argument("--print-login", action="store_true", help="与 --check-login 一起使用，用管理员账号与环境变量 SYNCOJ_PASSWORD 签发 %d 天的访问令牌并输出，供面板保存" % TOKEN_DAYS)
    ap.add_argument("--user", default=None, help="管理员账号，只与 --print-login 一起使用")
    ap.add_argument("--list-contests", action="store_true", help="列出未归档的场次")
    ap.add_argument("--dry-run", action="store_true", help="只取得导入预览，不改动场次")
    args = ap.parse_args()
    try:
        run(args)
    except (Refused, SyncojError) as err:
        sys.exit("[error] %s" % err)


if __name__ == "__main__":
    main()
