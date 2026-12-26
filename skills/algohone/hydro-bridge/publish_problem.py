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
    5. 取回线上内容，与题目包核对题面、评测设置与每个数据文件

提示:
    - 凭据用环境变量 HYDRO_PASSWORD 或 HYDRO_COOKIE 提供，不要写在命令行里。
    - --dry-run 只打包并打印计划，不发请求，也不需要凭据。
    - 账号开启两步验证时，请先网页登录，再提供 Cookie。
    - 非默认域可以用 --domain，或把 --base 写到域：https://hydro.example.com/d/<域>。
"""

import argparse
import itertools
import json
import os
import re
import sys
import tempfile
import time
import zipfile

from hydro_api import HydroClient, HydroError
from remote_problem import examine, problem_diff, split_top_level  # 同时把 generator/ 加入模块路径
import oj_languages
import spec_support
from build_package import load_spec
from solutions import main_std
from spec_support import ZIP_LEVEL, run_captured

GENERATOR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator")
# 导入在响应之后可能仍在进行，最多等待这么久
IMPORT_TIMEOUT = 120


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
            names = set(zin.namelist())
            for info in zin.infolist():
                if info.filename == "problem.yaml":
                    continue
                content = zin.read(info)
                # 旧版题目包把样例放在 data/sample/，Hydro 会用它们覆盖同名的测试点
                if info.filename.startswith("data/sample/") and not info.is_dir():
                    info.filename = "additional_file/" + info.filename[len("data/sample/"):]
                    if info.filename in names:
                        continue
                zout.writestr(info, content, zipfile.ZIP_DEFLATED, ZIP_LEVEL)
            zout.writestr("problem.yaml", "\n".join(line for _, lines in blocks for line in lines) + "\n")
    return scalar(blocks, "title"), scalar(blocks, "pid")


def wrap_package(source, target):
    """把内容放进一层目录，与 Hydro 导出的题目包一致。Hydro 5 之前的版本会忽略直接放在根目录的题目。"""
    with zipfile.ZipFile(source) as zin, zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=ZIP_LEVEL) as zout:
        for info in zin.infolist():
            content = zin.read(info)
            info.filename = "problem/" + info.filename
            zout.writestr(info, content, zipfile.ZIP_DEFLATED, ZIP_LEVEL)
    return target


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


def settle(look):
    """大题目包在题目出现之后仍会继续导入文件；内容还在变化时等待，稳定后返回最后一次结果。"""
    deadline = time.monotonic() + IMPORT_TIMEOUT
    result, sides = look()
    while not result["same"] and time.monotonic() < deadline:
        time.sleep(2)
        previous = result["fingerprint"]
        result, sides = look()
        if result["fingerprint"] == previous:
            break
    return result, sides


def package_problem(args, tmp, overrides):
    """打包（给出题目目录时）并覆盖 problem.yaml 的部分字段，返回 (题目包, 标题, 编号)。"""
    source = args.zip_path
    if args.problem_dir:
        source = os.path.join(tmp, "source.zip")
        command = [sys.executable, os.path.join(GENERATOR, "build_package.py"), args.problem_dir, "--out", source]
        if args.languages:
            command += ["--languages", json.dumps({"submit": args.languages.submit, "ids": args.languages.ids})]
        built = run_captured(command)
        if built.returncode != 0:
            sys.exit(f"[error] 打包失败\n{built.stdout}{built.stderr}".rstrip())
    package = os.path.join(tmp, "problem.zip")
    title, pid = prepare_package(source, package, overrides)
    return package, title, pid


def plan_languages(args):
    """显示并返回新题目允许提交的语言；没有语言映射时为空，由 Hydro 决定。"""
    if not args.languages:
        return []
    std = main_std(args.problem_dir)
    options = spec_support.resolve_compile(load_spec(args.problem_dir))
    allowed = args.languages.allowed(std)
    print("[plan] 允许提交: %s" % ("、".join(allowed) or "不限制"))
    expected = {"O0": "", "O2": "o2"}.get(options.optimize)
    for note in args.languages.notes(allowed, std, options, None if expected is None else "cc.cc" + options.standard[-2:] + expected):
        print("[warn] " + note)
    return allowed


def check_languages(oj, allowed):
    """Hydro 不检查 langs 中的编号，写错时选手会无法提交，所以在导入之前核对。"""
    gone = oj_languages.missing(allowed, oj.list_languages())
    if gone:
        sys.exit("[error] Hydro 上没有这些语言，未发布: %s。请重新读取语言列表，修改映射" % "、".join(gone))


def publish(args, tmp):
    print("[step 1/5] 打包")
    package, title, pid = package_problem(args, tmp, {k: v for k, v in {
        "title": args.title, "pid": args.pid, "difficulty": args.difficulty,
        "tag": [t.strip() for t in args.tag.split(",") if t.strip()],
        # 旧版 Hydro 的导入接口不认 hidden 参数，只看题目包，所以两处都写
        "hidden": args.hidden,
    }.items() if v})
    # Hydro 遇到不合规的编号会静默改用自动编号，这里提前报错
    if pid and not re.fullmatch(r"(?:[A-Za-z0-9]{1,10}-)?[A-Za-z][A-Za-z0-9]*", pid):
        sys.exit(f"[error] 编号 {pid} 不符合 Hydro 规则：需以字母开头，只含字母与数字")
    print(f"[plan] 题目: {title or '未命名'}  编号={pid or '(自动编号)'}  隐藏={'是' if args.hidden else '以题目包为准'}")
    allowed = plan_languages(args)
    print(f"[plan] 目标: {args.base}  题目包 {os.path.getsize(package) / 1024:.0f} KiB")
    if args.dry_run:
        print("[dry-run] 未发送任何请求")
        return

    print("[step 2/5] 登录")
    oj = connect(args)
    if pid and oj.get_problem(pid):
        sys.exit(f"[error] 编号 {pid} 已存在，未发布。请换一个编号，或用 update_problem.py 更新原题")

    if allowed:
        check_languages(oj, allowed)

    print("[step 3/5] 上传并导入")
    oj.import_problem(wrap_package(package, os.path.join(tmp, "upload.zip")), hidden=args.hidden)

    print("[step 4/5] 确认结果")
    site = f"{oj.base}/d/{oj.domain}"
    if not pid:
        print(f"[ok] 题目包已提交，编号由 Hydro 分配，请到题目列表核对: {site}/p")
        return
    pdoc = wait_for_problem(oj, pid)
    if not pdoc:
        sys.exit(f"[error] 已提交，但没有查到题目 {pid}。失败原因见 Hydro 站内消息；大题目包可能仍在导入，请先核对再重试")
    if args.hidden and not pdoc.get("hidden"):
        sys.exit(f"[error] 题目已导入，但 Hydro 没有把它设为隐藏，选手现在可以看到，请立即到网页处理: {site}/p/{pid}/edit")
    print("[step 5/5] 核对线上内容")
    serial = itertools.count()
    problem_diff.verify_after(
        lambda: settle(lambda: examine(oj, package, pid, os.path.join(tmp, "check-%d" % next(serial)))),
        f"已发布: {site}/p/{pid}  docId={pdoc.get('docId')}（建比赛时使用）")


def add_account_arguments(ap):
    ap.add_argument("--base", required=True, help="Hydro 实例地址，如 https://hydro.example.com")
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="建议改用环境变量 HYDRO_PASSWORD")
    ap.add_argument("--cookie", default=None, help="已有会话 Cookie；建议改用环境变量 HYDRO_COOKIE")
    ap.add_argument("--domain", default="system")


def main():
    ap = argparse.ArgumentParser(description="发布题目到 Hydro")
    ap.add_argument("zip_path", nargs="?", help="build_package.py 生成的题目包")
    ap.add_argument("--problem-dir", default=None, help="题目目录（自动打包）")
    add_account_arguments(ap)
    ap.add_argument("--pid", default=None, help="覆盖题目编号")
    ap.add_argument("--title", default=None, help="覆盖标题")
    ap.add_argument("--hidden", action="store_true", help="导入为隐藏题目")
    oj_languages.add_argument(ap)
    ap.add_argument("--difficulty", type=int, default=0)
    ap.add_argument("--tag", default="", help="逗号分隔标签")
    ap.add_argument("--check-login", action="store_true", help="只确认能否登录，不发布")
    ap.add_argument("--print-login", action="store_true", help="与 --check-login 一起使用，输出登录状态，供面板保存；不要在共享的终端中使用")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if not args.check_login and bool(args.zip_path) == bool(args.problem_dir):
        ap.error("需要题目包路径或 --problem-dir，二选一")
    if args.languages and not args.problem_dir:
        ap.error("--languages 需要与 --problem-dir 一起使用")

    try:
        if args.check_login:
            oj = connect(args)
            if args.print_login:
                print("[login] " + json.dumps({"token": oj.session["Cookie"]}))
            return
        with tempfile.TemporaryDirectory(prefix="hydro-pub-") as tmp:
            publish(args, tmp)
    except HydroError as e:
        sys.exit(f"[error] {e}")


if __name__ == "__main__":
    main()
