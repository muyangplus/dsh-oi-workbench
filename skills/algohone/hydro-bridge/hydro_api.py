#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
hydro_api.py —— Hydro OJ REST 客户端（纯 Python 标准库 urllib，无第三方依赖）。

端点与字段全部来自 Hydro 官方源码（packages/hydrooj/src/handler/*.ts），
对应当前 master；若你的 Hydro 版本较旧，字段可能略有差异，以实例实际行为为准。

快速开始:
    from hydro_api import HydroClient
    oj = HydroClient("https://hydro.example.com", "root", "密码")   # 自动登录（或传 cookie）
    oj.import_problem("P1000.zip")                # build_package.py 生成的题目包
    tid = oj.create_contest("OI 模拟赛 1", "2025-01-01", "08:30", 3.5, rule="oi", pids=[1000])
"""

import json
import mimetypes
import os
import re
import shutil
import sys
import tempfile
import uuid
from http.client import HTTPException
from urllib import error, parse, request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
from net_route import failure  # noqa: E402

DEFAULT_UA = "algohone-hydro-bridge/1.0"


class HydroError(RuntimeError):
    """Hydro 返回的业务错误（HTTP 错误页 / JSON 错误体）。status 为 HTTP 状态码，网络错误时为 None。"""

    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


class HydroClient:
    def __init__(self, base_url, username=None, password=None, cookie=None, domain="system", timeout=60):
        # 地址可以直接写到域：https://hydro.example.com/d/<domain>
        self.base, address_domain = re.fullmatch(r"(.*?)(?:/d/([^/]+))?", base_url.rstrip("/")).groups()
        self.domain = address_domain or domain
        self.timeout = timeout
        self.session = {}
        if cookie:
            self.session["Cookie"] = cookie
        elif username and password:
            self.login(username, password)

    # ---------- 基础请求 ----------

    def _url(self, path):
        if path.startswith("http"):
            return path
        path = path.lstrip("/")
        if path.startswith("d/"):
            return f"{self.base}/{path}"
        return f"{self.base}/d/{self.domain}/{path}"

    def _request(self, method, path, data=None, headers=None, raw=False, timeout=None):
        url = self._url(path)
        # 声明接受 JSON 后，Hydro 用 JSON 返回结果与错误，也不再以 302 跳转（跳转会丢失登录 Cookie）。
        hdrs = {"User-Agent": DEFAULT_UA, "Accept": "application/json", **self.session}
        if headers:
            hdrs.update(headers)
        body = None
        if data is not None:
            if isinstance(data, dict):
                body = parse.urlencode(data).encode()
                hdrs.setdefault("Content-Type", "application/x-www-form-urlencoded")
            else:  # bytes
                body = data
        req = request.Request(url, data=body, headers=hdrs, method=method)
        try:
            with request.urlopen(req, timeout=timeout or self.timeout) as resp:
                if raw:
                    return resp.status, resp.read(), resp.headers
                text = resp.read().decode("utf-8", "replace")
                return resp.status, text, resp.headers
        except error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")
            if e.headers.get("Content-Type", "").startswith("application/json"):
                try:
                    detail = json.loads(body)
                    raise HydroError(f"{path}: HTTP {e.code} {detail}", e.code) from e
                except json.JSONDecodeError:
                    pass
            raise HydroError(f"{path}: HTTP {e.code} {body[:300]}", e.code) from e
        except error.URLError as e:
            raise HydroError(f"{path}: 网络错误 {failure(e, url)}") from e
        except (HTTPException, OSError) as e:
            # 请求已经发出，只是没有收到完整的回应
            hint = "。请求可能已经生效，重试前请先到 Hydro 核对" if method != "GET" and path != "login" else ""
            raise HydroError(f"{path}: 连接中断或等待超时（{failure(e, url)}）{hint}") from e

    def _json(self, method, path, data=None, headers=None):
        status, text, hdrs = self._request(method, path, data, headers)
        try:
            return json.loads(text) if text else {}
        except json.JSONDecodeError:
            return {"_raw": text[:500], "_status": status}

    def _multipart(self, method, path, fields, file_field, file_path, filename=None):
        """multipart/form-data 上传。file_field: 表单字段名（Hydro 用 'file'）。"""
        boundary = "----aho" + uuid.uuid4().hex
        parts = []
        for k, v in (fields or {}).items():
            parts.append(
                f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
            )
        with open(file_path, "rb") as f:
            content = f.read()
        fn = filename or os.path.basename(file_path)
        ctype = mimetypes.guess_type(fn)[0] or "application/octet-stream"
        parts.append(
            (f"--{boundary}\r\nContent-Disposition: form-data; name=\"{file_field}\"; "
             f"filename=\"{fn}\"\r\nContent-Type: {ctype}\r\n\r\n").encode() + content + b"\r\n"
        )
        parts.append(f"--{boundary}--\r\n".encode())
        body = b"".join(parts)
        headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
        return self._json(method, path, body, headers)

    # ---------- 账号 ----------

    def login(self, username, password):
        data = {"uname": username, "password": password, "rememberme": "1"}
        try:
            status, text, headers = self._request("POST", "login", data)
        except HydroError as e:
            if "user_login_id" in str(e):
                raise HydroError("登录过于频繁，Hydro 限制每个账号每分钟登录 5 次，请一分钟后再试", e.status) from e
            if "LoginError" in str(e) or "UserNotFoundError" in str(e):
                raise HydroError("Hydro 登录失败：用户名或密码错误", e.status) from e
            raise
        cookies = headers.get_all("Set-Cookie") or []
        if not cookies:
            raise HydroError(f"登录失败: HTTP {status} {text[:200]}")
        pairs = []
        for c in cookies:
            pair = c.split(";", 1)[0]
            if pair and pair not in pairs:
                pairs.append(pair)
        self.session["Cookie"] = "; ".join(pairs)
        return self

    def set_cookie(self, cookie_header):
        self.session["Cookie"] = cookie_header
        return self

    def check_access(self, page="problem/import/hydro"):
        """确认会话有效且有权打开该页面（缺省为题目导入页），否则抛出 HydroError。"""
        res = self._json("GET", page)
        redirect = str(res.get("url", ""))
        if "/login" in redirect:
            raise HydroError("未登录，或 Cookie 已失效")
        if redirect:
            raise HydroError(f"当前账号不是域 {self.domain} 的成员")

    # ---------- 题目 ----------

    def import_problem(self, zip_path, hidden=False):
        """导入 Hydro 题目包（等价于网页『从 Hydro 导入』）。

        服务端不在响应中报告导入失败，而是发送站内消息；大题目包会在响应之后继续导入。
        因此调用方需要用 get_problem 确认结果。编号已被占用时服务端会静默改用自动编号。
        """
        return self._multipart("POST", "problem/import/hydro", {"hidden": "1"} if hidden else {},
                               "file", zip_path)

    def get_problem(self, pid):
        """返回题目文档；不存在时返回 None。"""
        try:
            return self._json("GET", f"p/{parse.quote(str(pid))}").get("pdoc")
        except HydroError as e:
            if e.status == 404:
                return None
            raise

    def get_problem_page(self, pid):
        """返回题目页的全部数据（含题面 statements 与所在比赛 ctdocs）；不存在时返回 None。"""
        try:
            page = self._json("GET", f"p/{parse.quote(str(pid))}")
        except HydroError as e:
            if e.status == 404:
                return None
            raise
        return page if page.get("pdoc") else None

    def list_languages(self):
        """返回 [{id, name, command}]，来自评测机状态页，不含隐藏的语言。"""
        found = self._json("GET", "status").get("languages")
        if not isinstance(found, dict):
            raise HydroError("没有取得语言列表，请确认账号可以查看评测机状态页")
        rows = [(re.fullmatch(r"(.*)\(([^()]+)\)", shown, re.S), command) for shown, command in found.items()]
        rows = [{"id": match[2], "name": match[1], "command": str(command or "")} for match, command in rows if match]
        # 有 cc.cc14 这样的子项时，cc 只是分类，提交时不能选
        parents = {row["id"].split(".")[0] for row in rows if "." in row["id"]}
        return [row for row in rows if row["id"] not in parents]

    def list_pids(self):
        """返回域内题目的自定义编号，没有自定义编号的题目不在其中。"""
        pids, page = [], 1
        while True:
            res = self._json("GET", f"p?page={page}")
            if "pdocs" not in res:
                raise HydroError("没有取得题目列表，请确认账号可以查看题库")
            pids += [pdoc["pid"] for pdoc in res["pdocs"] if pdoc.get("pid")]
            if not res["pdocs"] or page >= int(res.get("ppcount") or 0):
                return pids
            page += 1

    def resolve_doc_ids(self, pids):
        """把题目编号换成创建比赛要用的数字 docId；有题目不存在时抛出 HydroError。"""
        found = [self.get_problem(pid) for pid in pids]
        missing = [str(pid) for pid, pdoc in zip(pids, found) if not pdoc]
        if missing:
            raise HydroError(f"没有找到这些题目，未创建比赛: {'、'.join(missing)}。请先发布题目，或填写实际编号")
        return [pdoc["docId"] for pdoc in found]

    def create_problem(self, title, content="", pid="", hidden=False, difficulty=0, tag=None):
        """创建题目，返回 docId（数字）或自定义 pid。字段见 ProblemCreateHandler。"""
        data = {
            "title": title,
            "content": content,
            "hidden": "1" if hidden else "0",
            "tag": ",".join(tag or []),
        }
        if difficulty:
            data["difficulty"] = str(difficulty)
        if pid:
            data["pid"] = pid
        res = self._json("POST", "problem/create", data)
        if not res.get("pid"):
            raise HydroError(f"创建题目失败: {res}")
        return res["pid"]

    def edit_problem(self, pid, title, content, new_pid=None, hidden=False, difficulty=None, tag=None):
        """编辑题目（ProblemEditHandler，POST /p/{pid}/edit）。

        Hydro 会把没有提交的字段清空：编号改回数字、标签与难度清空、题目变为公开。因此要传入全部字段的当前值。
        """
        data = {"title": title, "content": content, "tag": ",".join(tag or [])}
        if new_pid:
            data["pid"] = new_pid
        if hidden:
            data["hidden"] = "1"
        if difficulty:
            data["difficulty"] = str(difficulty)
        return self._json("POST", f"p/{parse.quote(str(pid))}/edit", data)

    def upload_testdata(self, pid, zip_path, filename=None):
        """上传测试数据 zip。等价于网页『上传数据』。

        服务端会去掉 zip 内的目录分隔符，所以数据文件必须位于 zip 根目录；
        build_package.py 生成的题目包请用 import_problem。
        """
        return self._multipart(
            "POST", f"p/{pid}/files",
            {"operation": "upload_file", "type": "testdata"},
            "file", zip_path, filename,
        )

    def upload_file(self, pid, file_path, filename=None, type="testdata"):
        """上传单个文件。type: testdata（zip 会被解开）或 additional_file。"""
        name = filename or os.path.basename(file_path)
        return self._multipart(
            "POST", f"p/{pid}/files",
            {"operation": "upload_file", "type": type, "filename": name},
            "file", file_path, filename,
        )

    def list_testdata(self, pid):
        """GET /p/{pid}/files —— 返回 testdata 文件列表（名称/大小）。"""
        res = self._json("GET", f"p/{pid}/files")
        return res.get("testdata", res)

    def delete_files(self, pid, names, type="testdata"):
        """删除题目文件（operation=delete_files）。type: testdata 或 additional_file。"""
        return self._files_operation(pid, "delete_files", names, type)

    def _files_operation(self, pid, operation, names, type):
        # 表单里重复的字段超过 20 个时 Hydro 不再当作列表，所以用 JSON 提交
        body = json.dumps({"operation": operation, "type": type, "files": list(names)}).encode("utf-8")
        return self._json("POST", f"p/{pid}/files", body, {"Content-Type": "application/json"})

    def file_links(self, pid, names, type="testdata"):
        """取得一批文件的临时下载地址，返回 {文件名: 地址}。"""
        links = self._files_operation(pid, "get_links", names, type).get("links")
        if not isinstance(links, dict):
            raise HydroError(f"没有取得题目 {pid} 的文件下载地址")
        return links

    def fetch_link(self, link, out_path):
        """下载 file_links 给出的地址。地址自带签名，可能指向其他主机，所以不发送登录 Cookie。"""
        # 地址可能以 / 开头，不能再拼上 /d/{domain}
        url = parse.urljoin(self.base + "/", link)
        req = request.Request(url, headers={"User-Agent": DEFAULT_UA})
        try:
            with request.urlopen(req, timeout=self.timeout) as resp, open(out_path, "wb") as f:
                shutil.copyfileobj(resp, f)
                # 分块读取时，连接中途断开不会报错，要自己核对长度
                size = resp.headers.get("Content-Length")
                if size and f.tell() != int(size):
                    raise HydroError(f"下载 {os.path.basename(out_path)}: 连接中断，只收到 {f.tell()}/{size} 字节")
        except error.HTTPError as e:
            raise HydroError(f"下载 {os.path.basename(out_path)}: HTTP {e.code}", e.code) from e
        except (error.URLError, HTTPException, OSError) as e:
            raise HydroError(f"下载 {os.path.basename(out_path)}: 网络错误 {getattr(e, 'reason', e)}") from e
        return out_path

    def download_testdata_file(self, pid, filename, out_path=None):
        """下载一个数据文件，返回内容；给出 out_path 时写入文件并返回路径。"""
        link = self.file_links(pid, [filename]).get(filename)
        if not link:
            raise HydroError(f"没有取得 {filename} 的下载地址")
        if out_path:
            return self.fetch_link(link, out_path)
        with tempfile.TemporaryDirectory(prefix="hydro-file-") as tmp:
            with open(self.fetch_link(link, os.path.join(tmp, "file")), "rb") as f:
                return f.read()

    # ---------- 比赛 ----------

    def create_contest(self, title, begin_at_date, begin_at_time, duration_hours, content="",
                       rule="oi", pids=None, rated=False, auto_hide=False, langs=None, lock_minutes=None):
        """创建比赛。rule: oi|acm|ioi|strictioi|homework|ledo。
        pids: 题目 docId 列表（如 [1000, 1001]），编号要先用 resolve_doc_ids 换算。
        content 不能为空，缺省用标题。
        字段见 ContestEditHandler.postUpdate（operation=update）。"""
        data = {
            "operation": "update",
            "title": title,
            "content": content or title,
            "beginAtDate": begin_at_date,   # YYYY-MM-DD（账号设置的时区）
            "beginAtTime": begin_at_time,   # HH:mm
            "duration": str(duration_hours),
            "rule": rule,
            "pids": ",".join(str(p) for p in (pids or [])),
            "rated": "1" if rated else "0",
            "autoHide": "1" if auto_hide else "0",
        }
        if langs:
            data["langs"] = ",".join(langs)
        if lock_minutes:
            data["lock"] = str(lock_minutes)
        res = self._json("POST", "contest/create", data)
        if not res.get("tid"):
            raise HydroError(f"创建比赛失败: {res}")
        return res["tid"]

    def get_contest(self, tid):
        return self._json("GET", f"contest/{tid}").get("tdoc") or {}

    def edit_contest(self, tid, **kwargs):
        """编辑比赛，字段同 create_contest。"""
        data = {"operation": "update", **{k: str(v) for k, v in kwargs.items()}}
        return self._json("POST", f"contest/{tid}/edit", data)

    def contest_add_users(self, tid, uids, unrank=False):
        """把用户加入比赛（operation=addUser）。uids: 数字 uid 列表。"""
        return self._json("POST", f"contest/{tid}/user", {
            "operation": "addUser", "uids": ",".join(str(u) for u in uids), "unrank": "1" if unrank else "0",
        })

    def contest_remove_user(self, tid, uid):
        """移除比赛用户（operation=removeUser，仅未开始时可移除）。"""
        return self._json("POST", f"contest/{tid}/user", {"operation": "removeUser", "uid": str(uid)})

    # ---------- 团队（域内分组）----------

    def list_groups(self):
        """GET /domain/group —— 域内团队列表。"""
        res = self._json("GET", "domain/group")
        return res.get("groups", res)

    def create_group(self, name, uids=None):
        """创建/更新团队（operation=update：不存在则创建，存在则覆盖成员）。"""
        return self._json("POST", "domain/group", {
            "operation": "update", "name": name, "uids": ",".join(str(u) for u in (uids or [])),
        })

    def delete_group(self, name):
        """删除团队（operation=del）。"""
        return self._json("POST", "domain/group", {"operation": "del", "name": name})
