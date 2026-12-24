#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
local_judge.py —— 本地评测脚本（OI 风格，支持 standard/file IO、spj、三种计分模式）。

编译命令固定遵循全国统一评测规范：
    g++ -O2 -std=c++14 -static -o <exe> <source>

用法:
    python local_judge.py <题目目录> \
        --source std/std.cpp \
        --time 1000 --memory 512 \
        [--compile "-O2 -std=c++14 -static"] \
        [--file-io READ WRITE]

IO 与评测模式从 spec.json 读取（约定见 spec_support.py / templates/problem.yaml）：
    "io":    { "type": "standard"|"file", "input": "xxx.in", "output": "xxx.out" }
    "judge": { "spj": bool, "checker": "spj.cpp", "interactor": "interactor.cpp",
               "mode": "traditional"|"subtask"|"acm" }
旧字段兼容：spec.fileIO 等效 io.type=file；judge.type=special 等效 spj。

说明:
    - standard：stdin/stdout 管道；file：临时工作区，std 读/写 io 文件名，比对写出的文件。
    - spj：按 testlib 命令行约定调用 checker <input> <output> <answer>，
      退出码 0 = AC，否则 WA（checker 源码放 data/ 或 checker/ 下）。
    - 计分：traditional 逐点；acm 全部通过才得分；subtask 按 type 取最低（min，默认）、求和（sum）
      或最高（max），依赖的 subtask 全部通过才计分。
    - 内存：峰值超过限制判 MLE；Windows 上不检查内存。
    - 输出比较：全文比较（过滤行末空格及文末换行）。
