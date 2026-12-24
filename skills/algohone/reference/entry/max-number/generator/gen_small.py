#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_small.py —— 对拍用的小数据生成器。用法: python gen_small.py <种子>"""
import random
import sys

rng = random.Random(int(sys.argv[1]))
n = rng.randint(1, 6)
digits = rng.choice(["12", "019", "0123456789"])
print(n)
for _ in range(n):
    first = rng.choice(digits.replace("0", ""))
    print(first + "".join(rng.choice(digits) for _ in range(rng.randint(0, 3))))
