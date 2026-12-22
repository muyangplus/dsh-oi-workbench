#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_oj_package.py —— 生成 HUSTOJ / QDUOJ / 洛谷 / UOJ / DOMjudge / DMOJ 的题目包。

用法:
    python build_oj_package.py <题目目录> --target <OJ> [--out <输出.zip>] [--check]

题目目录结构与 Hydro、HOJ 打包器一致。各 OJ 的支持范围见 README.md。
[note] 是导入后需要手动处理的事项；目标 OJ 不能正确评测的题目会报错，不生成文件。
"""

import argparse
import os
import sys

import oj_targets
import verify_oj_package


def main():
    ap = argparse.ArgumentParser(description="生成其他 OJ 的题目包")
    ap.add_argument("problem_dir")
    ap.add_argument("--target", required=True, choices=sorted(oj_targets.TARGETS))
    ap.add_argument("--out", default=None)
    ap.add_argument("--check", action="store_true", help="只检查能否打包，不写文件")
    args = ap.parse_args()

    target = oj_targets.TARGETS[args.target]
    if not os.path.isdir(args.problem_dir):
        sys.exit("[error] 题目目录不存在: %s" % args.problem_dir)
    try:
        problem, content = oj_targets.build(args.problem_dir, args.target)
    except oj_targets.PackageError as error:
        sys.exit("[error] 无法生成 %s 题目包: %s" % (target.label, error))
    errors = verify_oj_package.verify(content, args.target)
    if errors:
        sys.exit("\n".join("[error] %s" % e for e in errors))
    if args.check:
        print("[ok] 可以生成 %s 题目包，%d 个测试点" % (target.label, len(problem.cases)))
    else:
        out = args.out or "%s-%s.zip" % (os.path.basename(os.path.normpath(args.problem_dir)), args.target)
        with open(out, "wb") as f:
            f.write(content)
        print("[ok] 已生成 %s（%s，%d 个测试点）" % (out, target.label, len(problem.cases)))
        print("     导入: %s" % target.usage)
    for note in problem.notes:
        print("[note] %s" % note)


if __name__ == "__main__":
    main()
