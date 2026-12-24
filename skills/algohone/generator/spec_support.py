#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
spec_support.py —— spec.json 的 io / judge 解析共享工具（批次 2，v0.1.2）。

统一约定（新字段，同时兼容旧字段）：
    "io":    { "type": "standard" | "file", "input": "xxx.in", "output": "xxx.out" }
    "judge": {
        "type": "default" | "subtask" | "interactive" | "communication" | "grader" | "answer_only",
        "mode": "traditional" | "subtask" | "acm",   # 计分语义
        "spj": bool,
        "checker": "spj.cpp",
        "interactor": "interactor.cpp",
        "grader": "grader.cpp",                      # type=grader：带 main 的源码，与选手的函数一起编译
        "compare": "both" | "trailing_spaces" | "trailing_newlines" | "strict"
    }

compare 是没有 checker 时的比较方式：both（默认）忽略行末空白与文末空行，strict 逐字节比较，
另外两种各忽略一项。只有本地评测与 SyncOJ 包按它评测，见 unsupported_reason。

旧字段兼容：
    "fileIO": {"input": "...", "output": "..."}         等效 io.type=file
    "judge.type": "special"                             等效 spj=true（配合 checker）
"""

import contextlib
import math
import os
import re
import subprocess
import tempfile
from dataclasses import dataclass

# 题目包的压缩级别。测试数据上比默认的 6 级快约三倍，体积只大约 2%。
ZIP_LEVEL = 4

# spec.json 没有写 memory 时的内存限制，各种题目包、评测与题面都用它。
DEFAULT_MEMORY = "256m"

# 编译 C++ 解法的缺省选项。只有标准与优化级别可以选，-static 总是加上。
DEFAULT_STANDARD, DEFAULT_OPTIMIZE = "c++14", "O2"
# spec.json 没有写 timeFactors 时，各语言的时限是 C++ 的几倍。C 与 C++ 总是 1 倍，不能修改。
DEFAULT_TIME_FACTORS = {"java": 2, "kotlin": 2, "python": 2}
TIME_FACTOR_NAMES = {"java": "Java", "kotlin": "Kotlin", "python": "Python"}
MAX_TIME_FACTOR = 10

COMPARE_MODES = ("both", "trailing_spaces", "trailing_newlines", "strict")


def _number(value, units, name, example):
    """把带单位的正数换算成数值；units 是 {单位: 倍数}，没有单位的键是空字符串。"""
    if not isinstance(value, bool):
        match = re.fullmatch(r"(\d+(?:\.\d*)?|\.\d+)\s*([a-z]*)", str(value).strip().lower())
        if match and match.group(2) in units:
            number = float(match.group(1)) * units[match.group(2)]
            if number > 0:
                return max(1, math.floor(number + 1e-6))
    raise ValueError("%s无法识别: %s（例如 %s）" % (name, value, example))


def parse_time_ms(value):
    """spec.json 的 time 换算成毫秒：1000ms、1.5s，没有单位时按毫秒。写错时抛出 ValueError。"""
    return _number(value, {"": 1, "ms": 1, "s": 1000}, "时间限制", "1000ms")


def parse_memory_mb(value):
    """spec.json 的 memory 换算成 MB：256m、256MB、1g、262144k，没有单位时按 MB。写错时抛出 ValueError。"""
    units = {"": 1}
    for prefix, factor in (("k", 1 / 1024), ("m", 1), ("g", 1024)):
        units.update({prefix: factor, prefix + "b": factor, prefix + "ib": factor})
    return _number(value, units, "内存限制", "256m")


def time_text(value):
    """题面与说明中的时限：1 秒、250 ms。"""
    ms = parse_time_ms(value)
    return "%d ms" % ms if ms % 1000 else "%d 秒" % (ms // 1000)


def memory_text(value):
    return "%d MiB" % parse_memory_mb(value)


@dataclass(frozen=True)
class CompileOptions:
    """编译 C++ 解法的选项。others 是 spec.json 中另外写的参数，只有 SyncOJ 使用。"""

    standard: str = DEFAULT_STANDARD
    optimize: str = DEFAULT_OPTIMIZE
    others: tuple = ()

    @property
    def flags(self):
        return "-%s -std=%s -static" % (self.optimize, self.standard)

    @property
    def usual(self):
        return (self.standard, self.optimize) == (DEFAULT_STANDARD, DEFAULT_OPTIMIZE)


def resolve_compile(spec):
    """spec.json 的 compile.cpp 中的标准与优化级别，没有写的用缺省值。写错时抛出 ValueError。"""
    options = spec.get("compile")
    text = options.get("cpp") if isinstance(options, dict) else options
    if text is None:
        return CompileOptions()
    if not isinstance(text, str):
        raise ValueError("编译选项应为文字（例如 -O2 -std=c++17）")
    standard, optimize, others = DEFAULT_STANDARD, DEFAULT_OPTIMIZE, []
    for flag in text.split():
        if flag.startswith("-std="):
            standard = flag[5:]
            if not re.fullmatch(r"(?:c|gnu)\+\+\d\w", standard):
                raise ValueError("C++ 标准无法识别: %s（例如 -std=c++17）" % flag)
        elif flag.startswith("-O"):
            optimize = "O1" if flag == "-O" else flag[1:]
            if not re.fullmatch(r"O[0-3]", optimize):
                raise ValueError("优化级别只能是 -O0、-O1、-O2 或 -O3: %s" % flag)
        elif flag != "-static":
            others.append(flag)
    return CompileOptions(standard, optimize, tuple(others))


def resolve_time_factors(spec):
    """各语言的时限是 time 的几倍：{"java": 2, "kotlin": 2, "python": 2}。写错时抛出 ValueError。"""
    given = spec.get("timeFactors")
    if given is None:
        return dict(DEFAULT_TIME_FACTORS)
    if not isinstance(given, dict):
        raise ValueError('时限倍数应为对象（例如 {"java": 2, "python": 2}）')
    for name, factor in given.items():
        if name not in DEFAULT_TIME_FACTORS:
            raise ValueError("时限倍数只能写 %s，不能写 %s。C 与 C++ 总是 1 倍" % ("、".join(DEFAULT_TIME_FACTORS), name))
        if isinstance(factor, bool) or not isinstance(factor, (int, float)) or not 1 <= factor <= MAX_TIME_FACTOR:
            raise ValueError("%s 的时限倍数应为 1 到 %d 的数字: %s" % (name, MAX_TIME_FACTOR, factor))
    return {**DEFAULT_TIME_FACTORS, **given}


def time_factor(factors, language):
    """language 是 languages.Language；没有列出的语言是 1 倍。"""
    return factors.get(language.key, 1)


def scaled_time(time_ms, factor):
    return max(1, round(time_ms * factor))


def factors_text(factors):
    """Java 2 倍、Kotlin 2 倍、Python 2 倍；都是 1 倍时说明各语言相同。"""
    if all(factor == 1 for factor in factors.values()):
        return "各语言相同"
    return "、".join("%s %g 倍" % (TIME_FACTOR_NAMES[name], factor) for name, factor in factors.items())


def language_notes(spec, oj, std_language=None, compiles=False, rates=None):
    """包中没有写入的编译选项与语言时限，返回需要告诉用户的说明。

    compiles 表示包里已写明编译选项；rates 是这个 OJ 固定使用的时限倍数，不写表示由 OJ 的设置决定。
    时限倍数只在题目写了 timeFactors，或标程的语言需要放宽时说明。
    """
    notes, options, factors = [], resolve_compile(spec), resolve_time_factors(spec)
    if not compiles and not options.usual:
        notes.append("题目按 -std=%s -%s 验证，%s 的题目包不能指定，请确认 OJ 上有相同的 C++ 选项" % (options.standard, options.optimize, oj))
    relevant = "timeFactors" in spec or (std_language is not None and time_factor(factors, std_language) != 1)
    if rates:
        names = [name for name, rate in rates.items() if factors[name] != rate]
        if relevant and names:
            notes.append("%s 固定把%s的时限放宽为 %s，不能按题目修改，与本题的设置（%s）不同" % (
                oj, "、".join(TIME_FACTOR_NAMES[name] for name in names), "、".join("%g 倍" % rates[name] for name in names), factors_text(factors)))
    elif relevant and any(factor != 1 for factor in factors.values()):
        notes.append("%s 的题目包不能写各语言的时限，本题的设置（%s）没有写入，实际倍数由 OJ 决定" % (oj, factors_text(factors)))
    return notes


def limit_errors(spec):
    """时间、内存与栈限制，以及编译选项与时限倍数的写法错误，都能识别时为空列表。"""
    errors = []
    for key, default, parse in (("time", "1000ms", parse_time_ms), ("memory", DEFAULT_MEMORY, parse_memory_mb),
                                ("stackLimit", None, parse_memory_mb)):
        try:
            if key in spec or default:
                parse(spec.get(key, default))
        except ValueError as error:
            errors.append("%s 的%s" % (key, error))
    for key, resolve in (("compile.cpp", resolve_compile), ("timeFactors", resolve_time_factors)):
        try:
            resolve(spec)
        except ValueError as error:
            errors.append("%s 的%s" % (key, error))
    return errors


@contextlib.contextmanager
def replacing(path):
    """给出一个临时路径，正常结束后换成 path。中途失败或被终止时，原来的文件保持不变。"""
    folder, name = os.path.split(os.path.abspath(path))
    with tempfile.TemporaryDirectory(prefix=".oiwb-", dir=folder, ignore_cleanup_errors=True) as staging:
        partial = os.path.join(staging, name)
        yield partial
        os.replace(partial, path)


def run_captured(command, **options):
    """运行命令并取回文本输出。

    内置脚本的输出固定为 UTF-8：Windows 上重定向的输出默认用系统编码，直接读取会乱码或报错。
    选手程序与 checker 可能输出任意字节，不能识别的部分显示为替换字符。
    """
    return subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace",
                          env={**os.environ, "PYTHONIOENCODING": "utf-8"}, **options)


def resolve_io(spec):
    """返回 (mode, input_name, output_name)。mode ∈ standard|file。"""
    io = spec.get("io") or {}
    if isinstance(io, dict) and io.get("type") == "file":
        return "file", io.get("input") or "problem.in", io.get("output") or "problem.out"
    fio = spec.get("fileIO")
    if isinstance(fio, dict) and (fio.get("input") or fio.get("output")):
        return "file", fio.get("input") or "problem.in", fio.get("output") or "problem.out"
    return "standard", None, None


def resolve_judge(spec):
    """返回归一化的 judge 字典：{type, mode, spj, checker, interactor, grader, compare}。"""
    judge = spec.get("judge") or {}
    if not isinstance(judge, dict):
        judge = {}
    judge = dict(judge)
    jtype = judge.get("type") or "default"
    if jtype == "special":
        jtype = "default"
        judge["spj"] = True
    if jtype == "communication":
        jtype = "interactive"          # 本地/打包按 interactive 处理
    if jtype == "interactive":
        judge["spj"] = True
    spj = bool(judge.get("spj"))
    return {
        "type": jtype,
        "mode": judge.get("mode"),
        "spj": spj,
        "checker": judge.get("checker"),
        "interactor": judge.get("interactor"),
        "grader": judge.get("grader"),
        "compare": judge.get("compare") or "both",
    }


def find_checker_source(pdir, name):
    """checker 或 interactor 的源码，放在 data/ 或 checker/；找不到时返回 None。"""
    paths = [os.path.join(pdir, folder, name) for folder in ("data", "checker")]
    return next((path for path in paths if os.path.isfile(path)), None)


def grader_path(pdir, judge):
    """函数交互题的 grader 源码；不是函数交互题或找不到时返回 None。

    旧写法 type=interactive 只有 grader、没有 interactor 时也算函数交互题。
    """
    if judge["type"] != "grader" and (judge["type"] != "interactive" or judge["interactor"]):
        return None
    names = [judge["grader"]] if judge["grader"] else ["__grader.cpp", "grader.cpp"]
    paths = [os.path.join(pdir, folder, name) for name in names for folder in ("data", "checker")]
    return next((path for path in paths if os.path.isfile(path)), None)


def unsupported_reason(spec):
    """Hydro、HOJ 等包无法表达的评测设置；都能表达时返回 None。"""
    judge = resolve_judge(spec)
    if judge["type"] == "grader":
        return "函数交互题（judge.type=grader）只能打包到 SyncOJ 与 LemonLime"
    if judge["type"] == "answer_only":
        return "提交答案题（judge.type=answer_only）只能打包到 SyncOJ"
    if judge["compare"] != "both":
        return "比较方式 judge.compare=%s 只能打包到 SyncOJ" % judge["compare"]
    return None


def resolve_mode(spec):
    """返回计分模式：traditional | subtask | acm。"""
    mode = (spec.get("judge") or {}).get("mode")
    if mode in ("traditional", "subtask", "acm"):
        return mode
    if str(spec.get("type", "oi")).lower() in ("acm", "0", "false"):
        return "acm"
    if spec.get("subtasks"):
        return "subtask"
    return "traditional"


def subtask_type(spec, subtask):
    """subtask 的计分方式：min（全部通过才得分，缺省）| sum | max。"""
    average = str(spec.get("judgeCaseMode") or "").lower() == "subtask_average"
    return subtask.get("type") or ("sum" if average else "min")


def case_points(spec, subtask):
    """subtask 中每个测试点单独计分时的分值：求和时均分，除非测试点写明 score；其余为整组分值。"""
    cases = subtask.get("cases") or []
    total = int(subtask.get("score") or 0)
    if subtask_type(spec, subtask) != "sum":
        return [total] * len(cases)
    base, rem = divmod(total, max(1, len(cases)))
    return [int(case["score"]) if case.get("score") is not None else base + (1 if i < rem else 0)
            for i, case in enumerate(cases)]


def letter(index):
    """比赛中第 index 道题的题号：A、B、……、Z、AA。"""
    name, index = "", index + 1
    while index:
        index, rest = divmod(index - 1, 26)
        name = chr(65 + rest) + name
    return name


def file_stem(name):
    """把比赛名变成各系统都能用的文件名；只影响文件名，标题照原样显示。"""
    return re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", name).strip(" .") or "contest"
