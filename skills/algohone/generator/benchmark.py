#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
benchmark.py —— 用一段固定的基准程序衡量本机快慢，把本机用时换算成参考机器上的用时。

用法:
    python benchmark.py                        测一次，显示换算比例与机器是否正忙
    python benchmark.py --set-reference 1450   把参考机器换成你的 OJ，见下
    python benchmark.py --reset                恢复缺省的参考机器

本地评测在前后各跑一小段 benchmark.cpp，一键验题在每份解法前后各跑一小段，每次不到一秒：
    换算用时 = 本机用时 × 参考机器跑一轮的用时 / 本机此刻跑一轮的用时
换算用于显示、“标程不超过时限三分之一”的提醒，以及放宽时限：本机比参考机器慢时，时限按同样的倍数放宽，
因此换算后没有超过时限的程序不会判超时。本机更快时不收紧。

缺省的参考机器是一台较慢的云服务器。想换算成自己的 OJ：把 benchmark.cpp 当作普通程序提交
（没有输入，时限设为 10 秒），把 OJ 显示的毫秒数填给 --set-reference。设置保存在 ~/.algohone/benchmark.json。

出现下面任一情况时提醒机器正忙，此时的用时不可靠：
    基准程序分不到完整的一个核心；其他程序占用了一半以上的核心（只在 Linux 上检查）；评测前后的速度相差很多。
