#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
qduoj_api.py —— QDUOJ（青岛大学 OnlineJudge）客户端，使用它后台网页的接口。

接口来自 OnlineJudge 源码 problem/views/admin.py：先上传测试数据取得 test_case_id，再新建或修改题目。
"""

import hashlib
import io
import json
import zipfile

from oj_session import OjError, Session

PAGE = 100
# 覆盖已有题目时保持不变的设置
KEPT = ("languages", "template", "io_mode", "difficulty", "visible", "share_submission")


class Qduoj:
    LABEL = "QDUOJ"
    ASSIGNS_ID = False

    def __init__(self, base, user, password):
        self.http = Session(self.LABEL, base)
        self.http.headers["Referer"] = self.http.base + "/"
        self.user, self.password = user, password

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
        self.call("GET", "/profile")  # 取得 CSRF Cookie
        try:
            self.call("POST", "/login", body={"username": self.user, "password": self.password})
        except OjError as err:
            text = str(err)
            if "tfa_required" in text:
                raise OjError("QDUOJ 账号开启了两步验证，请换用没有开启的管理员账号") from None
            if "Invalid username or password" in text:
                raise OjError("QDUOJ 登录失败：用户名或密码错误") from None
            if "disabled" in text:
                raise OjError("QDUOJ 登录失败：账号已被禁用") from None
            raise
        user = (self.call("GET", "/profile") or {}).get("user") or {}
        if user.get("admin_type") not in ("Admin", "Super Admin") or user.get("problem_permission") == "None":
            raise OjError("账号 %s 不能管理题目，需要管理员账号，并且题目权限不是 None" % self.user)
        return "已登录 %s，可以管理题目" % self.user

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
        offset = 0
        while True:
            page = self.call("GET", "/admin/problem", query={"keyword": pid, "limit": PAGE, "offset": offset}) or {}
            rows = page.get("results") or []
            for row in rows:
                if row.get("_id") == pid:
                    return row
            offset += len(rows)
            if not rows or offset >= int(page.get("total") or 0):
                return None

    def _require(self, pid):
        row = self.find(pid)
        if row is None:
            raise OjError("QDUOJ 上没有编号为 %s 的题目，或者它不归这个账号管理，没有覆盖任何内容" % pid)
        return row

    def describe(self, pid):
        row = self._require(pid)
        return "%s %s，%s" % (pid, row.get("title"), "公开" if row.get("visible") else "隐藏")

    def _payload(self, problem, files, pid):
        packed = json.loads(files["1/problem.json"])
        cases = io.BytesIO()
        with zipfile.ZipFile(cases, "w", zipfile.ZIP_DEFLATED) as archive:
            for name, content in files.items():
                if name.startswith("1/testcase/"):
                    archive.writestr(name.rsplit("/", 1)[1], content)
        uploaded = self.call("POST", "/admin/test_case", form={"spj": "false"}, files={"file": ("testcase.zip", cases.getvalue())})
        if len(uploaded["info"]) != len(problem.cases):
            raise OjError("QDUOJ 只收到 %d 组数据，应为 %d 组，题目没有改动" % (len(uploaded["info"]), len(problem.cases)))
        # 题面各部分不能为空
        texts = {key: packed[key]["value"] or "<p>见题目描述</p>" for key in ("description", "input_description", "output_description")}
        return {
            "_id": pid, "title": problem.title, **texts, "hint": packed["hint"]["value"], "source": packed["source"][:256],
            "samples": packed["samples"], "test_case_id": uploaded["id"], "test_case_score": packed["test_case_score"],
            "time_limit": packed["time_limit"], "memory_limit": packed["memory_limit"], "rule_type": packed["rule_type"],
            "tags": [tag[:32] for tag in packed["tags"]],
            "spj": False, "spj_language": None, "spj_code": None, "spj_compile_ok": False,
        }

    def create(self, problem, files, content, pid, hidden):
        if self.find(pid):
            raise OjError("编号 %s 已存在，没有发布。请换一个编号，或选择覆盖已有题目" % pid)
        languages = [entry["name"] for entry in (self.call("GET", "/languages") or {}).get("languages") or []]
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
        return pid, []

    def verify(self, problem, files, pid, hidden):
        row, issues = self._require(pid), []
        for key, name, wanted in (("title", "标题", problem.title), ("time_limit", "时限", problem.time_ms),
                                  ("memory_limit", "内存", problem.memory_mb)):
            if row.get(key) != wanted:
                issues.append("%s是 %s，应为 %s" % (name, row.get(key), wanted))
        if hidden is not None and row.get("visible") is hidden:
            issues.append("可见性与选择的不同，现在是%s" % ("公开" if row.get("visible") else "隐藏"))
        reply = self.http.send("GET", "/api/admin/test_case", query={"problem_id": row["id"]}, timeout=600)
        try:
            with zipfile.ZipFile(io.BytesIO(reply.content)) as archive:
                online = {name: digest(archive.read(name)) for name in archive.namelist() if name != "info"}
        except zipfile.BadZipFile:
            return issues, "已核对标题、时限、内存与可见性，没有取回测试数据"
        local = {name.rsplit("/", 1)[1]: digest(content) for name, content in files.items() if name.startswith("1/testcase/")}
        wrong = sorted(name for name in local.keys() | online.keys() if local.get(name) != online.get(name))
        if wrong:
            issues.append("测试数据不同: %s" % "、".join(wrong[:10]))
        return issues, "已核对标题、时限、内存、可见性与 %d 个数据文件" % len(local)

    def link(self, pid):
        return "%s/problem/%s" % (self.http.base, pid)

    @staticmethod
    def next_step(pid, hidden):
        return "题目对选手隐藏，核对后可以在后台公开，或加入比赛" if hidden else ""


def digest(content):
    """QDUOJ 保存时会把 CRLF 换成 LF。"""
    return hashlib.sha256((content if isinstance(content, bytes) else content.encode("utf-8")).replace(b"\r\n", b"\n")).hexdigest()
