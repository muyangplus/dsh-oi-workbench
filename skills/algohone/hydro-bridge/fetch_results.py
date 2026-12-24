#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fetch_results.py —— 从 Hydro 取回一场比赛的成绩与逐点结果，供 generator/analyze_contest.py 分析。

用法:
    python fetch_results.py --base https://hydro.example.com --user root \
        --contest https://hydro.example.com/contest/<比赛 id> --out results.json

接口来自 Hydro 源码 handler/contest.ts 与 handler/record.ts：先读榜单，再逐个读取计入成绩的提交记录。

提示:
    - 凭据用环境变量 HYDRO_PASSWORD 或 HYDRO_COOKIE 提供，不要写在命令行里。
    - 账号要能查看这场比赛的榜单与全部提交记录，创建比赛的账号即可。
    - 只读取，不修改 OJ 上的内容。输出文件不包含选手的代码；加 --names 才写出用户名。
    - 每人每题一次请求，受 Hydro 的访问频率限制，约每秒 15 条。--no-cases 只读每题得分。
"""

import argparse
import json
import re
import sys
import time

from hydro_api import HydroError
from publish_problem import client

ACCEPTED, COMPILE_ERROR, CANCELED = 1, 7, 9
UNJUDGED = {0, 20, 21, 22}
INTERVAL = 0.065        # Hydro 缺省每 5 秒最多 100 次请求
PROGRESS_EVERY = 20


def contest_id(text):
    match = re.search(r"(?:^|/contest/)([0-9a-f]{24})(?:[/?#]|$)", text.strip())
    if not match:
        sys.exit("[error] 请填写比赛页面的网址，或网址中 24 位的比赛 id")
    return match.group(1)


def get(oj, path):
    """读取一页；太频繁时等待后重试。"""
    for wait in (5, 10, 20, None):
        try:
            time.sleep(INTERVAL)
            res = oj._json("GET", path)
        except HydroError as e:
            if wait is None or not re.search(r"OpcountExceeded|Too frequent", str(e)):
                raise
            time.sleep(wait)
            continue
        if "/login" in str(res.get("url", "")):
            raise HydroError("未登录，或 Cookie 已失效")
        return res


def scoreboard(oj, tid):
    tdoc = oj.get_contest(tid)
    if not tdoc:
        raise HydroError("没有读到这场比赛，请核对网址与账号权限")
    locked = tdoc.get("lockAt") and not tdoc.get("unlocked")
    board = get(oj, f"contest/{tid}/scoreboard" + ("?realtime=true" if locked else ""))
    if not isinstance(board.get("rows"), list) or not board["rows"]:
        raise HydroError("没有读到榜单，请确认账号可以查看这场比赛的榜单")
    return board


def entry(node):
    """榜单的一格 -> (提交 id, 百分制得分)。赛后又提交过时有两条记录，第一条是比赛中的。"""
    if node.get("type") == "records":
        node = node["raw"][0]
    return node.get("raw"), node.get("score")


def case_results(rdoc):
    """逐点结果 {测试点: 1 通过 / 0 未通过 / -1 未运行}；没有逐点信息时返回 None。"""
    if rdoc.get("status") == COMPILE_ERROR:
        return {}
    cases = rdoc.get("testCases") or []
    return {(case.get("subtaskId") or 1, case.get("id") or 0):
            -1 if case.get("status") == CANCELED else int(case.get("status") == ACCEPTED) for case in cases} or None


def fetch(args):
    tid = contest_id(args.contest)
    print("[step 1/3] 登录", flush=True)
    oj = client(args)
    print("[step 2/3] 读取榜单", flush=True)
    board = scoreboard(oj, tid)
    tdoc, (header, *rows) = board["tdoc"], board["rows"]
    columns = [(index, node["raw"]) for index, node in enumerate(header) if node.get("type") == "problem"]
    weights = tdoc.get("score") or {}
    pdict = board.get("pdict") or {}
    problems = []
    for index, pid in columns:
        pdoc = pdict.get(str(pid)) or {}
        problems.append({"label": header[index]["value"], "title": pdoc.get("title") or "", "full": weights.get(str(pid)) or 100})
    warnings = []
    contestants, wanted = [], []
    who = next((index for index, node in enumerate(header) if node.get("type") == "user"), None)
    if args.names and who is None:
        raise HydroError("榜单中没有用户名")
    for row in rows:
        contestant = {"scores": [], "cases": [None] * len(columns)}
        if args.names:
            contestant["account"] = str(row[who].get("value") or "")
        for at, (index, _) in enumerate(columns):
            rid, score = entry(row[index])
            if not rid:
                contestant["scores"].append(None)
            elif score is None:
                contestant["scores"].append("unknown")
            else:
                contestant["scores"].append(score * problems[at]["full"] / 100)
                wanted.append((contestant, at, rid))
        contestants.append(contestant)

    seen = [set() for _ in columns]
    missing = [0] * len(columns)
    if args.no_cases:
        wanted = []
    for done, (contestant, at, rid) in enumerate(wanted):
        if done % PROGRESS_EVERY == 0:
            print(f"[step 3/3] 读取逐点结果 {done}/{len(wanted)}", flush=True)
        rdoc = get(oj, f"record/{rid}").get("rdoc") or {}
        result = None if rdoc.get("status") in UNJUDGED else case_results(rdoc)
        contestant["cases"][at] = result
        seen[at].update(result or ())
        missing[at] += result is None
    for at, problem in enumerate(problems):
        grouped = len({subtask for subtask, _ in seen[at]}) > 1
        problem["cases"] = [{"id": f"{subtask}-{case}", **({"group": str(subtask)} if grouped else {"name": str(case)})}
                            for subtask, case in sorted(seen[at])]
        if missing[at]:
            warnings.append(f"{problem['label']} 有 {missing[at]} 份提交没有逐点结果，没有计入测试点通过率")
    for contestant in contestants:
        contestant["cases"] = [result and {f"{subtask}-{case}": value for (subtask, case), value in result.items()}
                               for result in contestant["cases"]]
    return {"title": tdoc.get("title") or "", "date": tdoc.get("beginAt") or "", "problems": problems, "contestants": contestants, "warnings": warnings}


def main():
    ap = argparse.ArgumentParser(description="从 Hydro 取回比赛成绩与逐点结果")
    ap.add_argument("--base", required=True)
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="建议改用环境变量 HYDRO_PASSWORD")
    ap.add_argument("--cookie", default=None, help="建议改用环境变量 HYDRO_COOKIE")
    ap.add_argument("--domain", default="system")
    ap.add_argument("--contest", required=True, help="比赛网址或 id")
    ap.add_argument("--no-cases", action="store_true", help="只读每题得分，不读逐点结果")
    ap.add_argument("--names", action="store_true", help="同时写出每个人的用户名")
    ap.add_argument("--out", required=True, help="输出的 JSON 文件")
    args = ap.parse_args()
    try:
        results = fetch(args)
    except HydroError as e:
        sys.exit(f"[error] {e}")
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False)
    print(f"[ok] 已取回 {len(results['contestants'])} 人、{len(results['problems'])} 道题的成绩")


if __name__ == "__main__":
    main()
