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
from datetime import datetime, timedelta, timezone

from oj_session import OjError, Session
from remote_problem import Online, Side

NEW_TITLE = "New Problem"
# PHP 默认只接收 2 MB 的上传，所以把数据分成几批；单个文件更大时只能依靠服务器的设置
BATCH_BYTES = 1800 * 1024
TAGS, TAG_BYTES, TITLE_BYTES = 10, 30, 100
# 数据页只显示每个文件的开头
PREVIEW = 1000
CONTEST_TITLE = 50
CONF = "评测配置"
# 写在 problem.conf 中的数据摘要，UOJ 会忽略不认识的键。页面看不到较大文件的全部内容，靠它发现改动
DIGEST = "algohone_sha256"


class Uoj:
    LABEL = "UOJ"
    # 新题目的编号由 UOJ 分配
    ASSIGNS_ID = True
    CONTEST_TEXT = False
    LIMITS_LANGUAGES = False

    def __init__(self, base, user, password, cookie=""):
        self.http = Session(self.LABEL, base)
        self.user, self.password, self.by_cookie = user, password, bool(cookie)
        if cookie:
            self.http.adopt(cookie)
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
        if not self.by_cookie:
            self._sign_in()
        text = self.page("/problems")
        if "submit-new_problem" not in text:
            raise OjError("UOJ 登录状态已失效，或者这个账号不是超级管理员，不能新建题目" if self.by_cookie
                          else "账号 %s 不是超级管理员，不能新建题目" % self.user)
        token = re.search(r"<input[^>]*name=\"_token\"[^>]*value=\"(\w+)\"", text)
        if token:
            self.token = token.group(1)
        elif self.by_cookie:
            raise OjError("UOJ 的题库页与预期不同，无法使用 Cookie 登录，请改用账号密码")
        return "已登录，可以新建题目" if self.by_cookie else "已登录 %s，可以新建题目" % self.user

    def _sign_in(self):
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
        tags = re.search(r"<input[^>]*name=\"problem_tags\"[^>]*>", text)
        if not title or not body or not hidden:
            raise OjError("UOJ 的题目编辑页与社区版不同，无法继续")
        def value(field):
            found = re.search(r"value=\"([^\"]*)\"", field.group(0)) if field else None
            return html.unescape(found.group(1)) if found else ""

        return {"title": value(title), "tags": [tag.strip() for tag in value(tags).split(",") if tag.strip()], "markdown": html.unescape(body.group(1)),
                "hidden": "checked" in hidden.group(0)}

    # ---------- 核对 ----------

    @staticmethod
    def local(problem, files):
        content = stamped(files)
        data = {name: value for name, value in content.items() if re.fullmatch(r"(?:ex_)?data\d+\.(?:in|out)|chk\.cpp", name)}
        conf = sorted(content["problem.conf"].decode("utf-8").splitlines())
        return Side({"标题": problem.title, "标签": "、".join(sorted(kept_tags(problem)))},
                    {"题面": problem.markdown, CONF: "\n".join(conf)}, data)

    def _previews(self, pid):
        """数据页显示的各个文件的开头 {文件名: (MIME 类型, 内容)}。"""
        found = {}
        for part in ("tests", "extra tests", "checker"):
            text = self.page("/problem/%s/manage/data" % pid, query={"display_file": "", "file_name": part}, timeout=600)
            for name, kind, content in re.findall(r"<h4>([^<]*)<sub>\s*([^<]*)</sub></h4><pre>\n(.*?)\n</pre>", text, re.S):
                found[html.unescape(name)] = (kind, html.unescape(content))
        return found

    def online(self, pid, local):
        state = self._state(pid)
        rows = re.findall(r"<td>([^<]*)</td>\s*<td>([^<]*)</td>", self.page("/problem/%s/manage/data" % pid))
        conf = "\n".join(sorted("%s %s" % (html.unescape(key), html.unescape(value).strip()) for key, value in rows))
        files, partial = {}, 0
        for name, (kind, shown) in self._previews(pid).items():
            # 可执行文件由 UOJ 编译产生
            if "x-" in kind and name == "chk":
                continue
            mine = local.files.get(name)
            if mine is not None and preview(mine, kind) == shown.replace("\r", ""):
                files[name] = mine
                partial += len(mine) > PREVIEW + 3
            else:
                files[name] = shown.encode("utf-8")
        warnings = ["UOJ 不提供数据下载，备份中没有测试数据"]
        if partial and DIGEST not in conf:
            warnings.append("%d 个较大的数据文件只核对了开头 %d 字节" % (partial, PREVIEW))
        return Online({"标题": state["title"], "标签": "、".join(sorted(state["tags"]))}, {"题面": state["markdown"], CONF: conf}, files,
                      hidden=state["hidden"], warnings=warnings,
                      backup={"problem.md": state["markdown"], "problem.conf": conf + "\n",
                              "problem.json": {key: state[key] for key in ("title", "tags", "hidden")}})

    # ---------- 写入 ----------

    def _upload(self, pid, files):
        path = "/problem/%s/manage/data" % pid
        batches = list(batched(stamped(files)))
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
        tags = kept_tags(problem)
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
            raise OjError("%s。已经新建了 #%s，它是隐藏的，内容不完整；处理后请核对并更新 #%s" % (err, pid, pid)) from None

    def replace(self, problem, files, content, pid):
        hidden = self._state(pid)["hidden"]
        self._upload(pid, files)
        return self._save(pid, problem, hidden)

    def link(self, pid):
        return "%s/problem/%s" % (self.http.base, pid)

    @staticmethod
    def next_step(pid, hidden):
        return "题目对选手隐藏，核对后可以在题目编辑页公开，或加入比赛" if hidden else ""

    # ---------- 比赛 ----------

    @staticmethod
    def check_contest(plan):
        if plan.rule not in ("oi", "ioi"):
            raise OjError("UOJ 只支持 OI 与 IOI 赛制")
        if len(plan.title) > CONTEST_TITLE:
            raise OjError("UOJ 的比赛标题最多 %d 个字符" % CONTEST_TITLE)
        for pid in plan.pids:
            if not re.fullmatch(r"[1-9][0-9]{0,9}", pid):
                raise OjError("UOJ 的题目编号是数字: %s" % pid)

    @staticmethod
    def contest_notes(plan):
        notes = ["比赛创建后立即出现在 UOJ 的比赛列表中，设为不计 rating。选手要先报名，结束后要在比赛后台开始最终测试"]
        if plan.rule == "oi":
            notes.append("OI 赛制在比赛中只测样例，最终测试时才测全部数据")
        if [int(pid) for pid in plan.pids] != sorted(map(int, plan.pids)):
            notes.append("UOJ 按编号从小到大排列题目，与这里的顺序不同")
        return notes

    def contest_problems(self, plan):
        found = []
        for pid in plan.pids:
            reply = self.http.send("GET", "/problem/%s/manage/statement" % pid)
            if reply.status not in (200, 404):
                raise self.http.unexpected(reply)
            found.append(pid if reply.status == 200 else None)
        return found

    def _contests(self):
        """还没有结束的比赛 {编号: 标题}。"""
        rows = re.findall(r"<a href=\"[^\"]*/contest/(\d+)\">(.*?)</a>", self.page("/contests"), re.S)
        return {cid: html.unescape(re.sub(r"<[^>]+>", "", name)).strip() for cid, name in rows}

    def _clock(self):
        """UOJ 所用时区与 UTC 的差。新建比赛的表单默认填写服务器现在的时间。"""
        field = re.search(r"<input[^>]*name=\"start_time\"[^>]*>", self.page("/contest/new"))
        shown = re.search(r"value=\"(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\"", field.group(0)) if field else None
        if not shown:
            raise OjError("UOJ 的新建比赛页与社区版不同，没有创建比赛")
        ahead = datetime.strptime(shown.group(1), "%Y-%m-%d %H:%M:%S") - datetime.now(timezone.utc).replace(tzinfo=None)
        # 时区都是 15 分钟的整数倍，余下的是两边时钟的误差
        return timezone(timedelta(minutes=15 * round(ahead / timedelta(minutes=15))))

    def create_contest(self, plan, found):
        clock, before = self._clock(), self._contests()
        start = plan.begin.astimezone(clock).strftime("%Y-%m-%d %H:%M:%S")
        text = self.submit("/contest/new", {"submit-time": "time", "name": plan.title, "start_time": start, "last_min": plan.minutes})
        if text:
            raise OjError("UOJ 没有创建比赛：%s" % message(text))
        added = [cid for cid in self._contests() if cid not in before]
        if len(added) != 1:
            raise OjError("已请求创建比赛，但无法确定它的编号，题目没有加入。请到 %s/contests 核对，不要直接重试" % self.http.base)
        cid = added[0]
        path, url = "/contest/%s/manage" % cid, "%s/contest/%s" % (self.http.base, cid)
        try:
            page = self.page(path)
            # 先设置赛制与 rating，最后加题，失败时比赛中没有题目
            if "submit-contest_type" in page:
                self._change(path, {"submit-contest_type": "contest_type", "contest_type": plan.rule.upper()})
            elif plan.rule != "oi":
                raise OjError("这个版本的 UOJ 不能设置赛制")
            if "设置比赛为unrated" in page:
                self._change(path, {"submit-rated": "rated"})
            self._change(path, {"submit-problems": "problems", "problems_cmds": "\n".join("+" + pid for pid in found)})
            page = self.page(path)
        except OjError as err:
            raise OjError("比赛已创建（id=%s），但没有设置完成。请到 %s/manage 补齐，不要直接重试: %s" % (cid, url, err)) from None
        listed = re.findall(r"<td>(\d+)</td><td><a[^>]*/problem/\1\"", page)
        if sorted(listed) != sorted(found) or start not in page:
            raise OjError("比赛已创建（id=%s），但题目或时间与预期不一致，请到网页核对: %s/manage" % (cid, url))
        return cid, url, ["开始时间按 UOJ 服务器的时区写入：%s" % start]

    def _change(self, path, form):
        text = self.submit(path, form)
        if text:
            raise OjError(message(text))


