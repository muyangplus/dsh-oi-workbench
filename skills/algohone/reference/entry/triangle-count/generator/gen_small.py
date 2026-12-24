#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n = rng.randint(1, 12)
limit = rng.choice([5, 30, 10**9])
print(n)
print(*[rng.randint(1, limit) for _ in range(n)])
