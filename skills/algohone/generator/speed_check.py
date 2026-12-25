#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
speed_check.py —— 比对这台电脑与内置标准环境的速度。

用法:
    python generator/speed_check.py [--json]

运行 speed_check.cpp 约一秒，分别测四类常见的计算：整数运算、内存访问、排序与 STL、读写数据。
每类用本机用时除以内置标准环境的用时，得到慢几倍；总的倍数取四类的几何平均。
同一台电脑上不同的程序慢的倍数并不相同，因此同时给出四类中最小与最大的倍数，作为实际题解大致的范围。

内置标准环境是一台普通的云服务器，它的用时写在 STANDARD 中，随工具发布，不需要联网。
这里只比对，不改变判断超时的方式，也不保存任何设置；面板与 algohone speed 按结果给出建议。
退出码: 0 完成了比对，1 不能编译或运行测速程序。
"""

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile

from benchmark import BUSY_CORES, CPU_GAP, _cpu_ticks

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "speed_check.cpp")
ROUNDS, TIMEOUT = 7, 60

# 内置标准环境跑一轮的 CPU 毫秒数。修改 speed_check.cpp 后必须在同一类机器上重新测量。
STANDARD = {"compute": 25.3, "memory": 36.0, "containers": 33.6, "transfer": 27.7}
STANDARD_NAME = "Intel Xeon 云服务器，Ubuntu 24.04，g++ 13，-O2"
LABELS = {"compute": "整数运算", "memory": "内存访问", "containers": "排序与 STL", "transfer": "读写数据"}

# 同一类的各轮相差超过这个倍数时，认为机器正忙。
SPREAD = 1.5


def typical(times):
    """一类计算的用时：取较快的四分之一处。受到干扰只会变慢，因此不取平均；不取最快的一次，它可能是偶然。"""
    return sorted(times)[len(times) // 4]


def summarize(times, wall, cpu, others=0.0):
    """由各类各轮的毫秒数得到比对结果。others 是其他程序占用的核心数。"""
    parts = [{"name": name, "label": LABELS[name], "ratio": round(typical(times[name]) / STANDARD[name], 2)} for name in STANDARD]
    ratios = [part["ratio"] for part in parts]
    busy = None
    if cpu > 0 and wall / cpu > CPU_GAP:
        busy = "测速程序只分到约 %d%% 的 CPU 时间" % round(100 * cpu / wall)
    elif others / (os.cpu_count() or 1) > BUSY_CORES:
        busy = "其他程序占用了约 %d 个核心，共 %d 个" % (round(others), os.cpu_count())
    # 内存访问受同一台机器上其他程序的影响最大，空闲时也会波动，不用来判断是否正忙。
    elif any(sorted(times[name])[len(times[name]) // 2] / typical(times[name]) > SPREAD for name in STANDARD if name != "memory"):
        busy = "测速期间速度变化很大"
    return {
        "ratio": round(math.exp(sum(map(math.log, ratios)) / len(ratios)), 2),
        "low": min(ratios), "high": max(ratios), "parts": parts, "busy": busy, "standard": STANDARD_NAME,
    }


def measure():
    """编译并运行测速程序，返回比对结果；做不到时抛出 RuntimeError。"""
    from local_judge import DEFAULT_COMPILE
    with tempfile.TemporaryDirectory(prefix="aho-speed-", ignore_cleanup_errors=True) as folder:
        exe = os.path.join(folder, "speed.exe")
        try:
            built = subprocess.run(["g++", *DEFAULT_COMPILE.split(), SOURCE, "-o", exe], capture_output=True, text=True, errors="replace", timeout=TIMEOUT)
            if built.returncode != 0:
                raise RuntimeError("测速程序不能编译：%s" % (built.stderr.strip().splitlines() or ["没有输出"])[0])
            before = _cpu_ticks()
            done = subprocess.run([exe, str(ROUNDS), os.path.join(folder, "numbers.txt")], capture_output=True, text=True, timeout=TIMEOUT)
            after = _cpu_ticks()
            rows = {line.split()[0]: list(map(float, line.split()[1:])) for line in done.stdout.splitlines() if line.strip()}
            wall, cpu = rows["total"][:2]
            if done.returncode != 0 or any(min(rows[name]) <= 0 for name in STANDARD):
                raise ValueError
        except OSError as error:
            raise RuntimeError("不能运行 g++ 或测速程序：%s" % error)
        except subprocess.TimeoutExpired:
            raise RuntimeError("测速超过 %d 秒，请关闭其他程序后重试" % TIMEOUT)
        except (KeyError, ValueError, IndexError):
            raise RuntimeError("测速程序没有正常结束")
    others = 0.0
    if before and after and after[1] > before[1]:
        # 去掉测速程序自己占用的一个核心。
        others = (after[0] - before[0]) / (after[1] - before[1]) * (os.cpu_count() or 1) - 1
    return summarize(rows, wall, cpu, others)


def describe(ratio):
    if ratio >= 1.05:
        return "慢 %.1f 倍" % ratio
    if ratio <= 1 / 1.05:
        return "快 %.1f 倍" % (1 / ratio)
    return "差不多"


def main():
    parser = argparse.ArgumentParser(description="比对这台电脑与内置标准环境的速度")
    parser.add_argument("--json", action="store_true", help="只输出一个 JSON 对象")
    args = parser.parse_args()
    try:
        result = measure()
    except RuntimeError as error:
        sys.exit("[error] %s" % error)
    if args.json:
        print(json.dumps(result, ensure_ascii=False))
        return
    print("[%s] 与内置标准环境相比：%s" % ("warn" if result["busy"] else "ok", describe(result["ratio"])))
    print("内置标准环境：%s" % result["standard"])
    for part in result["parts"]:
        print("  %s：%s" % (part["label"], describe(part["ratio"])))
    if result["busy"]:
        print("机器正忙，%s，结果不可靠，请关闭占用资源的程序后重新测速" % result["busy"])


if __name__ == "__main__":
    main()
