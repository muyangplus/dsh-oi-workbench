#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n, k = rng.randint(2, 6), rng.randint(0, 3)
limit = rng.choice([3, 20, 10**9])
# 先连成一棵树，保证城市两两可达，再加任意条边。
edges = [(i, rng.randint(1, i - 1)) for i in range(2, n + 1)]
edges += [tuple(rng.sample(range(1, n + 1), 2)) for _ in range(rng.randint(0, 5))]
rng.shuffle(edges)
print(n, len(edges), k)
for u, v in edges:
    print(u, v, rng.randint(0, limit))
for _ in range(k):
    print(*[rng.randint(0, limit) for _ in range(n + 1)])
