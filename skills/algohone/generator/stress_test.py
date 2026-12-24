#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
stress_test.py —— 自动对拍：用随机小数据比较两份程序，保存找到的反例。

用法:
    python stress_test.py <题目目录> [--source std/std.cpp] [--reference brute.cpp]
        [--generator generator/gen_small.py] [--rounds 10000] [--seed 1] [--seconds 120] [--jobs 线程数]

    缺省比较标程与暴力。--source 换成错解时，用来寻找能击杀它的数据。

小数据生成器（示例见 examples/demo/generator/gen_small.py）：
    - generator/gen_small.py 或 gen_small.cpp，第一个参数是随机种子，向标准输出写一组输入。
    - 同一种子的结果必须相同；规模要小到暴力能立即算完，并满足题面的全部约束。
    - 题目有 validator.cpp 时，每组数据先经过校验，不合法就停止，避免假反例。

反例保存在题目目录的 stress/ 中，不会进入题目包，也不会自动加入 data/：
    <程序名>-<种子>.in 输入，.ans 参考程序的输出，.out 被测程序的输出。
这些文件写进 stress/.gitignore，不会被 git 提交；自己放进 stress/ 的数据不受影响。
每次运行先重跑 stress/ 中已有的反例，再生成新数据。找到反例后会继续找一小会儿，保留输入最短的一个。

比较标程与缺省的暴力时，结果保存在题目目录的 .aho/ 中，程序改动后会提示过期，见 check_state.py。

对拍不检查内存限制，也不代替正式评测的计时。不支持交互题、函数交互题与提交答案题。

