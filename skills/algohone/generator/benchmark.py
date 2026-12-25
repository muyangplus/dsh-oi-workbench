#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
benchmark.py —— 决定本机评测时按多少毫秒判断超时，并衡量本机快慢。

用法:
    python generator/benchmark.py                        # 显示现在的判断方式，并测一次本机速度，约一秒
    python generator/benchmark.py --limit-factor 1.5     # 没有标准环境时，按时限的 1.5 倍判断
    python generator/benchmark.py --set-reference 1450   # 设置标准环境：benchmark.cpp 在你的 OJ 上用了 1450ms
    python generator/benchmark.py --reset                # 清除标准环境

超时的判断方式有两种：
    没有标准环境（缺省）：超过时限的 1.2 倍算超时，倍数可以修改。不按本机快慢换算，用时都是本机实测。
    设置了标准环境：把本机用时换算成标准环境上的用时，换算后超过时限算超时。本机比标准环境快时不收紧。
        换算用时 = 本机用时 × 标准环境跑一轮的用时 / 本机此刻跑一轮的用时
标准环境是正式评测的机器：把 benchmark.cpp 当作普通程序提交到 OJ（没有输入，时限设为 10 秒），
把 OJ 显示的毫秒数填给 --set-reference。换算只是估计，不同的程序快慢之比不同，时限很紧时以 OJ 为准。
没有标准环境时，不该超时的解法超时后怎么办可以选择，见 solutions.py 的 ON_TIMEOUT；放宽时用另一个倍数，缺省 3。
benchmark.cpp 的计算量变化后，以前填写的用时失效，按没有标准环境处理，并提示重新填写。
设置保存在 ~/.algohone/benchmark.json，面板与 algohone config 也可以修改。

本地评测在前后各跑一小段 benchmark.cpp，一键验题在每份解法前后各跑一小段，每次不到一秒。
出现下面任一情况时提醒机器正忙，此时的用时不可靠：
    基准程序分不到完整的一个核心；其他程序占用了一半以上的核心（只在 Linux 上检查）；评测前后的速度相差很多。
速度稳定、只是比这台机器平时慢很多时，例如省电或过热降频，不算正忙，只提醒。
一键验题怎样处理机器正忙见 verify_solutions.py。
设置环境变量 AHO_IGNORE_BUSY=1 时不判断机器是否正忙，也不换算。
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
# 提交到 OJ 时程序做的轮数。本机先热身一轮，再测一轮：处理器从空闲到全速需要一会儿，OJ 上连续跑 10 轮，影响很小。
FULL_ROUNDS, WARM_UP, SAMPLES = 10, 1, 1
# benchmark.cpp 计算量的版本，与 src/api/judging.ts 相同。标准环境的用时是用别的版本测的，就不能与本机的用时比较。
VERSION = 2
# 没有标准环境时，超过时限的这么多倍算超时，以及允许设置的范围。
LIMIT_FACTOR, FACTOR_RANGE, STANDARD_RANGE = 1.2, (1, 10), (100, 60000)
# 不该超时的解法超时后怎么办，以及放宽时用的倍数。
ON_TIMEOUT, WIDE_FACTOR = ("strict", "wide", "accept"), 3
# 不知道本机平时的速度时，用一台较慢的云服务器跑一轮的毫秒数估计正忙时慢了多少，只决定要不要复测。
ORDINARY_MS = 190.0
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
    """标准环境跑一轮的毫秒数；没有设置，或是用旧版基准程序测的时返回 None。"""
    saved = _read(settings_path())
    return _positive(saved.get("referenceMs")) if saved.get("referenceVersion") == VERSION else None


def reference_outdated():
    """是否设置过标准环境，但它的用时是用旧版基准程序测的。"""
    saved = _read(settings_path())
    return bool(_positive(saved.get("referenceMs"))) and saved.get("referenceVersion") != VERSION


def limit_factor():
    """没有标准环境时，超过时限的多少倍算超时。"""
    value = _positive(_read(settings_path()).get("limitFactor"))
    return value if value and FACTOR_RANGE[0] <= value <= FACTOR_RANGE[1] else LIMIT_FACTOR


def on_timeout():
    """不该超时的解法超时后的处理方式，ON_TIMEOUT 之一。"""
    value = _read(settings_path()).get("onTimeout")
    return value if value in ON_TIMEOUT else ON_TIMEOUT[0]


def wide_factor():
    """放宽时，超过时限的多少倍算超时。"""
    value = _positive(_read(settings_path()).get("wideFactor"))
    return value if value and FACTOR_RANGE[0] <= value <= FACTOR_RANGE[1] else WIDE_FACTOR


def widen(relax):
    """relax 是平常的界限，时限的几倍；返回放宽后的。按标准环境换算时，按同样的比例放宽。"""
    if reference_ms():
        relax *= wide_factor() / limit_factor()
    return max(relax, wide_factor())


def rules():
    """判断超时的设置。改动后以前的验题结果不再沿用。超时后的处理方式记在每份解法的结果中，不在这里。"""
    return [limit_factor(), reference_ms()]


