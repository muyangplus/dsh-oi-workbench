#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
validate_data.py —— 数据合法性校验。

用题目自带的校验程序检查 data/ 与 sample/ 中的每个输入，并提示哪些变量没有取到上下界。
没有校验程序时只给出提示，不算失败。

用法:
    python validate_data.py <题目目录> [--validator validator.cpp]

校验程序（示例见 examples/demo/validator.cpp）：
    - 位于题目根目录的 validator.cpp，使用 testlib，以 registerValidation(argc, argv) 开头，inf.readEof() 结尾。
    - 从标准输入读一个输入文件，退出码 0 为合法。空格、换行必须与题面格式完全一致。
    - validator.group() 是测试点名（data/7.in 为 "7"），用来检查各档的范围与特殊性质；
      为空时按总体范围检查。validator.testset() 为 data、sample 或 stress（对拍数据）。
    - 上下界按变量名统计，变量名不能含数字；确实取不到的界在名字前（下界）或后（上界）加 ~。

结果保存在题目目录的 .oiwb/ 中，数据改动后会提示过期，见 check_state.py。用 --validator 指定别的程序时不保存。

退出码: 0 全部合法或没有校验程序，1 有不合法的数据或无法校验；无法校验时输出中没有 [result]。
"""

import argparse
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from check_state import Recorder
from local_judge import DEFAULT_COMPILE, HelperBuild

HERE = os.path.dirname(os.path.abspath(__file__))
VALIDATOR = "validator.cpp"
TIMEOUT = 60


class Validator:
    """在后台编译的校验程序；先调用 finish() 等待编译结束，再调用 check()。"""

    def __init__(self, source, folder):
        with open(source, encoding="utf-8", errors="replace") as f:
            self.grouped = re.search(r"\bgroup\s*\(", f.read()) is not None
        exe = os.path.join(folder, "validator.exe" if os.name == "nt" else "validator")
        self.build = HelperBuild("校验程序", source, exe, DEFAULT_COMPILE, os.path.join(HERE, "testlib"))

    def finish(self):
        self.build.finish()

    def check(self, path, testset, group="", overview=None):
        """返回 None（合法）或不合法的原因。"""
        command = [self.build.exe, "--testset", testset, "--group", group]
        if overview:
            command += ["--testOverviewLogFileName", overview]
        with open(path, "rb") as f:
            try:
                done = subprocess.run(command, stdin=f, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=TIMEOUT)
            except subprocess.TimeoutExpired:
                return "校验程序运行超过 %d 秒" % TIMEOUT
        if done.returncode == 0:
            return None
        message = " ".join(done.stdout.decode("utf-8", "replace").split())
        return message[:300] or "校验程序退出码 %d" % done.returncode


def find_validator(pdir, name=None):
    """校验程序的路径；没有时返回 None。明确指定却不存在时报错。"""
    path = os.path.join(pdir, name or VALIDATOR)
    if os.path.isfile(path):
        return path
    if name:
        sys.exit("[error] 校验程序不存在: %s" % path)
    return None


def input_files(pdir, folder):
    path = os.path.join(pdir, folder)
    names = [n for n in os.listdir(path) if n.endswith(".in")] if os.path.isdir(path) else []
    return sorted(names, key=lambda n: [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", n)])


def read_overview(path):
    """返回 {变量名: {"min-value-hit", "max-value-hit"} 的子集} 与 {特征名: 是否出现}。"""
    bounds, features = {}, {}
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            match = re.match(r'(feature )?"(.*)":(.*)$', line.rstrip("\n"))
            if not match:
                continue
            if match.group(1):
                features[match.group(2)] = "hit" in match.group(3).split()
            else:
                bounds[match.group(2)] = set(match.group(3).split())
    return bounds, features


def validate(pdir, source, recorder=None, jobs=None):
    """校验全部输入并打印结果，返回是否全部合法。recorder 用来保存结论。"""
    files = [(folder, name) for folder in ("data", "sample") for name in input_files(pdir, folder)]
    if not any(folder == "data" for folder, _ in files):
        sys.exit("[error] data/ 下没有 .in 文件")
    with tempfile.TemporaryDirectory(prefix="oiwb-validate-", ignore_cleanup_errors=True) as tmp:
        validator = Validator(source, tmp)
        validator.finish()

        def run(job):
            index, (folder, name) = job
            path = os.path.join(pdir, folder, name)
            overview = os.path.join(tmp, "%d.log" % index)
            group = name[:-3] if folder == "data" else ""
            if group and validator.grouped:
                error = validator.check(path, folder, group)
                if error:
                    return error, None
            # 各档的范围比总体范围小，因此上下界总是按总体范围统计。
            error = validator.check(path, folder, "", overview)
            return error, read_overview(overview) if not error and os.path.isfile(overview) else None

        with ThreadPoolExecutor(jobs or os.cpu_count() or 1) as pool:
            results = list(pool.map(run, enumerate(files)))

    bounds, features, legal = {}, {}, 0
    for (folder, name), (error, overview) in zip(files, results):
        if error:
            print("  %s/%s: 不合法 (%s)" % (folder, name, error))
            continue
        legal += 1
        if folder == "data" and overview:
            for key, hits in overview[0].items():
                bounds.setdefault(key, set()).update(hits)
            for key, hit in overview[1].items():
                features[key] = features.get(key, False) or hit
    for key in sorted(bounds):
        print("  [bounds] %s: %s" % (key, "，".join(
            "%s%s" % (label, "已取到" if flag in bounds[key] else "未取到")
            for label, flag in (("最小值", "min-value-hit"), ("最大值", "max-value-hit")))))
    missing = ["%s 的%s" % (key, label) for key in sorted(bounds)
               for label, flag in (("最小值", "min-value-hit"), ("最大值", "max-value-hit")) if flag not in bounds[key]]
    message = "%d/%d 个输入合法" % (legal, len(files))
    if recorder:
        recorder.save(legal == len(files), message + ("，部分上下界没有取到" if missing else ""))
    print("[result] %s" % message)
    if missing:
        print("[warn] data/ 中没有取到: %s" % "、".join(missing))
    absent = [key for key in sorted(features) if not features[key]]
    if absent:
        print("[warn] data/ 中没有出现: %s" % "、".join(absent))
    return legal == len(files)


def main():
    parser = argparse.ArgumentParser(description="用题目自带的校验程序检查全部输入数据")
    parser.add_argument("problem_dir")
    parser.add_argument("--validator", help="校验程序，相对题目目录，缺省为 validator.cpp")
    parser.add_argument("--jobs", type=int, help="最多同时检查几个输入，缺省为核数")
    args = parser.parse_args()
    if args.jobs is not None and args.jobs < 1:
        parser.error("--jobs 必须大于 0")
    pdir = os.path.normpath(args.problem_dir)
    if not os.path.isdir(pdir):
        sys.exit("[error] 题目目录不存在: %s" % pdir)
    source = find_validator(pdir, args.validator)
    if source is None:
        print("[note] 没有校验程序 validator.cpp，已跳过数据合法性校验；不影响打包")
        return
    if not validate(pdir, source, None if args.validator else Recorder(pdir, "validate"), args.jobs):
        sys.exit(1)


if __name__ == "__main__":
    main()
