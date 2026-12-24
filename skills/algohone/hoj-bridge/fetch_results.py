#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fetch_results.py —— 从 HOJ 取回一场比赛的成绩与逐点结果，供 generator/analyze_contest.py 分析。

用法:
    python fetch_results.py --base https://hoj.example.com --user root \
        --contest https://hoj.example.com/contest/1001 --out results.json

接口来自 HOJ 源码 ContestController 与 JudgeController：先读榜单，再找出计入成绩的提交，逐个读取测试点结果。

提示:
    - 凭据用环境变量 HOJ_PASSWORD 或 HOJ_TOKEN 提供，不要写在命令行里。
    - 账号应为创建比赛的账号或 root。比赛在后台隐藏时，HOJ 不允许读取，要先打开可见。
    - 题目关闭了「公开测试点结果」时，HOJ 不返回逐点结果，只有每题得分。
    - 只读取，不修改 OJ 上的内容。输出文件不包含选手的代码；加 --names 才写出用户名。
    - 每人每题一次请求。--no-cases 只读每题得分。
"""

import argparse
import json
import re
import sys

from hoj_api import HojError
from publish_contest import connect

ACM = 0
ACCEPTED, COMPILE_ERROR, CANCELLED = 0, -2, -4
# 等待、编译、评测、提交中，以及没有结果
UNJUDGED = {5, 6, 7, 9, 10, 15, None}
PAGE = 100
PROGRESS_EVERY = 20


def contest_id(text):
    match = re.search(r"(?:^|/contest/)(\d+)(?:[/?#]|$)", text.strip())
    if not match:
        sys.exit("[error] 请填写比赛页面的网址，或网址中的比赛 id")
    return int(match.group(1))


def pages(read):
    """依次读取每一页的记录。"""
    page = 1
    while True:
        result = read(page) or {}
        records = result.get("records") or []
        yield from records
        if not records or page * PAGE >= int(result.get("total") or 0):
            return
        page += 1


def rank(oj, cid):
    rows = pages(lambda page: oj._request_data("POST", "api/get-contest-rank", json_body={
        "cid": cid, "limit": PAGE, "currentPage": page, "forceRefresh": True, "removeStar": False,
        "containsEnd": False, "concernedList": []}))
    # 榜单会把当前账号重复放在最前面
    return list({row["uid"]: row for row in rows}.values())


def submissions(oj, cid):
    """{(选手, 题目): [提交, ...]}，从新到旧，不含没有评测完的。"""
    found = {}
    for record in pages(lambda page: oj._request_data("GET", "api/contest-submissions", params={
            "contestID": cid, "limit": PAGE, "currentPage": page, "onlyMine": "false", "completeProblemID": "false",
            "beforeContestSubmit": "false", "containsEnd": "false"})):
        if record.get("status") not in UNJUDGED:
            found.setdefault((record["uid"], record["displayId"]), []).append(record)
    return found


def counted(records, score, acm, highest):
    """计入成绩的那次提交；与榜单对不上时返回 None。"""
    if acm:
        return next((r for r in records if (r["status"] == ACCEPTED) == (score > 0)), None)
    if not highest:
        records = records[:1]
    return next((r for r in records if (r.get("score") or 0) == score), None)


def case_results(data):
    """逐点结果 {(子任务, 序号): 1 通过 / 0 未通过 / -1 未运行} 与数据文件名。"""
    groups = data.get("subTaskJudgeCaseVoList")
    cases = [(group.get("groupNum") or 0, case) for group in groups for case in group.get("subtaskDetailList") or []] if groups else [
        (0, case) for case in data.get("judgeCaseList") or []]
    result, names = {}, {}
    for index, (group, case) in enumerate(cases, 1):
        key = (group, case.get("seq") or index)
        result[key] = -1 if case.get("status") == CANCELLED else int(case.get("status") == ACCEPTED)
        match = re.fullmatch(r"([\w.-]+)\.in", str(case.get("inputData") or ""))
        if match:
            names[key] = match.group(1)
    return result, names


def fetch(args):
    cid = contest_id(args.contest)
    print("[step 1/3] 登录", flush=True)
    oj, _ = connect(args)
    print("[step 2/3] 读取榜单", flush=True)
    info = oj._request_data("GET", "api/get-contest-info", params={"cid": cid}) or {}
    acm, highest = info.get("type") == ACM, info.get("oiRankScoreType") == "Highest"
    listed = oj._request_data("GET", "api/get-contest-problem", params={"cid": cid}) or []
    problems = [{"label": p["displayId"], "title": p.get("displayTitle") or "", "full": 100} for p in listed]
    if not problems:
        raise HojError("这场比赛没有题目，或账号没有权限查看")
    rows = rank(oj, cid)
    found = {} if args.no_cases else submissions(oj, cid)

    contestants, wanted = [], []
    missing = [0] * len(problems)
    for row in rows:
        contestant = {"scores": [], "cases": [None] * len(problems)}
        if args.names:
            contestant["account"] = str(row.get("username") or "")
        for at, problem in enumerate(problems):
            shown = (row.get("submissionInfo") or {}).get(problem["label"])
            if acm and shown is not None:
                shown = 100 if shown.get("isAC") else 0
            elif shown is None and problem["label"] in (row.get("submissionInfo") or {}):
                shown = 0        # 编译失败等情况，HOJ 记为空
            contestant["scores"].append(shown)
            if shown is None or args.no_cases:
                continue
            record = counted(found.get((row["uid"], problem["label"]), []), shown, acm, highest)
            if record is None:
                missing[at] += 1
            elif record["status"] == COMPILE_ERROR:
                contestant["cases"][at] = {}
            else:
                wanted.append((contestant, at, record["submitId"]))
        contestants.append(contestant)

    seen, closed = [{} for _ in problems], set()
    for done, (contestant, at, submit) in enumerate(wanted):
        if done % PROGRESS_EVERY == 0:
            print(f"[step 3/3] 读取逐点结果 {done}/{len(wanted)}", flush=True)
        if at in closed:
            continue
        data = oj._request_data("GET", "api/get-all-case-result", params={"submitId": submit})
        if data is None:
            closed.add(at)
            continue
        result, names = case_results(data)
        seen[at].update({key: names.get(key) or seen[at].get(key) for key in result})
        contestant["cases"][at] = result or None
        missing[at] += not result
    warnings = []
    for at, problem in enumerate(problems):
        if at in closed:
            warnings.append(f"{problem['label']} 关闭了「公开测试点结果」，HOJ 没有返回逐点结果")
            for contestant in contestants:
                contestant["cases"][at] = None
            seen[at] = {}
        elif missing[at]:
            warnings.append(f"{problem['label']} 有 {missing[at]} 份提交没有逐点结果，没有计入测试点通过率")
        grouped = len({group for group, _ in seen[at]}) > 1
        problem["cases"] = [{"id": f"{group}-{seq}", "name": seen[at][group, seq] or str(seq), **({"group": str(group)} if grouped else {})}
                            for group, seq in sorted(seen[at])]
    for contestant in contestants:
        contestant["cases"] = [result and {f"{group}-{seq}": value for (group, seq), value in result.items()}
                               for result in contestant["cases"]]
    return {"title": info.get("title") or "", "date": info.get("startTime") or "", "problems": problems, "contestants": contestants, "warnings": warnings}


def main():
    ap = argparse.ArgumentParser(description="从 HOJ 取回比赛成绩与逐点结果")
    ap.add_argument("--base", required=True)
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="建议改用环境变量 HOJ_PASSWORD")
    ap.add_argument("--token", default=None, help="建议改用环境变量 HOJ_TOKEN")
    ap.add_argument("--cookie", default=None)
    ap.add_argument("--contest", required=True, help="比赛网址或 id")
    ap.add_argument("--no-cases", action="store_true", help="只读每题得分，不读逐点结果")
    ap.add_argument("--names", action="store_true", help="同时写出每个人的用户名")
    ap.add_argument("--out", required=True, help="输出的 JSON 文件")
    args = ap.parse_args()
    try:
        results = fetch(args)
    except HojError as e:
        sys.exit(f"[error] {e}")
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False)
    print(f"[ok] 已取回 {len(results['contestants'])} 人、{len(results['problems'])} 道题的成绩")


if __name__ == "__main__":
    main()
