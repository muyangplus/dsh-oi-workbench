#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
net_route.py —— 说明连接 OJ 时走的是代理还是直连，并测试能否连上（纯标准库）。

各 OJ 的客户端都用 urllib，它按环境变量 HTTP_PROXY、HTTPS_PROXY 与 NO_PROXY 选择线路，没有设置时在 Windows 与 macOS 上使用系统代理。
连接测试也在这里进行，线路才会与登录、发布时一致。

用法：
    python net_route.py https://oj.example.com [--timeout 8]
"""

import argparse
import sys
import time
from http.client import HTTPException
from urllib import error, parse, request

USER_AGENT = "algohone-net-route/0.1"


def proxy_of(url):
    """访问 url 时使用的代理，写成「主机:端口」，不含账号密码；直连时为空。"""
    parts = parse.urlsplit(url)
    proxy = request.getproxies().get(parts.scheme)
    if not proxy or not parts.hostname or request.proxy_bypass(parts.netloc.rpartition("@")[2]):
        return ""
    return (proxy if "://" not in proxy else parse.urlsplit(proxy).netloc).rpartition("@")[2].rstrip("/")


def route(url):
    proxy = proxy_of(url)
    return "经过代理 %s" % proxy if proxy else "直连，没有使用代理"


def failure(err, url):
    """网络错误的原因与当时的线路。"""
    reason = getattr(err, "reason", None) or err
    timed_out = isinstance(reason, TimeoutError) or "timed out" in str(reason)
    return "%s，本次%s" % ("等待超时" if timed_out else reason, route(url))


def main():
    ap = argparse.ArgumentParser(description="测试能否连上一个地址，线路与登录、发布时相同，不发送凭据")
    ap.add_argument("url")
    ap.add_argument("--timeout", type=float, default=8, help="每次连接最多等待的秒数，默认 8")
    args = ap.parse_args()
    started = time.monotonic()
    try:
        with request.urlopen(request.Request(args.url, headers={"User-Agent": USER_AGENT}), timeout=args.timeout) as reply:
            status = reply.status
    except error.HTTPError as err:
        err.close()
        status = err.code
    except (OSError, HTTPException, ValueError) as err:
        advice = "" if proxy_of(args.url) else "。如果这台电脑要用代理才能访问它，请打开系统代理，或设置环境变量 HTTPS_PROXY 后重新打开面板"
        sys.exit("[error] %s%s" % (failure(err, args.url), advice))
    print("[ok] HTTP %d，用时 %d ms，%s" % (status, (time.monotonic() - started) * 1000, route(args.url)))


if __name__ == "__main__":
    main()
