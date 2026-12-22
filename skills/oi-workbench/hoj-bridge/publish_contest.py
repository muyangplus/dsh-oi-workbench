#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_contest.py —— 在 HOJ 上创建比赛，并加入已经发布的题目。

用法:
    python publish_contest.py --base https://hoj.example.com --user root \
        --title "OI 模拟赛" --start 2026-03-01T08:30 --duration 3.5 --rule oi --pids T1 T2 T3

流程:
    1. 核对参数
    2. 登录
    3. 按展示编号查找全部题目，有一道不存在就停止，不创建比赛
    4. 创建比赛，默认对选手隐藏
    5. 按顺序加入题目，展示编号为 A、B、C……

提示:
    - 凭据用环境变量 HOJ_PASSWORD 或 HOJ_TOKEN 提供，不要写在命令行里。
    - --dry-run 只打印计划，不发请求，也不需要凭据。
    - 开始时间按运行本脚本的电脑的时区理解，提交时换算为 UTC。
    - 加题中途失败时，比赛会留在 HOJ 上（隐藏），错误信息中有比赛 id。
"""

import argparse
import os
import re
import sys
from datetime import datetime, timedelta, timezone

from hoj_api import HojClient, HojError

CONTEST_TYPES = {"acm": 0, "oi": 1}
PAGE = 100


def connect(args):
    token = args.token or os.environ.get("HOJ_TOKEN")
    password = args.password or os.environ.get("HOJ_PASSWORD")
    if args.cookie:
        oj = HojClient(args.base, cookie=args.cookie)
    elif token:
        oj = HojClient(args.base, token=token)
    elif args.user and password:
        oj = HojClient(args.base, username=args.user, password=password)
    else:
        sys.exit("[error] 需要 --user 与环境变量 HOJ_PASSWORD，或环境变量 HOJ_TOKEN")
    me = oj.me or oj.login_with_token(attempts=1) or {}
    if not me.get("uid"):
        sys.exit("[error] HOJ 没有返回当前账号的 uid，无法创建比赛")
    return oj, me


def find_problem(oj, display_id):
    """按展示编号查找题目，返回数据库 id。关键字查询是模糊匹配，所以要逐条比较。"""
    page = 1
    while True:
        result = oj.list_problems(limit=PAGE, current_page=page, keyword=display_id) or {}
        records = result.get("records") or []
        for record in records:
            if str(record.get("problemId", "")).lower() == display_id.lower():
                return record["id"]
        if len(records) < PAGE:
            return None
        page += 1


def contest_ids(oj, title):
    records = (oj.list_contests(limit=PAGE, keyword=title) or {}).get("records") or []
    return {record["id"] for record in records if record.get("title") == title}


def display_letter(index):
    letters = ""
    index += 1
    while index:
        index, rest = divmod(index - 1, 26)
        letters = chr(65 + rest) + letters
    return letters


def publish(args, start):
    print("[step 1/5] 核对参数")
    begin = start.astimezone()
    print(f"[plan] 比赛: {args.title}  赛制={args.rule.upper()}  时长={args.duration:g} 小时  可见={'是' if args.visible else '否'}")
    print(f"[plan] 开始: {begin:%Y-%m-%d %H:%M}（本机时区 UTC{begin:%z}）")
    print(f"[plan] 题目: {'、'.join(f'{display_letter(i)}={pid}' for i, pid in enumerate(args.pids))}")
    print(f"[plan] 目标: {args.base}")
    if args.dry_run:
        print("[dry-run] 未发送任何请求")
        return

    print("[step 2/5] 登录")
    oj, me = connect(args)

    print("[step 3/5] 查找题目")
    found = [find_problem(oj, pid) for pid in args.pids]
    missing = [pid for pid, key in zip(args.pids, found) if key is None]
    if missing:
        sys.exit(f"[error] HOJ 上没有这些题目，未创建比赛: {'、'.join(missing)}。请先发布题目，或填写实际编号")

    print("[step 4/5] 创建比赛")
    before = contest_ids(oj, args.title)
    iso = lambda moment: moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    seconds = round(args.duration * 3600)
    oj.add_contest({
        "title": args.title, "description": args.content or args.title,
        "type": CONTEST_TYPES[args.rule], "auth": 0, "pwd": "", "visible": args.visible,
        "startTime": iso(begin), "endTime": iso(begin + timedelta(seconds=seconds)), "duration": seconds,
        "sealRank": False, "autoRealRank": True, "openPrint": False, "openAccountLimit": False,
        "rankShowName": "username", "starAccount": [], "openRank": False,
        "oiRankScoreType": "Recent", "allowEndSubmit": False,
        "uid": me["uid"], "author": me.get("username") or args.user,
    })
    # 创建接口不返回 id，用创建前后的差别找出新比赛
    created = contest_ids(oj, args.title) - before
    if len(created) != 1:
        sys.exit("[error] 已提交，但没有找到新建的比赛，题目未加入。请到 HOJ 后台核对，不要直接重试")
    cid = created.pop()

    print("[step 5/5] 加入题目")
    for index, (pid, key) in enumerate(zip(args.pids, found)):
        try:
            oj.add_contest_problem_from_public({"pid": key, "cid": cid, "displayId": display_letter(index)})
        except HojError as e:
            sys.exit(f"[error] 比赛已创建（id={cid}），但加入题目 {pid} 失败，之后的题目未加入。请到 HOJ 后台补齐: {e}")
    print(f"[ok] 已创建比赛: {oj.base}/contest/{cid}  id={cid}")
    if not args.visible:
        print("[note] 比赛目前对选手隐藏，核对后请在 HOJ 后台打开可见")
    print("[note] 私有题目在比赛中能否打开没有在真实 HOJ 上验证过，请用选手账号试一次")


def main():
    ap = argparse.ArgumentParser(description="在 HOJ 上创建比赛并加入题目")
    ap.add_argument("--base", required=True)
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="建议改用环境变量 HOJ_PASSWORD")
    ap.add_argument("--token", default=None, help="建议改用环境变量 HOJ_TOKEN")
    ap.add_argument("--cookie", default=None)
    ap.add_argument("--title", required=True)
    ap.add_argument("--start", required=True, help="开始时间 YYYY-MM-DDTHH:MM")
    ap.add_argument("--duration", type=float, required=True, help="时长（小时）")
    ap.add_argument("--rule", default="oi", choices=sorted(CONTEST_TYPES))
    ap.add_argument("--pids", nargs="+", required=True, help="题目展示编号，按出场顺序")
    ap.add_argument("--content", default="", help="比赛说明，缺省用标题")
    ap.add_argument("--visible", action="store_true", help="创建后立即对选手可见")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", args.start):
        ap.error("--start 格式应为 YYYY-MM-DDTHH:MM")
    if args.duration <= 0:
        ap.error("--duration 必须大于 0")
    try:
        start = datetime.strptime(args.start, "%Y-%m-%dT%H:%M")
    except ValueError:
        ap.error(f"开始时间无效: {args.start}")
    try:
        publish(args, start)
    except HojError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
