#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
doctor.py —— 环境体检：检查出题要用的程序能否正常工作，并给出修复方法。

用法:
    python doctor.py [--json]

逐项实际运行一次，不只看命令是否存在：
    Python、g++（按 C++14 编译并运行）、静态编译（评测固定使用 -static）、
    testlib（checker、interactor 与校验程序）、其他解法语言（没有安装不算问题）、XeLaTeX（只影响整卷 PDF）。

不联网，不安装任何东西。退出码: 0 必需项全部正常，1 有必需项不能用。
--json 只输出一个 JSON 对象：{"ok": bool, "checks": [{"name", "status", "detail", "fix"}]}，
status 为 ok、warn（可选项不能用）、error（必需项不能用）或 skip（前一项不能用，没有检查）。
"""

import argparse
import contextlib
import io
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator"))

MIN_PYTHON = (3, 10)
COMPILE_TIMEOUT = 60
LATEX_TIMEOUT = 100

HELLO = "#include <bits/stdc++.h>\nint main(){auto f=[](auto x){return x+1;};std::cout<<f(41)<<std::endl;}\n"
TESTLIB = '#include "testlib.h"\nint main(int argc,char**argv){registerValidation(argc,argv);inf.readInt(1,9);inf.readEoln();inf.readEof();}\n'

# 解法可以使用的其他语言，各写一个输出 42 的小程序。
SAMPLES = {
    "C": '#include <stdio.h>\n#include <math.h>\nint main(void){printf("%.0f\\n",sqrt(1764.0));return 0;}\n',
    "Java": 'public class Main{public static void main(String[] a){System.out.println(42);}}\n',
    "Python": "print(42)\n",
    "Kotlin": "fun main() { println(42) }\n",
}

# 各系统安装工具链的命令；键是包管理器，按顺序取第一个存在的。
INSTALL = {
    "g++": {
        "apt-get": "sudo apt-get install g++",
        "dnf": "sudo dnf install gcc-c++",
        "pacman": "sudo pacman -S gcc",
        "zypper": "sudo zypper install gcc-c++",
    },
    "static": {
        "apt-get": "sudo apt-get install libc6-dev g++",
        "dnf": "sudo dnf install glibc-static libstdc++-static",
        "pacman": "sudo pacman -S glibc gcc",
        "zypper": "sudo zypper install glibc-devel-static",
    },
    "xelatex": {
        "apt-get": "sudo apt-get install texlive-xetex texlive-lang-chinese texlive-latex-extra",
        "dnf": "sudo dnf install texlive-scheme-medium texlive-xecjk texlive-fandol texlive-lastpage",
        "pacman": "sudo pacman -S texlive-xetex texlive-langchinese texlive-latexextra",
        "zypper": "sudo zypper install texlive-xetex texlive-xecjk texlive-fandol texlive-lastpage",
    },
}
OTHER = {
    "Darwin": {
        "g++": "运行 xcode-select --install",
        "static": "macOS 不支持静态链接。请在 Linux 虚拟机或容器中评测；"
                  "临时评测可直接运行 local_judge.py，并加 --compile \"-O2 -std=c++14\"",
        "xelatex": "安装 MacTeX，或运行 brew install --cask mactex-no-gui",
    },
    "Windows": {
        "g++": "安装 MSYS2，在其中运行 pacman -S mingw-w64-ucrt-x86_64-gcc，再把 ucrt64\\bin 加入 PATH",
        "static": "使用 MSYS2 的 mingw-w64 工具链，并确认 PATH 中排在最前的 g++ 就是它",
        "xelatex": "安装 TeX Live，安装时包含中文支持",
    },
}


def install_hint(what):
    system = platform.system()
    if system in OTHER:
        return OTHER[system][what]
    for manager, command in INSTALL[what].items():
        if shutil.which(manager):
            return "运行 " + command
    return {"g++": "用系统的包管理器安装 g++", "static": "用系统的包管理器安装 C 与 C++ 标准库的静态版本",
            "xelatex": "安装 TeX Live，包含 xeCJK、fandol 与 lastpage"}[what]


def run(command, timeout, **options):
    """返回 (是否成功, 输出)；找不到命令或超时也算不成功。"""
    try:
        done = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout, **options)
    except subprocess.TimeoutExpired:
        return False, "运行超过 %d 秒" % timeout
    except OSError as error:
        return False, str(error)
    return done.returncode == 0, done.stdout.decode("utf-8", "replace").strip()


def reason(output):
    """编译输出里最有用的一行。"""
    lines = [line.strip() for line in output.splitlines() if line.strip()]
    picked = [line for line in lines if "error" in line.lower() or "cannot find" in line or line.startswith("!")]
    return (picked or lines or ["没有输出"])[0][:200]


def check_python():
    version = platform.python_version()
    if sys.version_info[:2] < MIN_PYTHON:
        return "error", "%s，版本太旧" % version, "安装 Python %d.%d 或更高版本，再用环境变量 OIWB_PYTHON 指定它" % MIN_PYTHON
    return "ok", "%s（%s）" % (version, sys.executable), ""


def build_and_run(tmp, name, source, flags, stdin=b""):
    """编译并运行一个小程序，返回 (是否成功, 输出)。"""
    path, exe = os.path.join(tmp, name + ".cpp"), os.path.join(tmp, name + ".exe")
    with open(path, "w", encoding="utf-8") as f:
        f.write(source)
    ok, output = run(["g++", *flags, path, "-o", exe], COMPILE_TIMEOUT)
    return run([exe], 10, input=stdin) if ok else (False, output)


def check_gxx(tmp):
    if not shutil.which("g++"):
        return "error", "没有找到 g++", install_hint("g++")
    version = run(["g++", "--version"], 10)[1].splitlines()[:1]
    ok, output = build_and_run(tmp, "hello", HELLO, ["-O2", "-std=c++14"])
    if not ok or output != "42":
        return "error", "不能编译或运行 C++14 程序：" + reason(output), install_hint("g++")
    empty = os.path.join(tmp, "empty.cpp")
    with open(empty, "w", encoding="utf-8"):
        pass
    newer = [number for number in ("17", "20", "23", "26") if run(["g++", "-std=c++" + number, "-fsyntax-only", empty], COMPILE_TIMEOUT)[0]]
    return "ok", "%s，C++ 标准可选 %s" % (version[0] if version else "g++", "、".join(["14", *newer])), ""


def check_static(tmp):
    ok, output = build_and_run(tmp, "static", HELLO, ["-O2", "-std=c++14", "-static"])
    if not ok or output != "42":
        return "error", "加 -static 后不能编译或运行：" + reason(output), install_hint("static")
    return "ok", "可以使用 -static", ""


def check_testlib(tmp, flags):
    include = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "generator", "testlib")
    if not os.path.isfile(os.path.join(include, "testlib.h")):
        return "error", "缺少内置的 testlib.h", "重新安装工作台"
    ok, output = build_and_run(tmp, "testlib", TESTLIB, ["-O2", "-std=c++14", *flags, "-I" + include], b"5\n")
    if not ok:
        return "error", "不能编译或运行校验程序：" + reason(output), "更新 g++，或重新安装工作台"
    return "ok", "可以编译 checker、interactor 与校验程序", ""


def check_languages(tmp):
    """C++ 以外的解法语言。没有安装时只说明，装了却不能用时才提醒。"""
    import languages
    usable, absent, broken = [], [], []
    for name, source in SAMPLES.items():
        language = next(entry for entry in languages.LANGUAGES if entry.name == name)
        path = os.path.join(tmp, "sample" + language.suffix)
        with open(path, "w", encoding="utf-8") as f:
            f.write(source)
        with contextlib.redirect_stdout(io.StringIO()):
            try:
                command, error = languages.build(path, tmp, "sample-" + language.fence, 256)
            except languages.MissingTool as missing:
                absent.append("%s（%s）" % (name, missing))
                continue
        # Java 虚拟机可能在标准错误中输出提示，只看最后一行。
        ok, output = run(command, 30) if command else (False, error)
        if not ok or output.split("\n")[-1].strip() != "42":
            broken.append("%s：%s" % (name, reason(output)))
        elif language is languages.PYTHON:
            usable.append("Python（没有 pypy3，用普通 Python，较慢）" if languages.solution_python()[1] else "Python（%s）" % command[0])
        else:
            usable.append(name)
    detail = "可以使用 %s" % "、".join(["C++"] + usable)
    if absent:
        detail += "；不能使用 " + "、".join(absent)
    if broken:
        return "warn", "已安装但不能用：%s" % "；".join(broken), "重新安装对应的编译器；不用这种语言写解法时可以忽略"
    return "ok", detail, ""


def check_xelatex(tmp):
    if not shutil.which("xelatex"):
        return "warn", "没有安装，整场构建会跳过整卷 PDF", install_hint("xelatex")
    # 使用整卷 PDF 真正的导言区，这样缺少任何宏包或字体都能发现。
    from build_statement_pdf import PREAMBLE
    with open(os.path.join(tmp, "exam.tex"), "w", encoding="utf-8") as f:
        f.write(PREAMBLE.replace("@CL@", "体检").replace("@CS@", "").replace("@LV@", "") + "中文 $a^2$\n\\end{document}\n")
    ok, output = run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", "exam.tex"], LATEX_TIMEOUT, cwd=tmp)
    if not ok:
        return "warn", "不能生成整卷 PDF：" + reason(output), install_hint("xelatex")
    return "ok", "可以生成整卷 PDF", ""


def examine():
    checks = []

    def add(name, result):
        checks.append(dict(zip(("name", "status", "detail", "fix"), (name, *result))))
        return result[0] == "ok"

    add("Python", check_python())
    # 旧版 Python 也要能运行到这里，所以不用 3.10 才有的 ignore_cleanup_errors。
    tmp = tempfile.mkdtemp(prefix="oiwb-doctor-")
    try:
        if add("g++", check_gxx(tmp)):
            static = add("静态编译", check_static(tmp))
            add("testlib", check_testlib(tmp, ["-static"] if static else []))
        else:
            for name in ("静态编译", "testlib"):
                add(name, ("skip", "g++ 不能用，没有检查", ""))
        add("解法语言", check_languages(tmp))
        add("XeLaTeX", check_xelatex(tmp))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return checks


def main():
    ap = argparse.ArgumentParser(description="检查出题环境，并给出修复方法")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args()
    checks = examine()
    broken = [check["name"] for check in checks if check["status"] == "error"]
    optional = [check["name"] for check in checks if check["status"] == "warn"]
    if args.json:
        print(json.dumps({"ok": not broken, "checks": checks}, ensure_ascii=False))
    else:
        for check in checks:
            print("[%s] %s：%s" % (check["status"], check["name"], check["detail"]))
            if check["fix"]:
                print("       修复：%s" % check["fix"])
        if broken:
            print("[result] 不能正常出题，需要修复：%s" % "、".join(broken))
        else:
            print("[result] 可以正常出题%s" % ("；可选项不能用：%s" % "、".join(optional) if optional else ""))
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
