#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_contest.py —— 在 DOMjudge、QDUOJ 或 UOJ 上创建比赛，并加入已经发布的题目。

用法:
    export QDUOJ_PASSWORD='你的密码'          # DOMjudge 用 DOMJUDGE_PASSWORD，UOJ 用 UOJ_PASSWORD
    python publish_contest.py --oj qduoj --base https://oj.example.com --user admin \
        --title "OI 模拟赛" --start 2026-03-01T08:30 --duration 3.5 --rule oi --pids T1 T2 T3 --dry-run

流程:
    1. 核对参数
    2. 登录
    3. 按编号查找全部题目，有一道不存在或不能使用就停止，不创建比赛
    4. 创建比赛并加入题目，再读取一次，确认题目都已加入

提示:
    - 密码只用环境变量提供。
    - --dry-run 只打印计划，不发请求，也不需要密码。
    - 开始时间按运行本脚本的电脑的时区理解，提交时会换算。
    - 加题中途失败时，比赛会留在 OJ 上，错误信息中有它的编号。
"""

import argparse
import os
import re
import sys
from datetime import datetime, timedelta

from oj_session import OjError
from publish_problem import CLIENTS, add_account_arguments, connect

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
from spec_support import letter  # noqa: E402

RULES = {"oi": "OI", "ioi": "IOI", "acm": "ACM"}


class Plan:
    """要创建的比赛。labels 是各题在比赛中的题号。"""

    def __init__(self, title, content, begin, minutes, rule, pids, slug):
        self.title, self.content, self.rule, self.pids, self.slug = title, content or title, rule, pids, slug
        self.begin, self.minutes, self.end = begin, minutes, begin + timedelta(minutes=minutes)
        self.labels = [letter(index) for index in range(len(pids))]


def slug_of(text, begin):
    """比赛的英文标识，只有 DOMjudge 使用；加上日期，同一个比赛计划可以用在不同的日子。"""
    name = re.sub(r"[^A-Za-z0-9_-]+", "-", text or "").strip("-")
    return "%s-%s" % (name[:40] or "contest", begin.strftime("%Y%m%d"))


def publish(args, plan):
    kind = CLIENTS[args.oj]
    print("[step 1/4] 核对参数", flush=True)
    kind.check_contest(plan)
    print("[plan] 比赛: %s  赛制=%s  时长=%g 小时" % (plan.title, RULES[plan.rule], plan.minutes / 60))
    print("[plan] 开始: %s（本机时区 UTC%s）" % (plan.begin.strftime("%Y-%m-%d %H:%M"), plan.begin.strftime("%z")))
    print("[plan] 题目: %s" % "、".join("%s=%s" % pair for pair in zip(plan.labels, plan.pids)))
    if kind.CONTEST_TEXT:
        print("[plan] 说明: %s" % plan.content)
    print("[plan] 目标: %s" % args.base)
    for note in kind.contest_notes(plan):
        print("[note] " + note)
    if plan.end <= datetime.now().astimezone():
        raise OjError("比赛的结束时间已经过去，请检查开始时间")
    if args.dry_run:
        print("[dry-run] 未发送任何请求")
        return

    print("[step 2/4] 登录", flush=True)
    oj = connect(args)
    print("[step 3/4] 查找题目", flush=True)
    found = oj.contest_problems(plan)
    missing = [pid for pid, entry in zip(plan.pids, found) if entry is None]
    if missing:
        raise OjError("%s 上没有这些题目，未创建比赛: %s。请先发布题目，或填写实际编号" % (kind.LABEL, "、".join(missing)))
    print("[step 4/4] 创建比赛并加入题目", flush=True)
    cid, url, notes = oj.create_contest(plan, found)
    for note in notes:
        print("[note] " + note)
    print("[ok] 已创建比赛: %s  id=%s" % (url, cid))


def main():
    ap = argparse.ArgumentParser(description="在 DOMjudge、QDUOJ 或 UOJ 上创建比赛并加入题目")
    add_account_arguments(ap)
    ap.add_argument("--title", required=True)
    ap.add_argument("--start", required=True, help="开始时间 YYYY-MM-DDTHH:MM")
    ap.add_argument("--duration", type=float, required=True, help="时长（小时），精确到分钟")
    ap.add_argument("--rule", required=True, choices=sorted(RULES), help="DOMjudge 只有 acm，QDUOJ 有 oi 与 acm，UOJ 有 oi 与 ioi")
    ap.add_argument("--pids", nargs="+", required=True, help="题目编号，按出场顺序")
    ap.add_argument("--content", default="", help="比赛说明，默认用标题；只有 QDUOJ 使用")
    ap.add_argument("--slug", default="", help="比赛的英文标识，会加上日期；只有 DOMjudge 使用")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", args.start):
        ap.error("--start 格式应为 YYYY-MM-DDTHH:MM")
    minutes = round(args.duration * 60)
    if minutes <= 0:
        ap.error("--duration 必须大于 0")
    if len(set(args.pids)) != len(args.pids):
        ap.error("--pids 中有重复的编号")
    try:
        begin = datetime.strptime(args.start, "%Y-%m-%dT%H:%M").astimezone()
    except ValueError:
        ap.error("开始时间无效: %s" % args.start)
    try:
        publish(args, Plan(args.title, args.content, begin, minutes, args.rule, args.pids, slug_of(args.slug, begin)))
    except OjError as err:
        sys.exit("[error] %s" % err)


if __name__ == "__main__":
    main()
