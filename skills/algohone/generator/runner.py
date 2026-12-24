# -*- coding: utf-8 -*-
"""
runner.py —— 启动程序的加速内核，供本地评测与对拍调用。

native_core.cpp 随技能附带，首次使用时用 g++ 编译，保存在 ~/.algohone/cache/native/。它常驻后台，
依次启动被测程序，每次比 run_limited.py 少用约 20 毫秒。Windows、编译失败或设置了 OIWB_NATIVE=0 时，
available() 返回 None，调用者改用原来的 Python 实现，两者的判定结果相同。
"""

import atexit
import hashlib
import os
import platform
import subprocess
import sys
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "native_core.cpp")
VERSION = "algohone-core 1"
# 静态链接的程序启动更快；macOS 不支持，此时去掉。
FLAGS = (["-O2", "-std=c++14", "-static"], ["-O2", "-std=c++14"])
# 输出超过这个大小时才交给内核比较，更小的直接在 Python 中完成。
COMPARE_BYTES = 256 * 1024

_lock = threading.Lock()
_found = []


class RunnerError(Exception):
    """内核意外退出。被测程序没有得到结论，应当用原来的方式重新运行。"""


def _works(exe):
    try:
        done = subprocess.run([exe, "check"], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=10)
        return done.returncode == 0 and done.stdout.strip() == VERSION
    except (OSError, ValueError, subprocess.SubprocessError):
        return False


def _prepare():
    if os.name == "nt" or os.environ.get("OIWB_NATIVE") == "0":
        return None
    from local_judge import home_dir
    try:
        with open(SOURCE, "rb") as f:
            text = f.read()
        key = hashlib.sha256(text + repr((FLAGS, platform.system(), platform.machine())).encode("utf-8")).hexdigest()
        folder = os.path.join(home_dir(), "cache", "native")
        exe = os.path.join(folder, key)
        if os.path.isfile(exe) and _works(exe):
            return exe
        os.makedirs(folder, exist_ok=True)
        staging = "%s.%d.tmp" % (exe, os.getpid())
        try:
            for flags in FLAGS:
                done = subprocess.run(["g++", *flags, SOURCE, "-o", staging], stdin=subprocess.DEVNULL,
                                      capture_output=True, timeout=120)
                if done.returncode == 0 and _works(staging):
                    os.replace(staging, exe)
                    for name in os.listdir(folder):        # 以前版本的内核
                        if len(name) == len(key) and name != key:
                            os.remove(os.path.join(folder, name))
                    return exe
        finally:
            if os.path.exists(staging):
                os.remove(staging)
    except (OSError, subprocess.SubprocessError):
        pass
    return None


def available():
    """内核的路径；不能使用时返回 None。第一次调用时编译，约一秒。"""
    with _lock:
        if not _found:
            _found.append(_prepare())
        return _found[0]


class Server:
    """一个常驻进程，每次运行一个程序。同一时刻只能由一个线程使用。"""

    def __init__(self, command):
        self.process = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def run(self, command, seconds, space, folder, stdin, stdout, stderr=""):
        """返回 (退出码, 毫秒, 峰值 MB, 是否超时)。space 为 0 时不限制地址空间；stderr 为空时与 stdout 写到同一个文件。"""
        fields = [repr(float(seconds)), str(int(space)), folder or "", stdin, stdout, stderr, *command]
        try:
            self.process.stdin.write(b"%d\n" % len(fields) + b"".join(os.fsencode(field) + b"\0" for field in fields))
            self.process.stdin.flush()
            reply = self.process.stdout.readline().split()
        except (OSError, ValueError) as error:
            self.close()
            raise RunnerError(str(error))
        except BaseException:
            self.close()        # 被中断时程序可能还在运行
            raise
        if len(reply) != 5:
            self.close()
            raise RunnerError("内核意外退出")
        error, code, elapsed, peak, expired = reply
        if int(error):
            raise OSError(int(error), os.strerror(int(error)), command[0] if command else None)
        return int(code), float(elapsed), float(peak), expired == b"1"

    def close(self):
        """终止常驻进程，以及它正在运行的程序。"""
        if self.process.poll() is None:
            self.process.terminate()
        for pipe in (self.process.stdin, self.process.stdout):
            try:
                pipe.close()
            except OSError:
                pass
        self.process.wait()


class Pool:
    """按需启动、重复使用的常驻进程。多个线程同时运行时各用一个。"""

    def __init__(self, command):
        self.command, self.idle, self.lock = command, [], threading.Lock()
        atexit.register(self.close)

    def run(self, *request):
        """参数与返回值见 Server.run；常驻进程意外退出时返回 None。"""
        with self.lock:
            server = self.idle.pop() if self.idle else None
        try:
            server = server or Server(self.command)
            return server.run(*request)
        except RunnerError:
            return None
        finally:
            if server and server.process.returncode is None:
                with self.lock:
                    self.idle.append(server)

    def close(self):
        with self.lock:
            idle, self.idle = self.idle, []
        for server in idle:
            server.close()


_native = []


def run(command, seconds, space, folder, stdin, stdout, stderr=""):
    """用内核运行一次，参数与返回值见 Server.run；不能使用内核时返回 None。"""
    exe = available()
    if exe is None:
        return None
    with _lock:
        if not _native:
            _native.append(Pool([exe, "serve"]))
    return _native[0].run(command, seconds, space, folder, stdin, stdout, stderr)


class PythonHosts:
    """反复运行同一个 Python 程序，见 python_host.py。不再使用时调用 close()。"""

    def __init__(self, program):
        usable = os.name != "nt" and os.environ.get("OIWB_NATIVE") != "0"
        self.pool = Pool([sys.executable, os.path.join(HERE, "python_host.py"), program]) if usable else None

    def run(self, args, *request):
        """参数比 Server.run 少了命令，只需要给程序的参数；不能使用时返回 None。"""
        seconds, space, folder, stdin, stdout, stderr = request
        return self.pool.run(args, seconds, space, folder, stdin, stdout, stderr) if self.pool else None

    def close(self):
        if self.pool:
            self.pool.close()


def same_output(first, second, compare):
    """用内核比较两个较大的文件；没有内核，或者需要由 Python 判断时返回 None。"""
    if max(os.path.getsize(first), os.path.getsize(second)) < COMPARE_BYTES or available() is None:
        return None
    done = subprocess.run([available(), "compare", compare, first, second], stdin=subprocess.DEVNULL, capture_output=True)
    return {0: True, 1: False}.get(done.returncode)
