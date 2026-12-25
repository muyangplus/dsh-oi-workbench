#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_data.py —— 一键重造数据：用生成器重新生成全部输入，再用标程生成答案。

用法:
    python make_data.py <题目目录> [--dry-run]     重造输入与答案
    python make_data.py <题目目录> --answers       保留现有输入，只用标程重算答案
    加 --jobs N 时，最多同时运行 N 个标程，缺省为核数。

生成器放在题目的 generator/ 中，按下面的顺序确定：
    1. spec.json 的 generator。可以是一个文件，也可以逐点写明命令：
        "generator": "generator/gen_fruit.py"
        "generator": [
            {"run": "generator/gen_all.py"},
            {"run": "generator/gen_tree.cpp 100000 7", "input": "21.in"}
        ]
       没有 input 的命令一次写出多个测试点：第一个参数是输出目录，run 中的参数接在后面。
       有 input 的命令只生成这个测试点，内容写到标准输出，参数就是 run 中的参数。
    2. generator/gen.py 或 gen.cpp。
    3. generator/ 中唯一的 gen*.py 或 gen*.cpp，不计对拍用的 gen_small。
手工编写的输入（例如对拍找到的反例）放在 generator/manual/，文件名就是测试点名，会原样加入。

要求与保证：
    - 生成器必须固定随机种子。每次都运行两遍，结果不同就停止。
    - 生成器在题目的临时副本中运行，全部成功之前不改动 data/。
    - 有 validator.cpp 时先校验全部输入，再生成答案。
    - data/ 中有生成器没有给出的输入，或 spec.json 引用的测试点没有生成时停止，不会丢掉手工数据。
    - 内容有变化的旧文件先备份到 data-backup/<时间>/，没有变化的文件不改写。data-backup/ 自带 .gitignore，不会被 git 提交。
    - 交互题的答案文件由生成器一起写出；其他题目的答案总是取自标程。

