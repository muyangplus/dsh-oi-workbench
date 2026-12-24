#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_contest.py —— 一键构建一场比赛的全部交付产物。

依次调用：
  1. package_samples.py    完整样例平铺 zip + 题面引用更新
  2. build_statement_pdf.py 官方风格整卷 PDF
  3. export_lemon.py        Lemon 评测机数据（含 <contest>.cdf 与 std 选手）
  4. merge_solutions.py     合并题解（Markdown 与 PDF），全部没有题解时跳过
  5. build_package.py       每题 Hydro 原生包
  6. build_hoj_package.py   每题 HOJ 原生包
  7. build_oj_package.py    每题其他 OJ 的题目包（--also 指定，默认不生成；syncoj 整场合为一个包）

用法：
  python generator/build_contest.py \
      --contest LKCP --subtitle "2026 第二轮认证" --level "提高级" \
      --time "2026 年 8 月 22 日 13:00~16:00" \
      --problems drafts/csp-s-mock/climb drafts/csp-s-mock/signal \
      --story-dir drafts/csp-s-mock-pdf/story \
      --out dist/csp-s-mock

--subtitle、--level、--time 只用于整卷 PDF 与 Lemon 说明，不写就不出现。
可用 --skip-* 跳过某一步；没有安装 xelatex 时自动跳过 PDF。
"""
import argparse
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import merge_solutions
import oj_targets
import spec_support

HERE = os.path.dirname(os.path.abspath(__file__))


def run_all(steps):
    """同时执行互不依赖的步骤，按给定顺序输出；有步骤失败时不再启动其余步骤。"""
    def execute(step):
        script, args = step
        cmd = [sys.executable, os.path.join(HERE, script)] + args
        return cmd, subprocess.run(cmd, cwd=os.path.abspath(os.path.join(HERE, "..", "..", "..")),
                                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT)

    with ThreadPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
        futures = [pool.submit(execute, step) for step in steps]
        for (script, _), future in zip(steps, futures):
            cmd, result = future.result()
            print("\n>>> %s" % " ".join(cmd), flush=True)
            sys.stdout.buffer.write(result.stdout)
            sys.stdout.buffer.flush()
            if result.returncode != 0:
                pool.shutdown(cancel_futures=True)
                sys.exit("[error] %s 失败" % script)


def main():
    ap = argparse.ArgumentParser(description="一键构建一场比赛的全部交付产物")
    ap.add_argument("--contest", default="LKCP")
    ap.add_argument("--subtitle", default=None, help="缺省用模板预设中的")
    ap.add_argument("--level", default=None, help="缺省用模板预设中的")
    ap.add_argument("--time", default="")
    ap.add_argument("--preset", default=None, help="封面与注意事项采用的模板预设 id，缺省为正在使用的预设")
    ap.add_argument("--problems", nargs="+", required=True, help="题目目录列表")
    ap.add_argument("--story-dir", default=None, help="故事强化版题面目录（可选）")
    ap.add_argument("--out", default="dist/csp-s-mock", help="输出根目录")
    ap.add_argument("--contest-title", default=None, help="Lemon .cdf 的 contestTitle")
    ap.add_argument("--cdf-name", default=None, help="Lemon .cdf 文件名")
    ap.add_argument("--skip-samples", action="store_true")
    ap.add_argument("--skip-pdf", action="store_true")
    ap.add_argument("--skip-lemon", action="store_true")
    ap.add_argument("--skip-solutions", action="store_true")
    ap.add_argument("--skip-hydro", action="store_true")
    ap.add_argument("--skip-hoj", action="store_true")
    ap.add_argument("--also", nargs="+", default=[], choices=sorted(oj_targets.TARGETS),
                    help="额外生成这些 OJ 的题目包")
    args = ap.parse_args()

    # 子进程在包根目录运行，相对路径要先按用户的当前目录解析
    args.out = os.path.abspath(args.out)
    args.problems = [os.path.abspath(p) for p in args.problems]
    if args.story_dir:
        args.story_dir = os.path.abspath(args.story_dir)
    names = [os.path.basename(p) for p in args.problems]
    repeated = sorted({name for name in names if names.count(name) > 1})
    if repeated:
        sys.exit("[error] 题目目录重名，产物会互相覆盖：%s" % "、".join(repeated))
    prefix = os.path.join(args.out, spec_support.file_stem(args.contest))
    os.makedirs(args.out, exist_ok=True)
    common = ["--problems"] + args.problems
    if args.story_dir:
        common += ["--story-dir", args.story_dir]

    if not args.skip_samples:
        # 会更新题面与附加文件，必须先于其余步骤完成
        run_all([("package_samples.py", common + [
            "--combined", prefix + "-完整样例.zip"])])
    steps = []
    if not args.skip_pdf and not shutil.which("xelatex"):
        print("[warn] 没有找到 xelatex，跳过整卷 PDF。安装 TeX Live 后重新构建即可生成")
        args.skip_pdf = True
    if not args.skip_pdf:
        steps.append(("build_statement_pdf.py", [
            "--contest=" + args.contest, "--time=" + args.time,
            *("--%s=%s" % (name, getattr(args, name)) for name in ("subtitle", "level", "preset") if getattr(args, name) is not None),
            "--problems"] + args.problems +
            (["--story-dir", args.story_dir] if args.story_dir else []) +
            ["--out", prefix + "-题面.pdf"]))
    if not args.skip_lemon:
        lemon_args = ["--contest", args.contest, "--subtitle=" + (args.subtitle or ""), "--time=" + args.time, "--problems"] + args.problems + \
            ["--out", os.path.join(args.out, "lemon")]
        if args.contest_title:
            lemon_args += ["--contest-title", args.contest_title]
        if args.cdf_name:
            lemon_args += ["--cdf-name", args.cdf_name]
        steps.append(("export_lemon.py", lemon_args))
    if not args.skip_solutions:
        if any(merge_solutions.read_solution(p) for p in args.problems):
            steps.append(("merge_solutions.py", ["--contest=" + args.contest, "--out", args.out] +
                          (["--skip-pdf"] if args.skip_pdf else []) + ["--problems"] + args.problems))
        else:
            print("[warn] 所有题目都没有题解，跳过合并题解")

    for p in args.problems:
        stem = os.path.basename(os.path.normpath(p))
        if not args.skip_hydro:
            steps.append(("build_package.py", [
                p, "--out", "%s-%s.zip" % (prefix, stem)]))
        if not args.skip_hoj:
            steps.append(("build_hoj_package.py", [
                p, "--out", "%s-%s-hoj.zip" % (prefix, stem)]))
        for target in args.also:
            if target == "syncoj":
                continue
            steps.append(("build_oj_package.py", [
                p, "--target", target, "--out",
                "%s-%s-%s.zip" % (prefix, stem, target)]))
    if "syncoj" in args.also:
        steps.append(("build_oj_package.py", args.problems + [
            "--target", "syncoj", "--out", prefix + "-syncoj.zip"]))
    run_all(steps)

    print("\n[ok] 比赛构建完成：%s" % args.contest)
    print("     输出目录：%s" % os.path.abspath(args.out))


if __name__ == "__main__":
    main()
