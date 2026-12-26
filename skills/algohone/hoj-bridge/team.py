#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
team.py —— 题目与比赛放在哪里：全站，或 HOJ 的一个团队。

两处的接口路径、权限与编号规则不同，其余脚本通过 open_place() 取得对应的对象，不自己区分。
接口来自 HOJ 源码 GroupController、GroupProblemController 与 GroupContestController。

团队的规则:
    - HOJ 会把团队简称加在题目 ID 前面，例如简称 CLASS1、填写 T1，得到 CLASS1T1。
    - 建题与建比赛需要团队管理员；修改别人的题目需要团队的超级管理员。超级管理员（root）不受限制。
    - 团队比赛只能使用本团队的题目，以及全站公开的题目。
"""

import argparse
import json
from contextlib import contextmanager

from hoj_api import HojError

PAGE = 100
# 团队成员的权限：3 普通成员，4 管理员，5 超级管理员
TEAM_ADMIN = 4


def add_team_argument(parser):
    parser.add_argument("--gid", type=team_id, default=None, help="团队 ID，即团队网址 /group/ 后面的数字；缺省为全站")


def team_id(text):
    if not text.isdecimal() or int(text) == 0:
        raise argparse.ArgumentTypeError("团队 ID 应为正整数")
    return int(text)


@contextmanager
def needs(role):
    """HOJ 拒绝时只说没有权限，这里补上需要什么权限。"""
    try:
        yield
    except HojError as e:
        raise HojError(f"{e}（需要{role}）" if "无权限" in str(e) else str(e)) from e


def pages(read):
    """依次读取每一页的记录。"""
    page = 1
    while True:
        records = (read(page) or {}).get("records") or []
        yield from records
        if len(records) < PAGE:
            return
        page += 1


def same_id(record, pid):
    return str(record.get("problemId", "")).lower() == str(pid).lower()


class Site:
    """全站的题库与比赛，需要后台权限。"""

    gid = None

    def __init__(self, oj):
        self.oj = oj

    def full_id(self, pid):
        """填写的编号在 OJ 上的样子。"""
        return str(pid)

    def url(self, pid):
        return f"{self.oj.base}/problem/{pid}"

    def find_problem(self, pid):
        """按展示编号查找题目，返回数据库 id。关键字查询是模糊匹配，所以要逐条比较。"""
        found = pages(lambda page: self.oj.list_problems(limit=PAGE, current_page=page, keyword=pid))
        return next((record["id"] for record in found if same_id(record, pid)), None)

    def get_problem(self, key):
        return self.oj.get_problem(key)

    def get_cases(self, key):
        return self.oj.get_problem_cases(key)

    def get_tags(self):
        return self.oj.get_tags()

    def add_problem(self, dto):
        self.oj.add_problem(dto)

    def update_problem(self, dto):
        self.oj.update_problem(dto)

    def problem_ids(self):
        """新题目编号要避开的编号，写法与新建时填写的相同。"""
        return self.oj.list_problem_ids()

    def contest_ids(self, title):
        records = (self.oj.list_contests(limit=PAGE, keyword=title) or {}).get("records") or []
        return {record["id"] for record in records if record.get("title") == title}

    def add_contest(self, contest):
        self.oj.add_contest(contest)

    def contest_source(self, pid):
        """比赛要用的题目，返回交给 add_contest_problem 的值；没有时返回 None。"""
        return self.find_problem(pid)

    def add_contest_problem(self, cid, source, label):
        self.oj.add_contest_problem_from_public({"pid": source, "cid": cid, "displayId": label})


class Team(Site):
    """一个团队的题库与比赛，只对团队成员开放。"""

    def __init__(self, oj, gid):
        super().__init__(oj)
        self.gid = gid
        info = oj.get_group(gid) or {}
        self.name, self.short = info.get("name") or str(gid), info.get("shortName") or ""

    def full_id(self, pid):
        pid = str(pid)
        return pid if pid.lower().startswith(self.short.lower()) else self.short + pid

    def own_id(self, pid):
        """去掉团队简称：HOJ 在新建与更新时都会再加一次。"""
        return self.full_id(pid)[len(self.short):]

    def url(self, pid):
        return f"{self.oj.base}/group/{self.gid}/problem/{pid}"

    def problems(self):
        with needs(f"是团队「{self.name}」的管理员"):
            yield from pages(lambda page: self.oj.list_group_problems(self.gid, limit=PAGE, current_page=page))

    def find_problem(self, pid):
        wanted = self.full_id(pid)
        return next((record["id"] for record in self.problems() if same_id(record, wanted)), None)

    def get_problem(self, key):
        with needs(f"是题目的作者，或团队「{self.name}」的超级管理员"):
            return self.oj.get_group_problem(key)

    def get_cases(self, key):
        return self.oj.get_group_problem_cases(key)

    def get_tags(self):
        return self.oj.get_group_tags(self.gid)

    def _own(self, dto):
        problem = dto["problem"]
        return {**dto, "problem": {**problem, "problemId": self.own_id(problem["problemId"]), "gid": self.gid, "isGroup": True}}

    def add_problem(self, dto):
        self.oj.add_group_problem(self._own(dto))

    def update_problem(self, dto):
        self.oj.update_group_problem(self._own(dto))

    def problem_ids(self):
        return [self.own_id(record["problemId"]) for record in self.problems() if record.get("problemId")]

    def contest_ids(self, title):
        records = pages(lambda page: self.oj.list_group_contests(self.gid, limit=PAGE, current_page=page))
        return {record["id"] for record in records if record.get("title") == title}

    def add_contest(self, contest):
        self.oj.add_group_contest({**contest, "gid": self.gid, "isGroup": True})

    def contest_source(self, pid):
        wanted = self.full_id(pid)
        own = next((record["problemId"] for record in self.problems() if same_id(record, wanted)), None)
        if own is not None:
            return "team", own
        found = pages(lambda page: self.oj.list_public_problems(limit=PAGE, current_page=page, keyword=pid))
        public = next((record["pid"] for record in found if same_id(record, pid)), None)
        return None if public is None else ("public", public)

    def add_contest_problem(self, cid, source, label):
        kind, key = source
        if kind == "team":
            self.oj.add_group_contest_problem(key, cid, label)
        else:
            self.oj.add_group_contest_problem_from_public({"pid": key, "cid": cid, "displayId": label})


def open_place(oj, gid=None):
    return Site(oj) if gid is None else Team(oj, gid)


def manageable_teams(oj):
    """当前账号能在其中建题的团队。"""
    me = oj.me or oj.login_with_token(attempts=1) or {}
    roles = {role.get("role") if isinstance(role, dict) else role for role in me.get("roles") or []}
    is_root = "root" in roles
    rows = pages(lambda page: oj.list_groups(limit=PAGE, current_page=page, only_mine=not is_root))
    return [{"id": row["id"], "name": row.get("name") or "", "short": row.get("shortName") or "", "members": row.get("memberCount") or 0}
            for row in rows if is_root or (oj.get_group_auth(row["id"]) or 0) >= TEAM_ADMIN]


def print_teams(oj):
    teams = manageable_teams(oj)
    print("[teams] " + json.dumps(teams, ensure_ascii=False))
    for team in teams:
        print(f"[info] {team['id']}: {team['name']}（简称 {team['short']}，{team['members']} 人）")
    print(f"[ok] 有 {len(teams)} 个可以管理的团队" if teams else "[ok] 没有可以管理的团队，需要团队管理员权限")