def kept_tags(problem):
    """UOJ 能保存的标签。"""
    return [tag for tag in dict.fromkeys(problem.tags) if len(tag.encode("utf-8")) <= TAG_BYTES and "," not in tag][:TAGS]


def stamped(files):
    """题目包中的文件（全部转成字节），problem.conf 中加上其余文件的摘要。"""
    content = {name: value if isinstance(value, bytes) else value.encode("utf-8") for name, value in files.items()}
    digest = hashlib.sha256()
    for name in sorted(set(content) - {"problem.conf"}):
        digest.update(("%s %d\n" % (name, len(content[name]))).encode("utf-8") + content[name])
    content["problem.conf"] += ("%s %s\n" % (DIGEST, digest.hexdigest())).encode("ascii")
    return content


def preview(content, kind):
    """UOJ 数据页对一个文件显示的内容，见它的 uojFilePreview。"""
    if kind.startswith("text/"):
        shown = content
    else:
        shown = b"".join(b"%08x: %-35s  %s\n" % (at, b" ".join(content[at + i:at + i + 4].hex().encode() for i in range(0, 16, 4)).rstrip(),
                                               bytes(c if 32 <= c < 127 else 46 for c in content[at:at + 16]))
                         for at in range(0, min(len(content), 5000), 16))
    if len(shown) > PREVIEW + 3:
        shown = shown[:PREVIEW] + b"..."
    try:
        return shown.decode("utf-8").replace("\r", "")
    except UnicodeDecodeError:
        # 截断处正好在一个汉字中间时，PHP 什么也不显示
        return ""


def batched(files):
    """把数据分成压缩后不超过 BATCH_BYTES 的 zip；配置写在最后一批。"""
    order = sorted(files, key=lambda name: name == "problem.conf")
    batch, size = [], 0
    for name in order:
        content = files[name]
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
