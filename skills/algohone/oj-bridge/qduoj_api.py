#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
qduoj_api.py —— QDUOJ（青岛大学 OnlineJudge）客户端，使用它后台网页的接口。

接口来自 OnlineJudge 源码 problem/views/admin.py：先上传测试数据取得 test_case_id，再新建或修改题目。
"""

import io
import json
import zipfile
from datetime import timezone
from html.parser import HTMLParser

from oj_session import EXPIRED, OjError, Session
from remote_problem import Online, Side  # 同时把 generator/ 加入模块路径
import markdown_html
import oj_languages

PAGE = 100
ENDED = "-1"
BLOCKS = {"p", "ul", "ol", "table", "pre", "blockquote", "div", "h1", "h2", "h3", "h4", "h5", "h6"}
PARTS = (("题目描述", "description"), ("输入格式", "input_description"), ("输出格式", "output_description"), ("提示", "hint"))
# 更新已有题目时保持不变的设置
KEPT = ("languages", "template", "io_mode", "difficulty", "visible", "share_submission")


class Comparable(HTMLParser):
    """把题面的 HTML 整理成便于比较的样子：每段一行，只留标签与正文。

    QDUOJ 保存时会去掉段落之间的换行，改写引号与部分属性。
    """

    def __init__(self, markup):
        super().__init__()
        self.parts = []
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attrs):
        link = next((value for key, value in attrs if key in ("href", "src")), None)
        # 没有协议的链接会被加上 http://
        self.parts.append("<%s>" % tag if link is None else "<%s %s>" % (tag, link if "://" in link or link.startswith("/") else "http://" + link))

    def handle_endtag(self, tag):
        self.parts.append("</%s>" % tag + ("\n" if tag in BLOCKS else ""))

    def handle_data(self, data):
        if data.strip("\n"):
            self.parts.append(data)


def comparable(markup):
    return "".join(Comparable(markup or "").parts)


class Qduoj:
    LABEL = "QDUOJ"
    ASSIGNS_ID = False
    CONTEST_TEXT = True
    LIMITS_LANGUAGES = True
    # 新题目允许提交的语言，None 表示全部
    allowed = None

    def __init__(self, base, user, password, cookie=""):
        self.http = Session(self.LABEL, base)
        self.http.headers["Referer"] = self.http.base + "/"
        self.user, self.password, self.by_cookie = user, password, bool(cookie)
        if cookie:
            self.http.adopt(cookie)

    def call(self, method, path, **options):
        headers = {"X-CSRFToken": self.http.cookie("csrftoken")}
        reply = self.http.send(method, "/api" + path, headers=headers, **options)
        data = reply.json()
        if not isinstance(data, dict) or "error" not in data:
            raise self.http.unexpected(reply)
        if data["error"]:
            if data["error"] == "permission-denied":
                raise OjError("QDUOJ 账号没有权限，需要管理员账号，并且允许管理题目")
            raise OjError("QDUOJ 拒绝了请求：%s" % (data.get("data") or data["error"]))
        return data.get("data")

    def login(self):
        profile = self.call("GET", "/profile")  # 同时取得 CSRF Cookie
        if not self.by_cookie:
            self._sign_in()
            profile = self.call("GET", "/profile")
        elif not profile:
            raise OjError("QDUOJ 登录失败：" + EXPIRED)
        user = (profile or {}).get("user") or {}
        name = user.get("username") or self.user
        if user.get("admin_type") not in ("Admin", "Super Admin") or user.get("problem_permission") == "None":
            raise OjError("账号 %s 不能管理题目，需要管理员账号，并且题目权限不是 None" % name)
        return "已登录 %s，可以管理题目" % name

    def _sign_in(self):
        try:
            self.call("POST", "/login", body={"username": self.user, "password": self.password})
        except OjError as err:
            text = str(err)
            if "tfa_required" in text:
                raise OjError("QDUOJ 账号开启了两步验证，请改为填写网页登录后的 Cookie") from None
            if "Invalid username or password" in text:
                raise OjError("QDUOJ 登录失败：用户名或密码错误") from None
            if "disabled" in text:
                raise OjError("QDUOJ 登录失败：账号已被禁用") from None
            raise

    @staticmethod
    def check(problem, files, pid):
        if not pid or len(pid) > 32:
            raise OjError("QDUOJ 的题目编号要有 1 到 32 个字符: %s" % pid)
        if not problem.samples:
            raise OjError("QDUOJ 要求至少有一组样例，请在 sample/ 中提供")
        if not 1 <= problem.time_ms <= 60000 or not 1 <= problem.memory_mb <= 1024:
            raise OjError("QDUOJ 的时限最多 60000 ms，内存最多 1024 MB")
        return pid

    def find(self, pid):
        """按编号查找不属于比赛的题目，没有时返回 None。"""
        return next((row for row in self._pages("/admin/problem", {"keyword": pid}) if row.get("_id") == pid), None)

    def ids(self):
        """不属于比赛的题目的编号。"""
        return [row["_id"] for row in self._pages("/admin/problem", {})]

    def _require(self, pid):
        row = self.find(pid)
        if row is None:
            raise OjError("QDUOJ 上没有编号为 %s 的题目，或者它不归这个账号管理" % pid)
        return row

    # ---------- 核对 ----------

    @staticmethod
    def _side(row, files):
        return Side({
            "标题": row["title"], "时限": "%s ms" % row["time_limit"], "内存限制": "%s MB" % row["memory_limit"], "赛制": row["rule_type"],
            "标签": "、".join(sorted(tag[:32] for tag in row["tags"])), "特殊评测": "有" if row.get("spj") else "没有",
        }, {
            "题面": "\n\n".join("【%s】\n%s" % (name, comparable(row.get(key))) for name, key in PARTS),
            "样例": "\n".join("输入：\n%s\n输出：\n%s" % (sample["input"], sample["output"]) for sample in row["samples"]),
        }, files, [(None, case["score"], case["input_name"], case.get("output_name")) for case in row["test_case_score"]])

    def local(self, problem, files):
        cases = {name.rsplit("/", 1)[1]: content for name, content in files.items() if name.startswith("1/testcase/")}
        return self._side(self._content(problem, files), cases)

    def online(self, pid, local):
        row = self._require(pid)
        reply = self.http.send("GET", "/api/admin/test_case", query={"problem_id": row["id"]}, timeout=600)
        try:
            with zipfile.ZipFile(io.BytesIO(reply.content)) as archive:
                files = {name: archive.read(name) for name in archive.namelist() if name != "info"}
        except zipfile.BadZipFile:
            raise OjError("没有取回 %s 的测试数据，请到 QDUOJ 后台核对" % pid) from None
        side = self._side(row, files)
        copies = self._copies(row)
        warnings = ["比赛 %s 中用的是这道题的副本，更新不会改动副本，需要时请在后台的比赛题目中修改" % "、".join(copies)] if copies else []
        return Online(side.fields, side.texts, side.files, side.cases, hidden=not row["visible"], warnings=warnings,
                      backup={"problem.json": row, "testcase.zip": reply.content})

    def _pages(self, path, query):
        offset = 0
        while True:
            page = self.call("GET", path, query={**query, "limit": PAGE, "offset": offset}) or {}
            rows = page.get("results") or []
            yield from rows
            offset += len(rows)
            if not rows or offset >= int(page.get("total") or 0):
                return

    def _copies(self, row):
        """还没有结束的比赛中，哪些有这道题的副本。副本不记录来源，按标题与数据判断。"""
        return [contest["title"] for contest in self._pages("/admin/contest", {}) if contest.get("status") != ENDED
                and any(entry["title"] == row["title"] or entry["test_case_id"] == row["test_case_id"]
                        for entry in self._pages("/admin/contest/problem", {"contest_id": contest["id"]}))]

    # ---------- 写入 ----------

    @staticmethod
    def _content(problem, files):
        """题目中由本地决定、不含测试数据编号的部分。"""
        packed = json.loads(files["1/problem.json"])
        # 题面各部分不能为空
        texts = {key: packed[key]["value"] or "<p>见题目描述</p>" for key in ("description", "input_description", "output_description")}
        return {
            "title": problem.title, **texts, "hint": packed["hint"]["value"], "source": packed["source"][:256],
            "samples": packed["samples"], "test_case_score": packed["test_case_score"],
            "time_limit": packed["time_limit"], "memory_limit": packed["memory_limit"], "rule_type": packed["rule_type"],
            "tags": [tag[:32] for tag in packed["tags"]],
        }

    def _payload(self, problem, files, pid):
        cases = io.BytesIO()
        with zipfile.ZipFile(cases, "w", zipfile.ZIP_DEFLATED) as archive:
            for name, content in files.items():
                if name.startswith("1/testcase/"):
                    archive.writestr(name.rsplit("/", 1)[1], content)
        uploaded = self.call("POST", "/admin/test_case", form={"spj": "false"}, files={"file": ("testcase.zip", cases.getvalue())})
        if len(uploaded["info"]) != len(problem.cases):
            raise OjError("QDUOJ 只收到 %d 组数据，应为 %d 组，题目没有改动" % (len(uploaded["info"]), len(problem.cases)))
        return {
            **self._content(problem, files), "_id": pid, "test_case_id": uploaded["id"],
            "spj": False, "spj_language": None, "spj_code": None, "spj_compile_ok": False,
        }

    def languages(self):
        """返回 [{id, name, command}]。QDUOJ 用名称区分语言，说明里是编译器版本。"""
        rows = (self.call("GET", "/languages") or {}).get("languages") or []
        return [{"id": row["name"], "name": row["name"],
                 "command": ((row.get("config") or {}).get("compile") or {}).get("compile_command") or ""} for row in rows]

    def limit_languages(self, allowed):
        gone = oj_languages.missing(allowed, self.languages())
        if gone:
            raise OjError("QDUOJ 上没有这些语言，没有发布: %s。请重新读取语言列表，修改映射" % "、".join(gone))
        self.allowed = allowed

    def create(self, problem, files, content, pid, hidden):
        if self.find(pid):
            raise OjError("编号 %s 已存在，没有发布。请换一个编号，或核对线上题目后更新" % pid)
        languages = self.allowed or [entry["id"] for entry in self.languages()]
        payload = {
            **self._payload(problem, files, pid), "languages": languages, "template": {}, "difficulty": "Mid",
            "io_mode": {"io_mode": "Standard IO", "input": "input.txt", "output": "output.txt"},
            "visible": not hidden, "share_submission": False,
        }
        try:
            self.call("POST", "/admin/problem", body=payload)
        except OjError as err:
            if "already exists" in str(err):
                raise OjError("编号 %s 已被其他账号的题目使用，没有发布。请换一个编号" % pid) from None
            raise
        return pid, []

    def replace(self, problem, files, content, pid):
        row = self._require(pid)
        kept = {key: row[key] for key in KEPT if key in row}
        self.call("PUT", "/admin/problem", body={**self._payload(problem, files, pid), **kept, "id": row["id"]})
        return []

    def link(self, pid):
        return "%s/problem/%s" % (self.http.base, pid)

    @staticmethod
    def next_step(pid, hidden):
        return "题目对选手隐藏，核对后可以在后台公开，或加入比赛" if hidden else ""

    # ---------- 比赛 ----------

    @staticmethod
    def check_contest(plan):
        if plan.rule not in ("oi", "acm"):
            raise OjError("QDUOJ 只有 OI 与 ACM 赛制")
        if len(plan.title) > 128:
            raise OjError("QDUOJ 的比赛标题最多 128 个字符")

    @staticmethod
    def contest_notes(plan):
        return ["比赛创建后对选手隐藏，核对后请在 QDUOJ 后台打开可见",
                "QDUOJ 会把题目复制一份放进比赛，之后更新原题不会改动比赛中的副本"]

    def contest_problems(self, plan):
        found = [self.find(pid) for pid in plan.pids]
        wrong = [pid for pid, row in zip(plan.pids, found) if row and row["rule_type"] != plan.rule.upper()]
        if wrong:
            raise OjError("QDUOJ 的题目要与比赛赛制相同，这些题目不是 %s 赛制，未创建比赛: %s" % (plan.rule.upper(), "、".join(wrong)))
        return found

    def create_contest(self, plan, found):
        moment = lambda value: value.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        contest = self.call("POST", "/admin/contest", body={
            "title": plan.title, "description": markdown_html.to_html(plan.content), "rule_type": plan.rule.upper(),
            "start_time": moment(plan.begin), "end_time": moment(plan.end), "password": "",
            "visible": False, "real_time_rank": True, "allowed_ip_ranges": [],
        })
        cid = contest["id"]
        url = "%s/admin/contest/%s/problems" % (self.http.base, cid)
        for label, pid, row in zip(plan.labels, plan.pids, found):
            try:
                self.call("POST", "/admin/contest/add_problem_from_public", body={"contest_id": cid, "problem_id": row["id"], "display_id": label})
            except OjError as err:
                raise OjError("比赛已创建（id=%s），但加入题目 %s 失败，之后的题目未加入。请到 %s 补齐，不要直接重试: %s" % (cid, pid, url, err)) from None
        added = {row["_id"]: row["title"] for row in self._pages("/admin/contest/problem", {"contest_id": cid})}
        if added != {label: row["title"] for label, row in zip(plan.labels, found)}:
            raise OjError("比赛已创建（id=%s），但题目与预期不一致，请到网页核对: %s" % (cid, url))
        return cid, url, []
