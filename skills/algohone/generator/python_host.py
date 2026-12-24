#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
python_host.py —— 反复运行同一个 Python 程序，省去每次启动解释器的时间（runner.py 内部使用，不支持 Windows）。

用法:
    python python_host.py <程序.py>

请求与回复的格式同 native_core.cpp 的 serve()，其中的命令是传给程序的参数。
每次请求都从已经启动好的解释器复制出一个新进程，在其中从头执行程序，因此各次运行互不影响。
只用于对拍：复制出的进程带着解释器已占用的内存，不适合测量用时与内存。
"""

import ast
import atexit
import gc
import os
import signal
import sys
import time
import types

# 提前载入的标准库，都没有副作用；程序用到其他模块时在各自的进程中载入。
PRELOAD = {"array", "bisect", "collections", "copy", "decimal", "fractions", "functools", "heapq", "io", "itertools", "json",
           "math", "operator", "random", "re", "string"}


def preload(tree):
    for node in tree.body:
        names = [alias.name for alias in node.names] if isinstance(node, ast.Import) else \
            [node.module] if isinstance(node, ast.ImportFrom) and not node.level else []
        for name in PRELOAD.intersection(names):
            __import__(name)


def execute(fields):
    """返回 None 表示现在处于子进程，应当开始执行程序；否则返回回复的内容。"""
    seconds, space, folder, given, output, errors, *args = fields
    start = time.perf_counter()
    child = os.fork()
    if child == 0:
        signal.signal(signal.SIGALRM, signal.SIG_DFL)
        signal.signal(signal.SIGTERM, signal.SIG_DFL)
        create = os.O_WRONLY | os.O_CREAT | os.O_TRUNC
        os.dup2(os.open(given, os.O_RDONLY), 0)
        os.dup2(os.open(output, create, 0o666), 1)
        os.dup2(os.open(errors, create, 0o666) if errors else 1, 2)
        if folder:
            os.chdir(folder)
        if int(space):
            import resource
            try:
                resource.setrlimit(resource.RLIMIT_AS, (int(space), int(space)))
            except (ValueError, OSError):
                pass
        sys.argv[1:] = args
        return None
    expired = []

    def kill(*_):
        try:
            os.kill(child, signal.SIGKILL)
        except ProcessLookupError:
            pass

    def stop(*_):
        kill()
        os._exit(1)

    def expire(*_):
        expired.append(True)
        kill()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGALRM, expire)
    signal.setitimer(signal.ITIMER_REAL, max(float(seconds), 1e-6))
    # 先等待再回收，避免计时器恰好到期时误杀进程号相同的其他程序。
    os.waitid(os.P_PID, child, os.WEXITED | os.WNOWAIT)
    signal.setitimer(signal.ITIMER_REAL, 0)
    _, status, usage = os.wait4(child, 0)
    signal.signal(signal.SIGTERM, signal.SIG_DFL)
    code = -os.WTERMSIG(status) if os.WIFSIGNALED(status) else os.WEXITSTATUS(status)
    return "0 %d %.6f %.6f %d\n" % (code, (time.perf_counter() - start) * 1000,
                                    usage.ru_maxrss / (1048576.0 if sys.platform == "darwin" else 1024.0), bool(expired))


def threads():
    threading = sys.modules.get("threading")
    return threading.active_count() if threading else 1


def serve(path):
    """处理请求，直到没有更多请求；在子进程中返回要执行的程序。"""
    with open(path, "rb") as f:
        text = f.read()
    sys.path[0] = os.path.dirname(path)
    try:
        tree = ast.parse(text, path)
        code = compile(text, path, "exec", dont_inherit=True)
    except (SyntaxError, ValueError):
        tree = None        # 交给子进程重新编译，错误会写进它的错误输出
    if tree is not None:
        preload(tree)
    # 请求与回复改用别的描述符，程序看到的标准输入输出就只有它自己的。
    requests, replies = os.fdopen(os.dup(0), "rb"), os.dup(1)
    gc.collect()
    gc.freeze()        # 已有的对象不再参与清理，复制出的进程就不必逐个访问它们
    while True:
        line = requests.readline()
        if not line:
            sys.exit(0)
        data = bytearray()
        count = int(line)
        while data.count(b"\0") < count:
            byte = requests.read(1)
            if not byte:
                sys.exit(1)
            data += byte
        reply = execute([os.fsdecode(bytes(field)) for field in data.split(b"\0")[:count]])
        if reply is None:
            # 不能关闭 requests：它可能还读到了后面的内容，由执行程序的进程退出时一并丢弃。
            os.close(replies)
            return code if tree is not None else compile(text, path, "exec", dont_inherit=True)
        os.write(replies, reply.encode("ascii"))


if __name__ == "__main__":
    sys.argv = sys.argv[1:]
    program = serve(os.path.abspath(sys.argv[0]))
    module = types.ModuleType("__main__")
    module.__file__, module.__builtins__ = sys.argv[0], __builtins__
    sys.modules["__main__"] = module
    known, screen = set(sys.modules), sys.stdout
    exec(program, module.__dict__)
    # 解释器正常退出要清理全部对象，在复制出的进程中需要好几毫秒。程序没有载入别的模块时，
    # 只需要清理它自己的变量（没有关闭的文件会在这时写完），然后直接结束；其余情况照常退出。
    if threads() == 1 and known.issuperset(sys.modules) and sys.stdout is screen and not screen.closed:
        module.__dict__.clear()
        gc.collect()
        atexit._run_exitfuncs()
        sys.stdout.flush()
        sys.stderr.flush()
        os._exit(0)
