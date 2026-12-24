#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
domjudge_api.py —— DOMjudge 客户端，使用它公开的 API（/api/v4，HTTP Basic 认证）。

题目导入题库，不加入比赛，所以参赛队看不到，直到管理员在网页上把它加入比赛。
"""

import base64
import json
import re
from datetime import datetime, timezone

from oj_session import OjError, Session

API = "/api/v4"


class Domjudge:
    LABEL = "DOMjudge"
    # 编号由发布者指定；题目加入比赛之前参赛队看不到
    ASSIGNS_ID = False

    def __init__(self, base, user, password):
        self.http = Session(self.LABEL, re.sub(r"/(api(/v\d+)?|jury|public)$", "", base.rstrip("/")))
        token = base64.b64encode(("%s:%s" % (user, password)).encode("utf-8")).decode("ascii")
        self.http.headers.update({"Authorization": "Basic " + token, "Accept": "application/json"})

    def call(self, method, path, **options):
        reply = self.http.send(method, API + path, **options)
        data = reply.json()
        if reply.status == 200 and data is not None:
            return data
        if reply.status == 401:
            raise OjError("DOMjudge 登录失败：用户名或密码错误")
        if reply.status == 403:
            raise OjError("这个 DOMjudge 账号没有权限，导入题目需要 admin 角色")
        message = data.get("message") if isinstance(data, dict) else None
        raise OjError("DOMjudge 拒绝了请求：%s" % readable(message)) if message else self.http.unexpected(reply)

    def login(self):
        user = self.call("GET", "/user")
        if not isinstance(user, dict) or "roles" not in user:
            raise OjError("这个地址不是 DOMjudge，请填写它的首页地址")
        if "admin" not in user["roles"]:
            raise OjError("账号 %s 没有 admin 角色，不能导入题目" % user.get("username"))
        return "已登录 %s，可以导入题目" % user.get("username")

    @staticmethod
    def check(problem, files, pid):
        """核对编号与题目，返回编号。不发送请求。"""
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", pid):
            raise OjError("DOMjudge 的题目编号只能用字母、数字、_ 与 -: %s" % pid)
        return pid

    def find(self, pid):
        """题目所在的比赛 [(比赛名, 题目信息)]，已经开始的会注明。API 只能列出比赛中的题目，空列表不代表题目不存在。"""
        found = []
        for contest in self.call("GET", "/contests"):
            for problem in self.call("GET", "/contests/%s/problems" % contest["id"]):
                if problem.get("id") == pid:
                    name = contest.get("name") or contest["id"]
                    found.append((name + "（已开始）" if started(contest) else name, problem))
        return found

    def describe(self, pid):
        """覆盖前给用户看的说明。"""
        found = self.find(pid)
        if not found:
            return "%s，它不在任何比赛中，DOMjudge 无法提供现在的标题" % pid
        return "%s %s，用在比赛 %s 中" % (pid, found[0][1].get("name"), "、".join(name for name, _ in found))

    def _import(self, pid, content, replace):
        result = self.call("POST", "/problems", form={"problem": pid} if replace else {}, files={"zip": (pid + ".zip", content)})
        return result if isinstance(result, dict) else {}

    def create(self, problem, files, content, pid, hidden):
        try:
            return self._finish(self._import(pid, content, False), pid, problem)
        except OjError as err:
            if re.search(r"externalid.*already", str(err), re.S):
                raise OjError("编号 %s 已存在，没有发布。请换一个编号，或选择覆盖已有题目" % pid) from None
            raise

    def replace(self, problem, files, content, pid):
        try:
            return self._finish(self._import(pid, content, True), pid, problem)
        except OjError as err:
            if "does not exist" in str(err):
                raise OjError("DOMjudge 上没有编号为 %s 的题目，没有覆盖任何内容" % pid) from None
            raise

    @staticmethod
    def _finish(result, pid, problem):
        """返回 (编号, 需要告诉用户的事项)。"""
        if str(result.get("problem_id")) != pid:
            raise OjError("题目已经导入，但 DOMjudge 返回的编号是 %s，请到网页核对" % result.get("problem_id"))
        messages = result.get("messages") or {}
        # 标程只有在比赛中才会导入，题库中的题目总会有这条提示
        return pid, [str(text) for kind in ("danger", "warning") for text in messages.get(kind) or []
                     if "No jury solutions added" not in str(text)]

    def verify(self, problem, files, pid, hidden):
        """DOMjudge 的 API 读不到不在比赛中的题目，只能核对比赛中的。"""
        found = self.find(pid)
        if not found:
            return [], "题目还没有加入比赛，DOMjudge 的接口读不到它，请到网页核对"
        issues, row = [], found[0][1]
        if row.get("name") != problem.title:
            issues.append("标题是「%s」" % row.get("name"))
        if abs(float(row.get("time_limit") or 0) * 1000 - problem.time_ms) > 1:
            issues.append("时限是 %s 秒" % row.get("time_limit"))
        count = len(problem.cases) + len(problem.samples)
        if row.get("test_data_count") != count:
            issues.append("有 %s 组数据，应为 %d 组" % (row.get("test_data_count"), count))
        return issues, "已核对标题、时限与数据组数"

    def link(self, pid):
        return self.http.base + "/jury/problems"

    @staticmethod
    def next_step(pid, hidden):
        return "题目在题库中，参赛队看不到。请到 DOMjudge 后台的比赛设置中把 %s 加入比赛" % pid


def started(contest):
    try:
        return datetime.fromisoformat(contest["start_time"]) <= datetime.now(timezone.utc)
    except (KeyError, TypeError, ValueError):
        return False


def readable(message):
    """导入失败的原因是一段 JSON，取出其中的句子。"""
    try:
        data = json.loads(message)
    except ValueError:
        return message
    texts = []

    def walk(node):
        if isinstance(node, dict):
            # info 只是导入的进度
            for key, value in node.items():
                if key != "info":
                    walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)
        elif node:
            texts.append(str(node))

    walk(data)
    return "；".join(texts) or message
