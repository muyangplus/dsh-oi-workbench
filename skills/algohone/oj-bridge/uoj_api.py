#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
uoj_api.py —— UOJ 社区版客户端。UOJ 没有接口，这里提交的是它网页上的表单。

表单来自 UOJ 源码 problem_set.php、problem_statement_manage.php 与 problem_data_manage.php。
新题目的顺序是：新建（默认隐藏）、上传数据、同步数据、写入题面，最后才设置可见性。
"""

import hashlib
import hmac
import html
import io
import os
import re
import zipfile

from oj_session import OjError, Session

NEW_TITLE = "New Problem"
# PHP 默认只接收 2 MB 的上传，所以把数据分成几批；单个文件更大时只能依靠服务器的设置
BATCH_BYTES = 1800 * 1024
TAGS, TAG_BYTES, TITLE_BYTES = 10, 30, 100


class Uoj:
    LABEL = "UOJ"
    # 新题目的编号由 UOJ 分配
    ASSIGNS_ID = True

    def __init__(self, base, user, password):
        self.http = Session(self.LABEL, base)
        self.user, self.password = user, password
        self.token = ""

    # ---------- 网页 ----------

    def page(self, path, **options):
        reply = self.http.send("GET", path, **options)
        if reply.status == 403:
            raise OjError("UOJ 账号没有权限管理这道题")
        if reply.status == 404:
            raise OjError("UOJ 上没有这道题")
        if reply.status != 200:
            raise self.http.unexpected(reply)
        return reply.text

    def submit(self, path, form, **options):
        """提交表单。成功时 UOJ 跳转回原页面，失败时返回一个消息页。"""
        reply = self.http.send("POST", path, form={"_token": self.token, **form}, **options)
        if reply.status in (301, 302, 303):
            return ""
        if reply.status != 200:
            raise self.http.unexpected(reply)
        return reply.text

    def login(self):
        text = self.page("/login")
        token = re.search(r"_token\s*:\s*[\"'](\w+)[\"']", text)
        salt = re.search(r"md5\([^,]*,\s*[\"']([^\"']*)[\"']\)", text)
        if not token or not salt:
            raise OjError("这个地址的登录页不是 UOJ 社区版的样式，无法登录")
        self.token = token.group(1)
        # 网页在浏览器里计算 HMAC-MD5，服务器收不到原密码
        password = hmac.new(salt.group(1).encode("utf-8"), self.password.encode("utf-8"), hashlib.md5).hexdigest()
        answer = self.submit("/login", {"login": "", "username": self.user, "password": password}).strip()
        if answer != "ok":
            reason = {"failed": "用户名或密码错误", "banned": "账号已被封停", "expired": "页面会话已过期，请重试"}
            raise OjError("UOJ 登录失败：%s" % reason.get(answer, "没有得到预期的回应"))
        if "submit-new_problem" not in self.page("/problems"):
            raise OjError("账号 %s 不是超级管理员，不能新建题目" % self.user)
        return "已登录 %s，可以新建题目" % self.user

    # ---------- 题目 ----------

    @staticmethod
    def check(problem, files, pid):
        if pid and not re.fullmatch(r"[1-9][0-9]{0,9}", pid):
            raise OjError("UOJ 的题目编号是数字: %s" % pid)
        if len(problem.title.encode("utf-8")) > TITLE_BYTES:
            raise OjError("UOJ 的标题最多 %d 个字节，一个汉字占 3 个" % TITLE_BYTES)
        if problem.attachments:
            problem.notes.append("附件不会上传，需要另行提供: %s" % "、".join(map(os.path.basename, problem.attachments)))
        return pid

    def _blank(self):
        """标题仍是 New Problem 的题目编号。"""
        text = self.page("/problems", query={"search": NEW_TITLE})
        found = set(re.findall(r"<td[^>]*>#(\d+)</td>", text))
        for number in set(re.findall(r"[?&;]page=(\d+)", text)) - {"1"}:
            found |= set(re.findall(r"<td[^>]*>#(\d+)</td>", self.page("/problems", query={"search": NEW_TITLE, "page": number})))
        return found

    def _state(self, pid):
        """题目现在的标题、题面与可见性。"""
        text = self.page("/problem/%s/manage/statement" % pid)
        title = re.search(r"<input[^>]*name=\"problem_title\"[^>]*>", text)
        body = re.search(r"<textarea[^>]*name=\"problem_content_md\"[^>]*>(.*?)</textarea>", text, re.S)
        hidden = re.search(r"<input[^>]*name=\"problem_is_hidden\"[^>]*>", text)
        if not title or not body or not hidden:
            raise OjError("UOJ 的题目编辑页与社区版不同，无法继续")
        value = re.search(r"value=\"([^\"]*)\"", title.group(0))
        return {"title": html.unescape(value.group(1)) if value else "", "markdown": html.unescape(body.group(1)),
                "hidden": "checked" in hidden.group(0)}

    def describe(self, pid):
        state = self._state(pid)
        return "#%s %s，%s" % (pid, state["title"], "隐藏" if state["hidden"] else "公开")

    def _upload(self, pid, files):
        path = "/problem/%s/manage/data" % pid
        batches = list(batched(files))
        for number, content in enumerate(batches, 1):
            text = self.submit(path, {"problem_data_file_submit": "submit"}, files={"problem_data_file": ("data.zip", content)})
            if "上传成功" not in text:
                raise OjError("UOJ 没有接受第 %d 批数据（共 %d 批，这一批 %.1f MB）%s" % (
                    number, len(batches), len(content) / 1048576,
                    "，可能超过了服务器 php.ini 的 upload_max_filesize" if len(content) > BATCH_BYTES else ""))
        text = self.submit(path, {"submit-data": "data"}, timeout=600)
        if text:
            raise OjError("UOJ 同步数据失败：%s" % message(text))

    def _save(self, pid, problem, hidden):
        tags = [tag for tag in dict.fromkeys(problem.tags) if len(tag.encode("utf-8")) <= TAG_BYTES and "," not in tag][:TAGS]
        form = {"save-problem": "", "problem_title": problem.title, "problem_tags": ",".join(tags), "problem_content_md": problem.markdown}
        if hidden:
            form["problem_is_hidden"] = "on"
        text = self.submit("/problem/%s/manage/statement" % pid, form).strip()
        if text not in ("[]", "{}"):
            raise OjError("UOJ 没有保存题面：%s" % message(text))
        lost = [tag for tag in problem.tags if tag not in tags]
        return ["这些标签太长或太多，没有写入: %s" % "、".join(lost)] if lost else []

    def create(self, problem, files, content, pid, hidden):
        before = self._blank()
        text = self.submit("/problems", {"submit-new_problem": "new_problem"})
        if text:
            raise OjError("UOJ 没有新建题目：%s" % message(text))
        added = self._blank() - before
        if len(added) != 1:
            raise OjError("已请求新建题目，但无法确定它的编号，请到 UOJ 的题目列表查看标题为 %s 的题目" % NEW_TITLE)
        pid = added.pop()
        try:
            self._upload(pid, files)
            return pid, self._save(pid, problem, hidden)
        except OjError as err:
            raise OjError("%s。已经新建了 #%s，它是隐藏的，内容不完整；处理后可以选择覆盖 #%s 继续" % (err, pid, pid)) from None

    def replace(self, problem, files, content, pid):
        hidden = self._state(pid)["hidden"]
        self._upload(pid, files)
        return pid, self._save(pid, problem, hidden)

    def verify(self, problem, files, pid, hidden):
        state, issues = self._state(pid), []
        if state["title"] != problem.title:
            issues.append("标题是「%s」" % state["title"])
        if "\n".join(state["markdown"].split()) != "\n".join(problem.markdown.split()):
            issues.append("题面与本地不同")
        if hidden is not None and state["hidden"] is not hidden:
            issues.append("可见性与选择的不同，现在是%s" % ("隐藏" if state["hidden"] else "公开"))
        rows = dict(re.findall(r"<td>([^<]*)</td>\s*<td>([^<]*)</td>", self.page("/problem/%s/manage/data" % pid)))
        conf = dict(line.split(" ", 1) for line in files["problem.conf"].splitlines())
        wrong = sorted(key for key, value in conf.items() if html.unescape(rows.get(key, "")).strip() != value)
        if wrong:
            issues.append("评测设置不同: %s" % "、".join(wrong[:10]))
        return issues, "已核对标题、题面、可见性与评测设置，没有核对数据文件的内容"

    def link(self, pid):
        return "%s/problem/%s" % (self.http.base, pid)

    @staticmethod
    def next_step(pid, hidden):
        return "题目对选手隐藏，核对后可以在题目编辑页公开，或加入比赛" if hidden else ""


def batched(files):
    """把数据分成压缩后不超过 BATCH_BYTES 的 zip；配置写在最后一批。"""
    order = sorted(files, key=lambda name: name == "problem.conf")
    batch, size = [], 0
    for name in order:
        content = files[name] if isinstance(files[name], bytes) else files[name].encode("utf-8")
        packed = len(pack([(name, content)]))
        if batch and size + packed > BATCH_BYTES:
            yield pack(batch)
            batch, size = [], 0
        batch.append((name, content))
        size += packed
    yield pack(batch)


def pack(entries):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in entries:
            archive.writestr(name, content)
    return buffer.getvalue()


def message(text):
    """取出消息页正文中的文字。"""
    body = re.search(r"<div class=\"uoj-content\">(.*?)(?:<div class=\"uoj-footer|</body>)", text, re.S)
    plain = re.sub(r"<(script|style)\b.*?</\1>|<[^>]+>", " ", body.group(1) if body else text, flags=re.S)
    return " ".join(html.unescape(plain).split()).replace(" 返回", "")[:300] or "没有说明原因"
