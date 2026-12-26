#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
domjudge_api.py —— DOMjudge 客户端，使用它公开的 API（/api/v4，HTTP Basic 认证）。

题目导入题库，加入比赛之前参赛队看不到。
API 读不到题库中题目的内容，所以核对时用同一个账号登录网页，下载网页上的题目导出包。
"""

import base64
import html
import io
import json
import re
import zipfile
from datetime import datetime, timezone

from oj_session import EXPIRED, OjError, Session
from remote_problem import Online, Side  # 同时把 generator/ 加入模块路径
from yaml_lite import load as load_yaml

API = "/api/v4"
STATEMENT = re.compile(r"problem\.(?:html|pdf|txt)")
VALIDATOR = re.compile(r"output_validators/[^/]+/[^/]+\.(?:cpp|cc|c|py|java)")


class Domjudge:
    LABEL = "DOMjudge"
    # 编号由发布者指定；题目加入比赛之前参赛队看不到
    ASSIGNS_ID = False
    CONTEST_TEXT = False
    LIMITS_LANGUAGES = False

    def __init__(self, base, user, password, cookie=""):
        self.http = Session(self.LABEL, re.sub(r"/(api(/v\d+)?|jury|public)$", "", base.rstrip("/")))
        # API 与网页共用会话，有 Cookie 时两边都不需要密码
        self.user, self.password, self.signed_in = user, password, bool(cookie)
        self.http.headers["Accept"] = "application/json"
        if cookie:
            self.http.adopt(cookie)
        else:
            token = base64.b64encode(("%s:%s" % (user, password)).encode("utf-8")).decode("ascii")
            self.http.headers["Authorization"] = "Basic " + token

    def call(self, method, path, **options):
        reply = self.http.send(method, API + path, **options)
        data = reply.json()
        if reply.status == 200 and data is not None:
            return data
        if reply.status == 401:
            raise OjError("DOMjudge 登录失败：%s" % ("用户名或密码错误" if self.password else EXPIRED))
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
        for contest in self.call("GET", "/contests", query={"onlyActive": "false"}):
            for problem in self.call("GET", "/contests/%s/problems" % contest["id"]):
                if problem.get("id") == pid:
                    name = contest.get("name") or contest["id"]
                    found.append((name + "（已开始）" if started(contest) else name, problem))
        return found

    # ---------- 网页 ----------

    def _page(self, path):
        reply = self.http.send("GET", path, timeout=600)
        if reply.status != 200:
            raise self.http.unexpected(reply)
        return reply

    def _sign_in(self):
        """登录网页。API 的认证方式不能用在网页上。"""
        if self.signed_in:
            return
        form = re.search(r"<input[^>]*name=\"_csrf_token\"[^>]*value=\"([^\"]*)\"", self._page("/login").text)
        if not form:
            raise OjError("DOMjudge 的登录页没有用户名与密码表单，无法取回题目")
        reply = self.http.send("POST", "/login", form={"_csrf_token": html.unescape(form.group(1)), "_username": self.user, "_password": self.password})
        if reply.status not in (301, 302, 303) or "/login" in reply.headers.get("Location", ""):
            raise OjError("DOMjudge 的网页不接受这个账号与密码，无法取回题目")
        self.signed_in = True

    def _bank(self):
        """题库中的全部题目 {编号: 网页上的数字编号}。"""
        self._sign_in()
        text = self._page("/jury/problems").text
        columns = [plain(cell).lower() for cell in re.findall(r"<th\b[^>]*>(.*?)</th>", text, re.S)]
        if "external id" not in columns:
            raise OjError("DOMjudge 的题目列表与预期不同，无法查找题目")
        column, found = columns.index("external id"), {}
        for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", text, re.S):
            cells, number = re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.S), re.search(r"/jury/problems/(\d+)", row)
            if number and len(cells) > column:
                found[plain(cells[column])] = number.group(1)
        return found

    def ids(self):
        """题库中全部题目的编号。"""
        return list(self._bank())

    # ---------- 核对 ----------

    @staticmethod
    def local(problem, files):
        """problem 为 None 时整理的是线上导出的包。"""
        def text(name):
            content = files.get(name, b"")
            return content if isinstance(content, str) else content.decode("utf-8", "replace")
        settings = load_yaml(text("problem.yaml")) or {}
        seconds = re.search(r"^timelimit\s*=\s*'?([\d.]+)", text("domjudge-problem.ini"), re.M)
        memory = (settings.get("limits") or {}).get("memory")
        statement = next((name for name in files if STATEMENT.fullmatch(name)), "")
        return Side({
            "标题": str(settings.get("name") or ""),
            "时限": "%g ms" % (float(seconds.group(1)) * 1000) if seconds else "",
            "内存限制": "%s MB" % memory if memory else "服务器默认值",
            "评测类型": str(settings.get("validation") or "default"),
        }, {
            "题面": "（PDF 题面，共 %d 字节）" % len(files[statement]) if statement.endswith(".pdf") else text(statement),
            "checker 或交互程序": "\n".join(text(name) for name in sorted(files) if VALIDATOR.fullmatch(name)),
        }, {name[len("data/"):]: content for name, content in files.items() if re.fullmatch(r"data/(?:sample|secret)/.+\.(?:in|ans)", name)})

    def online(self, pid, local):
        number = self._bank().get(pid)
        if number is None:
            raise OjError("DOMjudge 上没有编号为 %s 的题目，请先发布，或填写实际编号" % pid)
        content = self._page("/jury/problems/%s/export" % number).content
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                files = {name: archive.read(name) for name in archive.namelist() if not name.endswith("/")}
        except zipfile.BadZipFile:
            raise OjError("没有取得 DOMjudge 的题目导出包，请确认账号有 jury 或 admin 角色") from None
        side, contests = self.local(None, files), [name for name, _ in self.find(pid)]
        warnings = ["这道题用在比赛中（%s），更新会立即影响比赛" % "、".join(contests[:5])] if contests else []
        return Online(side.fields, side.texts, side.files, facts=[("所在比赛", "、".join(contests) or "没有加入比赛")],
                      warnings=warnings, backup={pid + ".zip": content})

    # ---------- 写入 ----------

    def _import(self, pid, content, replace):
        result = self.call("POST", "/problems", form={"problem": pid} if replace else {}, files={"zip": (pid + ".zip", content)})
        return result if isinstance(result, dict) else {}

    def create(self, problem, files, content, pid, hidden):
        try:
            return self._finish(self._import(pid, content, False), pid, problem)
        except OjError as err:
            if re.search(r"externalid.*already", str(err), re.S):
                raise OjError("编号 %s 已存在，没有发布。请换一个编号，或核对线上题目后更新" % pid) from None
            raise

    def replace(self, problem, files, content, pid):
        return self._finish(self._import(pid, content, True), pid, problem)[1]

    @staticmethod
    def _finish(result, pid, problem):
        """返回 (编号, 需要告诉用户的事项)。"""
        if str(result.get("problem_id")) != pid:
            raise OjError("题目已经导入，但 DOMjudge 返回的编号是 %s，请到网页核对" % result.get("problem_id"))
        messages = result.get("messages") or {}
        # 标程只有在比赛中才会导入，题库中的题目总会有这条提示
        return pid, [str(text) for kind in ("danger", "warning") for text in messages.get(kind) or []
                     if "No jury solutions added" not in str(text)]

    def link(self, pid):
        return self.http.base + "/jury/problems"

    @staticmethod
    def next_step(pid, hidden):
        return "题目在题库中，加入比赛之前参赛队看不到"

    # ---------- 比赛 ----------

    @staticmethod
    def check_contest(plan):
        if plan.rule != "acm":
            raise OjError("DOMjudge 只有 ACM 赛制")

    @staticmethod
    def contest_notes(plan):
        return ["比赛的标识是 %s，开始前一小时起参赛队能看到比赛名称与倒计时，题目在开始后可见" % plan.slug,
                "没有设置封榜，默认对全部参赛队开放。需要时请在 DOMjudge 后台修改"]

    def contest_problems(self, plan):
        bank = self._bank()
        return [bank.get(pid) for pid in plan.pids]

    def create_contest(self, plan, found):
        settings = {
            "id": plan.slug, "name": plan.title, "start_time": plan.begin.isoformat(), "activation_time": "-1:00:00",
            "duration": "%d:%02d:00" % divmod(plan.minutes, 60),
        }
        try:
            cid = self.call("POST", "/contests", files={"json": ("contest.json", json.dumps(settings, ensure_ascii=False).encode("utf-8"))})
        except OjError as err:
            if re.search(r"(?:externalid|shortname).*already", str(err), re.S):
                raise OjError("DOMjudge 上已经有标识为 %s 的比赛，没有创建。请先在后台删除它，或换一个开始日期" % plan.slug) from None
            raise
        url = self.http.base + "/jury/contests"
        for label, pid in zip(plan.labels, plan.pids):
            try:
                self.call("PUT", "/contests/%s/problems/%s" % (cid, pid), body={"label": label})
            except OjError as err:
                raise OjError("比赛已创建（id=%s），但加入题目 %s 失败，之后的题目未加入。请到 %s 补齐，不要直接重试: %s" % (cid, pid, url, err)) from None
        added = {row.get("label"): row.get("id") for row in self.call("GET", "/contests/%s/problems" % cid)}
        if added != dict(zip(plan.labels, plan.pids)):
            raise OjError("比赛已创建（id=%s），但题目与预期不一致，请到网页核对: %s" % (cid, url))
        return cid, url, []


def started(contest):
    try:
        return datetime.fromisoformat(contest["start_time"]) <= datetime.now(timezone.utc)
    except (KeyError, TypeError, ValueError):
        return False


def plain(markup):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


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
