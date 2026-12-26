#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
hoj_api.py —— HOJ（HimitZH/HOJ）REST 客户端。

纯 Python 标准库（urllib + cookiejar），无第三方依赖。
端点与字段来自仓库源码：
    hoj-springboot/DataBackup/src/main/java/top/hcode/hoj/controller/
    hoj-springboot/api/src/main/java/top/hcode/hoj/pojo/

常见用法:
    from hoj_api import HojClient
    oj = HojClient("https://hoj.example.com", "root", "密码")
    langs = oj.get_languages()
    oj.add_problem(payload)
    tid = oj.add_contest({...})
"""

import base64
import json
import mimetypes
import os
import sys
import time
import uuid
from http.client import HTTPException
from http.cookiejar import CookieJar
from urllib import error, parse, request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))
from net_route import failure  # noqa: E402

DEFAULT_UA = "algohone-hoj-bridge/0.2"


class HojError(RuntimeError):
    """HOJ 业务/网络错误。"""


class HojClient:
    def __init__(self, base_url, username=None, password=None, cookie=None,
                 timeout=60, verify=True, token=None):
        """token: 已有的 JWT（网页/其它客户端登录后拿到的 Authorization 头原值）。

        HOJ 的鉴权头是 `Authorization: <jwt>`（裸 JWT，不带 Bearer 前缀），
        且服务端会校验该 JWT 的 sub 是否仍在 Redis 里有效。
        """
        self.base = base_url.rstrip("/")
        self.timeout = timeout
        self.verify = verify
        self.auth_token = token or None
        self.me = None
        self.identity = {}
        self.cookies = CookieJar()
        if not verify:
            # 仅用于自签名内网实例（用户需自行确认安全策略）
            import ssl
            self.ctx = ssl.create_default_context()
            self.ctx.check_hostname = False
            self.ctx.verify_mode = ssl.CERT_NONE
        else:
            self.ctx = None
        handlers = [request.HTTPCookieProcessor(self.cookies)]
        if self.ctx is not None:
            handlers.append(request.HTTPSHandler(context=self.ctx))
        self.opener = request.build_opener(*handlers)
        self.session_cookie = cookie
        if cookie:
            # 不解析，直接原样作为 Cookie 头发送；服务器 Set-Cookie 仍由 cookiejar 管理。
            pass
        elif token:
            self.login_with_token()
        elif username and password:
            self.login(username, password)

    # ---------- 基础请求 ----------

    def _url(self, path):
        if path.startswith("http"):
            return path
        return f"{self.base}/{path.lstrip('/')}"

    def _request(self, method, path, params=None, json_body=None,
                 multipart=None, raw=False, timeout=None):
        url = self._url(path)
        if params:
            url += ("&" if "?" in url else "?") + parse.urlencode(
                {k: v for k, v in params.items() if v is not None})
        hdrs = {"User-Agent": DEFAULT_UA}
        if self.session_cookie:
            hdrs["Cookie"] = self.session_cookie
        if self.auth_token:
            hdrs["Authorization"] = self.auth_token
        data = None
        if json_body is not None:
            data = json.dumps(json_body, ensure_ascii=False).encode("utf-8")
            hdrs["Content-Type"] = "application/json; charset=utf-8"
        elif multipart is not None:
            boundary = "----hoj" + uuid.uuid4().hex
            fields = multipart.get("fields") or {}
            file_field = multipart.get("file_field", "file")
            file_path = multipart["file_path"]
            parts = []
            for k, v in fields.items():
                parts.append(
                    f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
                )
            with open(file_path, "rb") as f:
                content = f.read()
            filename = multipart.get("filename") or os.path.basename(file_path)
            ctype = multipart.get("content_type") or mimetypes.guess_type(filename)[0] or "application/octet-stream"
            parts.append(
                (f"--{boundary}\r\nContent-Disposition: form-data; name=\"{file_field}\"; "
                 f"filename=\"{filename}\"\r\nContent-Type: {ctype}\r\n\r\n").encode()
                + content + b"\r\n"
            )
            parts.append(f"--{boundary}--\r\n".encode())
            data = b"".join(parts)
            hdrs["Content-Type"] = f"multipart/form-data; boundary={boundary}"

        req = request.Request(url, data=data, headers=hdrs, method=method.upper())
        try:
            with self.opener.open(req, timeout=timeout or self.timeout) as resp:
                body = resp.read()
                self._capture_refreshed_token(dict(resp.headers))
                if raw:
                    return resp.status, body, dict(resp.headers)
                text = body.decode("utf-8", "replace")
                try:
                    data = json.loads(text) if text else {}
                except json.JSONDecodeError:
                    data = {"code": -1, "status": "error", "msg": text[:500], "data": None}
                # HOJ 的响应体是 {"status": 200, "msg": ..., "data": ...}；业务失败时 HTTP 状态仍可能是 200，
                # 必须看 status（部分实例用 code）。直接返回数据的端点没有这两个字段。
                if isinstance(data, dict):
                    failed = any(isinstance(data.get(k), int) and data[k] != 200 for k in ("status", "code"))
                    if failed or str(data.get("status", "")).lower() == "error":
                        raise HojError(f"{method} {path}: {data.get('msg') or data.get('status')}")
                return resp.status, data, dict(resp.headers)
        except error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")
            try:
                detail = json.loads(body)
                raise HojError(f"{method} {path}: HTTP {e.code} {detail}") from e
            except json.JSONDecodeError:
                raise HojError(f"{method} {path}: HTTP {e.code} {body[:300]}") from e
        except error.URLError as e:
            raise HojError(f"{method} {path}: 网络错误 {failure(e, url)}") from e
        except (HTTPException, OSError) as e:
            # 请求已经发出，只是没有收到完整的回应
            hint = "。请求可能已经生效，重试前请先到 HOJ 核对" if method != "GET" and not path.endswith("/login") else ""
            raise HojError(f"{method} {path}: 连接中断或等待超时（{failure(e, url)}）{hint}") from e

    def _capture_refreshed_token(self, headers):
        """HOJ 在接近过期时会通过响应头下发新 JWT（Refresh-Token: true）。"""
        if not self.auth_token:
            return
        new = {k.lower(): v for k, v in headers.items()}
        if str(new.get("refresh-token", "")).lower() == "true" and new.get("authorization"):
            self.auth_token = new["authorization"]

    def _request_data(self, method, path, **kwargs):
        status, data, _ = self._request(method, path, **kwargs)
        if isinstance(data, dict) and "data" in data:
            return data.get("data")
        return data

    # ---------- 账号 ----------

    def login(self, username, password):
        """账号密码登录。HOJ 通过响应头 Authorization 下发 JWT，后续请求都要带上。"""
        account = {"username": username, "password": password}
        try:
            _, body, headers = self._request("POST", "api/admin/login", json_body=account)
        except HojError as e:
            # 团队管理员通常不是网站的管理员，只能从前台登录
            if "并非管理员" not in str(e):
                raise
            _, body, headers = self._request("POST", "api/login", json_body=account)
        profile = body.get("data") if isinstance(body, dict) else None
        if isinstance(profile, dict):
            self.identity = {key: profile[key] for key in ("uid", "username") if profile.get(key)}
        token = {k.lower(): v for k, v in headers.items()}.get("authorization")
        if token:
            self.auth_token = token
        return self

    def _identify(self):
        """返回当前账号的 uid 与用户名。自检接口只给角色，uid 取自登录结果，用 JWT 登录时取自其中的 sub。"""
        if not self.identity.get("uid") and self.auth_token:
            try:
                payload = self.auth_token.split(".")[1]
                claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
                self.identity["uid"] = str(claims["sub"])
            except (IndexError, KeyError, TypeError, ValueError):
                return self.identity
        if self.identity.get("uid") and not self.identity.get("username"):
            try:
                home = self._request_data("GET", "api/get-user-home-info", params={"uid": self.identity["uid"]})
                self.identity["username"] = (home or {}).get("username")
            except HojError:
                pass  # 用户名只用来填写作者，取不到时由调用方使用 --user
        return self.identity

    def login_with_token(self, attempts=3):
        """用已有 JWT 建立会话（不发送账号密码）。

        HOJ 的鉴权头为 `Authorization: <jwt>`（裸 JWT）。这里调
        `GET /api/get-user-auth-info`（@RequiresAuthentication）做一次自检，
        顺便把当前账号信息存到 self.me，便于调用方确认身份/权限。

        注意：实例偶发返回 401/5xx（限流或瞬时故障），因此重试若干次；
        全部失败才抛错，避免一次抖动就让整个批量任务中断。
        """
        last = None
        for i in range(max(1, attempts)):
            try:
                info = self._request_data("GET", "api/get-user-auth-info")
                self.me = {**self._identify(), **(info if isinstance(info, dict) else {})}
                return self.me
            except HojError as e:
                last = e
                if i + 1 < attempts:
                    time.sleep(1.5 * (i + 1))
        raise HojError(f"token 校验失败（可能已过期/被顶号/实例抖动）：{last}") from last

    def logout(self):
        return self._request_data("GET", "api/admin/logout")

    def check_login(self):
        return self._request_data("GET", "api/admin/dashboard/get-dashboard-info")

    # ---------- 通用查询 ----------

    def get_languages(self, all=None):
        """语言列表。缺省包含其他 OJ 的语言，all=False 时只返回 HOJ 自己的。"""
        return self._request_data("GET", "api/languages", params={"all": None if all is None else str(all).lower()})

    def get_tags(self, oj="ME"):
        return self._request_data("GET", "api/get-all-problem-tags", params={"oj": oj})

    def get_tag_classification(self, oj="ME"):
        return self._request_data("GET", "api/get-problem-tags-and-classification", params={"oj": oj})

    # ---------- 题目 ----------

    def list_problems(self, limit=20, current_page=1, keyword=None, auth=None, oj=None):
        return self._request_data("GET", "api/admin/problem/get-problem-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "auth": auth, "oj": oj,
        })

    def list_problem_ids(self):
        """返回本站题目的编号（problemId），不含远程题目。"""
        rows, page = [], 1
        while True:
            data = self.list_problems(limit=100, current_page=page, oj="Mine") or {}
            found = data.get("records") or []
            rows += found
            if not found or len(rows) >= int(data.get("total") or 0):
                return [row["problemId"] for row in rows if row.get("problemId")]
            page += 1

    def list_public_problems(self, limit=20, current_page=1, keyword=None):
        """题库页能看到的公开题目，不需要后台权限。"""
        return self._request_data("GET", "api/get-problem-list",
                                  params={"limit": limit, "currentPage": current_page, "keyword": keyword})

    def get_problem(self, pid):
        return self._request_data("GET", "api/admin/problem", params={"pid": pid})

    def add_problem(self, problem_dto):
        return self._request_data("POST", "api/admin/problem", json_body=problem_dto)

    def update_problem(self, problem_dto):
        return self._request_data("PUT", "api/admin/problem", json_body=problem_dto)

    def delete_problem(self, pid):
        return self._request_data("DELETE", "api/admin/problem", params={"pid": pid})

    def change_problem_auth(self, problem_obj):
        return self._request_data("PUT", "api/admin/problem/change-problem-auth", json_body=problem_obj)

    def get_problem_cases(self, pid, is_upload=True):
        return self._request_data("GET", "api/admin/problem/get-problem-cases",
                                  params={"pid": pid, "isUpload": str(is_upload).lower()})

    def upload_testcase_zip(self, zip_path, mode="default", gid=None):
        """上传测试数据 zip，返回 {'fileList': [...], 'fileListDir': '...'}。"""
        return self._request_data("POST", "api/file/upload-testcase-zip",
                                  params={"mode": mode, "gid": gid},
                                  multipart={"file_path": zip_path, "file_field": "file"})

    def download_testcase(self, pid, out_path=None):
        return self._download(f"api/file/download-testcase?pid={pid}", "下载测试数据",
                              out_path or f"problem_{pid}_testcase.zip")

    def _download(self, path, label, filename):
        status, body, _ = self._request("GET", path, raw=True)
        if status != 200:
            raise HojError(f"{label}失败: HTTP {status}")
        if body[:1] == b"{":  # 失败时 HTTP 状态仍是 200，内容是 JSON
            raise HojError(f"{label}失败: {body[:300].decode('utf-8', 'replace')}")
        with open(filename, "wb") as f:
            f.write(body)
        return filename

    def import_hydro_problem(self, zip_path):
        return self._request_data("POST", "api/file/import-hydro-problem",
                                  multipart={"file_path": zip_path, "file_field": "file"})

    def import_hoj_problem(self, zip_path):
        """导入 HOJ 原生题目 zip（后台『导入题目』等价）。"""
        return self._request_data("POST", "api/file/import-problem",
                                  multipart={"file_path": zip_path, "file_field": "file"})

    def export_problem(self, pids, out_path=None):
        """导出题目（root）。pids 为 list。返回 zip 文件路径。"""
        query = parse.urlencode([("pid", str(pid)) for pid in pids])
        return self._download(f"api/file/export-problem?{query}", "导出题目",
                              out_path or "problem_" + "_".join(str(pid) for pid in pids) + ".zip")

    def compile_spj(self, code, language):
        return self._request_data("POST", "api/admin/problem/compile-spj",
                                  json_body={"code": code, "language": language})

    def compile_interactive(self, code, language):
        return self._request_data("POST", "api/admin/problem/compile-interactive",
                                  json_body={"code": code, "language": language})

    def import_remote_problem(self, name, problem_id):
        return self._request_data("GET", "api/admin/problem/import-remote-oj-problem",
                                  params={"name": name, "problemId": problem_id})

    # ---------- 比赛 ----------

    def list_contests(self, limit=20, current_page=1, keyword=None):
        return self._request_data("GET", "api/admin/contest/get-contest-list",
                                  params={"limit": limit, "currentPage": current_page, "keyword": keyword})

    def get_contest(self, cid):
        return self._request_data("GET", "api/admin/contest", params={"cid": cid})

    def add_contest(self, contest_vo):
        return self._request_data("POST", "api/admin/contest", json_body=contest_vo)

    def update_contest(self, contest_vo):
        return self._request_data("PUT", "api/admin/contest", json_body=contest_vo)

    def delete_contest(self, cid):
        return self._request_data("DELETE", "api/admin/contest", params={"cid": cid})

    def clone_contest(self, cid):
        return self._request_data("GET", "api/admin/contest/clone", params={"cid": cid})

    def change_contest_visible(self, cid, uid, visible):
        return self._request_data("PUT", "api/admin/contest/change-contest-visible",
                                  params={"cid": cid, "uid": uid, "visible": str(visible).lower()})

    def list_contest_problems(self, cid, limit=20, current_page=1, keyword=None, problem_type=None, oj=None):
        return self._request_data("GET", "api/admin/contest/get-problem-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "cid": cid, "problemType": problem_type, "oj": oj,
        })

    def get_contest_problem(self, pid):
        return self._request_data("GET", "api/admin/contest/problem", params={"pid": pid})

    def add_contest_problem(self, problem_dto):
        return self._request_data("POST", "api/admin/contest/problem", json_body=problem_dto)

    def update_contest_problem(self, problem_dto):
        return self._request_data("PUT", "api/admin/contest/problem", json_body=problem_dto)

    def delete_contest_problem(self, pid, cid):
        """把题目从比赛中下架（pid = 题目数据库 id，不是展示编号）。

        ⚠ 必须传 cid！HOJ 源码 AdminContestProblemManager.deleteProblem(pid, cid)：
            cid != null -> 只删 contest_problem 关联行 (cid, pid)
            cid == null -> removeById(pid) 直接删题目本身 + 删测试数据目录（不可恢复）
        因此这里把 cid 设为必填，避免误删题目。
        """
        if cid is None:
            raise HojError("delete_contest_problem 必须提供 cid：不带 cid 会删除题目本身及测试数据")
        return self._request_data("DELETE", "api/admin/contest/problem",
                                  params={"pid": pid, "cid": cid})

    def set_contest_problem(self, contest_problem):
        return self._request_data("PUT", "api/admin/contest/contest-problem", json_body=contest_problem)

    def add_contest_problem_from_public(self, contest_problem_dto):
        return self._request_data("POST", "api/admin/contest/add-problem-from-public",
                                  json_body=contest_problem_dto)

    def list_contest_announcements(self, cid, limit=20, current_page=1):
        return self._request_data("GET", "api/admin/contest/announcement",
                                  params={"limit": limit, "currentPage": current_page, "cid": cid})

    def add_contest_announcement(self, announcement_dto):
        return self._request_data("POST", "api/admin/contest/announcement", json_body=announcement_dto)

    def update_contest_announcement(self, announcement_dto):
        return self._request_data("PUT", "api/admin/contest/announcement", json_body=announcement_dto)

    def delete_contest_announcement(self, aid):
        return self._request_data("DELETE", "api/admin/contest/announcement", params={"aid": aid})

    # ---------- 训练 ----------

    def list_trainings(self, limit=20, current_page=1, keyword=None):
        return self._request_data("GET", "api/admin/training/get-training-list",
                                  params={"limit": limit, "currentPage": current_page, "keyword": keyword})

    def get_training(self, tid):
        return self._request_data("GET", "api/admin/training", params={"tid": tid})

    def add_training(self, training_dto):
        return self._request_data("POST", "api/admin/training", json_body=training_dto)

    def update_training(self, training_dto):
        return self._request_data("PUT", "api/admin/training", json_body=training_dto)

    def delete_training(self, tid):
        return self._request_data("DELETE", "api/admin/training", params={"tid": tid})

    def change_training_status(self, tid, author, status):
        return self._request_data("PUT", "api/admin/training/change-training-status",
                                  params={"tid": tid, "author": author, "status": str(status).lower()})

    def list_training_problems(self, tid, limit=20, current_page=1, keyword=None, query_existed=False):
        return self._request_data("GET", "api/admin/training/get-problem-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "queryExisted": str(query_existed).lower(), "tid": tid,
        })

    def add_training_problem_from_public(self, training_problem_dto):
        return self._request_data("POST", "api/admin/training/add-problem-from-public",
                                  json_body=training_problem_dto)

    def update_training_problem(self, training_problem):
        return self._request_data("PUT", "api/admin/training/problem", json_body=training_problem)

    def delete_training_problem(self, pid, tid=None):
        params = {"pid": pid}
        if tid is not None:
            params["tid"] = tid
        return self._request_data("DELETE", "api/admin/training/problem", params=params)

    # ---------- 用户 ----------

    def list_users(self, limit=20, current_page=1, only_admin=False, keyword=None):
        return self._request_data("GET", "api/admin/user/get-user-list", params={
            "limit": limit, "currentPage": current_page,
            "onlyAdmin": str(only_admin).lower(), "keyword": keyword,
        })

    def edit_user(self, edit_dto):
        return self._request_data("PUT", "api/admin/user/edit-user", json_body=edit_dto)

    def delete_users(self, uid_list):
        return self._request_data("DELETE", "api/admin/user/delete-user",
                                  json_body={"ids": uid_list})

    def insert_batch_users(self, users):
        """users: [[username,password,email,...], ...]"""
        return self._request_data("POST", "api/admin/user/insert-batch-user",
                                  json_body={"users": users})

    def generate_users(self, params):
        return self._request_data("POST", "api/admin/user/generate-user", json_body=params)

    # ---------- 团队 ----------

    def list_groups(self, limit=20, current_page=1, keyword=None, auth=None, only_mine=False):
        return self._request_data("GET", "api/get-group-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "auth": auth, "onlyMine": str(only_mine).lower(),
        })

    def get_group(self, gid):
        return self._request_data("GET", "api/get-group-detail", params={"gid": gid})

    def add_group(self, group_obj):
        return self._request_data("POST", "api/group", json_body=group_obj)

    def update_group(self, group_obj):
        return self._request_data("PUT", "api/group", json_body=group_obj)

    def delete_group(self, gid):
        return self._request_data("DELETE", "api/group", params={"gid": gid})

    def list_group_members(self, gid, limit=20, current_page=1, keyword=None, auth=None):
        return self._request_data("GET", "api/group/get-member-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "auth": auth, "gid": gid,
        })

    def list_group_applications(self, gid, limit=20, current_page=1, keyword=None, auth=None):
        return self._request_data("GET", "api/group/get-apply-list", params={
            "limit": limit, "currentPage": current_page, "keyword": keyword,
            "auth": auth, "gid": gid,
        })

    def add_group_member(self, gid, code=None, reason=None):
        return self._request_data("POST", "api/group/member",
                                  params={"gid": gid, "code": code, "reason": reason})

    def update_group_member(self, group_member):
        return self._request_data("PUT", "api/group/member", json_body=group_member)

    def delete_group_member(self, uid, gid):
        return self._request_data("DELETE", "api/group/member", params={"uid": uid, "gid": gid})

    def get_group_auth(self, gid):
        """当前账号在团队中的权限：3 成员、4 管理员、5 超级管理员，其余不是正式成员。"""
        return self._request_data("GET", "api/get-group-auth", params={"gid": gid})

    # 团队内的题目。`pid` 是数据库 id；题目 ID 由 HOJ 在前面加上团队简称，新建与更新时都会加。

    def list_group_problems(self, gid, limit=20, current_page=1):
        return self._request_data("GET", "api/group/get-admin-problem-list",
                                  params={"limit": limit, "currentPage": current_page, "gid": gid})

    def get_group_problem(self, pid):
        return self._request_data("GET", "api/group/problem", params={"pid": pid})

    def add_group_problem(self, problem_dto):
        return self._request_data("POST", "api/group/problem", json_body=problem_dto)

    def update_group_problem(self, problem_dto):
        return self._request_data("PUT", "api/group/problem", json_body=problem_dto)

    def get_group_problem_cases(self, pid, is_upload=True):
        return self._request_data("GET", "api/group/get-problem-cases",
                                  params={"pid": pid, "isUpload": str(is_upload).lower()})

    def get_group_tags(self, gid):
        """全站的标签与这个团队自己的标签。"""
        return self._request_data("GET", "api/group/get-all-problem-tags", params={"gid": gid})

    # 团队内的比赛

    def list_group_contests(self, gid, limit=20, current_page=1):
        return self._request_data("GET", "api/group/get-admin-contest-list",
                                  params={"limit": limit, "currentPage": current_page, "gid": gid})

    def add_group_contest(self, contest_vo):
        return self._request_data("POST", "api/group/contest", json_body=contest_vo)

    def add_group_contest_problem(self, problem_id, cid, display_id):
        """加入本团队的题目。problem_id 是含团队简称的展示编号。"""
        return self._request_data("POST", "api/group/add-contest-problem-from-group",
                                  params={"problemId": problem_id, "cid": cid, "displayId": display_id})

    def add_group_contest_problem_from_public(self, contest_problem_dto):
        return self._request_data("POST", "api/group/add-contest-problem-from-public", json_body=contest_problem_dto)

    # ---------- 公告 ----------

    def list_announcements(self, limit=20, current_page=1):
        return self._request_data("GET", "api/admin/announcement",
                                  params={"limit": limit, "currentPage": current_page})

    def add_announcement(self, announcement):
        return self._request_data("POST", "api/admin/announcement", json_body=announcement)

    def update_announcement(self, announcement):
        return self._request_data("PUT", "api/admin/announcement", json_body=announcement)

    def delete_announcement(self, aid):
        return self._request_data("DELETE", "api/admin/announcement", params={"aid": aid})

    # ---------- 标签 ----------

    def add_tag(self, tag):
        return self._request_data("POST", "api/admin/tag", json_body=tag)

    def update_tag(self, tag):
        return self._request_data("PUT", "api/admin/tag", json_body=tag)

    def delete_tag(self, tid):
        return self._request_data("DELETE", "api/admin/tag", params={"tid": tid})

    # ---------- 评测 ----------

    def rejudge(self, submit_id):
        return self._request_data("GET", "api/admin/judge/rejudge", params={"submitId": submit_id})

    def rejudge_contest_problem(self, cid, pid):
        return self._request_data("GET", "api/admin/judge/rejudge-contest-problem",
                                  params={"cid": cid, "pid": pid})

    def manual_judge(self, submit_id, status, score=None):
        params = {"submitId": submit_id, "status": status}
        if score is not None:
            params["score"] = score
        return self._request_data("GET", "api/admin/judge/manual-judge", params=params)

    def cancel_judge(self, submit_id):
        return self._request_data("GET", "api/admin/judge/cancel-judge", params={"submitId": submit_id})

    # ---------- 系统 ----------

    def get_dashboard_info(self):
        return self._request_data("GET", "api/admin/dashboard/get-dashboard-info")

    def get_service_info(self):
        return self._request_data("GET", "api/admin/config/get-service-info")

    def get_judge_service_info(self):
        return self._request_data("GET", "api/admin/config/get-judge-service-info")


if __name__ == "__main__":
    print("hoj_api.py: import as a module; see manage_hoj.py for CLI.")