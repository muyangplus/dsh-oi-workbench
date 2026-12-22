#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_problem.py —— 把题目发布到 Hydro OJ。

用法:
    # 从题目目录打包并发布
    python publish_problem.py --problem-dir examples/demo --base https://hydro.example.com --user root

    # 发布已生成的题目包
    python publish_problem.py P1001.zip --base https://hydro.example.com --user root

    # 只确认能否登录，不发布
    python publish_problem.py --base https://hydro.example.com --user root --check-login

流程（等价于网页『从 Hydro 导入』，接口来自 Hydro 源码 handler/import.ts）:
    1. 打包（给出题目目录时），并应用 --pid/--title/--difficulty/--tag
    2. 登录，确认有权创建题目，且编号未被占用
    3. 导入题目包（题面、数据、评测配置、附加文件一次完成）
    4. 查询题目，确认导入成功

提示:
    - 凭据用环境变量 HYDRO_PASSWORD 或 HYDRO_COOKIE 提供，不要写在命令行里。
    - --dry-run 只打包并打印计划，不发请求，也不需要凭据。
    - 账号开启两步验证时，请先网页登录，再提供 Cookie。
    - 非默认域可以用 --domain，或把 --base 写到域：https://hydro.example.com/d/<域>。
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import zipfile

from hydro_api import HydroClient, HydroError

GENERATOR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator")
# 导入在响应之后可能仍在进行，最多等待这么久
IMPORT_TIMEOUT = 120
# 与 generator/spec_support.py 的 ZIP_LEVEL 一致
ZIP_LEVEL = 4


def split_top_level(text):
    """把 problem.yaml 切成 [(键, 原文行)]；只识别顶层键，缩进与列表行归入上一个键。"""
    blocks = []
    for line in text.splitlines():
        match = re.match(r"([A-Za-z_]\w*)\s*:", line)
        if match or not blocks:
            blocks.append((match.group(1) if match else None, [line]))
        else:
            blocks[-1][1].append(line)
    return blocks


def scalar(blocks, key):
    for name, lines in blocks:
        if name == key:
            value = lines[0].split(":", 1)[1].strip()
            if value.startswith('"'):
                try:
                    return json.loads(value)
                except json.JSONDecodeError:
                    pass
            return value.strip("'\"")
    return ""


def prepare_package(source, target, overrides):
    """复制题目包并覆盖 problem.yaml 的部分字段，返回 (标题, 编号)。"""
    with zipfile.ZipFile(source) as zin:
        if "problem.yaml" not in zin.namelist():
            sys.exit("[error] 题目包根目录缺少 problem.yaml，请用 build_package.py 生成")
        blocks = split_top_level(zin.read("problem.yaml").decode("utf-8-sig"))
        blocks = [b for b in blocks if b[0] not in overrides]
        # JSON 是合法的 YAML
        blocks += [(k, [f"{k}: {json.dumps(v, ensure_ascii=False)}"]) for k, v in overrides.items()]
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=ZIP_LEVEL) as zout:
            for info in zin.infolist():
                if info.filename != "problem.yaml":
                    zout.writestr(info, zin.read(info), zipfile.ZIP_DEFLATED, ZIP_LEVEL)
            zout.writestr("problem.yaml", "\n".join(line for _, lines in blocks for line in lines) + "\n")
    return scalar(blocks, "title"), scalar(blocks, "pid")


def client(args):
    """用命令行参数或环境变量中的凭据建立会话。"""
    cookie = args.cookie or os.environ.get("HYDRO_COOKIE")
    password = args.password or os.environ.get("HYDRO_PASSWORD")
    if cookie:
        return HydroClient(args.base, cookie=cookie, domain=args.domain)
    if args.user and password:
        return HydroClient(args.base, username=args.user, password=password, domain=args.domain)
    sys.exit("[error] 需要 --user 与环境变量 HYDRO_PASSWORD，或环境变量 HYDRO_COOKIE")


def connect(args):
    oj = client(args)
    oj.check_access()
    print(f"[ok] 已登录 {args.user or '(Cookie)'}，可以在域 {oj.domain} 创建题目")
    return oj


