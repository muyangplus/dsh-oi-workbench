#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
oj_session.py —— DOMjudge、QDUOJ 与 UOJ 客户端共用的 HTTP 会话（纯标准库）。

不跟随跳转，以免把密码或 Cookie 带到另一个地址；跳转由各客户端自己判断。
"""

import json
import os
import re
import sys
import uuid
from http.client import HTTPException
from http.cookiejar import Cookie, CookieJar, eff_request_host
from urllib import error, parse, request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
from net_route import failure  # noqa: E402

USER_AGENT = "algohone-oj-bridge/0.1"
UPLOAD_TIMEOUT = 600
EXPIRED = "登录状态已失效，请重新登录或重新填写 Cookie"


class OjError(RuntimeError):
    """OJ 拒绝了请求，或请求没有得到有效回应。"""


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Reply:
    def __init__(self, status, headers, content):
        self.status = status
        self.headers = headers
        self.content = content

    @property
    def text(self):
        return self.content.decode("utf-8", "replace")

    def json(self):
        """返回的 JSON；不是 JSON 时为 None。"""
        try:
            return json.loads(self.content)
        except ValueError:
            return None


class Session:
    def __init__(self, label, base, timeout=60):
        self.label = label
        self.base = base.rstrip("/")
        self.timeout = timeout
        self.cookies = CookieJar()
        self.headers = {"User-Agent": USER_AGENT}
        self.opener = request.build_opener(NoRedirect, request.HTTPCookieProcessor(self.cookies))

    def cookie(self, name):
        return next((c.value for c in self.cookies if c.name == name), "")

    def cookie_header(self):
        """现有的全部 Cookie，写成请求头的样子。"""
        return "; ".join("%s=%s" % (c.name, c.value) for c in self.cookies)

    def adopt(self, header):
        """使用从浏览器复制的 Cookie。"""
        pairs = [part.strip().partition("=") for part in re.sub(r"(?i)^\s*cookie:", "", header).split(";") if part.strip()]
        if not pairs or not all(name and mark for name, mark, _ in pairs):
            raise OjError("Cookie 要写成「名称=值」，多个之间用分号隔开")
        host = eff_request_host(request.Request(self.base))[1]
        for name, _, value in pairs:
            self.cookies.set_cookie(Cookie(0, name, value, None, False, host, False, False, "/", True, False, None, True, None, None, {}))

    def send(self, method, path, query=None, form=None, body=None, files=None, headers=None, timeout=None):
        """发送请求，返回 Reply，状态码由调用者判断。files 是 {字段: (文件名, 内容)}，与 form 一起以 multipart 发送。"""
        url = self.base + path + ("?" + parse.urlencode(query) if query else "")
        head, data = {**self.headers, **(headers or {})}, None
        if files:
            data, head["Content-Type"] = multipart(form or {}, files)
        elif form is not None:
            data, head["Content-Type"] = parse.urlencode(form).encode("ascii"), "application/x-www-form-urlencoded"
        elif body is not None:
            data, head["Content-Type"] = json.dumps(body, ensure_ascii=False).encode("utf-8"), "application/json"
        req = request.Request(url, data=data, headers=head, method=method)
        try:
            with self.opener.open(req, timeout=timeout or (UPLOAD_TIMEOUT if files else self.timeout)) as res:
                return Reply(res.status, res.headers, res.read())
        except error.HTTPError as err:
            try:
                with err:
                    return Reply(err.code, err.headers, err.read())
            except (HTTPException, OSError) as broken:
                raise self._broken(method, failure(broken, url)) from None
        except (error.URLError, HTTPException, OSError) as err:
            raise self._broken(method, failure(err, url)) from None

    def _broken(self, method, reason):
        hint = "" if method == "GET" else "。请求可能已经生效，重试前请先到 %s 核对" % self.label
        return OjError("与 %s 的连接失败或中断（%s）%s" % (self.label, reason, hint))

    def unexpected(self, reply):
        """没有专门说明的失败。"""
        if 300 <= reply.status < 400:
            return OjError("%s 跳转到了 %s，请把连接地址改成跳转后的地址" % (self.label, reply.headers.get("Location", "其他位置")))
        if reply.status == 413:
            return OjError("题目包超过了 %s 允许的上传大小，请调大服务器的上传上限" % self.label)
        if reply.status == 404:
            return OjError("这个地址没有 %s 的页面，请确认连接地址" % self.label)
        if reply.status >= 400:
            return OjError("%s 返回 HTTP %d" % (self.label, reply.status))
        return OjError("返回的内容不是 %s 的接口数据，请确认连接地址" % self.label)


def multipart(form, files):
    """返回 (请求体, Content-Type)。文件名只用 ASCII。"""
    boundary = "algohone-" + uuid.uuid4().hex
    parts = []
    for name, value in form.items():
        parts += [("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n" % (boundary, name)).encode("ascii"),
                  str(value).encode("utf-8"), b"\r\n"]
    for name, (filename, content) in files.items():
        parts += [("--%s\r\nContent-Disposition: form-data; name=\"%s\"; filename=\"%s\"\r\nContent-Type: application/zip\r\n\r\n"
                   % (boundary, name, filename)).encode("ascii"), content, b"\r\n"]
    parts.append(("--%s--\r\n" % boundary).encode("ascii"))
    return b"".join(parts), "multipart/form-data; boundary=" + boundary
