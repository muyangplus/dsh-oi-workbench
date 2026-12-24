#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
regenerate_reference.py —— 确保 reference 各题 data/ 存在（生成器 + std 生成答案）。

背景：参考题测试数据（data/*.in, *.out）不入库、不进 npm 包。
CI/新克隆环境没有 data/，先跑本脚本现场重造，做法与 make_data.py 相同，再执行一致性校验与打包。

用法:
    python skills/algohone/generator/regenerate_reference.py          # 仅补缺失
    python skills/algohone/generator/regenerate_reference.py --force # 强制重建
"""

import argparse
from pathlib import Path

from make_data import make_data

REF = Path(__file__).resolve().parent.parent / "reference"  # skills/algohone/reference


def problem_dirs():
    for level in ("entry", "intermediate"):
        d = REF / level
        if not d.is_dir():
            continue
        for p in sorted(d.iterdir()):
            if (p / "spec.json").is_file():
                yield p


def ensure_all(force=False):
    done, skipped = [], []
    for p in problem_dirs():
        if not force and any((p / "data").glob("*.in")):
            continue
        try:
            # 参考题的数据总能重新生成，不需要备份。
            make_data(str(p), backup=False)
            done.append(p.name)
        except (Exception, SystemExit) as e:  # noqa: BLE001 —— 单题失败不影响其余
            skipped.append("%s(%s)" % (p.name, e))
    if done:
        print("regenerated: %s" % ", ".join(done))
    if skipped:
        print("skipped: %s" % ", ".join(skipped))
    if not done and not skipped:
        print("regenerated: (无缺失)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    ensure_all(a.force)
