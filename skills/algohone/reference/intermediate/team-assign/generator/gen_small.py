#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n = rng.choice([2, 4, 6, 8])
limit = rng.choice([3, 20, 20000])
print(n)
for _ in range(n):
    print(*[rng.randint(0, limit) for _ in range(3)])
