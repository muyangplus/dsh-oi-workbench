#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n = rng.randint(1, 8)
# 小值容易出现相等的堆，大值用来暴露溢出。
limit = rng.choice([3, 20, 10**9])
print(n)
print(*[rng.randint(1, limit) for _ in range(n)])
