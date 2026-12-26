#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
publish_problem.py —— 把算砚题目发布到 HOJ（HimitZH/HOJ）。

用法:
    # 方式一：先生成 HOJ 导入 zip，再导入（等价后台『导入题目』，需 root）
    python hoj-bridge\\publish_problem.py --base https://hoj.example.com \
        --user root --password 密码 --zip P1001-hoj.zip

    # 方式二：直接给题目目录，自动打包并导入
    python hoj-bridge\\publish_problem.py --base ... --user ... --password ... \
        --problem-dir examples\\demo

    # 方式三：通过 admin API 直传（不需 root 的后台导入权限，需要 problem_admin/admin）
    python hoj-bridge\\publish_problem.py --base ... --user ... --password ... \
        --problem-dir examples\\demo --direct

    # 放进一个团队：先查团队 ID，再加 --gid，需要是团队管理员
    python hoj-bridge\\publish_problem.py --base ... --user ... --list-teams
    python hoj-bridge\\publish_problem.py --base ... --user ... --problem-dir examples\\demo --direct --gid 1

    # 只确认能否登录，不发布
    python hoj-bridge\\publish_problem.py --base ... --user ... --check-login

安全提示：
    - 不要明文把密码写进聊天/脚本；建议用环境变量 HOJ_PASSWORD 或 --cookie。
    - 登录凭据只经命令行参数/环境变量/网页 Cookie。
