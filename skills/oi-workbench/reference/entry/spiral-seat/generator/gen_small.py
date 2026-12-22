#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n, m = rng.randint(1, 12), rng.randint(1, 12)
print(n, m, rng.randint(1, n * m))
