#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
local_judge.py —— 本地评测脚本（OI 风格，支持 standard/file IO、spj、三种计分模式）。

C++ 解法的编译命令缺省遵循全国统一评测规范：
    g++ -O2 -std=c++14 -static -o <exe> <source>
标准与优化级别可以在 spec.json 的 compile.cpp 中修改。checker 与 interactor 总是用上面的命令。
spec.json 的 time 是 C++ 与 C 的时限，其他语言按 timeFactors 放宽；用 --time 指定时不再放宽。
解法也可以用 C、Java、Python 或 Kotlin，见 languages.py。

用法:
    python local_judge.py <题目目录> \
        [--source std/std.cpp] \
        --time 1000 --memory 512 \
        [--compile "-O2 -std=c++14 -static"] \
        [--file-io READ WRITE]

IO 与评测模式从 spec.json 读取（约定见 spec_support.py / templates/problem.yaml）：
    "io":    { "type": "standard"|"file", "input": "xxx.in", "output": "xxx.out" }
    "judge": { "spj": bool, "checker": "spj.cpp", "interactor": "interactor.cpp",
               "mode": "traditional"|"subtask"|"acm" }
不写 --source 时评测标程。
旧字段兼容：spec.fileIO 等效 io.type=file；judge.type=special 等效 spj。

说明:
    - standard：stdin/stdout 管道；file：临时工作区，std 读/写 io 文件名，比对写出的文件。
    - spj：按 testlib 命令行约定调用 checker <input> <output> <answer>，
      退出码 0 = AC，否则 WA（checker 源码放 data/ 或 checker/ 下）。
    - 计分：traditional 逐点；acm 全部通过才得分；subtask 按 type 取最低（min，默认）、求和（sum）
      或最高（max），依赖的 subtask 全部通过才计分。
    - 超时：用时超过时限就判 TLE；到时限的 1.2 倍还没有跑完就强制结束，不再测超过多少。见 benchmark.py。
    - 重测：超过时限、但没有被强制结束的测试点自动重测，最多 10 次，有一次没有超过时限就按那一次的结果，并注明是压线通过。
      有一个测试点每次都超时，说明程序确实太慢，之后的不重测。开关与次数见 retest_rule。
    - 内存：峰值超过限制判 MLE；Windows 上不检查内存。
    - 输出比较：全文比较（过滤行末空格及文末换行）。
