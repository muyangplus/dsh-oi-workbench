#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
syncoj_api.py —— SyncOJ 对外接口客户端（纯标准库）。

用法:
    oj = SyncojClient("http://192.168.1.10:8000", "syncoj_……")
    oj.require_integration()
    contests = oj.contests()
    preview = oj.preview(contest_id, "contest.zip", content)
    oj.apply(contest_id, preview["token"], items)

接口与字段以 SyncOJ 仓库的 docs/reference/integration-api.md 为准，这里只使用其中承诺稳定的部分。
"""

import json
import os
import sys
import uuid
from http.client import HTTPException
from urllib import error, parse, request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
from net_route import failure  # noqa: E402

USER_AGENT = "algohone-syncoj-bridge/0.1"
API = "/api/v1/admin"
MAX_PACKAGE_BYTES = 512 * 1024 * 1024       # SyncOJ 的导入包上限
PAGE = 500
TOKEN_NAME = "算砚面板"                       # 用密码登录时签发的访问令牌，在 SyncOJ 中可以看到和吊销
TOKEN_DAYS = 7                              # 与 SyncOJ「用 OI 工作台出题」的默认值一致
INTEGRATION_API = 1                         # 不兼容改动时 SyncOJ 会加 1


class SyncojError(RuntimeError):
    """SyncOJ 拒绝了请求，或请求没有得到有效回应。status 为 None 表示没有收到完整回应。"""

    def __init__(self, message, status=None, code=""):
        super().__init__(message)
        self.status = status
        self.code = code


class NoRedirect(request.HTTPRedirectHandler):
    """不跟随跳转，以免把令牌带到另一个地址。"""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class SyncojClient:
    def __init__(self, base, token, timeout=60):
        self.base = base.rstrip("/")
        self.token = token
        self.timeout = timeout
        self.opener = request.build_opener(NoRedirect)

    # ---------- 请求 ----------

    def call(self, method, path, body=None, query=None, data=None, content_type=None, timeout=None, authorized=True):
        url = self.base + path + ("?" + parse.urlencode(query) if query else "")
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
        if authorized:
            headers["Authorization"] = "Bearer " + self.token
        if body is not None:
            data, content_type = json.dumps(body, ensure_ascii=False).encode("utf-8"), "application/json"
        if content_type:
            headers["Content-Type"] = content_type
        req = request.Request(url, data=data, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=timeout or self.timeout) as res:
                raw = res.read()
        except error.HTTPError as err:
            with err:
                raise self._refusal(err.code, err.read(), err.headers) from None
        except (error.URLError, HTTPException, OSError) as err:
            raise SyncojError("无法连接 SyncOJ: %s" % failure(err, url)) from None
        if not raw:
            return None
        try:
            return json.loads(raw)
        except ValueError:
            raise SyncojError("返回的内容不是 SyncOJ 接口数据，请确认地址是管理端口") from None

    @staticmethod
    def _refusal(status, raw, headers):
        try:
            payload = json.loads(raw)
        except ValueError:
            payload = None
        payload = payload if isinstance(payload, dict) else {}
        code, detail = str(payload.get("code") or ""), payload.get("detail")
        if 300 <= status < 400:
            message = "这个地址跳转到了 %s，请把连接地址改成跳转后的地址" % headers.get("Location", "其他位置")
        elif code == "access_token_expired":
            message = "访问令牌已过期，请在 SyncOJ 重新签发"
        elif code == "access_token_scope":
            message = "访问令牌不能用于这个场次，请在 SyncOJ 签发包含它的令牌"
        elif status == 401:
            message = "访问令牌无效或已吊销，请在 SyncOJ 重新签发"
        elif isinstance(detail, str) and detail:
            message = detail
        else:
            message = "SyncOJ 返回 HTTP %d" % status
        return SyncojError(message, status, code)

    # ---------- 接口 ----------

    def require_integration(self):
        """确认服务器提供对外接口，返回它的版本号。不发送令牌。"""
        try:
            info = self.call("GET", "/healthz", authorized=False)
        except SyncojError as err:
            if err.status == 404:
                raise SyncojError("这个地址没有 SyncOJ 的接口，请填写管理端口（默认 8000）") from None
            raise
        info = info if isinstance(info, dict) else {}
        version, api = info.get("version") or "版本未知", info.get("integration_api")
        if api is None:
            raise SyncojError("SyncOJ 服务器版本太旧（%s），没有访问令牌接口，请先升级" % version)
        if api != INTEGRATION_API:
            raise SyncojError("SyncOJ（%s）的对外接口版本是 %s，这个工作台只支持 %d，请更新工作台" % (version, api, INTEGRATION_API))
        return version

    def sign_in(self, user, password):
        """用管理员账号签发访问令牌并改用它。管理员会话用完就退出，密码与会话都不保留。"""
        try:
            self.token = self.call("POST", API + "/login", {"username": user, "password": password}, authorized=False)["token"]
        except SyncojError as err:
            if err.code == "bad_credentials":
                raise SyncojError("SyncOJ 登录失败：用户名或密码错误", err.status, err.code) from None
            raise
        try:
            issued = self.call("POST", API + "/access-tokens", {"name": TOKEN_NAME, "contest_ids": None, "expires_days": TOKEN_DAYS})
        finally:
            try:
                self.call("POST", API + "/logout")
            except SyncojError:
                pass  # 会话会自己过期
        self.token = issued["token"]

    def contests(self):
        """令牌可以访问的全部未归档场次。"""
        found = []
        while True:
            page = self.call("GET", API + "/contests", query={"archived": "false", "limit": PAGE, "offset": len(found)}) or {}
            items = page.get("items") or []
            found += items
            if not items or len(found) >= int(page.get("total") or 0):
                return found

    def preview(self, contest_id, name, content):
        """上传题目包并取得导入预览。SyncOJ 只暂存文件，不改动场次。"""
        if len(content) > MAX_PACKAGE_BYTES:
            raise SyncojError("题目包有 %d MB，超过 SyncOJ 的 512 MB 上限" % (len(content) >> 20))
        boundary = "aho-" + uuid.uuid4().hex
        head = ("--%s\r\nContent-Disposition: form-data; name=\"file\"; filename=\"%s\"\r\n"
                "Content-Type: application/zip\r\n\r\n" % (boundary, name)).encode("ascii")
        body = b"".join([head, content, ("\r\n--%s--\r\n" % boundary).encode("ascii")])
        return self.call("POST", "%s/contests/%d/judge-import/preview" % (API, contest_id), query={"format": "syncoj"},
                         data=body, content_type="multipart/form-data; boundary=" + boundary, timeout=600)

    def apply(self, contest_id, token, items, confirm_overwrite=False):
        return self.call("POST", "%s/contests/%d/judge-import/apply" % (API, contest_id),
                         {"token": token, "items": items, "confirm_overwrite": confirm_overwrite}, timeout=600)