def wait_for_problem(oj, pid):
    deadline = time.monotonic() + IMPORT_TIMEOUT
    while True:
        pdoc = oj.get_problem(pid)
        if pdoc or time.monotonic() > deadline:
            return pdoc
        time.sleep(2)


def publish(args, tmp):
    print("[step 1/4] 打包")
    source = args.zip_path
    if args.problem_dir:
        source = os.path.join(tmp, "source.zip")
        built = subprocess.run([sys.executable, os.path.join(GENERATOR, "build_package.py"), args.problem_dir, "--out", source],
                               capture_output=True, text=True, encoding="utf-8")
        if built.returncode != 0:
            sys.exit(f"[error] 打包失败\n{built.stdout}{built.stderr}".rstrip())
    overrides = {k: v for k, v in {
        "title": args.title, "pid": args.pid, "difficulty": args.difficulty,
        "tag": [t.strip() for t in args.tag.split(",") if t.strip()],
    }.items() if v}
    package = os.path.join(tmp, "problem.zip")
    title, pid = prepare_package(source, package, overrides)
    # Hydro 遇到不合规的编号会静默改用自动编号，这里提前报错
    if pid and not re.fullmatch(r"(?:[A-Za-z0-9]{1,10}-)?[A-Za-z][A-Za-z0-9]*", pid):
        sys.exit(f"[error] 编号 {pid} 不符合 Hydro 规则：需以字母开头，只含字母与数字")
    print(f"[plan] 题目: {title or '未命名'}  编号={pid or '(自动编号)'}  隐藏={'是' if args.hidden else '以题目包为准'}")
    print(f"[plan] 目标: {args.base}  题目包 {os.path.getsize(package) / 1024:.0f} KiB")
    if args.dry_run:
        print("[dry-run] 未发送任何请求")
        return

    print("[step 2/4] 登录")
    oj = connect(args)
    if pid and oj.get_problem(pid):
        sys.exit(f"[error] 编号 {pid} 已存在，未发布。请换一个编号，或在网页上更新原题")

    print("[step 3/4] 上传并导入")
    oj.import_problem(package, hidden=args.hidden)

    print("[step 4/4] 确认结果")
    site = f"{oj.base}/d/{oj.domain}"
    if not pid:
        print(f"[ok] 题目包已提交，编号由 Hydro 分配，请到题目列表核对: {site}/p")
        return
    pdoc = wait_for_problem(oj, pid)
    if not pdoc:
        sys.exit(f"[error] 已提交，但没有查到题目 {pid}。失败原因见 Hydro 站内消息；大题目包可能仍在导入，请先核对再重试")
    print(f"[ok] 已发布: {site}/p/{pid}  docId={pdoc.get('docId')}（建比赛时使用）")
    print("[next] 请到网页核对题面、评测配置与隐藏状态")


def main():
    ap = argparse.ArgumentParser(description="发布题目到 Hydro")
    ap.add_argument("zip_path", nargs="?", help="build_package.py 生成的题目包")
    ap.add_argument("--problem-dir", default=None, help="题目目录（自动打包）")
    ap.add_argument("--base", required=True, help="Hydro 实例地址，如 https://hydro.example.com")
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="建议改用环境变量 HYDRO_PASSWORD")
    ap.add_argument("--cookie", default=None, help="已有会话 Cookie；建议改用环境变量 HYDRO_COOKIE")
    ap.add_argument("--domain", default="system")
    ap.add_argument("--pid", default=None, help="覆盖题目编号")
    ap.add_argument("--title", default=None, help="覆盖标题")
    ap.add_argument("--hidden", action="store_true", help="导入为隐藏题目")
    ap.add_argument("--difficulty", type=int, default=0)
    ap.add_argument("--tag", default="", help="逗号分隔标签")
    ap.add_argument("--check-login", action="store_true", help="只确认能否登录，不发布")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if not args.check_login and bool(args.zip_path) == bool(args.problem_dir):
        ap.error("需要题目包路径或 --problem-dir，二选一")

    try:
        if args.check_login:
            connect(args)
            return
        with tempfile.TemporaryDirectory(prefix="hydro-pub-") as tmp:
            publish(args, tmp)
    except HydroError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