"""

import argparse
import contextlib
import hashlib
import itertools
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

DEFAULT_COMPILE = "-O2 -std=c++14 -static"
# 每个编译进程要占用数百 MB 内存，不随核数无限增加
COMPILE_JOBS = 4
# 预热只需要让程序启动一次。Windows 上首次启动可能被杀毒软件拖慢，多等一会儿。
WARM_UP_MS = 3000 if os.name == "nt" else 1000

from spec_support import (DEFAULT_MEMORY, case_points, find_checker_source, grader_path, limit_errors, parse_memory_mb,
                          parse_time_ms, resolve_io, resolve_judge, resolve_mode, subtask_type)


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


# 缓存的 checker / interactor 个数，超出时删除最久未用的
CACHE_ENTRIES = 20


def helper_cache_dir():
    """checker / interactor 的编译缓存；位置规则与系统数据目录一致。"""
    home = os.environ.get("OIWB_HOME")
    if not home:
        user = os.path.expanduser("~")
        legacy = [os.path.join(user, name) for name in (".dsh-oi-workbench", ".oi-workbench")]
        home = next((path for path in legacy if os.path.isdir(path)), os.path.join(user, ".algohone"))
    return os.path.join(home, "cache", "helpers")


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
        for entry in entries[CACHE_ENTRIES:]:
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


class Limits:
    """运行选手程序的时间与内存限制。"""

    def __init__(self, time_ms, memory_mb, folder):
        self.time_ms, self.memory_mb, self.folder = time_ms, memory_mb, folder
        # 超过时限后再等一会儿，以便给出实际用时。
        self.timeout = max(0.05, time_ms / 1000.0 * 1.5 + 0.5)
        self.measured = os.name != "nt"

    def command(self, program):
        """program 是运行命令的参数列表。"""
        if not self.measured:
            return list(program)
        space = max(self.memory_mb * 4, self.memory_mb + 1024) * 1024 * 1024
        return [sys.executable, "-S", "-E", RUNNER, self.report, str(self.timeout), str(space), *program]

    @property
    def report(self):
        return os.path.join(self.folder, "run.json")

    def result(self, returncode, elapsed_ms):
        """返回 (退出码, 毫秒, 峰值 MB 或 None, 是否超时)。"""
        if not self.measured:
            return returncode, elapsed_ms, None, False
        with open(self.report, encoding="utf-8") as f:
            report = json.load(f)
        os.remove(self.report)
        return report["returncode"], report["elapsed_ms"], report["peak_mb"], report["timeout"]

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
    with open(stdin_path, "rb") as fin, open(stdout_path, "wb") as fout, open(stderr_path, "wb") as ferr:
        st = time.perf_counter()
        # 时限由 run_limited.py 执行，这里多留的时间只用于它异常的情况。
        returncode = run_command(limits.command(program), limits.timeout + (10 if limits.measured else 0),
                                 stdin=fin, stdout=fout, stderr=ferr, cwd=workdir)
        elapsed_ms = (time.perf_counter() - st) * 1000
    code, elapsed_ms, peak_mb, expired = limits.result(returncode, elapsed_ms)
    if expired and not limits.exceeded(peak_mb):
        raise subprocess.TimeoutExpired(program, limits.timeout)
    return code, elapsed_ms, peak_mb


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


def run_interactive(program, interactor_exe, in_path, exp_path, output_path, workdir, limits):
    """运行交互题：solution <-> interactor 双向管道，返回 (verdict, detail, 毫秒或 None)。

    testlib interactor 参数约定：<input-file> <output-file> <answer-file>，
    output-file 为 interactor 写参与者输出的文件；退出码 0 = AC。
    使用两个泵线程中转 solution 与 interactor 之间的数据，避免管道 EOF 死锁；
    错误输出写入文件，不会因管道写满而卡住。
    """
    sol_log, inter_log = (os.path.join(workdir, name) for name in ("solution.err", "interactor.err"))
    with open(sol_log, "wb") as sol_err, open(inter_log, "wb") as inter_err, contextlib.ExitStack() as stack:
        st = time.perf_counter()
        inter = subprocess.Popen([interactor_exe, in_path, output_path, exp_path],
                                 stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=inter_err)
        stack.callback(stop, inter)
        sol = subprocess.Popen(limits.command(program), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=sol_err, cwd=workdir)
        stack.callback(stop, sol)
        pumps = [threading.Thread(target=_pump, args=pipes, daemon=True)
                 for pipes in ((sol.stdout, inter.stdin), (inter.stdout, sol.stdin))]
        for pump in pumps:
            pump.start()
        deadline = st + limits.timeout + (10 if limits.measured else 0)
        while sol.poll() is None and time.perf_counter() < deadline:
            if inter.poll():
                # interactor 已经判错。选手程序可能还在等它的回复，不必等到超时。
                try:
                    sol.wait(timeout=0.5)
                except subprocess.TimeoutExpired:
                    return "WA", " ".join(read_tail(inter_log).split()), None
            time.sleep(0.002)
        if sol.returncode is None:
            return "TLE", ">= %.0fms" % (limits.timeout * 1000), None
        code, elapsed_ms, peak_mb, expired = limits.result(sol.returncode, (time.perf_counter() - st) * 1000)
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
        return "TLE", ">= %.0fms" % (limits.timeout * 1000), None
    # interactor 判错后会先退出，选手程序随后因管道关闭而异常，此时以 interactor 的结论为准。
    if code != 0 and inter.returncode == 0:
        return "RE", "solution exit=%d%s" % (code, (" " + message) if message else ""), elapsed_ms
    if inter.returncode == 0 and elapsed_ms > limits.time_ms:
        return "TLE", "%.1fms > %dms" % (elapsed_ms, limits.time_ms), elapsed_ms
    return ("AC" if inter.returncode == 0 else "WA"), detail, elapsed_ms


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
    """一个测试点的结果。elapsed_ms 为 None 表示没有测到用时，例如超时后被终止。"""

    def __init__(self, name, verdict, detail, elapsed_ms=None):
        self.name, self.verdict, self.detail, self.elapsed_ms = name, verdict, detail, elapsed_ms


class Evaluator:
    """一道题的评测环境：读取配置、编译 checker 与 interactor，然后可以评测任意多份程序。

    folder 是调用者提供的临时目录。题目本身有问题时直接退出并说明原因。
    """

    def __init__(self, pdir, folder, time_ms=None, memory_mb=None, compile_flags=DEFAULT_COMPILE,
                 file_io=None, testlib_dir=None):
        self.pdir, self.folder, self.compile_flags = os.path.normpath(pdir), folder, compile_flags
        self.spec = spec = load_spec(self.pdir)
        errors = limit_errors(spec)
        if errors:
            sys.exit("spec.json: %s" % "；".join(errors))
        self.time_ms = time_ms or parse_time_ms(spec.get("time", "1000ms"))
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
        self.limits = Limits(self.time_ms, self.memory_mb, folder)
        self._scores = get_score_map(self.pdir, len(self.pairs))
        self._programs = itertools.count(1)
        print("[mode] judge.mode=%s io=%s%s" % (
            self.mode, io_mode, " spj=%s" % self.judge["checker"] if self.judge["spj"] and self.judge["checker"] else ""))
        self._helpers = self._start_helpers(testlib_dir)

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
                helpers[label] = HelperBuild(label, helper_src, helper_exe, self.compile_flags, testlib_dir)
        return helpers

    def compile(self, source):
        """编译一份程序，返回 (运行命令, 错误信息)，两者恰有一个为 None。Python 程序直接解释执行。"""
        if source.endswith(".py"):
            return [sys.executable, os.path.abspath(source)], None
        exe = os.path.join(self.folder, "program%d%s" % (next(self._programs), ".exe" if os.name == "nt" else ""))
        cp = compile_source(source, exe, self.compile_flags, [os.path.dirname(self.grader)] if self.grader else None,
                            [self.grader] if self.grader else ())
        if cp.returncode != 0:
            return None, "%s\n%s" % (cp.stdout, cp.stderr)
        return [exe], None

    def compile_all(self, sources):
        """同时编译多份程序，按顺序返回各自的 compile 结果。"""
        with ThreadPoolExecutor(min(COMPILE_JOBS, os.cpu_count() or 1)) as pool:
            return list(pool.map(self.compile, sources))

    def _helper(self, label):
        return self._helpers[label].finish() if label in self._helpers else None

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

    def run(self, program):
        """逐点评测一份程序，依次给出 CaseResult。全部编译完成后才开始运行，避免影响计时。"""
        interactor_exe, checker_exe = self._helper("interactor"), self._helper("checker")
        self._warm_up(program)
        for in_name, out_name in self.pairs:
            # 每个测试点用全新的目录，上一份程序或上一个测试点的文件不会留下来。
            workdir = tempfile.mkdtemp(prefix="case-", dir=self.folder)
            try:
                yield self._run_case(program, interactor_exe, checker_exe, in_name, out_name, workdir)
            finally:
                shutil.rmtree(workdir, ignore_errors=True)

    def _run_case(self, program, interactor_exe, checker_exe, in_name, out_name, workdir):
        limits, file_io = self.limits, self.file_io
        in_path, exp_path = os.path.join(self.data_dir, in_name), os.path.join(self.data_dir, out_name)
        elapsed_ms = None

        def result(verdict, detail):
            return CaseResult(in_name, verdict, detail, elapsed_ms)

        try:
            if interactor_exe:
                # 交互题的输入属于 interactor，不能直接交给选手程序。
                return CaseResult(in_name, *run_interactive(program, interactor_exe, in_path, exp_path,
                                                            os.path.join(workdir, "participant.out"), workdir, limits))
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
                return result("RE", read_tail(err_path))
            if elapsed_ms > self.time_ms:
                return result("TLE", "%.1fms > %dms" % (elapsed_ms, self.time_ms))
            if checker_exe:
                ck, ck_ms = run_checker(checker_exe, in_path, actual_path, exp_path, max(limits.timeout, 10))
                if ck is None:
                    return result("TLE", "checker >= %.0fms" % ck_ms)
                msg = ((ck.stdout or "") + (ck.stderr or "")).strip().replace("\n", " ")[:120]
                return result("AC" if ck.returncode == 0 else "WA", "%.1fms%s" % (elapsed_ms, (" " + msg) if msg else ""))
            with open(exp_path, "rb") as expected_file, open(actual_path, "rb") as actual_file:
                outputs = [actual_file.read(), expected_file.read()]
            compare = self.judge.get("compare") or "both"
            # 完全相同时不必逐行整理，大输出能省去大部分比较时间。
            same = outputs[0] == outputs[1] or len({normalize_output(text.decode("utf-8", "replace"), compare) for text in outputs}) == 1
            return result("AC" if same else "WA", "%.1fms" % elapsed_ms)
        except subprocess.TimeoutExpired:
            return result("TLE", ">= %.0fms" % (limits.timeout * 1000))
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


def main():
    ap = argparse.ArgumentParser(description="本地 OI 评测器（standard/file IO，spj，三态计分）")
    ap.add_argument("problem_dir")
    ap.add_argument("--source", default="std/std.cpp")
    ap.add_argument("--compile", default=DEFAULT_COMPILE)
    ap.add_argument("--time", type=int, default=None, help="单点时限 ms，默认取 spec.json time")
    ap.add_argument("--memory", type=int, default=None, help="内存限制 MB，默认取 spec.json memory")
    ap.add_argument("--file-io", nargs=2, metavar=("READ", "WRITE"), default=None)
    ap.add_argument("--testlib-dir", default=None,
                    help="testlib.h 所在目录（默认 generator/testlib）")
    args = ap.parse_args()

    source = os.path.join(os.path.normpath(args.problem_dir), args.source)
    if not os.path.exists(source):
        sys.exit("源代码不存在: %s" % source)
    with tempfile.TemporaryDirectory(prefix="oiwb-judge-", ignore_cleanup_errors=True) as tmp:
        evaluator = Evaluator(args.problem_dir, tmp, args.time, args.memory, args.compile, args.file_io, args.testlib_dir)
        program, error = evaluator.compile(source)
        if program is None:
            print(error)
            sys.exit("编译失败")
        print("[ok] 编译成功")
        verdicts = {}
        for idx, case in enumerate(evaluator.run(program), 1):
            verdicts[case.name] = case.verdict
            points = "" if evaluator.subtasks or evaluator.mode == "acm" else " +%d" % (
                evaluator.case_score(idx, case.name) if case.verdict == "AC" else 0)
            print("  [%d] %s: %s%s (%s)" % (idx, case.name, case.verdict, points, case.detail))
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