速度稳定、只是比这台机器平时慢很多时，例如省电或过热降频，不算正忙，时限按慢的倍数放宽。
一键验题怎样处理这两种情况见 verify_solutions.py。
设置环境变量 AHO_IGNORE_BUSY=1 时不判断机器是否正忙或较慢，超时总是按本机用时。
"""

import argparse
import hashlib
import json
import os
import platform
import subprocess
import sys
import tempfile

from legacy import home_dir, setting

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "benchmark.cpp")
# 参考机器跑一轮的毫秒数；提交到 OJ 时程序做 FULL_ROUNDS 轮。
REFERENCE_MS, FULL_ROUNDS = 75.0, 20
SAMPLES = 3
# 超过这些倍数就认为机器正忙。
CPU_GAP, SLOWDOWN, BUSY_CORES = 1.2, 1.4, 0.5
# 记住最近多少次测量，以及至少有多少次才能判断平时的速度。
HISTORY, ENOUGH = 60, 8


def _read(path):
    try:
        with open(path, encoding="utf-8") as f:
            value = json.load(f)
    except (OSError, ValueError):
        return {}
    return value if isinstance(value, dict) else {}


def _positive(value):
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and value > 0 else None


def _write(path, value):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    temporary = "%s.%d.tmp" % (path, os.getpid())
    with open(temporary, "w", encoding="utf-8") as f:
        json.dump(value, f)
    os.replace(temporary, path)


def settings_path():
    return os.path.join(home_dir(), "benchmark.json")


def reference_ms():
    return _positive(_read(settings_path()).get("referenceMs")) or REFERENCE_MS


def _cpu_ticks():
    """整机的 (忙碌, 全部) 时钟数；不是 Linux 时返回 None。"""
    try:
        with open("/proc/stat", encoding="ascii") as f:
            ticks = [int(value) for value in f.readline().split()[1:9]]
        return sum(ticks) - ticks[3] - ticks[4], sum(ticks)
    except (OSError, ValueError, IndexError):
        return None


class Sample:
    """一次测量：跑一轮的毫秒数，比这台机器平时慢几倍（相差不大时为 1），以及机器正忙的理由。"""

    def __init__(self, wall, slowdown=1.0, reason=None, usual=None):
        self.wall, self.slowdown, self.reason = wall, slowdown, reason
        # 时限应放宽几倍：base 按平时的速度，不知道平时的速度时为 1；now 按此刻的速度。不比参考机器慢时是 1。
        self.base = self.now = 1.0
        if setting("AHO_IGNORE_BUSY") != "1":
            self.base = max(1.0, usual / reference_ms()) if usual else 1.0
            self.now = max(1.0, slowdown, wall / reference_ms())

    @property
    def relax(self):
        """评测时时限放宽几倍。机器正忙时此刻的速度不可靠，只按平时的速度。"""
        return self.base if self.reason else self.now


def busy_reason(samples):
    """这几次测量期间机器正忙的理由；不忙时返回 None。"""
    if setting("AHO_IGNORE_BUSY") == "1":
        return None
    reason = next((sample.reason for sample in samples if sample.reason), None)
    walls = [sample.wall for sample in samples]
    if reason is None and walls and max(walls) / min(walls) > SLOWDOWN:
        reason = "评测期间速度变化很大"
    return reason


def conversion(samples):
    """本机用时乘以它就是参考机器上的用时；没有测到时返回 None。"""
    return reference_ms() * len(samples) / sum(sample.wall for sample in samples) if samples else None


class Machine:
    """测量本机速度。创建时在后台编译基准程序；measure() 在评测前后各调用一次，结果用 report() 取。

    基准程序自身的任何问题都不影响评测，此时 report() 返回 None。
    """

    def __init__(self, folder, compile_flags):
        from local_judge import HelperBuild
        self.exe = os.path.join(folder, "benchmark.exe" if os.name == "nt" else "benchmark")
        self.flags = compile_flags
        self.build = HelperBuild("基准程序", SOURCE, self.exe, compile_flags, HERE)
        self.samples = []

    def measure(self):
        """测一次并返回 Sample；测不了时返回 None。"""
        self.build.join()
        if self.build.error is not None:
            return None
        before, rounds = _cpu_ticks(), []
        try:
            for _ in range(SAMPLES):
                done = subprocess.run([self.exe, "1"], capture_output=True, text=True, timeout=20)
                wall, cpu = map(float, done.stdout.split()[-2:])
                rounds.append((wall, cpu))
        except (OSError, ValueError, subprocess.SubprocessError):
            return None
        after = _cpu_ticks()
        wall, cpu = sorted(rounds)[len(rounds) // 2]
        if wall <= 0:
            return None
        reason = None
        if cpu > 0 and wall / cpu > CPU_GAP:
            reason = "程序只分到约 %d%% 的 CPU 时间" % round(100 * cpu / wall)
        cores = os.cpu_count() or 1
        if reason is None and before and after and after[1] > before[1] and cores > 1:
            # 去掉基准程序自己占用的一个核心。
            others = (after[0] - before[0]) / (after[1] - before[1]) * cores - 1
            if others / cores > BUSY_CORES:
                reason = "其他程序占用了约 %d 个核心，共 %d 个" % (round(others), cores)
        ignore = setting("AHO_IGNORE_BUSY") == "1"
        slowdown, usual = (1.0, None) if ignore else self._compare(wall, reason is None)
        self.samples.append(Sample(wall, slowdown, None if ignore else reason, usual))
        return self.samples[-1]

    def _compare(self, wall, idle):
        """返回 (比平时慢几倍，相差不大时为 1；平时的毫秒数，不知道时为 None)。"""
        usual = self._usual(wall, idle)
        return wall / usual if usual and wall / usual > SLOWDOWN else 1.0, usual

    def _usual(self, wall, idle):
        """这台机器平时跑一轮的毫秒数；还没有足够的记录时返回 None。机器不忙时把这一次也记下来。

        取最近一些记录中较快的四分之一处，不取最快的一次：偶尔有一次特别快，会让平时的速度都显得很慢。
        """
        path = os.path.join(home_dir(), "cache", "benchmark.json")
        with open(SOURCE, "rb") as f:
            text = f.read() + repr((self.flags, platform.node(), platform.machine(), os.cpu_count())).encode("utf-8")
        key, saved = hashlib.sha256(text).hexdigest()[:16], _read(path)
        history = saved.get(key)
        history = [value for value in history if _positive(value)] if isinstance(history, list) else []
        if idle:
            try:
                _write(path, {**saved, key: (history + [round(wall, 2)])[-HISTORY:]})
            except OSError:
                pass
        return sorted(history)[len(history) // 4] if len(history) >= ENOUGH else None

    def report(self):
        """{"factor": 换算比例, "busy": 是否正忙, "slowdown": 比平时慢几倍, "message": 说明}；没有测到时返回 None。"""
        if not self.samples:
            return None
        # 只比较相邻两次：一份解法的结论只取决于它前后的速度。
        pairs = [self.samples[i:i + 2] for i in range(max(1, len(self.samples) - 1))]
        reason, slowdown = next(filter(None, map(busy_reason, pairs)), None), max(sample.slowdown for sample in self.samples)
        factor = conversion(self.samples)
        message = "本机 1000ms 约合参考机器 %.0fms" % (1000 * factor)
        relax = max(sample.relax for sample in self.samples)
        if relax >= 1.05:
            message += "，时限最多放宽到 %.1f 倍" % relax
        if reason:
            message = "机器正忙，%s，用时偏大且不稳定；%s" % (reason, message)
        elif slowdown > 1:
            message = "本机现在比平时慢 %.1f 倍，可能在省电或降频；%s" % (slowdown, message)
        return {"factor": round(factor, 4), "busy": bool(reason), "slowdown": round(slowdown, 2), "message": message}


def main():
    from local_judge import DEFAULT_COMPILE
    parser = argparse.ArgumentParser(description="测量本机速度，换算成参考机器的用时")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--set-reference", type=float, metavar="毫秒", help="benchmark.cpp 在你的 OJ 上的用时")
    group.add_argument("--reset", action="store_true", help="恢复缺省的参考机器")
    args = parser.parse_args()
    if args.reset:
        if os.path.exists(settings_path()):
            os.remove(settings_path())
        print("[ok] 已恢复缺省的参考机器")
    elif args.set_reference is not None:
        if not 100 <= args.set_reference <= 60000:
            sys.exit("[error] 用时应在 100 到 60000 毫秒之间，请填写提交 benchmark.cpp 后 OJ 显示的毫秒数")
        _write(settings_path(), {"referenceMs": args.set_reference / FULL_ROUNDS})
        print("[ok] 已保存参考机器的用时")
    with tempfile.TemporaryDirectory(prefix="aho-benchmark-", ignore_cleanup_errors=True) as folder:
        machine = Machine(folder, DEFAULT_COMPILE)
        machine.measure()
        report = machine.report()
    if report is None:
        sys.exit("[error] 基准程序无法编译或运行，可以用 tools/doctor.py 检查环境")
    print("%s %s" % ("[warn]" if report["busy"] or report["slowdown"] > 1 else "[ok]", report["message"]))


if __name__ == "__main__":
    main()