def rule_text():
    extra = {"strict": "", "wide": "；不该超时的解法放宽到 %g 倍" % wide_factor(), "accept": "；不该超时的错解与暴力超时只提醒"}[on_timeout()]
    if reference_ms():
        return "超时按标准环境换算判断" + extra
    if reference_outdated():
        return "超过时限的 %g 倍算超时基准程序已更换，以前填写的标准环境用时不能使用，请重新提交 benchmark.cpp 并填写" % limit_factor() + extra
    return "超过时限的 %g 倍算超时，没有设置标准环境，本机比正式评测的机器慢时结果可能偏严" % limit_factor() + extra


def relaxation(samples):
    """评测时时限放宽几倍，samples 是测到的本机速度，可以含 None。返回 (倍数, 判断方式的说明)。"""
    samples = [sample for sample in samples if sample]
    if not reference_ms() or setting("AHO_IGNORE_BUSY") == "1":
        return limit_factor(), "即时限的 %g 倍，没有按标准环境换算" % limit_factor()
    if not samples:
        return limit_factor(), "即时限的 %g 倍，没有测到本机速度，不能按标准环境换算" % limit_factor()
    return sum(sample.relax for sample in samples) / len(samples), "已按标准环境换算"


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
        # slowest 是正忙时程序最多可能慢几倍，relax 是按标准环境换算时时限放宽几倍，不比标准环境慢时是 1。
        self.slowest = self.relax = 1.0
        if setting("AHO_IGNORE_BUSY") == "1":
            return
        reference = reference_ms()
        self.slowest = max(1.0, slowdown, wall / (reference or usual or ORDINARY_MS))
        if reference:
            # 机器正忙时此刻的速度不可靠，按平时的速度。
            self.relax = max(1.0, (usual or reference if reason else wall) / reference)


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
    """本机用时乘以它就是标准环境上的用时；没有设置标准环境或没有测到时返回 None。"""
    reference = reference_ms()
    return reference * len(samples) / sum(sample.wall for sample in samples) if reference and samples else None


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
        before = _cpu_ticks()
        try:
            done = subprocess.run([self.exe, str(SAMPLES), str(WARM_UP)], capture_output=True, text=True, timeout=20)
            rounds = [tuple(map(float, line.split())) for line in done.stdout.splitlines()[1:]]
        except (OSError, ValueError, subprocess.SubprocessError):
            return None
        after = _cpu_ticks()
        if not rounds:
            return None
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
        """{"factor": 换算成标准环境的比例，没有设置时为 None, "busy": 是否正忙, "slowdown": 比平时慢几倍, "message": 说明}；没有测到时返回 None。"""
        if not self.samples:
            return None
        # 只比较相邻两次：一份解法的结论只取决于它前后的速度。
        pairs = [self.samples[i:i + 2] for i in range(max(1, len(self.samples) - 1))]
        reason, slowdown = next(filter(None, map(busy_reason, pairs)), None), max(sample.slowdown for sample in self.samples)
        factor = conversion(self.samples)
        if factor:
            message = "%s，本机 1000ms 约合标准环境 %.0fms" % (rule_text(), 1000 * factor)
        else:
            message = rule_text()
        if reason:
            message = "机器正忙，%s，用时偏大且不稳定；%s" % (reason, message)
        elif slowdown > 1:
            message = "本机现在比平时慢 %.1f 倍，可能在省电或降频；%s" % (slowdown, message)
        return {"factor": factor and round(factor, 4), "busy": bool(reason), "slowdown": round(slowdown, 2), "message": message}


def main():
    from local_judge import DEFAULT_COMPILE
    parser = argparse.ArgumentParser(description="设置怎样判断超时，并测量本机速度")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--set-reference", type=float, metavar="毫秒", help="benchmark.cpp 在你的 OJ 上的用时")
    group.add_argument("--reset", action="store_true", help="清除标准环境")
    group.add_argument("--limit-factor", type=float, metavar="倍数", help="没有标准环境时，超过时限的多少倍算超时，缺省 1.2")
    args = parser.parse_args()
    if args.reset:
        _write(settings_path(), {**_read(settings_path()), "referenceMs": None})
        print("[ok] 已清除标准环境")
    elif args.limit_factor is not None:
        if not FACTOR_RANGE[0] <= args.limit_factor <= FACTOR_RANGE[1]:
            sys.exit("[error] 倍数应在 %d 到 %d 之间" % FACTOR_RANGE)
        _write(settings_path(), {**_read(settings_path()), "limitFactor": args.limit_factor})
        print("[ok] 已保存倍数")
    elif args.set_reference is not None:
        if not STANDARD_RANGE[0] <= args.set_reference <= STANDARD_RANGE[1]:
            sys.exit("[error] 用时应在 %d 到 %d 毫秒之间，请填写提交 benchmark.cpp 后 OJ 显示的毫秒数" % STANDARD_RANGE)
        _write(settings_path(), {**_read(settings_path()), "referenceMs": args.set_reference / FULL_ROUNDS, "referenceVersion": VERSION})
        print("[ok] 已保存标准环境的用时")
    with tempfile.TemporaryDirectory(prefix="aho-benchmark-", ignore_cleanup_errors=True) as folder:
        machine = Machine(folder, DEFAULT_COMPILE)
        machine.measure()
        report = machine.report()
    if report is None:
        sys.exit("[error] 基准程序无法编译或运行，可以用 tools/doctor.py 检查环境")
    print("%s %s" % ("[warn]" if report["busy"] or report["slowdown"] > 1 else "[ok]", report["message"]))


if __name__ == "__main__":
    main()