退出码: 0 没有反例，1 找到反例或无法对拍；无法对拍时输出中没有 [result]。
"""

import argparse
import contextlib
import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import types
from concurrent.futures import ThreadPoolExecutor

import runner
from check_state import Recorder
from local_judge import (DEFAULT_COMPILE, HelperBuild, build_program, find_checker_source, load_spec, note_slow_python,
                         parse_memory_mb, parse_time_ms, read_tail, run_command, same_output)
from solutions import SolutionError, find_solution
from spec_support import (DEFAULT_MEMORY, limit_errors, resolve_compile, resolve_io, resolve_judge, resolve_time_factors, scaled_time,
                          time_factor)
from validate_data import Validator, find_validator

HERE = os.path.dirname(os.path.abspath(__file__))
# 生成器、暴力与 checker 处理小数据的最长时间。
HELPER_SECONDS = 10
# 找到反例后，为了得到更短的反例再尝试的轮数与秒数。
EXTRA_ROUNDS, EXTRA_SECONDS = 300, 5


class Broken(Exception):
    """生成器、参考程序或 checker 自身有问题，对拍无法继续。"""


def pick(pdir, given, choices, what):
    for name in [given] if given else choices:
        path = os.path.join(pdir, name)
        if os.path.isfile(path):
            return path
    sys.exit("[error] 没有找到%s: %s" % (what, given or " 或 ".join(choices)))


def pick_solution(pdir, spec, given, role, usual, what):
    """没有指定时按解法清单取第一份该角色的程序，见 solutions.py。"""
    if not given:
        try:
            solution = find_solution(pdir, spec, role)
        except SolutionError as error:
            sys.exit("[error] %s" % error)
        if solution:
            return solution.path(pdir)
    return pick(pdir, given, [usual], what)


def memory_guard(memory_mb):
    """放在命令前面，防止失控的程序耗尽整机内存。只限制子进程：对拍自身的线程数随核心数增加，不能受同一个上限约束。"""
    if os.name == "nt":
        return []
    space = max(memory_mb * 4, memory_mb + 1024) * 1024
    return ["/bin/sh", "-c", 'ulimit -v "$0" 2>/dev/null; exec "$@"', str(space)]


class Program:
    """一份解法或生成器，编译好等待运行。"""

    def __init__(self, path, tmp, role, memory_mb, compile_flags=DEFAULT_COMPILE):
        self.path, self.name = path, os.path.splitext(os.path.basename(path))[0]
        if role == "generator" and path.endswith(".py"):
            # 生成器可能用到只装在当前 Python 中的库，不换成 PyPy。
            self.command, self.error = [sys.executable, path], None
        else:
            self.command, self.error = build_program(path, tmp, role, compile_flags, memory_mb)
        self.guard = memory_guard(memory_mb) if getattr(self.command, "cap_address_space", True) else []
        # 用当前 Python 运行的程序交给常驻的解释器，省去每轮启动解释器的时间。
        self.hosts = runner.PythonHosts(path) if self.command and self.command[0] == sys.executable else None

    def require(self):
        if self.error is not None:
            sys.exit("%s\n[error] 编译失败: %s" % (self.error.strip(), self.path))

    def run(self, stdin, stdout, folder, seconds, args=()):
        """返回 None 或 (结论, 说明)。"""
        log = os.path.join(folder, "stderr.txt")
        space = int(self.guard[-1]) * 1024 if self.guard else 0
        outcome = self.hosts and self.hosts.run(args, seconds, space, folder, stdin, stdout, log)
        outcome = outcome or runner.run([*self.command, *args], seconds, space, folder, stdin, stdout, log)
        if outcome:
            code, _, _, expired = outcome
            if expired:
                return "TLE", "超过 %.1f 秒" % seconds
        else:
            try:
                code = self.run_with_python(stdin, stdout, log, folder, seconds, args)
            except subprocess.TimeoutExpired:
                return "TLE", "超过 %.1f 秒" % seconds
        return ("RE", ("退出码 %d %s" % (code, " ".join(read_tail(log).split()))).strip()) if code != 0 else None

    def run_with_python(self, stdin, stdout, log, folder, seconds, args):
        """没有加速内核时的运行方式，返回退出码。"""
        with open(stdin, "rb") as fin, open(stdout, "wb") as fout, open(log, "wb") as ferr:
            return run_command([*self.guard, *self.command, *args], seconds, stdin=fin, stdout=fout, stderr=ferr, cwd=folder)


class Stress:
    def __init__(self, args, pdir, spec, tmp):
        self.pdir, self.tmp, self.jobs = pdir, tmp, args.jobs or os.cpu_count() or 1
        self.compare = resolve_judge(spec)["compare"]
        mode, *names = resolve_io(spec)
        self.file_io = names if mode == "file" else None
        self.build(args, spec)
        # 多个程序同时运行会互相影响，时限在按语言放宽之后再放宽，只用来发现死循环。
        factor = time_factor(resolve_time_factors(spec), self.source.command.language)
        self.seconds = scaled_time(parse_time_ms(spec.get("time", "1000ms")), factor) / 1000.0 * 2 + 1
        self.lock = threading.Lock()
        self.next_seed, self.end_seed = args.seed, args.seed + args.rounds
        self.deadline = time.monotonic() + args.seconds
        self.seen, self.rounds = set(), 0
        self.best = self.broken = None

    def build(self, args, spec):
        judge = resolve_judge(spec)
        jobs = {
            "source": pick_solution(self.pdir, spec, args.source, "std", "std/std.cpp", "被测程序"),
            "reference": pick_solution(self.pdir, spec, args.reference, "brute", "brute.cpp", "暴力程序"),
            "generator": pick(self.pdir, args.generator, ["generator/gen_small.py", "generator/gen_small.cpp"],
                              "小数据生成器"),
        }
        checker = None
        if judge["checker"]:
            source = find_checker_source(self.pdir, judge["checker"])
            if source is None:
                sys.exit("[error] 没有找到 checker: %s（期望在 data/ 或 checker/）" % judge["checker"])
            checker = HelperBuild("checker", source, os.path.join(self.tmp, "checker.exe"), DEFAULT_COMPILE,
                                  os.path.join(HERE, "testlib"))
        elif judge["spj"]:
            sys.exit("[error] 特殊评测未指定 judge.checker")
        source = find_validator(self.pdir)
        self.validator = Validator(source, self.tmp) if source else None
        memory_mb = parse_memory_mb(spec.get("memory", DEFAULT_MEMORY))
        note_slow_python([jobs["source"], jobs["reference"]])
        flags = resolve_compile(spec).flags
        with ThreadPoolExecutor(min(len(jobs), self.jobs)) as pool:
            programs = dict(zip(jobs, pool.map(lambda job: Program(
                job[1], self.tmp, job[0], memory_mb, DEFAULT_COMPILE if job[0] == "generator" else flags), jobs.items())))
        for program in programs.values():
            program.require()
        self.source, self.reference, self.generator = (programs[k] for k in ("source", "reference", "generator"))
        self.checker = checker.finish() if checker else None
        if self.validator:
            self.validator.finish()
        else:
            print("[note] 没有校验程序 validator.cpp，反例可能来自不合法的数据，请自行核对")

    def solve(self, program, data, output, folder, seconds):
        """运行一份解法，输出统一放到 output。"""
        if not self.file_io:
            return program.run(data, output, folder, seconds)
        written = os.path.join(folder, self.file_io[1])
        if os.path.exists(written):
            os.remove(written)
        shutil.copyfile(data, os.path.join(folder, self.file_io[0]))
        error = program.run(os.devnull, output, folder, seconds)
        shutil.copyfile(written if os.path.exists(written) else os.devnull, output)
        return error

    def differ(self, data, folder):
        """比较一组数据，返回 None 或 (结论, 说明)。"""
        answer, output = (os.path.join(folder, name) for name in ("answer.txt", "output.txt"))
        error = self.solve(self.reference, data, answer, folder, HELPER_SECONDS)
        if error:
            raise Broken("参考程序 %s 出错: %s %s" % (self.reference.name, *error))
        error = self.solve(self.source, data, output, folder, self.seconds)
        if error:
            return error
        if self.checker:
            try:
                done = subprocess.run([self.checker, data, output, answer], stdout=subprocess.PIPE,
                                      stderr=subprocess.STDOUT, timeout=HELPER_SECONDS)
            except subprocess.TimeoutExpired:
                raise Broken("checker 运行超过 %d 秒" % HELPER_SECONDS)
            if done.returncode == 0:
                return None
            return "WA", " ".join(done.stdout.decode("utf-8", "replace").split())[:200]
        return None if same_output(output, answer, self.compare) else ("WA", "输出与参考程序不同")

    def replay(self):
        """重跑已保存的反例，返回仍然有分歧的 (文件名, 结论, 说明)。"""
        folder = os.path.join(self.pdir, "stress")
        names = sorted(n for n in os.listdir(folder) if n.endswith(".in")) if os.path.isdir(folder) else []
        work = os.path.join(self.tmp, "replay")
        os.makedirs(work)
        failed, count = [], 0
        for name in names:
            data = os.path.abspath(os.path.join(folder, name))
            if self.validator and self.validator.check(data, "stress"):
                continue
            count += 1
            error = self.differ(data, work)
            if error:
                failed.append((name, *error))
        if names:
            ignore_found(folder)
            print("[replay] 重跑 stress/ 中的 %d 组数据，%d 组有分歧" % (count, len(failed)))
        return failed

    def take(self):
        with self.lock:
            if self.broken or self.next_seed >= self.end_seed or time.monotonic() > self.deadline:
                return None
            self.next_seed += 1
            return self.next_seed - 1

    def round(self, seed, folder):
        data = os.path.join(folder, "input.txt")
        error = self.generator.run(os.devnull, data, folder, HELPER_SECONDS, [str(seed)])
        if error:
            raise Broken("生成器在种子 %d 出错: %s %s" % (seed, *error))
        with open(data, "rb") as f:
            text = f.read()
        digest = hashlib.sha256(text).digest()
        with self.lock:
            self.rounds += 1
            if digest in self.seen:
                return
            self.seen.add(digest)
        illegal = self.validator.check(data, "stress") if self.validator else None
        if illegal:
            raise Broken("生成器在种子 %d 给出不合法的数据: %s\n%s" % (seed, illegal, preview(text)))
        error = self.differ(data, folder)
        if not error:
            return
        with self.lock:
            if self.best is None:
                self.end_seed = min(self.end_seed, self.next_seed + EXTRA_ROUNDS)
                self.deadline = min(self.deadline, time.monotonic() + EXTRA_SECONDS)
            if self.best is None or (len(text), seed) < self.best[0]:
                files = {}
                for extension, name in ((".in", "input.txt"), (".ans", "answer.txt"), (".out", "output.txt")):
                    with open(os.path.join(folder, name), "rb") as f:
                        files[extension] = f.read()
                self.best = (len(text), seed), error, files

    def work(self, index):
        folder = os.path.join(self.tmp, "worker%d" % index)
        os.makedirs(folder)
        while True:
            seed = self.take()
            if seed is None:
                return
            try:
                self.round(seed, folder)
            except Broken as error:
                with self.lock:
                    self.broken = self.broken or str(error)

    def run(self):
        try:
            with ThreadPoolExecutor(self.jobs) as pool:
                list(pool.map(self.work, range(self.jobs)))
        finally:
            for program in (self.generator, self.reference, self.source):
                if program.hosts:
                    program.hosts.close()

    def save(self):
        (_, seed), _, files = self.best
        stem = "%s-%d" % (self.source.name, seed)
        os.makedirs(os.path.join(self.pdir, "stress"), exist_ok=True)
        for extension, content in files.items():
            with open(os.path.join(self.pdir, "stress", stem + extension), "wb") as f:
                f.write(content)
        ignore_found(os.path.join(self.pdir, "stress"))
        return stem


def ignore_found(folder):
    """让 git 忽略自动找到的反例，手工放进 stress/ 的数据不受影响。

    自动保存的反例是名为 <程序名>-<种子> 的 .in、.ans 与 .out 三个文件，以前保存的也能认出来。
    .gitignore 连同自己一起忽略；用户自己写的 .gitignore 不改动。
    """
    path, title = os.path.join(folder, ".gitignore"), "# 自动对拍找到的反例，由 stress_test.py 更新"
    try:
        names = set(os.listdir(folder))
        old = None
        if ".gitignore" in names:
            with open(path, encoding="utf-8", errors="replace") as f:
                old = f.read()
            if not old.startswith(title):
                return
        stems = sorted(name[:-3] for name in names if re.search(r"-\d+\.in$", name)
                       and {name[:-3] + ".ans", name[:-3] + ".out"} <= names)
        text = "\n".join([title, "/.gitignore", *("/%s.*" % re.sub(r"([\\*?\[\] ])", r"\\\1", stem) for stem in stems)]) + "\n"
        if stems and text != old:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
    except OSError as error:
        print("[note] 没有写入 stress/.gitignore: %s" % error)


def preview(data, limit=400):
    text = data[:limit].decode("utf-8", "replace").rstrip()
    return "\n".join("    " + line for line in text.splitlines()) + ("\n    ..." if len(data) > limit else "")


def unsupported(spec):
    """不能对拍的原因；可以对拍时返回 None。"""
    judge = resolve_judge(spec)
    if judge["type"] in ("interactive", "grader", "answer_only") or judge["interactor"]:
        return "不支持交互题、函数交互题与提交答案题"
    return None


def find_counterexample(pdir, spec, source, reference, seconds, jobs=None, rounds=10000):
    """为一份错解寻找它与标程输出不同的数据，供一键验题调用。

    返回 {"status": "found" | "none" | "skipped", "message": 说明, "file": 反例}，file 只在找到时有。
    """
    reason = unsupported(spec)
    if reason is None and not any(os.path.isfile(os.path.join(pdir, "generator", name)) for name in ("gen_small.py", "gen_small.cpp")):
        reason = "没有小数据生成器 generator/gen_small.py"
    if reason:
        return {"status": "skipped", "message": "没有对拍：%s" % reason}
    pdir = os.path.abspath(pdir)
    args = types.SimpleNamespace(source=source, reference=reference, generator=None, rounds=rounds, seed=1,
                                 seconds=seconds, jobs=jobs)

    def found(name, verdict):
        return {"status": "found", "file": "stress/" + name, "message": "找到反例 stress/%s（%s）" % (name, verdict)}

    with tempfile.TemporaryDirectory(prefix="aho-stress-", ignore_cleanup_errors=True) as tmp:
        try:
            with open(os.devnull, "w", encoding="utf-8") as quiet, contextlib.redirect_stdout(quiet):
                stress = Stress(args, pdir, spec, tmp)
                failed = stress.replay()
                if failed:
                    return found(*min(failed, key=lambda entry: os.path.getsize(os.path.join(pdir, "stress", entry[0])))[:2])
                stress.deadline = time.monotonic() + seconds
                stress.run()
                if stress.best:
                    return found(stress.save() + ".in", stress.best[1][0])
        except (Broken, SystemExit) as error:
            return {"status": "skipped", "message": "没有对拍：%s" % str(error).strip().split("\n")[-1].replace("[error] ", "")}
    if stress.broken:
        return {"status": "skipped", "message": "没有对拍：%s" % stress.broken.split("\n")[0]}
    return {"status": "none", "message": "对拍 %d 轮没有找到反例" % stress.rounds}


def main():
    parser = argparse.ArgumentParser(description="用随机小数据比较两份程序，保存反例")
    parser.add_argument("problem_dir")
    parser.add_argument("--source", help="被测程序，相对题目目录，缺省为标程")
    parser.add_argument("--reference", help="参考程序，缺省为第一份不会答错的暴力")
    parser.add_argument("--generator", help="小数据生成器，缺省为 generator/gen_small.py 或 gen_small.cpp")
    parser.add_argument("--rounds", type=int, default=10000)
    parser.add_argument("--seed", type=int, default=1, help="第一轮的种子，之后逐轮加一")
    parser.add_argument("--seconds", type=float, default=120, help="最长运行时间，不含编译")
    parser.add_argument("--jobs", type=int, help="同时运行的线程数，缺省为核心数")
    args = parser.parse_args()
    if args.jobs is not None and args.jobs < 1:
        parser.error("--jobs 必须大于 0")
    if args.rounds < 1 or args.seconds <= 0:
        parser.error("--rounds 与 --seconds 必须大于 0")
    pdir = os.path.abspath(args.problem_dir)
    if not os.path.isdir(pdir):
        sys.exit("[error] 题目目录不存在: %s" % pdir)
    spec = load_spec(pdir)
    errors = limit_errors(spec)
    if errors:
        sys.exit("[error] %s" % "；".join(errors))
    if unsupported(spec):
        sys.exit("[error] %s" % unsupported(spec))

    # 换用别的程序是在寻找数据，不代表标程的结论。
    recorder = None if args.source or args.reference or args.generator else Recorder(pdir, "stress")

    def conclude(ok, message, detail=""):
        if recorder:
            recorder.save(ok, message + detail)
        print("[result] %s" % message)
        if not ok:
            sys.exit(1)

    with tempfile.TemporaryDirectory(prefix="aho-stress-", ignore_cleanup_errors=True) as tmp:
        stress = Stress(args, pdir, spec, tmp)
        title = "%s 与 %s" % (stress.source.name, stress.reference.name)
        try:
            failed = stress.replay()
        except Broken as error:
            sys.exit("[error] %s" % error)
        if failed:
            for name, verdict, detail in failed:
                print("  stress/%s: %s (%s)" % (name, verdict, detail))
            conclude(False, "%s 在已保存的反例上仍有分歧" % title)
        start = time.monotonic()
        # 编译已计入构造过程，时间从这里算起。
        stress.deadline = start + args.seconds
        stress.run()
        print("[stress] %s：%d 轮，%d 组不同的数据，%.1f 秒" % (
            title, stress.rounds, len(stress.seen), time.monotonic() - start))
        if stress.best:
            (_, seed), (verdict, detail), files = stress.best
            stem = stress.save()
            print("  种子 %d: %s (%s)\n%s" % (seed, verdict, detail, preview(files[".in"])))
            conclude(False, "找到反例，已保存到 stress/%s.in" % stem)
        if stress.broken:
            sys.exit("[error] %s" % stress.broken)
        if stress.rounds < args.rounds:
            print("[warn] 时间用完，只完成了 %d/%d 轮" % (stress.rounds, args.rounds))
        if len(stress.seen) < 10 <= stress.rounds:
            print("[warn] 不同的数据只有 %d 组，请确认生成器使用了种子，或适当放宽范围" % len(stress.seen))
        conclude(True, "没有找到反例", "，共 %d 轮" % stress.rounds)


if __name__ == "__main__":
    main()
