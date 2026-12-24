#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
answer_bound.py —— 核对出题人填写的答案上界，发现数据没有触发的溢出。

spec.json 的 answer 写明按题面范围，输出中的整数绝对值最大可能是多少：
    "answer": {"max": "2*10^5 * 10^9"}
    "answer": {"max": "10^6 * 10^18", "type": "__int128"}

    max     上界，按题面的数据范围推算，不要照着现有数据写。可以是整数，也可以是算式，支持
            + - * / ^ 括号与 1e9 这样的写法，除法向上取整。超过 2^53 的数要写成字符串
    type    标程保存答案的类型，见 TYPES，缺省为 long long；高精度题写 big，这时可以不写 max

核对四件事：
    1. 上界不超过这个类型的范围，否则按题面造出的合法数据会让标程溢出；
    2. data/ 与 sample/ 的答案都不超过上界，否则上界推算错了；
    3. 上界超过 int 或 long long 时，data/ 中确实有超过它的答案，否则溢出的程序不会被卡住；
    4. 上界不超过 data/ 中最大答案的 FAR 倍，否则可能是上界填错了，也可能是数据太弱。
前两项是错误，后两项只提醒。

只看答案中的整数，小数与单词不计。中间结果是否溢出不在核对范围内。
由 tools/check_problem.py 与 verify_solutions.py 调用。
"""

import os
import re

from spec_support import resolve_judge

TYPES = {"int": 2 ** 31 - 1, "unsigned int": 2 ** 32 - 1, "long long": 2 ** 63 - 1,
         "unsigned long long": 2 ** 64 - 1, "__int128": 2 ** 127 - 1, "big": None}
DEFAULT_TYPE = "long long"
# 数据应当触发的溢出，从大到小。
THRESHOLDS = ("long long", "int")
MAX_DIGITS = 4000
# 按题面推算的上界通常比实际答案大一些，相差超过这个倍数时提醒核对。
FAR = 1000


class BoundError(ValueError):
    """answer 写错了。"""


def evaluate(text):
    """计算 "2*10^5 * 10^9" 这样的算式。"""
    source = text.replace("**", "^").replace("×", "*")
    tokens = re.findall(r"\d+(?:[eE]\d+)?|[-+*/^()]|\S", source)
    position = 0
    wrong = BoundError("answer.max 无法识别: %s（例如 2*10^5 * 10^9）" % text)

    def peek():
        return tokens[position] if position < len(tokens) else None

    def take():
        nonlocal position
        position += 1
        return tokens[position - 1]

    def power(base, exponent):
        if exponent < 0 or (abs(base) > 1 and exponent * len(str(abs(base))) > 2 * MAX_DIGITS):
            raise BoundError("answer.max 的指数过大或为负: %s" % text)
        return base ** exponent

    def limited(value):
        if abs(value) >= 10 ** MAX_DIGITS:
            raise BoundError("answer.max 超过 %d 位" % MAX_DIGITS)
        return value

    def atom():
        token = peek()
        if token is None:
            raise wrong
        take()
        if token == "(":
            value = total()
            if peek() != ")":
                raise wrong
            take()
        elif token[0].isascii() and token[0].isdigit():
            digits, _, exponent = token.lower().partition("e")
            if len(digits) > MAX_DIGITS or len(exponent) > 5:
                raise BoundError("answer.max 超过 %d 位" % MAX_DIGITS)
            value = int(digits) * power(10, int(exponent or 0))
        else:
            raise wrong
        if peek() == "^":
            take()
            value = power(value, atom())
        return limited(value)

    def product():
        value = atom()
        while peek() in ("*", "/"):
            if take() == "*":
                value = limited(value * atom())
            else:
                divisor = atom()
                if divisor == 0:
                    raise wrong
                value = -(-value // divisor)
        return value

    def total():
        value = product()
        while peek() in ("+", "-"):
            value = value + product() if take() == "+" else value - product()
        return limited(value)

    result = total()
    if position != len(tokens) or result < 0:
        raise wrong
    return result


def parse_answer(spec):
    """返回 (上界, 类型名)；没有填写时返回 None，高精度题没有写 max 时上界为 None。写错时抛出 BoundError。"""
    answer = spec.get("answer")
    if answer is None:
        return None
    if not isinstance(answer, dict) or (answer.get("max") is None and answer.get("type") != "big"):
        raise BoundError('answer 应写成 {"max": "10^18"} 的形式')
    kind = answer.get("type", DEFAULT_TYPE)
    if not isinstance(kind, str) or kind not in TYPES:
        raise BoundError("answer.type 应为 %s" % "、".join(TYPES))
    value = answer.get("max")
    if value is None:
        return None, kind
    if isinstance(value, str):
        return evaluate(value), kind
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value or value < 0:
        raise BoundError("answer.max 应为非负整数或算式")
    if value > 2 ** 53:
        raise BoundError("answer.max 超过 2^53，请写成字符串，例如 \"10^18\"")
    if value != int(value):
        raise BoundError("answer.max 应为整数")
    return int(value), kind


def show(value):
    text = str(value)
    return text if len(text) <= 40 else "%s…（共 %d 位）" % (text[:12], len(text))


def largest_integer(path):
    """文件中绝对值最大的整数，以去掉符号与前导零的数字串表示；没有整数时返回 None。"""
    best = None
    with open(path, "rb") as f:
        for line in f:
            for token in line.split():
                if token[:1] in (b"-", b"+"):
                    token = token[1:]
                if not token.isdigit():
                    continue
                digits = token.lstrip(b"0") or b"0"
                # 直接比较数字串：答案可能有几万位，逐个转成整数很慢。
                if best is None or (len(digits), digits) > (len(best), best):
                    best = digits
    return best and best.decode("ascii")


def _above(digits, value):
    limit = str(value)
    return (len(digits), digits) > (len(limit), limit)


def _answers(pdir, folder):
    path = os.path.join(pdir, folder)
    names = sorted(os.listdir(path)) if os.path.isdir(path) else []
    found = {name: largest_integer(os.path.join(path, name)) for name in names if name.endswith((".out", ".ans"))}
    return {"%s/%s" % (folder, name): digits for name, digits in found.items() if digits is not None}


def check_answer(pdir, spec):
    """核对答案上界，返回 (错误, 提醒, 一句话结论)。没有填写时返回 ([], [], None)。"""
    try:
        parsed = parse_answer(spec)
    except BoundError as error:
        return [str(error)], [], str(error)
    if parsed is None or parsed[0] is None:
        return [], [], None
    bound, kind = parsed
    errors, warns = [], []
    capacity = TYPES[kind]
    if capacity is not None and bound > capacity:
        errors.append("按题面范围，答案最大 %s，超出 %s 的上限 %s。请缩小题面范围，或让标程改用更大的类型并写明 answer.type" % (
            show(bound), kind, capacity))
    if resolve_judge(spec)["type"] != "interactive":
        data = _answers(pdir, "data")
        over = [name for name, digits in {**data, **_answers(pdir, "sample")}.items() if _above(digits, bound)]
        if over:
            errors.append("答案超过填写的上界 %s：%s。请重新推算 answer.max" % (
                show(bound), "、".join(over[:3]) + (" 等 %d 个" % len(over) if len(over) > 3 else "")))
        elif data:
            largest = max(data.values(), key=lambda digits: (len(digits), digits))
            for name in THRESHOLDS:
                if bound > TYPES[name] and not _above(largest, TYPES[name]):
                    warns.append("按题面范围，答案可以超过 %s，但 data/ 中最大只有 %s，溢出的程序不会被卡住，建议补一组极限数据" % (
                        name, show(largest)))
                    break
            if not _above(largest, bound // FAR):
                warns.append("填写的答案上界 %s 是 data/ 中最大答案 %s 的 %d 倍以上，请核对 answer.max 是否算错或多写了 0；没有算错时补一组答案更大的数据，题面限制了答案时改填更小的上界" % (
                    show(bound), show(largest), FAR))
    return errors, warns, (errors or warns or ["答案不超过 %s，%s 足够" % (show(bound), kind)])[0]


def missing_hint(pdir, spec):
    """答案含有整数却没有填写上界时的提醒，否则返回 None。"""
    if spec.get("answer") is not None or resolve_judge(spec)["type"] in ("interactive", "answer_only"):
        return None
    if not _answers(pdir, "data"):
        return None
    return "没有填写答案上界 answer.max，无法核对按题面范围答案是否会溢出"
