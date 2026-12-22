#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
run_limited.py —— 运行一个程序，限制时间并测量峰值内存（local_judge.py 内部使用，不支持 Windows）。

用法:
    python run_limited.py <结果文件> <时限秒数> <地址空间上限字节> <程序> [参数...]

标准输入输出原样交给被测程序，结果以 JSON 写入结果文件：
    {"returncode": 0, "elapsed_ms": 12.3, "peak_mb": 4.5, "timeout": false}

单独用一个小进程来启动被测程序：系统统计的峰值内存包含启动它的进程在那一刻的占用，
直接从评测脚本启动时，脚本自己读入的数据会被算进去。
"""

import json
import os
import resource
import signal
import subprocess
import sys
import threading
import time


def main():
    report, timeout, space = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    try:
        # 远高于题目内存限制，只防止失控的程序耗尽整机内存；是否超限看峰值。
        resource.setrlimit(resource.RLIMIT_AS, (space, space))
    except (ValueError, OSError):
        pass
    start = time.perf_counter()
    child = subprocess.Popen(sys.argv[4:])
    signal.signal(signal.SIGTERM, lambda *_: child.kill() or sys.exit(1))
    expired = threading.Event()

    def expire():
        expired.set()
        os.kill(child.pid, signal.SIGKILL)

    timer = threading.Timer(timeout, expire)
    timer.start()
    _, status, usage = os.wait4(child.pid, 0)
    elapsed = (time.perf_counter() - start) * 1000
    timer.cancel()
    code = -os.WTERMSIG(status) if os.WIFSIGNALED(status) else os.WEXITSTATUS(status)
    # macOS 以字节计，Linux 以 KiB 计。
    peak = usage.ru_maxrss / (1024.0 * 1024 if sys.platform == "darwin" else 1024.0)
    with open(report, "w", encoding="utf-8") as f:
        json.dump({"returncode": code, "elapsed_ms": elapsed, "peak_mb": peak, "timeout": expired.is_set()}, f)


if __name__ == "__main__":
    main()
