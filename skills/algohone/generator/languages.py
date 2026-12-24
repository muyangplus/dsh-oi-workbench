#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
languages.py —— 解法可以使用的编程语言：怎样编译、怎样运行，以及在各 OJ 上的名称。

支持 C++、C、Java、Python 与 Kotlin，按扩展名区分。编译与运行参数参照 ICPC 赛场的设置：
    C        gcc -O2 -std=gnu11 -static ... -lm，优化级别与 C++ 相同
    Java     javac，java -XX:+UseSerialGC -Xss64m -Xmx<内存限制>m
    Python   优先用 pypy3，没有安装时用当前的 Python，后者通常慢得多
    Kotlin   kotlinc，运行参数与 Java 相同

环境变量 AHO_SOLUTION_PYTHON 指定运行 Python 解法的解释器，例如 python3；它不影响生成器与工作台自己的脚本。

C++ 的编译在 local_judge.py 中。checker、interactor、校验程序与函数交互题的 grader 只能用 C++，
数据生成器用 C++ 或 Python，它们不经过这里。

用法（供其他脚本使用）:
    language_of("std/std.java")          对应的 Language，不认识时返回 None
    build(source, folder, "program1")    编译一份 C++ 以外的解法，返回 (Command, 错误信息)
"""

import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass

from legacy import setting


@dataclass(frozen=True)
class Language:
    """name 是显示的名称，fence 是 Markdown 代码块的标记，oj_name 是 HOJ 与 QDUOJ 中的名称，它们没有这种语言时为 None。"""

    name: str
    suffix: str
    fence: str
    oj_name: str = None

    @property
    def key(self):
        """spec.json 的 timeFactors 中的名称。"""
        return self.fence


CPP = Language("C++", ".cpp", "cpp", "C++")
C = Language("C", ".c", "c", "C")
JAVA = Language("Java", ".java", "java", "Java")
PYTHON = Language("Python", ".py", "python", "Python3")
KOTLIN = Language("Kotlin", ".kt", "kotlin")
# 同名的标程有几种语言时，排在前面的优先。
LANGUAGES = (CPP, C, JAVA, PYTHON, KOTLIN)
SUFFIXES = tuple(language.suffix for language in LANGUAGES)
NAMES = "、".join(language.name for language in LANGUAGES)

C_STANDARD = "-std=gnu11"
JVM_FLAGS = ["-Dfile.encoding=UTF-8", "-XX:+UseSerialGC", "-Xss64m"]
INSTALL = {"gcc": "GCC", "javac": "JDK", "java": "JDK", "kotlinc": "Kotlin 编译器"}


class Command(list):
    """运行一份程序的参数列表。

    cap_address_space 为假时不能限制地址空间：Java 虚拟机启动时会预留远多于实际使用的地址，
    内存是否超限只看实际占用的峰值。language 决定时限放宽几倍，见 spec_support.resolve_time_factors。
    """

    def __init__(self, arguments, language=CPP, cap_address_space=True):
        super().__init__(arguments)
        self.language, self.cap_address_space = language, cap_address_space


class MissingTool(Exception):
    """没有安装这种语言的编译器或运行环境。"""


def language_of(source):
    suffix = os.path.splitext(source)[1]
    return next((language for language in LANGUAGES if language.suffix == suffix), None)


def solution_python():
    """返回 (解释器, 是否退回了普通 Python)。"""
    chosen = setting("AHO_SOLUTION_PYTHON")
    if chosen:
        return chosen, False
    pypy = shutil.which("pypy3")
    return (pypy, False) if pypy else (sys.executable, True)


def tool(name):
    path = shutil.which(name)
    if path is None:
        raise MissingTool("没有找到 %s，请安装 %s，并加入 PATH" % (name, INSTALL[name]))
    return path


def java_names(text):
    """从 Java 源码得到 (文件名应有的类名, 含 main 的类的全名)。

    public 类必须与文件同名，而出题时文件常叫 std.java 或 wrong_int.java，所以要按类名另存一份再编译。
    """
    text = re.sub(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'', " ", text, flags=re.S)
    package = re.search(r"^\s*package\s+([\w.]+)\s*;", text, re.M)
    depth, current, public, entry = 0, None, None, None
    pattern = r"[{}]|\b(public\s+)?(?:(?:final|abstract|strictfp|sealed)\s+)*(?:class|interface|enum|record)\s+(\w+)|\bvoid\s+main\b"
    for match in re.finditer(pattern, text):
        token = match.group(0)
        if token == "{":
            depth += 1
        elif token == "}":
            depth -= 1
        elif match.group(2):
            if depth == 0:
                current = match.group(2)
                public = public or (current if match.group(1) else None)
        elif depth == 1:
            entry = entry or current
    entry = entry or public or current or "Main"
    return public or entry, (package.group(1) + "." if package else "") + entry


def _compile(command, folder):
    """运行编译命令，返回错误信息，成功时为 None。"""
    print("[compile] %s" % " ".join(command))
    done = subprocess.run(command, cwd=folder, stdin=subprocess.DEVNULL, capture_output=True, text=True,
                          encoding="utf-8", errors="replace")
    return None if done.returncode == 0 else "%s\n%s" % (done.stdout, done.stderr)


def _jvm(language, memory_mb, *arguments):
    heap = ["-Xmx%dm" % memory_mb] if memory_mb else []
    return Command([tool("java"), *JVM_FLAGS, *heap, *arguments], language, cap_address_space=False)


def build(source, folder, name, memory_mb=None, static=True, optimize="-O2"):
    """编译 C++ 以外的一份解法，返回 (Command, 错误信息)，两者恰有一个为 None。

    产物放在 folder 中，以 name 命名；memory_mb 用作 Java 虚拟机的堆上限，static 与 optimize 只用于 C。没有安装编译器时抛出 MissingTool。
    """
    source, target = os.path.abspath(source), os.path.join(os.path.abspath(folder), name)
    language = language_of(source)
    if language is PYTHON:
        return Command([solution_python()[0], source], PYTHON), None
    if language is C:
        exe = target + (".exe" if os.name == "nt" else "")
        error = _compile([tool("gcc"), optimize, C_STANDARD, *(["-static"] if static else []), source, "-o", exe, "-lm"], folder)
        return (None, error) if error else (Command([exe], C), None)
    if language is JAVA:
        with open(source, encoding="utf-8-sig", errors="replace") as f:
            text = f.read()
        file_class, main_class = java_names(text)
        os.makedirs(target)
        copy = os.path.join(target, file_class + ".java")
        with open(copy, "w", encoding="utf-8") as f:
            f.write(text)
        error = _compile([tool("javac"), "-encoding", "UTF-8", "-d", target, copy], folder)
        return (None, error) if error else (_jvm(JAVA, memory_mb, "-cp", target, main_class), None)
    if language is KOTLIN:
        jar = target + ".jar"
        error = _compile([tool("kotlinc"), source, "-include-runtime", "-d", jar], folder)
        return (None, error) if error else (_jvm(KOTLIN, memory_mb, "-jar", jar), None)
    return None, "不支持这种语言: %s（支持 %s）" % (os.path.basename(source), NAMES)


def ran_out_of_memory(command, error_text):
    """Java 虚拟机到达堆上限时抛出异常并以非 0 退出，应当算超出内存限制，而不是运行错误。"""
    return not getattr(command, "cap_address_space", True) and "java.lang.OutOfMemoryError" in error_text
