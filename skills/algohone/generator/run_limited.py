#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
run_limited.py —— 运行一个程序，限制时间并测量峰值内存（local_judge.py 在加速内核不能使用时调用，不支持 Windows）。

用法:
    python run_limited.py <结果文件> <时限秒数> <地址空间上限字节，0 为不限制> <程序> [参数...]

标准输入输出原样交给被测程序，结果以 JSON 写入结果文件：
    {"returncode": 0, "elapsed_ms": 12.3, "peak_mb": 4.5, "timeout": false, "cpu_ms": 11.8}

单独用一个小进程来启动被测程序：系统统计的峰值内存包含启动它的进程在那一刻的占用，
直接从评测脚本启动时，脚本自己读入的数据会被算进去。

每个测试点都要启动它一次，所以只用启动快的模块：subprocess、threading 与 json 会让每个测试点多花十几毫秒。
"""

import os
import resource
import signal
import sys
import time


def main():
    report, timeout, space = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
    try:
        # 远高于题目内存限制，只防止失控的程序耗尽整机内存；是否超限看峰值。
        if space:
            resource.setrlimit(resource.RLIMIT_AS, (space, space))
    except (ValueError, OSError):
        pass
    start = time.perf_counter()
    # Python 自己忽略这两个信号，被测程序应当按系统缺省处理。
    child = os.posix_spawnp(sys.argv[4], sys.argv[4:], os.environ, setsigdef=[signal.SIGPIPE, signal.SIGXFSZ])
    expired = []

    def kill():
        try:
            os.kill(child, signal.SIGKILL)
        except ProcessLookupError:
            pass        # 恰好在这时结束了

    def stop(*_):
        kill()
        sys.exit(1)

    def expire(*_):
        expired.append(True)
        kill()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGALRM, expire)
    signal.setitimer(signal.ITIMER_REAL, timeout)
    _, status, usage = os.wait4(child, 0)
    elapsed = (time.perf_counter() - start) * 1000
    signal.setitimer(signal.ITIMER_REAL, 0)
    code = -os.WTERMSIG(status) if os.WIFSIGNALED(status) else os.WEXITSTATUS(status)
    # macOS 以字节计，Linux 以 KiB 计。
    peak = usage.ru_maxrss / (1024.0 * 1024 if sys.platform == "darwin" else 1024.0)
    with open(report, "w", encoding="utf-8") as f:
        f.write('{"returncode": %d, "elapsed_ms": %r, "peak_mb": %r, "timeout": %s, "cpu_ms": %r}' % (
            code, elapsed, peak, "true" if expired else "false", (usage.ru_utime + usage.ru_stime) * 1000))


if __name__ == "__main__":
    main()
