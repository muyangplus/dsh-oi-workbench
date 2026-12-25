#!/usr/bin/env python3
"""核对性能比对的估计：在另一台电脑上运行六种完整的解法，与标准评测环境的用时相比。

用法:
    python tools/speed_calibration.py            比较估计的倍数与六种解法实际的倍数，约 15 秒
    python tools/speed_calibration.py --measure  在标准评测环境上重新测量，输出要写进源码的两组用时

修改 speed_check.cpp 或更换标准评测环境后，先用 --measure 更新 speed_check.py 的 STANDARD 与这里的 STANDARD，
再在至少一台别的电脑上核对。
"""

import argparse
import os
import random
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "skills", "algohone", "generator"))

import speed_check  # noqa: E402
from local_judge import DEFAULT_COMPILE  # noqa: E402

ROUNDS = 7
# 标准评测环境上的 CPU 毫秒数。
STANDARD = {"segment_tree": 163.0, "dijkstra": 205.0, "knapsack": 295.0, "kruskal": 156.0, "queens": 155.0, "words": 95.0}


def rows(head, count, make):
    return "%s\n%s\n" % (head, "\n".join(" ".join(map(str, make())) for _ in range(count)))


def inputs():
    r = random.Random(1)
    return {
        "segment_tree": rows("200000 300000", 300000, lambda: (r.randrange(2), r.randint(1, 200000), r.randint(1, 200000), r.randrange(1000))),
        "dijkstra": rows("200000 500000", 500000, lambda: (r.randint(1, 200000), r.randint(1, 200000), r.randint(1, 10**9))),
        "knapsack": rows("6000 100000", 6000, lambda: (r.randint(1, 100), r.randint(1, 10**5))),
        "kruskal": rows("300000 700000", 700000, lambda: (r.randint(1, 300000), r.randint(1, 300000), r.randint(1, 10**9))),
        "queens": "14\n",
        "words": rows("300000", 300000, lambda: ("".join(r.choice("abcd") for _ in range(8)),)),
    }


def measure():
    """每种解法的 CPU 毫秒数，取较快的四分之一处。"""
    import resource
    times = {}
    with tempfile.TemporaryDirectory() as folder:
        exe = os.path.join(folder, "solutions")
        subprocess.run(["g++", *DEFAULT_COMPILE.split(), os.path.join(HERE, "speed_calibration.cpp"), "-o", exe], check=True)
        for name, text in inputs().items():
            times[name] = []
            with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                f.write(text)
        for _ in range(ROUNDS):
            for name in times:
                with open(os.path.join(folder, name), encoding="utf-8") as f:
                    before = resource.getrusage(resource.RUSAGE_CHILDREN)
                    subprocess.run([exe, name], stdin=f, stdout=subprocess.DEVNULL, check=True)
                    after = resource.getrusage(resource.RUSAGE_CHILDREN)
                times[name].append(1000 * (after.ru_utime + after.ru_stime - before.ru_utime - before.ru_stime))
    return {name: speed_check.typical(values) for name, values in times.items()}


def main():
    parser = argparse.ArgumentParser(description="核对性能比对的估计")
    parser.add_argument("--measure", action="store_true", help="输出这台电脑的用时，用来更新 STANDARD")
    args = parser.parse_args()
    estimate, times = speed_check.measure(), measure()
    if args.measure:
        print("speed_check.py:", {part["name"]: round(part["ratio"] * speed_check.STANDARD[part["name"]], 1) for part in estimate["parts"]})
        print("speed_calibration.py:", {name: round(value, 1) for name, value in times.items()})
        return
    print("估计 %.2f 倍，范围 %.2f 到 %.2f%s" % (estimate["ratio"], estimate["low"], estimate["high"], "，机器正忙：" + estimate["busy"] if estimate["busy"] else ""))
    for part in estimate["parts"]:
        print("  %s %.2f" % (part["label"], part["ratio"]))
    print("六种解法实际的倍数：")
    for name, value in times.items():
        print("  %-13s %.2f（%.0f ms）" % (name, value / STANDARD[name], value))


if __name__ == "__main__":
    main()