"""

import argparse
import contextlib
import hashlib
import itertools
import json
import math
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

# checker、interactor、校验程序与生成器总是用这组选项；解法的选项见 spec_support.resolve_compile。
DEFAULT_COMPILE = "-O2 -std=c++14 -static"
# 每个编译进程要占用数百 MB 内存，不随核数无限增加
COMPILE_JOBS = 4
# 预热只需要让程序启动一次。Windows 上首次启动可能被杀毒软件拖慢，多等一会儿。
WARM_UP_MS = 3000 if os.name == "nt" else 1000
# 交互题实际经过的时间最多是 CPU 时间上限的几倍，超过时多半是在互相等待
INTERACTIVE_WAIT = 2
# 选手程序退出后，interactor 应当在这段时间内给出结论
EARLY_EXIT_SECONDS = 5

if os.name != "nt":
    import resource

import languages
import runner
from benchmark import Machine, limit_factor, relaxation, widen
from legacy import home_dir, setting
from solutions import main_std
from spec_support import (DEFAULT_MEMORY, case_points, factors_text, find_checker_source, grader_path, limit_errors, parse_memory_mb,
                          parse_time_ms, resolve_compile, resolve_io, resolve_judge, resolve_mode, resolve_time_factors,
                          scaled_time, subtask_type, time_factor)


def load_spec(pdir):
    path = os.path.join(pdir, "spec.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return {}


def normalize_output(s, compare="both"):
    """OI 全文比较：默认过滤行末空格及文末换行，compare 取值见 spec_support.py。"""
    lines = s.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    if compare in ("both", "trailing_spaces"):
        lines = [line.rstrip() for line in lines]
    while compare in ("both", "trailing_newlines") and lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def same_output(actual_path, expected_path, compare="both"):
    """两个输出文件按 compare 的方式比较是否相同。"""
    with open(actual_path, "rb") as actual_file, open(expected_path, "rb") as expected_file:
        outputs = [actual_file.read(), expected_file.read()]
    # 完全相同时不必逐行整理，大输出能省去大部分比较时间。
    if outputs[0] == outputs[1]:
        return True
    same = runner.same_output(actual_path, expected_path, compare)
    if same is None:
        same = len({normalize_output(text.decode("utf-8", "replace"), compare) for text in outputs}) == 1
    return same


def get_score_map(pdir, cases_count):
    spec = load_spec(pdir)
    cases = spec.get("cases")
    scores = {}
    if cases:
        for i, c in enumerate(cases, 1):
            base = c.get("input", "")
            if c.get("score") is not None:
                scores[base] = int(c["score"])
    if not scores and cases_count:
        base = 100 // cases_count
        rem = 100 % cases_count
        for i in range(1, cases_count + 1):
            scores["%d.in" % i] = base + (1 if i <= rem else 0)
    return scores


def compile_source(source, out_exe, compile_flags, include_dirs=None, extra_sources=()):
    cmd = ["g++"] + compile_flags.split()
    for d in include_dirs or []:
        cmd.append("-I" + d)
    cmd += [source, *extra_sources, "-o", out_exe]
    print("[compile] %s" % " ".join(cmd))
    return subprocess.run(cmd, capture_output=True, text=True, errors="replace")


def build_program(source, folder, name, compile_flags=DEFAULT_COMPILE, memory_mb=None, grader=None):
    """编译一份解法，返回 (运行命令, 错误信息)，两者恰有一个为 None。grader 是函数交互题与它一起编译的源码。

    运行命令是参数列表，见 languages.Command。
    """
    if languages.language_of(source) is not languages.CPP:
        if grader:
            return None, "函数交互题只支持 C++ 解法: %s" % os.path.basename(source)
        try:
            flags = compile_flags.split()
            optimize = next((flag for flag in reversed(flags) if flag.startswith("-O")), "-O0")
            return languages.build(source, folder, name, memory_mb, "-static" in flags, optimize)
        except languages.MissingTool as error:
            return None, str(error)
    exe = os.path.join(folder, name + (".exe" if os.name == "nt" else ""))
    done = compile_source(source, exe, compile_flags, [os.path.dirname(grader)] if grader else None,
                          [grader] if grader else ())
    if done.returncode != 0:
        return None, "%s\n%s" % (done.stdout, done.stderr)
    return languages.Command([exe]), None


# 缓存的 checker / interactor 个数，超出时删除最久未用的
CACHE_ENTRIES = 20
# 批量检查时题目多，用这个变量临时放大，免得各题的程序互相挤掉。之后的单题检查会恢复成上面的个数。
CACHE_VARIABLE = "AHO_CACHE_ENTRIES"


def helper_cache_dir():
    """checker / interactor 的编译缓存。"""
    return os.path.join(home_dir(), "cache", "helpers")


def helper_cache_path(source, compile_flags, include_dirs):
    """缓存键取自预处理结果，因此源码、任何头文件、编译选项或编译器变化都会重新编译。"""
    flags = compile_flags.split()
    pre = subprocess.run(["g++"] + flags + ["-I" + d for d in include_dirs] + ["-E", "-P", source],
                         capture_output=True)
    version = subprocess.run(["g++", "-v"], capture_output=True)
    if pre.returncode != 0 or version.returncode != 0:
        return None
    digest = hashlib.sha256()
    for part in (" ".join(flags).encode("utf-8"), version.stderr, pre.stdout):
        digest.update(b"%d:" % len(part) + part)
    return os.path.join(helper_cache_dir(), digest.hexdigest() + (".exe" if os.name == "nt" else ""))


def store_helper(exe, cached):
    """写入缓存并清理旧条目；目录不可写时放弃缓存，不影响评测。"""
    staging = "%s.%d.tmp" % (cached, os.getpid())
    try:
        folder = os.path.dirname(cached)
        os.makedirs(folder, exist_ok=True)
        shutil.copy2(exe, staging)
        os.replace(staging, cached)
        entries = sorted((e for e in os.scandir(folder) if e.is_file()),
                         key=lambda e: e.stat().st_mtime, reverse=True)
        for entry in entries[int(setting(CACHE_VARIABLE) or CACHE_ENTRIES):]:
            os.remove(entry.path)
    except OSError:
        try:
            os.remove(staging)
        except OSError:
            pass


class HelperBuild(threading.Thread):
    """在后台编译 checker 或 interactor（testlib 编译需要数秒），与选手程序的编译同时进行。"""

    def __init__(self, label, source, exe, compile_flags, include_dir):
        super().__init__(daemon=True)
        self.label, self.source, self.exe = label, source, exe
        self.compile_flags, self.include_dirs = compile_flags, [include_dir]
        self.error = None
        self.start()

    def run(self):
        try:
            cached = helper_cache_path(self.source, self.compile_flags, self.include_dirs)
            if cached:
                try:
                    shutil.copy2(cached, self.exe)
                    os.utime(cached)
                    return
                except OSError:
                    pass
            result = compile_source(self.source, self.exe, self.compile_flags, self.include_dirs)
            if result.returncode != 0:
                self.error = "%s\n%s" % (result.stdout, result.stderr)
            elif cached:
                store_helper(self.exe, cached)
        except Exception as error:
            self.error = str(error)

    def finish(self):
        """等待编译结束并返回可执行文件。"""
        self.join()
        if self.error is not None:
            print(self.error)
            sys.exit("%s 编译失败" % self.label)
        return self.exe


RUNNER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "run_limited.py")


# 超时后运行到时限的多少倍强制结束由 benchmark.limit_factor 决定，另外留 50ms 给启动与调度。
STOP_SLACK = 0.05


def stop_at(measure=False):
    """运行到什么时候强制结束，(时限的倍数, 另加的秒数)。measure 表示多等一会儿，测出实际用时。"""
    return (max(1.5, limit_factor()), 0.5) if measure else (limit_factor(), STOP_SLACK)


class Limits:
    """运行选手程序的时间与内存限制。"""

    def __init__(self, time_ms, memory_mb, folder, wait=None):
        self.time_ms, self.memory_mb, self.folder = time_ms, memory_mb, folder
        factor, extra = wait or stop_at()
        self.timeout = max(0.05, time_ms / 1000.0 * factor + extra)
        self.measured = os.name != "nt"
        # 交互题按 CPU 时间判断，等待对方回复的时间不算，所以实际经过的时间要放宽。
        self.interactive_timeout = self.timeout * INTERACTIVE_WAIT if self.measured else self.timeout

    def command(self, program, timeout=None):
        """program 是运行命令的参数列表；timeout 是实际经过的秒数上限，缺省为 self.timeout。"""
        if not self.measured:
            return list(program)
        native = runner.available()
        launcher = [native, "run"] if native else [sys.executable, "-S", "-E", RUNNER]
        return [*launcher, self.report, str(timeout or self.timeout), str(self.space(program)), *program]

    def space(self, program):
        """地址空间上限的字节数，远高于内存限制，只防止失控的程序耗尽整机内存；0 为不限制，见 languages.Command。"""
        if not getattr(program, "cap_address_space", True):
            return 0
        return max(self.memory_mb * 4, self.memory_mb + 1024) * 1024 * 1024

    @property
    def report(self):
        return os.path.join(self.folder, "run.json")

    def result(self, returncode, elapsed_ms):
        """返回 (退出码, 毫秒, 峰值 MB 或 None, 是否超时)。"""
        return self.full_result(returncode, elapsed_ms)[:4]

    def full_result(self, returncode, elapsed_ms):
        """与 result 相同，最后多一项 CPU 毫秒数，测不到时与经过的时间相同。"""
        if not self.measured:
            return returncode, elapsed_ms, None, False, elapsed_ms
        with open(self.report, encoding="utf-8") as f:
            report = json.load(f)
        os.remove(self.report)
        return report["returncode"], report["elapsed_ms"], report["peak_mb"], report["timeout"], report["cpu_ms"]

    def exceeded(self, peak_mb):
        return peak_mb is not None and peak_mb > self.memory_mb


def run_command(command, timeout, **options):
    """运行一条命令并返回退出码；超时时终止它并抛出 TimeoutExpired。

    subprocess.run 带时限等待时靠轮询，间隔逐渐拉长到 50ms，短程序会白白多等几十毫秒，
    所以这里改为一直等到程序结束，由计时器负责终止。Windows 上没有这个问题。
    """
    if os.name == "nt":
        return subprocess.run(command, timeout=timeout, **options).returncode
    expired = threading.Event()
    with subprocess.Popen(command, **options) as process:
        def expire():
            expired.set()
            process.terminate()        # run_limited.py 收到后会一并终止被测程序
            try:
                process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                process.kill()

        timer = threading.Timer(timeout, expire)
        timer.daemon = True
        timer.start()
        try:
            code = process.wait()
        except BaseException:
            process.terminate()
            raise
        finally:
            timer.cancel()
    if expired.is_set():
        raise subprocess.TimeoutExpired(command, timeout)
    return code


def run_program(program, limits, stdin_path, stdout_path, stderr_path, workdir=None):
    """运行一次选手程序，输出写入文件；超时时抛出 TimeoutExpired。"""
    outcome = runner.run(program, limits.timeout, limits.space(program), workdir, stdin_path, stdout_path, stderr_path)
    code, elapsed_ms, peak_mb, expired = outcome or run_with_python(program, limits, stdin_path, stdout_path, stderr_path, workdir)
    if expired and not limits.exceeded(peak_mb):
        raise subprocess.TimeoutExpired(program, limits.timeout)
    return code, elapsed_ms, peak_mb


def run_with_python(program, limits, stdin_path, stdout_path, stderr_path, workdir):
    """没有加速内核时的 run_program，返回 Limits.result 的结果。"""
    with open(stdin_path, "rb") as fin, open(stdout_path, "wb") as fout, open(stderr_path, "wb") as ferr:
        st = time.perf_counter()
        # 时限由 run_limited.py 执行，这里多留的时间只用于它异常的情况。
        returncode = run_command(limits.command(program), limits.timeout + (10 if limits.measured else 0),
                                 stdin=fin, stdout=fout, stderr=ferr, cwd=workdir)
        elapsed_ms = (time.perf_counter() - st) * 1000
    return limits.result(returncode, elapsed_ms)


def read_tail(path, limit=200):
    with open(path, "rb") as f:
        f.seek(0, os.SEEK_END)
        f.seek(max(0, f.tell() - limit * 4))
        return f.read().decode("utf-8", "replace")[-limit:]


def run_checker(checker_exe, in_path, actual_path, exp_path, timeout):
    st = time.perf_counter()
    try:
        # checker 常引用选手输出的内容，其中可能有任意字节
        cp = subprocess.run([checker_exe, in_path, actual_path, exp_path],
                            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)
        elapsed_ms = (time.perf_counter() - st) * 1000
    except subprocess.TimeoutExpired:
        return None, timeout * 1000
    return cp, elapsed_ms


def _pump(src, dst):
    """把 src 管道的数据搬运到 dst 管道，直到 EOF。

    使用 os.read 而非 BufferedReader.read(n)：Windows 管道在未满 n 字节时
    可能阻塞到 EOF，导致交互题死锁；os.read 能立即返回已到达的字节。
    """
    try:
        fd = src.fileno()
        while True:
            data = os.read(fd, 4096)
            if not data:
                break
            dst.write(data)
            dst.flush()
    except Exception:
        pass
    finally:
        try:
            dst.close()
        except Exception:
            pass


def _connect(program_command, interactor_command, stack, sol_err, inter_err, workdir, cpu_seconds):
    """启动选手程序与 interactor，两者的标准输入输出互相连接，返回 (选手程序, interactor, 之后要等待的线程)。"""
    if os.name == "nt":
        inter = subprocess.Popen(interactor_command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=inter_err)
        stack.callback(stop, inter)
        sol = subprocess.Popen(program_command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=sol_err, cwd=workdir)
        stack.callback(stop, sol)
        pumps = [threading.Thread(target=_pump, args=pipes, daemon=True)
                 for pipes in ((sol.stdout, inter.stdin), (inter.stdout, sol.stdin))]
        for pump in pumps:
            pump.start()
        return sol, inter, pumps
    # 与 OJ 一样直接用管道相连。由本进程中转时，每一轮都要等它被调度，轮数多的题会慢好几倍。
    (from_sol, sol_out), (from_inter, inter_out) = os.pipe(), os.pipe()
    # 读端在本进程中保留到结束：一方先退出时，另一方写最后几个字不会因 SIGPIPE 而异常。
    for end in (from_sol, from_inter):
        stack.callback(os.close, end)
    try:
        inter = subprocess.Popen(interactor_command, stdin=from_sol, stdout=inter_out, stderr=inter_err)
        stack.callback(stop, inter)
        # 经过的时间放得很宽，只是太慢的程序由 CPU 时间的上限终止，不必等那么久。
        sol = subprocess.Popen(program_command, stdin=from_inter, stdout=sol_out, stderr=sol_err, cwd=workdir,
                               preexec_fn=lambda: resource.setrlimit(resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds + 1)))
        stack.callback(stop, sol)
    finally:
        # 写端只留给两个程序，否则对方结束后读不到文件尾。
        os.close(sol_out)
        os.close(inter_out)
    return sol, inter, []


def run_interactive(program, interactor_exe, in_path, exp_path, output_path, workdir, limits):
    """运行交互题：solution <-> interactor 双向管道，返回 (verdict, detail, 毫秒或 None)。

    testlib interactor 参数约定：<input-file> <output-file> <answer-file>，
    output-file 为 interactor 写参与者输出的文件；退出码 0 = AC。
    用时是选手程序的 CPU 时间，与 Hydro、HOJ 等相同：等待 interactor 回复的时间不算。Windows 上测不到，用经过的时间。
    错误输出写入文件，不会因管道写满而卡住。
    """
    sol_log, inter_log = (os.path.join(workdir, name) for name in ("solution.err", "interactor.err"))
    with open(sol_log, "wb") as sol_err, open(inter_log, "wb") as inter_err, contextlib.ExitStack() as stack:
        st = time.perf_counter()
        sol, inter, pumps = _connect(limits.command(program, limits.interactive_timeout),
                                     [interactor_exe, in_path, output_path, exp_path], stack, sol_err, inter_err, workdir, math.ceil(limits.timeout))
        deadline = st + limits.interactive_timeout + (10 if limits.measured else 0)
        while sol.poll() is None and time.perf_counter() < deadline:
            if inter.poll():
                # interactor 已经判错。选手程序可能还在等它的回复，不必等到超时。
                try:
                    sol.wait(timeout=0.5)
                except subprocess.TimeoutExpired:
                    return "WA", " ".join(read_tail(inter_log).split()), None
            time.sleep(0.002)
        if sol.returncode is None:
            return "TLE", ">= %.0fms" % (limits.interactive_timeout * 1000), None
        code, wall_ms, peak_mb, expired, cpu_ms = limits.full_result(sol.returncode, (time.perf_counter() - st) * 1000)
        # Java 等有多个线程，CPU 时间可能比经过的时间还长。
        elapsed_ms = min(wall_ms, cpu_ms)
        expired = expired or os.name != "nt" and code in (-signal.SIGXCPU, 128 + signal.SIGXCPU) and elapsed_ms > limits.time_ms
        try:
            # 选手程序结束后，interactor 读到文件尾就会给出结论。
            inter.wait(timeout=limits.timeout)
        except subprocess.TimeoutExpired:
            stop(inter)
            return "RE", "interactor 没有结束", None
        for pump in pumps:
            pump.join(timeout=1)

    message = " ".join((read_tail(inter_log) + " " + read_tail(sol_log)).split())[:200]
    detail = "%.1fms%s" % (elapsed_ms, (" " + message) if message else "")
    if limits.exceeded(peak_mb):
        return "MLE", memory_detail(peak_mb, limits), elapsed_ms
    if expired:
        if elapsed_ms > limits.time_ms:
            return "TLE", "%.1fms > %dms" % (elapsed_ms, limits.time_ms), elapsed_ms
        return "TLE", "经过 %.0fms 仍没有结束，只用了 %.0fms 的 CPU 时间，可能在等待对方，例如输出后没有刷新" % (wall_ms, elapsed_ms), None
    # interactor 判错后会先退出，选手程序随后因管道关闭而异常，此时以 interactor 的结论为准。
    if code != 0 and inter.returncode == 0:
        return "RE", "solution exit=%d%s" % (code, (" " + message) if message else ""), elapsed_ms
    if inter.returncode == 0 and elapsed_ms > limits.time_ms:
        return "TLE", "%.1fms > %dms" % (elapsed_ms, limits.time_ms), elapsed_ms
    return ("AC" if inter.returncode == 0 else "WA"), detail, elapsed_ms


def early_exit_problem(interactor_exe, in_path, exp_path, workdir):
    """选手程序一启动就退出时 interactor 的反应；正常判错时返回 None，否则返回问题说明。

    不必真的启动一个程序：它退出以后，interactor 读到文件尾，写出的内容没有人接收。
    直接给出这样的管道，结果不受两个进程谁先运行的影响。
    """
    reader, writer = os.pipe()
    os.close(reader)
    log = os.path.join(workdir, "early.err")
    try:
        with open(log, "wb") as err:
            process = subprocess.Popen([interactor_exe, in_path, os.path.join(workdir, "early.out"), exp_path],
                                       stdin=subprocess.DEVNULL, stdout=writer, stderr=err)
    finally:
        os.close(writer)
    try:
        code = process.wait(timeout=EARLY_EXIT_SECONDS)
    except subprocess.TimeoutExpired:
        stop(process)
        return "%d 秒后仍没有结束" % EARLY_EXIT_SECONDS
    if code == 0:
        return "判为通过"
    if code == 3:
        return "报告题目有错（_fail）：%s" % " ".join(read_tail(log).split())
    if code < 0 or code >= 128:
        broken = os.name != "nt" and code == -signal.SIGPIPE
        return "因为向已关闭的管道写入而崩溃（SIGPIPE）" if broken else "崩溃，退出码 %d" % code
    return None


def stop(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def memory_detail(peak_mb, limits):
    return "%.1fMB > %dMB" % (peak_mb, limits.memory_mb)


def subtask_result(spec, subtask, verdicts):
    """返回 (得分, 是否全部通过)。"""
    cases = subtask.get("cases") or []
    points = case_points(spec, subtask)
    accepted = [verdicts.get(case["input"]) == "AC" for case in cases]
    passed = bool(cases) and all(accepted)
    kind = subtask_type(spec, subtask)
    if kind == "sum":
        return sum(point for point, ok in zip(points, accepted) if ok), passed
    if kind == "max":
        return max([point for point, ok in zip(points, accepted) if ok], default=0), passed
    return (int(subtask.get("score") or 0) if passed else 0), passed


class CaseResult:
    """一个测试点的结果。elapsed_ms 为 None 表示没有测到用时，例如超时后被终止；at_least_ms 是已知至少用了多久。

    stuck 表示交互题没有用完 CPU 时间却一直不结束，多半在互相等待。retests 是超时后重测了几次。
    """

    def __init__(self, name, verdict, detail, elapsed_ms=None):
        self.name, self.verdict, self.detail, self.elapsed_ms = name, verdict, detail, elapsed_ms
        self.at_least_ms = elapsed_ms or 0
        self.retests, self.stuck = 0, False

    @property
    def squeezed(self):
        """重测后才没有超时。"""
        return self.retests > 0 and self.verdict == "AC"


# 超时后自动重测：开关、最多几次。
RETEST = {"enabled": True, "times": 10}
RETEST_TIMES = (1, 100)
# 用时不到时限的这么多倍，就只是慢一点，换一台机器可能会通过，值得提醒。
FAR = 1.3


def retest_rule():
    """这台电脑的重测设置，由面板的开关或 algohone config 写入 <数据目录>/retest.json；没有写或写错的用缺省值。"""
    try:
        with open(os.path.join(home_dir(), "retest.json"), encoding="utf-8") as f:
            saved = json.load(f)
    except (OSError, ValueError):
        saved = None
    rule = dict(RETEST)
    if isinstance(saved, dict):
        rule["enabled"] = saved.get("enabled") is not False
        if type(saved.get("times")) is int and RETEST_TIMES[0] <= saved["times"] <= RETEST_TIMES[1]:
            rule["times"] = saved["times"]
    return rule


def note_slow_python(sources):
    if any(languages.language_of(source) is languages.PYTHON for source in sources) and languages.solution_python()[1]:
        print("[note] 没有找到 pypy3，Python 解法用普通 Python 运行，用时通常比 ICPC 赛场慢很多")


class Evaluator:
    """一道题的评测环境：读取配置、编译 checker 与 interactor，然后可以评测任意多份程序。

    folder 是调用者提供的临时目录；timing 为真时可以用 measure() 测量本机速度。题目本身有问题时直接退出并说明原因。
    """

    def __init__(self, pdir, folder, time_ms=None, memory_mb=None, compile_flags=None,
                 file_io=None, testlib_dir=None, timing=False):
        """time_ms 与 compile_flags 不写时取自 spec.json；写了 time_ms 时各语言都用它，不再放宽。"""
        self.pdir, self.folder = os.path.normpath(pdir), folder
        self.spec = spec = load_spec(self.pdir)
        errors = limit_errors(spec)
        if errors:
            sys.exit("spec.json: %s" % "；".join(errors))
        self.time_ms = time_ms or parse_time_ms(spec.get("time", "1000ms"))
        self.factors = {} if time_ms else resolve_time_factors(spec)
        self.retest_rule = retest_rule()
        options = resolve_compile(spec)
        self.compile_flags = compile_flags or options.flags
        self.helper_flags = compile_flags or DEFAULT_COMPILE
        self.memory_mb = memory_mb or parse_memory_mb(spec.get("memory", DEFAULT_MEMORY))
        self.data_dir = os.path.join(self.pdir, "data")
        self.pairs = self._find_pairs()
        io_mode, io_in, io_out = resolve_io(spec)
        self.judge = resolve_judge(spec)
        self.mode = resolve_mode(spec)
        self.subtasks = spec.get("subtasks")
        self.file_io = file_io or (None if io_mode == "standard" else (io_in, io_out))
        self.grader = grader_path(self.pdir, self.judge)
        if self.judge["type"] == "grader" and not self.grader:
            sys.exit("函数交互题未找到 grader 源码（期望在 data/ 或 checker/）")
        self.auto_io = bool(self.grader) and not self.file_io
        if self.auto_io:  # grader 可能自己 freopen，也可能读标准输入
            name = os.path.basename(os.path.abspath(self.pdir))
            self.file_io = (name + ".in", name + ".out")
        self._scores = get_score_map(self.pdir, len(self.pairs))
        self._programs = itertools.count(1)
        print("[mode] judge.mode=%s io=%s%s" % (
            self.mode, io_mode, " spj=%s" % self.judge["checker"] if self.judge["spj"] and self.judge["checker"] else ""))
        print("[options] C++ 编译选项 %s；C++ 时限 %dms，%s" % (
            self.compile_flags, self.time_ms, "--time 指定，各语言相同" if time_ms else "其他语言的时限：" + factors_text(self.factors)))
        if options.others and not compile_flags:
            print("[note] 本地评测只使用标准与优化级别，忽略了 compile.cpp 中的 %s" % " ".join(options.others))
        self._helpers = self._start_helpers(testlib_dir)
        self.machine = Machine(folder, self.helper_flags) if timing else None

    def factor_of(self, source):
        """这份源码的时限是 time 的几倍。"""
        return time_factor(self.factors, languages.language_of(source) or languages.CPP)

    def time_of(self, source):
        """这份源码的时限，毫秒。"""
        return scaled_time(self.time_ms, self.factor_of(source))

    def limits_of(self, program, relax=1, wait=None):
        """program 是编译得到的 languages.Command；relax 是时限再放宽几倍。"""
        time_ms = scaled_time(self.time_ms, time_factor(self.factors, program.language))
        return Limits(round(time_ms * relax), self.memory_mb, self.folder, wait)

    def _find_pairs(self):
        if not os.path.isdir(self.data_dir):
            sys.exit("缺少 data/ 目录: %s" % self.data_dir)
        pairs = []
        for f in sorted(os.listdir(self.data_dir)):
            if f.endswith(".in"):
                base = f[:-3]
                out = base + ".out"
                if not os.path.exists(os.path.join(self.data_dir, out)):
                    out = base + ".ans"
                if os.path.exists(os.path.join(self.data_dir, out)):
                    pairs.append((f, out))
        if not pairs:
            sys.exit("data/ 下没有 .in/.out 配对")
        return pairs

    def _start_helpers(self, testlib_dir):
        testlib_dir = testlib_dir or os.path.join(os.path.dirname(os.path.abspath(__file__)), "testlib")
        testlib_h = os.path.join(testlib_dir, "testlib.h")

        def ensure_testlib(src):
            if not os.path.exists(testlib_h):
                with open(src, encoding="utf-8", errors="ignore") as f:
                    text = f.read()
                if re.search(r'#\s*include\s*[<"]testlib\.h[>"]', text):
                    sys.exit(
                        "checker/interactor 使用 testlib.h，但未找到 %s；"
                        "请按 generator/testlib/README.md 放置官方 testlib.h（MIT）" % testlib_h)

        helpers = {}
        if self.judge["spj"]:
            for label, missing in (("interactor", "交互题未找到 interactor 源码"), ("checker", "spj 未找到 checker 源码")):
                name = self.judge.get(label)
                if not name:
                    continue
                helper_src = find_checker_source(self.pdir, name)
                if not helper_src:
                    sys.exit("%s: %s（期望在 data/ 或 checker/）" % (missing, name))
                ensure_testlib(helper_src)
                helper_exe = os.path.join(self.folder, label + (".exe" if os.name == "nt" else ""))
                helpers[label] = HelperBuild(label, helper_src, helper_exe, self.helper_flags, testlib_dir)
        return helpers

    def compile(self, source):
        """编译一份程序，返回 (运行命令, 错误信息)，两者恰有一个为 None。"""
        return build_program(source, self.folder, "program%d" % next(self._programs), self.compile_flags,
                             self.memory_mb, self.grader)

    def compile_all(self, sources, jobs=None):
        """同时编译多份程序，按顺序返回各自的 compile 结果。"""
        note_slow_python(sources)
        with ThreadPoolExecutor(min(COMPILE_JOBS, jobs or os.cpu_count() or 1)) as pool:
            return list(pool.map(self.compile, sources))

    def _helper(self, label):
        return self._helpers[label].finish() if label in self._helpers else None

    def measure(self):
        """测一次本机速度，返回 benchmark.Sample 或 None。先等后台编译结束，否则测到的是编译占用的时间。"""
        for label in self._helpers:
            self._helper(label)
        return self.machine.measure()

    def early_exit_problems(self):
        """交互题：选手程序立即退出时出问题的测试点，返回 [(测试点, 说明)]，找到三个就停止。"""
        interactor_exe, found = self._helper("interactor"), []
        for in_name, out_name in self.pairs if interactor_exe else ():
            problem = early_exit_problem(interactor_exe, os.path.join(self.data_dir, in_name),
                                         os.path.join(self.data_dir, out_name), self.folder)
            if problem:
                found.append((in_name, problem))
                if len(found) == 3:
                    break
        return found

    def _warm_up(self, program):
        """新编译 exe 首次启动会被本机杀软/装载器拖慢（首个测试点假 TLE），先跑一小段丢弃结果。

        这段输入不合题意，程序可能死循环或不断申请内存，因此与测试点一样受时间和内存限制。
        """
        folder = tempfile.mkdtemp(prefix="warmup-", dir=self.folder)
        limits = Limits(WARM_UP_MS, self.memory_mb, folder)
        try:
            given = os.path.join(folder, self.file_io[0] if self.file_io else "warmup.in")
            with open(given, "w", encoding="utf-8") as f:
                f.write("0 0\n")
            run_program(program, limits, os.devnull if self.file_io else given, os.devnull, os.devnull, folder)
        except Exception:
            pass
        finally:
            shutil.rmtree(folder, ignore_errors=True)

    def run(self, program, names=None, relax=1, wait=None):
        """逐点评测一份程序，依次给出 CaseResult。全部编译完成后才开始运行，避免影响计时。

        names 是要评测的测试点，缺省为全部；relax 是时限再放宽几倍；wait 是运行到什么时候强制结束，缺省见 stop_at。
        """
        interactor_exe, checker_exe = self._helper("interactor"), self._helper("checker")
        self._warm_up(program)
        limits, outputs = self.limits_of(program, relax, wait), dict(self.pairs)
        for in_name in outputs if names is None else names:
            out_name = outputs[in_name]
            # 每个测试点用全新的目录，上一份程序或上一个测试点的文件不会留下来。
            workdir = tempfile.mkdtemp(prefix="case-", dir=self.folder)
            try:
                case = self._run_case(program, limits, interactor_exe, checker_exe, in_name, out_name, workdir)
                if case.verdict == "TLE" and case.elapsed_ms is None:
                    case.at_least_ms = limits.timeout * 1000
                yield case
            finally:
                shutil.rmtree(workdir, ignore_errors=True)

    def retestable(self, case, limit_ms):
        """这个测试点超时以后是否值得重测：超过了时限，但在强制结束之前跑完了。被强制结束的与 checker 超时的不算。"""
        return (self.retest_rule["enabled"] and case.verdict == "TLE" and case.elapsed_ms is not None
                and limit_ms < case.elapsed_ms <= limit_ms * limit_factor())

    def retest(self, program, first, relax=1):
        """重测超时的测试点，有一次没有超时就停止，返回那一次的结果；每次都超时时仍是超时。"""
        times, last = 0, first
        for case in self.run(program, [first.name] * self.retest_rule["times"], relax):
            times += 1
            last = case
            if case.verdict != "TLE":
                break
        note = "重测 %d 次都超时" % times if last.verdict == "TLE" else "首次超时，第 %d 次重测%s" % (times, "压线通过" if last.verdict == "AC" else "没有超时")
        last.detail, last.retests = "%s，%s" % (last.detail, note), times
        return last

    def _run_case(self, program, limits, interactor_exe, checker_exe, in_name, out_name, workdir):
        file_io = self.file_io
        in_path, exp_path = os.path.join(self.data_dir, in_name), os.path.join(self.data_dir, out_name)
        elapsed_ms = None

        def result(verdict, detail):
            return CaseResult(in_name, verdict, detail, elapsed_ms)

        try:
            if interactor_exe:
                # 交互题的输入属于 interactor，不能直接交给选手程序。
                case = CaseResult(in_name, *run_interactive(program, interactor_exe, in_path, exp_path,
                                                            os.path.join(workdir, "participant.out"), workdir, limits))
                case.stuck = case.verdict == "TLE" and case.elapsed_ms is None
                return case
            actual_path = os.path.join(workdir, file_io[1] if file_io else "actual.out")
            err_path = os.path.join(workdir, "program.err")
            if file_io:
                shutil.copyfile(in_path, os.path.join(workdir, file_io[0]))
                stdout_path = os.path.join(workdir, "program.out")
                # auto_io 为真时标准输入输出也可用：输入同时来自 stdin，没有输出文件时取 stdout。
                code, elapsed_ms, peak_mb = run_program(
                    program, limits, in_path if self.auto_io else os.devnull, stdout_path, err_path, workdir)
                if not os.path.exists(actual_path):
                    shutil.copyfile(stdout_path if self.auto_io else os.devnull, actual_path)
            else:
                code, elapsed_ms, peak_mb = run_program(program, limits, in_path, actual_path, err_path)

            if limits.exceeded(peak_mb):
                return result("MLE", memory_detail(peak_mb, limits))
            if code != 0:
                if languages.ran_out_of_memory(program, read_tail(err_path, 4000)):
                    return result("MLE", "Java 虚拟机的堆超过 %dMB" % self.memory_mb)
                return result("RE", read_tail(err_path))
            if elapsed_ms > limits.time_ms:
                return result("TLE", "%.1fms > %dms" % (elapsed_ms, limits.time_ms))
            if checker_exe:
                ck, ck_ms = run_checker(checker_exe, in_path, actual_path, exp_path, max(limits.timeout, 10))
                if ck is None:
                    return result("TLE", "checker >= %.0fms" % ck_ms)
                msg = ((ck.stdout or "") + (ck.stderr or "")).strip().replace("\n", " ")[:120]
                return result("AC" if ck.returncode == 0 else "WA", "%.1fms%s" % (elapsed_ms, (" " + msg) if msg else ""))
            same = same_output(actual_path, exp_path, self.judge.get("compare") or "both")
            return result("AC" if same else "WA", "%.1fms" % elapsed_ms)
        except subprocess.TimeoutExpired:
            return result("TLE", "超过 %dms，已终止" % limits.time_ms)
        except Exception as e:
            return result("RE", str(e)[-200:])

    def case_score(self, idx, in_name):
        """逐点计分时第 idx 个测试点（从 1 开始）的分值。"""
        score = self._scores.get(in_name)
        if score is None:
            base, rem = divmod(100, len(self.pairs))
            score = base + (1 if idx <= rem else 0)
        return score

    def total(self, verdicts):
        """按计分方式汇总，返回 (总分, 各 subtask 的 (得分, 是否全部通过, 依赖))。"""
        if self.mode == "acm":
            return (100 if all(verdict == "AC" for verdict in verdicts.values()) else 0), []
        if not self.subtasks:
            return sum(self.case_score(idx, in_name) for idx, (in_name, _) in enumerate(self.pairs, 1)
                       if verdicts.get(in_name) == "AC"), []
        passed, rows = set(), []
        for gidx, st in enumerate(self.subtasks, 1):
            deps = st.get("if") or []
            points, accepted = subtask_result(self.spec, st, verdicts)
            if not all(d in passed for d in deps):
                points, accepted = 0, False
            if accepted:
                passed.add(gidx)
            rows.append((points, accepted, deps))
        return sum(points for points, _, _ in rows), rows


def timeout_mode(evaluator, source):
    """这份源码是题目的一份解法时，返回验题时超时后的处理方式；不是时返回 strict。"""
    from check_state import timeout_choices
    from solutions import SolutionError, load_solutions
    name = os.path.relpath(source, evaluator.pdir).replace(os.sep, "/")
    try:
        solution = next((one for one in load_solutions(evaluator.pdir, evaluator.spec) if one.source == name), None)
    except SolutionError:
        solution = None
    return solution.on_timeout(timeout_choices(evaluator.pdir).get(name)) if solution else "strict"


def main():
    ap = argparse.ArgumentParser(description="本地 OI 评测器（standard/file IO，spj，三态计分）")
    ap.add_argument("problem_dir")
    ap.add_argument("--source", help="源码路径，相对题目目录，缺省为标程")
    ap.add_argument("--compile", default=None, help="编译选项，默认取 spec.json compile.cpp 的标准与优化级别")
    ap.add_argument("--time", type=int, default=None, help="单点时限 ms，写了就不再按语言放宽，默认取 spec.json time 与 timeFactors")
    ap.add_argument("--memory", type=int, default=None, help="内存限制 MB，默认取 spec.json memory")
    ap.add_argument("--file-io", nargs=2, metavar=("READ", "WRITE"), default=None)
    ap.add_argument("--testlib-dir", default=None,
                    help="testlib.h 所在目录（默认 generator/testlib）")
    args = ap.parse_args()

    source = os.path.join(os.path.normpath(args.problem_dir), args.source or main_std(args.problem_dir) or "std/std.cpp")
    if not os.path.exists(source):
        sys.exit("源代码不存在: %s" % source)
    with tempfile.TemporaryDirectory(prefix="aho-judge-", ignore_cleanup_errors=True) as tmp:
        evaluator = Evaluator(args.problem_dir, tmp, args.time, args.memory, args.compile, args.file_io, args.testlib_dir, timing=True)
        [(program, error)] = evaluator.compile_all([source])
        if program is None:
            print(error)
            sys.exit("编译失败")
        print("[ok] 编译成功")
        if evaluator.factor_of(source) != 1:
            print("[options] %s 的时限是 %dms，C++ 的 %g 倍" % (program.language.name, evaluator.time_of(source), evaluator.factor_of(source)))
        relax, reason = relaxation([evaluator.measure()])
        if timeout_mode(evaluator, source) == "wide":
            relax = widen(relax)
            reason = "是原来的 %.3g 倍，按你选择的处理方式放宽" % relax
        limit_ms = evaluator.limits_of(program, relax).time_ms
        print("[speed] 超过 %dms 算超时，到 %.0fms 强制结束，%s" % (limit_ms, limit_ms * limit_factor(), reason))
        verdicts, times, squeezed, too_slow = {}, [], [], False
        for idx, case in enumerate(evaluator.run(program, relax=relax), 1):
            if not too_slow and evaluator.retestable(case, limit_ms):
                case = evaluator.retest(program, case, relax)
                too_slow = case.verdict == "TLE"
            if case.squeezed:
                squeezed.append(case.name)
            verdicts[case.name] = case.verdict
            times.append(case.elapsed_ms)
            points = "" if evaluator.subtasks or evaluator.mode == "acm" else " +%d" % (
                evaluator.case_score(idx, case.name) if case.verdict == "AC" else 0)
            print("  [%d] %s: %s%s (%s)" % (idx, case.name, case.verdict, points, case.detail))
        evaluator.measure()
        machine = evaluator.machine.report()
        if machine:
            if None not in times and machine["factor"]:
                print("[speed] 最慢 %.0fms，换算后约 %.0fms" % (max(times), max(times) * machine["factor"]))
            print("%s %s" % ("[warn]" if machine["busy"] or machine["slowdown"] > 1 else "[speed]", machine["message"]))
        if squeezed:
            print("[warn] %d 个测试点重测后才压线通过：%s。时限偏紧，在 OJ 上可能超时" % (len(squeezed), "、".join(squeezed)))
        got, rows = evaluator.total(verdicts)
        for gidx, (points, accepted, deps) in enumerate(rows, 1):
            print("  [subtask %d] %s +%d (case 依赖: %s)" % (
                gidx, "AC" if accepted else "部分通过" if points else "WA", points, deps or "-"))

    print("[result] %d/100" % got)
    if got == 100:
        print("[ok] 全部 AC")
    else:
        print("[warn] 存在非 AC 测试点")


if __name__ == "__main__":
    main()