"""

import argparse
import json
import os
import sys
import tempfile
import zipfile

from remote_problem import oj_languages  # 同时把 generator/ 加入模块路径
from team import add_team_argument, print_teams
import spec_support
from build_hoj_package import cpp_language
from solutions import main_std
from spec_support import run_captured


def build_hoj_zip(problem_dir, out_zip, problem_id=None):
    script = os.path.join(os.path.dirname(__file__), "..", "generator", "build_hoj_package.py")
    cmd = [sys.executable, script, problem_dir, "--out", out_zip]
    if problem_id:
        cmd += ["--problem-id", str(problem_id)]
    cp = run_captured(cmd)
    if cp.returncode != 0:
        print(cp.stdout, file=sys.stderr)
        print(cp.stderr, file=sys.stderr)
        sys.exit("HOJ 打包失败")
    print(cp.stdout.strip())
    return out_zip


def read_json_from_zip(zip_path):
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if n.endswith(".json") and "/" not in n]
        if not names:
            return None
        return json.loads(z.read(names[0]).decode("utf-8"))


def verify(oj, args, pid):
    """发布之后取回题目，与本地核对。"""
    from remote_problem import examine, problem_diff
    from team import open_place
    print("[step 5/5] 核对线上内容")
    with tempfile.TemporaryDirectory(prefix="hoj-check-") as tmp:
        problem_diff.verify_after(lambda: examine(oj, args.problem_dir, pid, os.path.join(tmp, "remote"), args.gid),
                                  f"已发布: {open_place(oj, args.gid).url(str(pid).upper())}")


def direct_publish(oj, problem_dir, args):
    from remote_problem import language_ids, load_local, tag_entries, upload_cases
    from team import open_place

    pdir = os.path.normpath(problem_dir)
    # 用外部指定 ID（例如整卷批量上传时统一编号）覆盖 spec 里的 pid
    spec, payload, ordered = load_local(pdir, args.problem_id)
    if args.languages:
        own = spec.get("languages")
        std, options = main_std(pdir), spec_support.resolve_compile(spec)
        payload["languages"] = args.languages.translate(own) if own else args.languages.allowed(std)
        if not payload["languages"]:
            sys.exit("[error] 语言映射中没有允许提交的语言，未创建题目")
        for note in args.languages.notes(payload["languages"], std, options, cpp_language(options)):
            print("[warn] " + note)
        if own:
            print("[note] 题目在 spec.json 的 languages 中写明了 %s，不使用连接中「允许提交」的选择" % "、".join(own))
    if args.hidden:
        payload["problem"]["auth"] = 2  # 1 公开 / 2 私有 / 3 比赛
    if args.dry_run:
        print("[dry-run] 将直接创建题目（admin API）")
        print("[plan] 允许提交: %s" % "、".join(payload["languages"]))
        print(json.dumps({"problemId": payload["problem"]["problemId"],
                          "title": payload["problem"]["title"],
                          "type": "OI" if payload["problem"]["type"] == 1 else "ACM",
                          "judgeMode": payload["judgeMode"],
                          "judgeCaseMode": payload["problem"]["judgeCaseMode"],
                          "visibility": {1: "公开", 2: "私有", 3: "仅比赛"}.get(payload["problem"]["auth"]),
                          "samples": len(ordered)}, ensure_ascii=False, indent=2))
        if args.gid is not None:
            print(f"[note] 将放入团队 {args.gid}，HOJ 会在题目 ID 前面加上团队简称")
        return None

    place = open_place(oj, args.gid)
    pid = place.full_id(payload["problem"]["problemId"])
    if args.gid is not None:
        # 数据可能很大，上传之前先确认编号能用
        if place.find_problem(pid) is not None:
            sys.exit(f"[error] 团队「{place.name}」中已有题目 {pid}，未创建题目。要修改原题，请核对线上题目后更新")
        print(f"[info] 团队: {place.name}，题目 ID: {pid}")
    with tempfile.TemporaryDirectory(prefix="hoj-tc-") as tmp:
        print("[step 3/5] 上传测试数据")
        file_dir, samples = upload_cases(oj, pdir, payload, tmp, args.gid)

        print("[step 4/5] 创建题目")
        known = language_ids(oj)
        names = payload.get("languages") or ["C++"]
        unknown = [name for name in names if name not in known]
        if unknown:
            sys.exit("[error] HOJ 没有这些语言，未创建题目: %s。可用: %s%s" % (
                "、".join(unknown), "、".join(known), "。请重新读取语言列表，修改映射" if args.languages else ""))

        problem = dict(payload["problem"])
        problem.pop("id", None)
        # 直传接口不补全 author，也只认语言 id（lid）
        # 团队按 author 判断谁能修改题目，所以必须是当前账号
        if args.gid is not None or not problem.get("author"):
            me = oj.me or oj.login_with_token(attempts=1) or {}
            problem["author"] = me.get("username") or args.user
        code_templates = []
        for template in payload.get("codeTemplates") or []:
            lid = template.get("lid") or (known.get(template.get("language")) or {}).get("id")
            if lid:
                code_templates.append({"lid": lid, "code": template.get("code", ""), "status": template.get("status", True)})
        place.add_problem({
            "problem": problem,
            "samples": samples,
            "isUploadTestCase": True,
            "uploadTestcaseDir": file_dir,
            "judgeMode": payload["judgeMode"],
            "changeModeCode": False,
            "changeJudgeCaseMode": False,
            "languages": [{"id": known[name].get("id"), "name": name} for name in names],
            "tags": tag_entries(place, payload.get("tags") or []),
            "codeTemplates": code_templates,
        })
    if args.gid is not None:
        print("[published] " + json.dumps({"pid": pid.upper()}, ensure_ascii=False))
    return pid


def add_account_arguments(ap):
    ap.add_argument("--base", required=True)
    ap.add_argument("--user", default=None)
    ap.add_argument("--password", default=None, help="或用环境变量 HOJ_PASSWORD")
    ap.add_argument("--cookie", default=None)
    ap.add_argument("--token", default=None,
                    help="已有 JWT（Authorization 头原值）；也可用环境变量 HOJ_TOKEN")


def connect(args):
    """用命令行参数或环境变量中的凭据建立会话。"""
    from hoj_api import HojClient
    password = args.password or os.environ.get("HOJ_PASSWORD")
    token = args.token or os.environ.get("HOJ_TOKEN")
    if not token and not args.cookie and not (args.user and password):
        sys.exit("[error] 需要 --user 与环境变量 HOJ_PASSWORD，或环境变量 HOJ_TOKEN")
    by_password = not (args.cookie or token)
    return HojClient(args.base, username=args.user if by_password else None, password=password if by_password else None,
                     cookie=args.cookie, token=token)


def main():
    ap = argparse.ArgumentParser(description="发布题目到 HOJ")
    add_account_arguments(ap)
    ap.add_argument("--zip", default=None, help="HOJ 导入 zip（已由 build_hoj_package.py 生成）")
    ap.add_argument("--hydro-zip", default=None, help="Hydro zip，通过 /api/file/import-hydro-problem 导入")
    ap.add_argument("--problem-dir", default=None, help="题目目录（自动打包为 HOJ zip）")
    ap.add_argument("--direct", action="store_true", help="不用后台导入接口，改用 admin API 直传")
    ap.add_argument("--problem-id", default=None, help="覆盖题目 ID（如 X1241）")
    add_team_argument(ap)
    ap.add_argument("--list-teams", action="store_true", help="列出当前账号可以管理的团队，不发布")
    ap.add_argument("--hidden", action="store_true", help="创建为私有题目（仅 --direct）")
    oj_languages.add_argument(ap)
    ap.add_argument("--check-login", action="store_true", help="只确认能否登录，不发布")
    ap.add_argument("--print-login", action="store_true", help="与 --check-login 一起使用，输出登录状态，供面板保存；不要在共享的终端中使用")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    if args.hydro_zip and args.zip:
        sys.exit("--zip 与 --hydro-zip 不能同时使用")
    if not (args.zip or args.hydro_zip or args.problem_dir or args.check_login or args.list_teams):
        sys.exit("需要 --zip / --hydro-zip / --problem-dir 之一")
    if args.gid is not None and not (args.problem_dir and args.direct):
        sys.exit("--gid 需要与 --problem-dir --direct 一起使用")
    if args.hidden and not (args.problem_dir and args.direct):
        sys.exit("--hidden 需要与 --problem-dir --direct 一起使用")
    if args.languages and not (args.problem_dir and args.direct):
        sys.exit("--languages 需要与 --problem-dir --direct 一起使用")

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from hoj_api import HojError

    try:
        run(args)
    except HojError as e:
        sys.exit(f"[error] {e}")


def run(args):
    oj = None
    if args.check_login:
        oj = connect(args)
        me = oj.login_with_token(attempts=1)
        roles = [r.get("role", r) if isinstance(r, dict) else r for r in (me or {}).get("roles") or []]
        print(f"[ok] 已登录 {(me or {}).get('username') or args.user or ''} 角色={roles or '(未知)'}")
        if args.print_login:
            print("[login] " + json.dumps({"token": oj.auth_token}))
        return
    if args.list_teams:
        print_teams(connect(args))
        return
    if not args.dry_run:
        print("[step 1/5] 登录")
        oj = connect(args)
        if oj.me:
            print(f"[ok] 已用 JWT 建立会话：{oj.base} 账号={oj.me.get('username') if isinstance(oj.me, dict) else oj.me}")
        elif not args.cookie:
            print(f"[ok] 已登录 {args.user}")
    else:
        print("[dry-run] 不登录、不发送请求")

    if args.problem_dir:
        print("[step 2/5] 校验题目")

    if args.dry_run and not args.problem_dir:
        print("[dry-run] 未发送任何请求")
        return

    if args.problem_dir and args.direct:
        pid = direct_publish(oj, args.problem_dir, args)
        if pid is not None:
            verify(oj, args, pid)
        return

    if args.problem_dir:
        with tempfile.TemporaryDirectory(prefix="hoj-pub-") as tmp:
            zip_path = os.path.join(tmp, "problem_hoj.zip")
            build_hoj_zip(args.problem_dir, zip_path, args.problem_id)
            if args.dry_run:
                print(f"[dry-run] 将导入 {zip_path}")
                return
            print("[step 4/5] 导入题目")
            oj.import_hoj_problem(zip_path)
            pid = read_json_from_zip(zip_path)["problem"]["problemId"]
        verify(oj, args, pid)
        return

    if args.hydro_zip:
        if args.dry_run:
            print(f"[dry-run] 将导入 Hydro zip: {args.hydro_zip}")
            return
        oj.import_hydro_problem(args.hydro_zip)
        print("[ok] 已通过 /api/file/import-hydro-problem 导入")
        return

    if args.zip:
        if args.dry_run:
            print(f"[dry-run] 将导入 HOJ zip: {args.zip}")
            return
        # 若是 HOJ 原生 zip（含 problem_*.json），走 import-problem；否则提示
        payload = read_json_from_zip(args.zip)
        if payload is None:
            sys.exit("zip 中未找到 problem_*.json，请先用 build_hoj_package.py 生成 HOJ 包")
        oj.import_hoj_problem(args.zip)
        print("[ok] 已导入:", payload.get("problem", {}).get("problemId", args.zip))


if __name__ == "__main__":
    main()