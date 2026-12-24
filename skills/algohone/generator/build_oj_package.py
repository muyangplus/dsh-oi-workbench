#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_oj_package.py —— 生成 SyncOJ / HUSTOJ / QDUOJ / 洛谷 / UOJ / DOMjudge / DMOJ 的题目包。

用法:
    python build_oj_package.py <题目目录> --target <OJ> [--out <输出.zip>] [--check]
    python build_oj_package.py <题目目录>... --target syncoj --out <输出.zip>

题目目录结构与 Hydro、HOJ 打包器一致。各 OJ 的支持范围见 README.md。
SyncOJ 的一个包可以放多道题，按给出的顺序写入。
[note] 是导入后需要手动处理的事项；目标 OJ 不能正确评测的题目会报错，不生成文件。
"""

import argparse
import os
import sys

import oj_targets
import spec_support
import verify_oj_package


def main():
    ap = argparse.ArgumentParser(description="生成其他 OJ 的题目包")
    ap.add_argument("problem_dir", nargs="+", help="题目目录；只有 syncoj 可以给出多个")
    ap.add_argument("--target", required=True, choices=sorted(oj_targets.TARGETS))
    ap.add_argument("--out", default=None)
    ap.add_argument("--check", action="store_true", help="只检查能否打包，不写文件")
    args = ap.parse_args()

    target = oj_targets.TARGETS[args.target]
    for problem_dir in args.problem_dir:
        if not os.path.isdir(problem_dir):
            sys.exit("[error] 题目目录不存在: %s" % problem_dir)
    if len(args.problem_dir) > 1 and (args.target != "syncoj" or not (args.out or args.check)):
        sys.exit("[error] 多道题只能合并为 SyncOJ 题目包，并且要用 --out 指定文件名")
    try:
        if args.target == "syncoj":
            problems, content = oj_targets.build_syncoj_contest(args.problem_dir)
        else:
            problem, content = oj_targets.build(args.problem_dir[0], args.target)
            problems = [problem]
    except oj_targets.PackageError as error:
        sys.exit("[error] 无法生成 %s 题目包: %s" % (target.label, error))
    errors = verify_oj_package.verify(content, args.target)
    if errors:
        sys.exit("\n".join("[error] %s" % e for e in errors))
    count = sum(len(problem.cases) for problem in problems)
    if args.check:
        print("[ok] 可以生成 %s 题目包，%d 个测试点" % (target.label, count))
    else:
        out = args.out or "%s-%s.zip" % (os.path.basename(os.path.abspath(args.problem_dir[0])), args.target)
        with spec_support.replacing(out) as partial, open(partial, "wb") as f:
            f.write(content)
        print("[ok] 已生成 %s（%s，%d 个测试点）" % (out, target.label, count))
        print("     导入: %s" % target.usage)
    shared = [note for note in problems[0].notes if all(note in problem.notes for problem in problems)]
    for note in shared:
        print("[note] %s" % note)
    for problem in problems:
        for note in problem.notes:
            if note not in shared:
                print("[note] %s: %s" % (problem.folder, note))


if __name__ == "__main__":
    main()
