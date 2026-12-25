#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
speed_check.py —— 比对这台电脑与内置标准环境的速度。

用法:
    python generator/speed_check.py [--json]
    python generator/speed_check.py --share             测速，只输出一行结果，发给别人用来比对
    python generator/speed_check.py --read "<一行结果>"  读取别的机器发来的结果，不测速

运行 speed_check.cpp 约两秒，分别测四类常见的计算：整数运算、内存访问、排序与 STL、读写数据。
每类用本机用时除以内置标准环境的用时，得到慢几倍；总的倍数取四类的几何平均。
同一台电脑上不同的程序慢的倍数并不相同，因此同时给出四类中最小与最大的倍数，作为实际题解大致的范围。

内置标准环境是一台普通的云服务器，它的用时写在 STANDARD 中，随工具发布，不需要联网。
别的机器的结果是一行文字，由 --share 输出，或由不带参数运行的 speed_check.cpp 输出，后者可以直接提交到 OJ 的在线运行：
    aho-speed/1 compute=27.8 memory=35.8 containers=32.2 transfer=28.0 cpu=<处理器型号>
数字是各类的 CPU 毫秒数。OJ 不允许写临时文件时没有 transfer。机器正忙时带有 busy=1。

这里只比对，不改变判断超时的方式，也不保存任何设置；面板与 algohone speed 按结果给出建议。
退出码: 0 完成了比对，1 不能编译或运行测速程序。
"""

import argparse
import json
import math
import os
import platform
import re
import subprocess
import sys
import tempfile
import time

from benchmark import _cpu_ticks

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "speed_check.cpp")
# 一行结果的开头。修改 speed_check.cpp 的计算后换一个编号，旧的结果不能再用。
SHARE = "aho-speed/1"
WARM_UP, ROUNDS, TIMEOUT = 2, 7, 60

# 内置标准环境跑一轮的 CPU 毫秒数。修改 speed_check.cpp 后必须在同一类机器上重新测量。
STANDARD = {"compute": 27.8, "memory": 35.8, "containers": 32.2, "transfer": 28.0}
STANDARD_NAME = "Intel Xeon 云服务器，Ubuntu 24.04，g++ 13，-O2"
LABELS = {"compute": "整数运算", "memory": "内存访问", "containers": "排序与 STL", "transfer": "读写数据"}

# 出现下面任一情况时认为机器正忙：经过的时间比 CPU 时间长这么多倍；其他程序占用的核心超过这个比例；同一类的各轮相差这么多倍。
# 比 benchmark.py 严格：笔记本上几个核心满载就会降低频率，而这里的结果会用来修改设置。
CPU_GAP, OTHERS, SPREAD = 1.3, 0.15, 1.5


def typical(times):
    """一类计算的用时：取较快的四分之一处。受到干扰只会变慢，因此不取平均；不取最快的一次，它可能是偶然。"""
    return sorted(times)[len(times) // 4]


def summarize(times, gaps, others=0.0):
    """由各类各轮的 CPU 毫秒数得到比对结果。gaps 是各轮经过的时间与 CPU 时间之比，others 是其他程序占用的核心数。"""
    cores = os.cpu_count() or 1
    busy = None
    # Windows 上测到的本来就是经过的时间，启动程序也更慢，不能这样比较。
    if os.name != "nt" and sorted(gaps)[len(gaps) // 2] > CPU_GAP:
        busy = "测速程序没有分到完整的一个核心"
    elif others >= 1 and others / cores > OTHERS:
        busy = "其他程序占用了约 %d 个核心，共 %d 个" % (round(others), cores)
    # 内存访问受同一台机器上其他程序的影响最大，空闲时也会波动，不用来判断是否正忙。
    elif any(sorted(times[name])[len(times[name]) // 2] / typical(times[name]) > SPREAD for name in STANDARD if name != "memory"):
        busy = "测速期间速度变化很大"
    chosen = {name: typical(times[name]) for name in STANDARD}
    return {**report(chosen, busy), "share": share_line(chosen, busy, cpu_name())}


def report(chosen, busy):
    """由各类的用时得到倍数，总的倍数取几何平均。"""
    parts = [{"name": name, "label": LABELS[name], "ratio": round(chosen[name] / STANDARD[name], 2)} for name in STANDARD if name in chosen]
    ratios = [part["ratio"] for part in parts]
    return {
        "ratio": round(math.exp(sum(map(math.log, ratios)) / len(ratios)), 2),
        "low": min(ratios), "high": max(ratios), "parts": parts, "busy": busy, "standard": STANDARD_NAME,
    }


def cpu_name():
    """处理器型号；找不到时为空。只有型号，没有主机名等信息。"""
    try:
        with open("/proc/cpuinfo", encoding="utf-8", errors="replace") as f:
            found = re.search(r"^model name\s*:\s*(.+)$", f.read(), re.M)
        return found.group(1).strip() if found else ""
    except OSError:
        return " ".join(platform.processor().split())


def share_line(chosen, busy, cpu):
    return " ".join([SHARE, *("%s=%.2f" % item for item in chosen.items()), *(["busy=1"] if busy else []), *(["cpu=" + cpu] if cpu else [])])


def read_line(text):
    """读取别的机器发来的一行结果；认不出时抛出 RuntimeError。前后可以有其他文字。"""
    line = next((line[line.index("aho-speed/"):] for line in text.splitlines() if "aho-speed/" in line), None)
    if line is None:
        raise RuntimeError("没有找到测速结果，它是以 %s 开头的一行" % SHARE)
    if line.split()[0] != SHARE:
        raise RuntimeError("这个结果来自另一个版本的测速程序，请用相同的版本重新测速")
    fields, _, cpu = line.partition(" cpu=")
    values = dict(field.split("=", 1) for field in fields.split()[1:] if "=" in field)
    try:
        chosen = {name: float(values[name]) for name in STANDARD if name in values}
    except ValueError:
        chosen = {}
    # 相差上百倍的只可能是写错了。
    if not {"compute", "memory", "containers"} <= set(chosen) or not all(0.01 < chosen[name] / STANDARD[name] < 100 for name in chosen):
        raise RuntimeError("测速结果不完整，请复制整行")
    return {**report(chosen, "测速时机器正忙" if values.get("busy") == "1" else None), **({"cpu": cpu.strip()[:100]} if cpu.strip() else {})}


def measure():
    """编译并运行测速程序，返回比对结果；做不到时抛出 RuntimeError。"""
    from local_judge import DEFAULT_COMPILE
    times, gaps = {name: [] for name in STANDARD}, []
    with tempfile.TemporaryDirectory(prefix="aho-speed-", ignore_cleanup_errors=True) as folder:
        exe = os.path.join(folder, "speed.exe")
        try:
            built = subprocess.run(["g++", *DEFAULT_COMPILE.split(), SOURCE, "-o", exe], capture_output=True, text=True, errors="replace", timeout=TIMEOUT)
            if built.returncode != 0:
                raise RuntimeError("测速程序不能编译：%s" % (built.stderr.strip().splitlines() or ["没有输出"])[0])
            before = _cpu_ticks()
            # 前两轮只用来预热，让处理器升到正常频率。各类轮流做，避免某一类独自遇上降频。
            for number in range(WARM_UP + ROUNDS):
                for name in STANDARD:
                    start = time.perf_counter()
                    done = subprocess.run([exe, name, os.path.join(folder, "numbers.txt")], capture_output=True, text=True, timeout=TIMEOUT)
                    wall, used = 1000 * (time.perf_counter() - start), float(done.stdout.split()[0])
                    if done.returncode != 0 or used <= 0:
                        raise ValueError
                    if number >= WARM_UP:
                        times[name].append(used)
                        gaps.append(wall / used)
            after = _cpu_ticks()
        except OSError as error:
            raise RuntimeError("不能运行 g++ 或测速程序：%s" % error)
        except subprocess.TimeoutExpired:
            raise RuntimeError("测速超过 %d 秒，请关闭其他程序后重试" % TIMEOUT)
        except (ValueError, IndexError):
            raise RuntimeError("测速程序没有正常结束")
    others = 0.0
    if before and after and after[1] > before[1]:
        # 去掉测速程序自己占用的一个核心。
        others = (after[0] - before[0]) / (after[1] - before[1]) * (os.cpu_count() or 1) - 1
    return summarize(times, gaps, others)


def describe(ratio):
    if ratio >= 1.05:
        return "慢 %.1f 倍" % ratio
    if ratio <= 1 / 1.05:
        return "快 %.1f 倍" % (1 / ratio)
    return "差不多"


def main():
    parser = argparse.ArgumentParser(description="比对这台电脑与内置标准环境的速度")
    parser.add_argument("--json", action="store_true", help="只输出一个 JSON 对象")
    parser.add_argument("--share", action="store_true", help="只输出一行结果，发给别人用来比对")
    parser.add_argument("--read", metavar="结果", default=None, help="读取别的机器发来的一行结果，不测速")
    args = parser.parse_args()
    try:
        result = measure() if args.read is None else read_line(args.read)
    except RuntimeError as error:
        sys.exit("[error] %s" % error)
    if args.json:
        print(json.dumps(result, ensure_ascii=False))
        return
    if args.share:
        print(result.get("share") or args.read)
        return
    print("[%s] 与内置标准环境相比：%s" % ("warn" if result["busy"] else "ok", describe(result["ratio"])))
    print("内置标准环境：%s" % result["standard"])
    for part in result["parts"]:
        print("  %s：%s" % (part["label"], describe(part["ratio"])))
    if result["busy"]:
        print("机器正忙，%s，结果不可靠，请关闭占用资源的程序后重新测速" % result["busy"])


if __name__ == "__main__":
    main()