退出码: 0 成功，1 失败；失败时输出中没有 [result]，data/ 保持原样。
"""

import argparse
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

from check_state import ignored_folder
from legacy import STATE_FOLDER
from local_judge import (DEFAULT_COMPILE, Limits, build_program, compile_source, load_spec, parse_memory_mb, parse_time_ms, read_tail,
                         run_command, run_program)
from solutions import SolutionError, find_solution
from spec_support import (DEFAULT_MEMORY, grader_path, limit_errors, resolve_compile, resolve_io, resolve_judge, resolve_time_factors,
                          scaled_time, time_factor)
from validate_data import Validator, find_validator, input_files

HERE = os.path.dirname(os.path.abspath(__file__))
EXE = ".exe" if os.name == "nt" else ""
MANUAL = "manual"
BACKUP = "data-backup"
# 每个生成器命令的最长时间。
GENERATOR_SECONDS = 300
# 标程的时限放宽到题目时限的若干倍，只用来发现死循环；用时是否合适由一键验题检查。
STD_FACTOR = 10
# 不需要复制到生成器工作目录的内容。
NOT_COPIED = {"data", BACKUP, "stress", "sample", "additional_file", "solution", "__pycache__", ".git", ".aho", STATE_FOLDER}


class DataError(Exception):
    """数据无法重造，此时 data/ 没有改动。"""


def listing(names, limit=8):
    names = list(names)
    return "、".join(names[:limit]) + ("等 %d 个" % len(names) if len(names) > limit else "")


def natural(name):
    return [(0, int(part), "") if part.isdigit() else (1, 0, part) for part in re.split(r"(\d+)", name) if part]


def same_file(a, b):
    if os.path.getsize(a) != os.path.getsize(b):
        return False
    with open(a, "rb") as fa, open(b, "rb") as fb:
        while True:
            block = fa.read(1 << 20)
            if block != fb.read(1 << 20):
                return False
            if not block:
                return True


def spec_cases(spec):
    """返回 spec.json 引用的 {输入文件名: 答案文件名或 None}。"""
    groups = [spec.get("cases") or []] + [subtask.get("cases") or [] for subtask in spec.get("subtasks") or []]
    return {case["input"]: case.get("output") for cases in groups for case in cases
            if isinstance(case, dict) and case.get("input")}


class Command:
    """一条生成器命令。target 是单个测试点的输入文件名，None 表示一次写出多个测试点。"""

    def __init__(self, pdir, run, target=None):
        parts = shlex.split(run) if isinstance(run, str) else []
        if not parts:
            raise DataError("spec.json 的 generator 每一项都要写 run")
        self.source = os.path.normpath(parts[0]).replace(os.sep, "/")
        self.args, self.target = parts[1:], target
        if os.path.isabs(self.source) or self.source.split("/")[0] == ".." or ":" in self.source:
            raise DataError("生成器 %s 不在题目目录内" % parts[0])
        if not self.source.endswith((".py", ".cpp")):
            raise DataError("生成器 %s 不是 C++ 或 Python 源码" % parts[0])
        if not os.path.isfile(os.path.join(pdir, self.source)):
            raise DataError("生成器不存在: %s" % self.source)
        if target is not None and (not isinstance(target, str) or not re.fullmatch(r"[^/\\:]+\.in", target)):
            raise DataError("generator 的 input 应为 data/ 中的文件名，例如 21.in")


def find_commands(pdir, spec):
    """返回生成器命令列表；没有生成器时为空列表。"""
    given = spec.get("generator")
    if isinstance(given, str):
        return [Command(pdir, given)]
    if isinstance(given, list) and given:
        if not all(isinstance(item, dict) for item in given):
            raise DataError("spec.json 的 generator 应为文件名，或由 {\"run\": ...} 组成的数组")
        return [Command(pdir, item.get("run"), item.get("input")) for item in given]
    if given:
        raise DataError("spec.json 的 generator 应为文件名，或由 {\"run\": ...} 组成的数组")
    folder = os.path.join(pdir, "generator")
    names = sorted(os.listdir(folder)) if os.path.isdir(folder) else []
    for usual in ("gen.py", "gen.cpp"):
        if usual in names:
            return [Command(pdir, "generator/" + usual)]
    found = [n for n in names if re.fullmatch(r"gen.*\.(py|cpp)", n) and not n.startswith("gen_small.")]
    if len(found) > 1:
        raise DataError("generator/ 中有多个生成器: %s。请在 spec.json 的 generator 中写明怎样运行" % listing(found))
    return [Command(pdir, shlex.quote("generator/" + name)) for name in found]


def compile_generators(pdir, commands, tmp):
    """返回 {源码: 运行命令}；Python 的脚本路径相对题目副本。"""
    programs, builds = {}, {}
    for source in {command.source for command in commands}:
        if source.endswith(".py"):
            programs[source] = [sys.executable, source]
        else:
            builds[source] = os.path.join(tmp, "generator%d%s" % (len(builds), EXE))
    with ThreadPoolExecutor(max(1, len(builds))) as pool:
        results = pool.map(lambda item: compile_source(os.path.join(pdir, item[0]), item[1], DEFAULT_COMPILE,
                                                       [os.path.join(HERE, "testlib")]), builds.items())
        for (source, exe), result in zip(builds.items(), results):
            if result.returncode != 0:
                raise DataError("生成器编译失败: %s\n%s" % (source, result.stderr))
            programs[source] = [exe]
    return programs


def generate(pdir, commands, programs, work):
    """在 work 中的题目副本里运行全部生成器，返回写出数据的目录。

    以前的生成器有的把数据写到参数给出的目录，有的写到当前目录或脚本旁边的 data/，
    在副本里运行时这些写法都会落到同一处，也不会碰到真正的数据。
    """
    data = os.path.join(work, "data")

    def ignore(folder, names):
        return [n for n in names if n in NOT_COPIED] if os.path.samefile(folder, pdir) else []

    shutil.copytree(pdir, work, ignore=ignore)
    os.makedirs(data)
    if os.path.isdir(os.path.join(pdir, "data")):  # checker 与头文件可能被生成器引用
        for entry in os.scandir(os.path.join(pdir, "data")):
            if entry.is_file() and not entry.name.endswith((".in", ".out", ".ans")):
                shutil.copy2(entry.path, data)
    written = {}
    for command in commands:
        argv = programs[command.source] + ([] if command.target else [data]) + command.args
        output = os.path.join(data, command.target) if command.target else os.path.join(work, "generator.log")
        if command.target in written:
            raise DataError("测试点 %s 由两条命令生成" % command.target)
        log = os.path.join(work, "generator.err")
        with open(output, "wb") as fout, open(log, "wb") as ferr:
            try:
                code = run_command(argv, GENERATOR_SECONDS, cwd=work, stdin=subprocess.DEVNULL, stdout=fout, stderr=ferr)
            except subprocess.TimeoutExpired:
                raise DataError("生成器 %s 运行超过 %d 秒" % (command.source, GENERATOR_SECONDS))
        if code != 0:
            raise DataError("生成器 %s 出错，退出码 %d\n%s" % (command.source, code, read_tail(log, 1000)))
        for name in input_files(work, "data"):
            stat = os.stat(os.path.join(data, name))
            stamp = stat.st_mtime_ns, stat.st_ino, stat.st_size
            if name in written and written[name] != stamp:
                raise DataError("测试点 %s 由两条命令生成" % name)
            written[name] = stamp
    if not written:
        raise DataError("生成器没有写出任何 .in 文件。它应把数据写到第一个参数给出的目录")
    return data


def make_inputs(pdir, commands, tmp):
    """运行两遍生成器并核对结果相同，加入手工输入，返回数据目录。"""
    manual = input_files(pdir, os.path.join("generator", MANUAL))
    if not commands:
        if not manual:
            raise DataError("没有找到生成器。请补写 generator/gen.py：第一个参数是输出目录，写出全部 .in，并固定随机种子；"
                            "手工数据放到 generator/%s/。只想用标程重算答案时加 --answers" % MANUAL)
        data = os.path.join(tmp, "manual")
        os.makedirs(data)
    else:
        programs = compile_generators(pdir, commands, tmp)
        with ThreadPoolExecutor(2) as pool:
            data, again = pool.map(lambda i: generate(pdir, commands, programs, os.path.join(tmp, "run%d" % i)), (1, 2))
        names = set(input_files(data, ".")) | set(input_files(again, "."))
        differ = [n for n in sorted(names, key=natural)
                  if not all(os.path.isfile(os.path.join(d, n)) for d in (data, again))
                  or not same_file(os.path.join(data, n), os.path.join(again, n))]
        if differ:
            raise DataError("生成器运行两遍的结果不同，数据无法复现: %s。请固定随机种子，例如 random.seed(1)，"
                            "也不要依赖当前时间或集合的遍历顺序" % listing(differ))
    for name in manual:
        if os.path.exists(os.path.join(data, name)):
            raise DataError("测试点 %s 同时来自生成器与 generator/%s/" % (name, MANUAL))
        shutil.copyfile(os.path.join(pdir, "generator", MANUAL, name), os.path.join(data, name))
    return data


def check_coverage(pdir, spec, names):
    """现有输入与 spec.json 引用的测试点都必须在本次结果中。"""
    cases = spec_cases(spec)
    missing = sorted(set(cases) - set(names), key=natural)
    if missing:
        raise DataError("spec.json 引用的测试点没有生成: %s" % listing(missing))
    left = [n for n in input_files(pdir, "data") if n not in names]
    if left:
        raise DataError("data/ 中有生成器没有给出的输入: %s。手工数据请放到 generator/%s/，不再需要的请先删除"
                        % (listing(left), MANUAL))
    extra = [n for n in names if n not in cases] if cases else []
    if extra:
        print("[warn] spec.json 没有引用: %s，这些测试点不会计分" % listing(extra))


def check_legal(validator, data, names, jobs):
    def check(name):
        path = os.path.join(data, name)
        error = validator.check(path, "data", name[:-3]) if validator.grouped else None
        return error or validator.check(path, "data")

    with ThreadPoolExecutor(jobs) as pool:
        errors = [(name, error) for name, error in zip(names, pool.map(check, names)) if error]
    if errors:
        raise DataError("%d 个输入不合法\n%s" % (len(errors), "\n".join("  %s: %s" % error for error in errors[:20])))
    print("[ok] %d 个输入全部通过校验" % len(names))


class Std:
    """编译好的标程。"""

    def __init__(self, pdir, spec, tmp):
        try:
            solution = find_solution(pdir, spec, "std")
        except SolutionError as error:
            raise DataError(str(error))
        if solution is None:
            raise DataError("没有找到标程，期望在 std/std.cpp，无法生成答案")
        self.source, self.tmp = solution.source, tmp
        self.memory_mb = parse_memory_mb(spec.get("memory", DEFAULT_MEMORY))
        judge = resolve_judge(spec)
        grader = grader_path(pdir, judge)
        if judge["type"] == "grader" and not grader:
            raise DataError("函数交互题未找到 grader 源码（期望在 data/ 或 checker/）")
        mode, *names = resolve_io(spec)
        self.file_io = names if mode == "file" else None
        # 与本地评测一致：grader 可能自己打开文件，也可能使用标准输入输出。
        self.either = bool(grader) and not self.file_io
        if self.either:
            name = os.path.basename(pdir)
            self.file_io = [name + ".in", name + ".out"]
        path = solution.path(pdir)
        self.command, error = build_program(path, tmp, "std", resolve_compile(spec).flags, self.memory_mb, grader)
        if error:
            raise DataError("标程编译失败: %s\n%s" % (self.source, error))
        factor = time_factor(resolve_time_factors(spec), self.command.language)
        self.time_ms = scaled_time(parse_time_ms(spec.get("time", "1000ms")), factor) * STD_FACTOR

    def answer(self, data, output):
        """把 data 的答案写到 output，返回 None 或出错原因。"""
        folder = tempfile.mkdtemp(prefix="answer-", dir=self.tmp)
        log = os.path.join(folder, "program.err")
        limits = Limits(self.time_ms, self.memory_mb, folder)
        try:
            if self.file_io:
                shutil.copyfile(data, os.path.join(folder, self.file_io[0]))
            code, _, _ = run_program(self.command, limits, os.devnull if self.file_io and not self.either else data,
                                     output, log, folder)
            if code != 0:
                return ("退出码 %d %s" % (code, " ".join(read_tail(log).split()))).strip()
            if self.file_io:
                written = os.path.join(folder, self.file_io[1])
                if os.path.exists(written):
                    shutil.move(written, output)
                elif not self.either:
                    return "没有写出 %s" % self.file_io[1]
            return None
        except subprocess.TimeoutExpired:
            return "运行超过 %.0f 秒" % limits.timeout
        finally:
            shutil.rmtree(folder, ignore_errors=True)


def answer_name(pdir, cases, name):
    """答案文件名：以 spec.json 为准，否则沿用现有的 .ans，缺省为 .out。"""
    if cases.get(name):
        return cases[name]
    stem = name[:-3]
    old = [stem + suffix for suffix in (".out", ".ans") if os.path.isfile(os.path.join(pdir, "data", stem + suffix))]
    return old[0] if old else stem + ".out"


def make_answers(pdir, spec, source, names, output, std, jobs):
    """生成全部答案到 output，返回 {输入文件名: 答案文件名}。std 是正在编译的标程，交互题没有。"""
    cases = spec_cases(spec)
    answers = {name: answer_name(pdir, cases, name) for name in names}
    if resolve_judge(spec)["interactor"]:
        for name, answer in answers.items():
            given = next((p for p in (os.path.join(source, n) for n in (answer, name[:-3] + ".out", name[:-3] + ".ans"))
                          if os.path.isfile(p)), None)
            if given is None:
                raise DataError("交互题不能用标程直接生成答案，请让生成器同时写出 %s" % answer)
            shutil.copyfile(given, os.path.join(output, answer))
        return answers
    std = std.result()
    with ThreadPoolExecutor(jobs) as pool:
        errors = list(pool.map(lambda n: std.answer(os.path.join(source, n), os.path.join(output, answers[n])), names))
    failed = ["  %s: %s" % pair for pair in zip(names, errors) if pair[1]]
    if failed:
        raise DataError("标程 %s 在 %d 个测试点上出错\n%s" % (std.source, len(failed), "\n".join(failed[:20])))
    empty = [answers[n] for n in names if not os.path.getsize(os.path.join(output, answers[n]))]
    if empty:
        print("[warn] 标程没有输出任何内容: %s" % listing(empty))
    return answers


def install(pdir, output, names, backup):
    """备份有变化的旧文件，再写入新文件。返回备份目录或 None。"""
    data = os.path.join(pdir, "data")
    os.makedirs(data, exist_ok=True)
    old = [n for n in names if os.path.isfile(os.path.join(data, n))]
    folder = None
    if backup and old:
        parent = ignored_folder(os.path.join(pdir, BACKUP))
        stamp, count = time.strftime("%Y%m%d-%H%M%S"), 1
        folder = os.path.join(parent, stamp)
        while os.path.exists(folder):
            count += 1
            folder = os.path.join(parent, "%s-%d" % (stamp, count))
        os.makedirs(folder)
        for name in old:
            shutil.copy2(os.path.join(data, name), os.path.join(folder, name))
    for name in names:
        staging = os.path.join(data, name + ".tmp")
        shutil.copyfile(os.path.join(output, name), staging)
        os.replace(staging, os.path.join(data, name))
    return folder


def make_data(pdir, answers_only=False, dry_run=False, backup=True, jobs=None):
    """重造一道题的数据。失败时抛出 DataError，data/ 保持原样。"""
    pdir, jobs = os.path.abspath(pdir), jobs or os.cpu_count() or 1
    spec = load_spec(pdir)
    errors = limit_errors(spec)
    if errors:
        raise DataError("；".join(errors))
    interactive = resolve_judge(spec)["interactor"]
    if answers_only and interactive:
        raise DataError("交互题的答案由生成器写出，不能只重算答案")
    commands = [] if answers_only else find_commands(pdir, spec)
    with tempfile.TemporaryDirectory(prefix="aho-data-", ignore_cleanup_errors=True) as tmp, \
            ThreadPoolExecutor(1) as background:
        validator_source = find_validator(pdir)
        # 校验程序与标程的编译较慢，与生成器同时进行。
        validator = Validator(validator_source, tmp) if validator_source else None
        std = None if interactive else background.submit(Std, pdir, spec, tmp)
        source = os.path.join(pdir, "data") if answers_only else make_inputs(pdir, commands, tmp)
        names = input_files(source, ".")
        if not names:
            raise DataError("data/ 下没有 .in 文件")
        check_coverage(pdir, spec, names)
        if validator:
            validator.finish()
            check_legal(validator, source, names, jobs)
        else:
            print("[note] 没有校验程序 validator.cpp，没有检查输入是否合法")
        output = os.path.join(tmp, "output")
        os.makedirs(output)
        answers = make_answers(pdir, spec, source, names, output, std, jobs)
        if not answers_only:
            for name in names:
                shutil.move(os.path.join(source, name), os.path.join(output, name))

        fresh, changed = [], []
        for name in names:
            files = [answers[name]] if answers_only else [name, answers[name]]
            olds = [os.path.join(pdir, "data", f) for f in files]
            if not any(os.path.isfile(path) for path in olds):
                fresh.append((name, files))
                continue
            different = [f for f, path in zip(files, olds)
                         if not os.path.isfile(path) or not same_file(path, os.path.join(output, f))]
            if different:
                changed.append((name, different))
        for name, files in changed:
            print("  %s: %s有变化" % (name[:-3], "与".join("输入" if f == name else "答案" for f in files)))
        write = [f for _, files in fresh + changed for f in files]
        folder = install(pdir, output, write, backup) if write and not dry_run else None
    if folder:
        print("[backup] 旧文件已备份到 %s/%s/，确认不需要后可以删除" % (BACKUP, os.path.basename(folder)))
    print("[result] %s%d 组数据：新增 %d 组，变化 %d 组，不变 %d 组" % (
        "预演，没有写入。" if dry_run else "已重算答案，共 " if answers_only else "已重造 ",
        len(names), len(fresh), len(changed), len(names) - len(fresh) - len(changed)))


def main():
    parser = argparse.ArgumentParser(description="用生成器重造全部输入，再用标程生成答案")
    parser.add_argument("problem_dir")
    parser.add_argument("--answers", action="store_true", help="保留现有输入，只用标程重算答案")
    parser.add_argument("--dry-run", action="store_true", help="只报告哪些测试点会变化，不写入")
    parser.add_argument("--jobs", type=int, help="最多同时运行几个标程，缺省为核数")
    args = parser.parse_args()
    if args.jobs is not None and args.jobs < 1:
        parser.error("--jobs 必须大于 0")
    if not os.path.isdir(args.problem_dir):
        sys.exit("[error] 题目目录不存在: %s" % args.problem_dir)
    try:
        make_data(args.problem_dir, args.answers, args.dry_run, jobs=args.jobs)
    except DataError as error:
        sys.exit("[error] %s" % error)


if __name__ == "__main__":
    main()
