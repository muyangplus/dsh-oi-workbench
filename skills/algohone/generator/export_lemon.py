#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
export_lemon.py —— 导出 Lemon 评测机比赛数据（含 std 选手与 <比赛>.cdf）。

能力来源：Lemon/LemonLime 实战约定。
结构（经典 Lemon / LemonLime 通用）：
  <contest>/
    <contest>.cdf                              LemonLime 比赛文件（JSON，可直接“打开比赛”）
    data/<英文题名>/<英文题名><1..N>.in|.out   测试点
    source/std/<英文题名>.cpp                  标程选手
    README.txt                                  使用说明/配置表

用法：
  python generator/export_lemon.py \
      --contest LKCP \
      --problems drafts/csp-s-mock/climb drafts/csp-s-mock/signal \
      --out dist/lemon

说明：
  - 每题目录需含 spec.json（title/io/time/memory/cases）、data/ 与标程；std 选手只包含 C++ 标程；
  - 测试点命名采用 Lemon 惯用格式 <题目英文名><编号>.in/.out；
  - 默认打包为 <out>/<contest>-Lemon比赛数据.zip，--no-zip 可只生成目录；
  - 生成 <contest>.cdf：内含全部题目与 std 选手（未评测）；
    若目标目录已有 .cdf（例如用户已用 Lemon 保存过比赛），默认保留原文件，
    用 --force-cdf 可覆盖为新生成的干净 .cdf。
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

import oj_targets
import spec_support
from solutions import main_std

HERE = os.path.dirname(os.path.abspath(__file__))

# LemonLime 的比较方式（comparisonMode）
IGNORE_SPACES = 1
LEMON_CHECKER = 4
TESTLIB_CHECKER = 5


def load_problem(problem_dir):
    with open(os.path.join(problem_dir, "spec.json"), encoding="utf-8") as f:
        spec = json.load(f)
    io_mode, io_in, io_out = spec_support.resolve_io(spec)
    stem = os.path.splitext(io_in)[0] if io_mode == "file" else os.path.basename(os.path.normpath(problem_dir))
    try:
        groups, _ = oj_targets.resolve_groups(spec, os.path.join(problem_dir, "data"))
    except oj_targets.PackageError as error:
        sys.exit("[error] %s: %s" % (stem, error))
    if not groups:
        sys.exit("[error] %s: data/ 下没有可用的测试数据" % stem)
    judge = spec_support.resolve_judge(spec)
    # LemonLime 支持函数交互题，其余 SyncOJ 专有的设置都不支持。
    reason = None if judge["type"] == "grader" else spec_support.unsupported_reason(spec)
    errors = ([reason] if reason else []) + spec_support.limit_errors(spec)
    if errors:
        sys.exit("[error] %s: %s" % (stem, "；".join(errors)))
    problem = {
        "file": stem,
        "name": spec.get("title", stem),
        "cpp": stem + ".cpp",
        "io": {"type": "file", "input": io_in, "output": io_out} if io_mode == "file" else {},
        "interactive": bool(judge["interactor"]) or judge["type"] in ("interactive", "grader"),
        "judge": judge,
        "compile": spec_support.resolve_compile(spec),
        "time": spec.get("time", "1000ms"),
        "memory": spec.get("memory", spec_support.DEFAULT_MEMORY),
        "groups": groups,
        "npoints": sum(len(group.cases) for group in groups),
        "score": sum(group.score for group in groups),
        "depends": any(group.depends for group in groups),
        "dir": problem_dir,
        "checker": None,
    }
    # 手写的 checker_lemon.cpp 用 Lemon 自己的参数约定，其余 checker 按 testlib 调用。
    lemon_checker = os.path.join(problem_dir, "data", "checker_lemon.cpp")
    if not problem["interactive"] and (judge["spj"] or judge["checker"]):
        if os.path.isfile(lemon_checker):
            problem["checker"], problem["comparison"] = lemon_checker, LEMON_CHECKER
        elif judge["checker"]:
            try:
                problem["checker"] = oj_targets.find_source(problem_dir, judge["checker"], "checker")
            except oj_targets.PackageError as error:
                sys.exit("[error] %s: %s" % (stem, error))
            problem["comparison"] = TESTLIB_CHECKER
        else:
            sys.exit("[error] %s: 特殊评测未指定 judge.checker" % stem)
    return problem


def grader_source(problem):
    """LemonLime 交互题需要的 grader 源码；没有 grader 或 interact.h 时返回 None。"""
    data = os.path.join(problem["dir"], "data")
    if os.path.isfile(os.path.join(data, "interact.h")):
        return spec_support.grader_path(problem["dir"], {**problem["judge"], "type": "grader"})
    return None


def compiler_name(options):
    """LemonLime 编译器设置中的名称，例如 C++14 O2、C++17 O2；不开优化时没有后缀。"""
    return options.standard.upper().replace("GNU", "C") + ("" if options.optimize == "O0" else " " + options.optimize)


def checker_binary(problem):
    stem = os.path.splitext(os.path.basename(problem["checker"]))[0]
    return stem + (".exe" if os.name == "nt" else "")


def build_cdf(contest_title, problems):
    """生成 LemonLime <contest>.cdf 内容（JSON 可序列化 dict）。"""
    tasks = []
    for p in problems:
        io = p["io"]
        # 一个 testCase 就是一组：组内全部通过才得 fullScore。
        test_cases, number = [], 0
        for group in p["groups"]:
            numbers = range(number + 1, number + len(group.cases) + 1)
            number += len(group.cases)
            test_cases.append({
                "fullScore": group.score,
                "inputFiles": ["%s/%s%d.in" % (p["file"], p["file"], i) for i in numbers],
                "outputFiles": ["%s/%s%d.out" % (p["file"], p["file"], i) for i in numbers],
                "timeLimit": spec_support.parse_time_ms(p["time"]),
                "memoryLimit": spec_support.parse_memory_mb(p["memory"]),
            })
        comparison_mode, special_judge = IGNORE_SPACES, ""
        if p["interactive"]:
            special_judge = "%s/__grader.cpp" % p["file"]
        elif p["checker"]:
            comparison_mode = p["comparison"]
            special_judge = "%s/%s" % (p["file"], checker_binary(p))
        # 标准输入输出时文件名用不上，仍按惯例填写，便于在 LemonLime 中改成文件读写。
        in_name = io.get("input") or "%s.in" % p["file"]
        out_name = io.get("output") or "%s.out" % p["file"]
        standard = not io and not p["interactive"]
        task = {
            "answerFileExtension": "out",
            "comparisonMode": comparison_mode,
            "compilerConfiguration": {"g++": compiler_name(p["compile"])},
            "diffArguments": "--ignore-space-change --text --brief",
            "inputFileName": in_name,
            "outputFileName": out_name,
            "problemTitle": p["file"],
            "realPrecision": 3,
            "sourceFileName": p["file"],
            "specialJudge": special_judge,
            "standardInputCheck": standard,
            "standardOutputCheck": standard,
            "subFolderCheck": False,
            "taskType": 2 if p["interactive"] else 0,
            "testCases": test_cases,
        }
        if p["interactive"]:
            task["interactor"] = "%s/interact.h" % p["file"]
            task["interactorName"] = "interact.h"
            task["grader"] = "%s/__grader.cpp" % p["file"]
        tasks.append(task)
    contestant = {
        "contestantName": "std",
        "sourceFile": [p["cpp"] for p in problems],
        "compileState": [0] * len(problems),
        "compileMesaage": [""] * len(problems),
        "checkJudged": [False] * len(problems),
        "inputFiles": [[] for _ in problems],
        "memoryUsed": [[] for _ in problems],
        "message": [[] for _ in problems],
        "result": [[] for _ in problems],
        "score": [[] for _ in problems],
        "timeUsed": [[] for _ in problems],
        "judgingTime_date": 0,
        "judgingTime_time": 0,
        "judgingTime_timespec": 0,
    }
    return {
        "contestTitle": contest_title,
        "contestants": [contestant],
        "tasks": tasks,
        "version": "1.0",
    }


def build_readme(contest_title, cdf_filename, args, problems):
    rows = []
    total_score = 0
    for p in problems:
        total_score += p["score"]
        if p["io"]:
            fin, fout = p["io"]["input"], p["io"]["output"]
        else:
            fin, fout = "标准输入", "标准输出"
        rows.append(
            "  %-8s  %-12s %-10s %-11s  %-6s  %-7s  %-6d  %d\n"
            % (p["file"], p["cpp"], fin, fout,
               spec_support.time_text(p["time"]), spec_support.memory_text(p["memory"]), p["npoints"], p["score"])
        )
    readme = (
        "%s —— Lemon 评测机比赛数据\n" % contest_title
        + "==================================================\n"
        + "比赛：%s\n" % " / ".join(filter(None, (contest_title, args.subtitle)))
        + ("时间：%s\n" % args.time if args.time else "")
        + "\n"
        + "目录说明\n--------\n"
        + "  %s              LemonLime 比赛文件（可直接“打开比赛”选择）\n" % cdf_filename
        + "  data\\<英文题名>\\      每题的测试点（<英文题名><编号>.in/.out）\n"
        + "  source\\std\\          标程选手（源码即每题标程，可用来核对数据）\n\n"
        + "各题配置（“控制 → 自动添加试题”时按此填写）\n"
        + "------------------------------------------------\n"
        + "  题目目录      源文件名       输入文件    输出文件    时限     内存     测试点数  分值\n"
        + "".join(rows)
        + "  每组测试点的分值已写入 .cdf。\n\n"
        + "使用方法（经典 Lemon / LemonLime 通用）\n"
        + "--------------------------------------\n"
        + "1. 打开 Lemon/LemonLime → 文件 → 打开比赛 → 选择本目录下的 %s；\n" % cdf_filename
        + "   若无法直接打开，再“新建比赛”并把保存位置选为本目录，然后“自动添加试题”。\n"
        + "2. 菜单“控制 → 自动添加试题”，按上表为每道题设置时限与内存（打开 .cdf 时已内置）。\n"
        + "3. 建议把比较模式设为“忽略行末空格与文末换行”（全文比较）。\n"
        + "4. 切换到“选手”标签页 → 刷新，即可看到 std 选手（满分 %d）。\n" % total_score
        + "5. “评测全部”即可出分。\n\n"
        + "说明\n----\n"
        + "- 测试点文件命名采用 Lemon 惯用格式 <题目英文名><编号>.in/.out，\n"
        + "  Lemon 会自动识别各题源文件名与输入输出文件名。\n"
        + "- %s 由本工具生成，内含全部题目与 std 选手（未评测状态）。\n" % cdf_filename
        + "- 交互题/SPJ 已写入 .cdf 的 taskType/specialJudge；请用 LemonLime 打开确认。\n"
    )
    return readme


def write_files(contest_dir, problems):
    """写入测试数据、标程，以及 checker 或 grader。"""
    os.makedirs(os.path.join(contest_dir, "source", "std"))
    for p in problems:
        dst_data = os.path.join(contest_dir, "data", p["file"])
        os.makedirs(dst_data, exist_ok=True)
        for i, (source, answer) in enumerate((c for group in p["groups"] for c in group.cases), 1):
            shutil.copyfile(source, os.path.join(dst_data, "%s%d.in" % (p["file"], i)))
            shutil.copyfile(answer, os.path.join(dst_data, "%s%d.out" % (p["file"], i)))
        std_src = os.path.join(p["dir"], *(main_std(p["dir"]) or "std/std.cpp").split("/"))
        if p["interactive"]:
            lemon_std = os.path.join(p["dir"], "std", "std_lemon.cpp")
            if os.path.exists(lemon_std):
                std_src = lemon_std
            shutil.copyfile(grader_source(p), os.path.join(dst_data, "__grader.cpp"))
            shutil.copyfile(os.path.join(p["dir"], "data", "interact.h"), os.path.join(dst_data, "interact.h"))
        if std_src.endswith(".cpp"):
            shutil.copyfile(std_src, os.path.join(contest_dir, "source", "std", p["cpp"]))
        else:
            print("[warn] %s 的标程不是 C++，没有放进 std 选手，评测 std 时这道题没有分数" % p["file"])
        if p["checker"]:
            # 源码放在可执行文件旁边：换一种系统时需要重新编译，SyncOJ 导入时也读取源码。
            shutil.copyfile(p["checker"], os.path.join(dst_data, os.path.basename(p["checker"])))
            binary = os.path.join(dst_data, checker_binary(p))
            built = subprocess.run(
                ["g++", "-O2", "-std=c++14", "-static", "-I", os.path.join(HERE, "testlib"), p["checker"], "-o", binary],
                capture_output=True, text=True, errors="replace")
            if built.returncode != 0:
                sys.exit("[error] %s 的 checker 编译失败\n%s" % (p["file"], built.stderr))
            print("  [lemon] 已编译 %s 的 checker" % p["file"])


def main():
    ap = argparse.ArgumentParser(description="导出 Lemon 评测机比赛数据（含 std 选手与 .cdf）")
    ap.add_argument("--contest", default="LKCP")
    ap.add_argument("--subtitle", default="")
    ap.add_argument("--time", default="")
    ap.add_argument("--problems", nargs="+", required=True,
                    help="一个或多个题目目录（含 spec.json、data/、std/）")
    ap.add_argument("--out", default="dist/lemon", help="输出根目录")
    ap.add_argument("--no-zip", action="store_true", help="只生成目录，不打 zip")
    ap.add_argument("--force-cdf", action="store_true",
                    help="覆盖已有 <contest>.cdf（默认保留用户已保存的比赛文件）")
    ap.add_argument("--contest-title", default=None,
                    help="写入 .cdf 的 contestTitle（默认等于 --contest）")
    ap.add_argument("--cdf-name", default=None,
                    help="自定义 .cdf 文件名（默认 <contest>.cdf）")
    args = ap.parse_args()

    problems = []
    for problem in [load_problem(p) for p in args.problems]:
        if problem["interactive"] and not grader_source(problem):
            print("[warn] 未导出 %s：LemonLime 的交互题需要 data/ 中的 grader.cpp（或 __grader.cpp）与 interact.h，"
                  "不能使用 testlib interactor" % problem["file"])
            continue
        if problem["depends"]:
            print("[note] %s 的 subtask 依赖未写入 .cdf，得分可能偏高" % problem["file"])
        if not problem["compile"].usual:
            print("[note] %s 选用编译配置「%s」，请确认 LemonLime 的编译器设置中有这个名称，且选项与它一致" % (
                problem["file"], compiler_name(problem["compile"])))
        problems.append(problem)
    if not problems:
        print("[warn] 没有可以导出到 LemonLime 的题目，未生成比赛数据")
        return
    folder = spec_support.file_stem(args.contest)
    contest_dir = os.path.join(args.out, folder)
    contest_title = args.contest_title or args.contest
    cdf_filename = spec_support.file_stem(args.cdf_name or folder)
    if not cdf_filename.lower().endswith(".cdf"):
        cdf_filename += ".cdf"
    cdf_path = os.path.join(contest_dir, cdf_filename)

    keep_cdf = os.path.exists(cdf_path) and not args.force_cdf
    # 先在旁边生成，全部成功后再换上：中途失败（例如 checker 编译不过）时，原来的目录与比赛文件保持不变。
    os.makedirs(args.out, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".oiwb-", dir=args.out, ignore_cleanup_errors=True) as staging:
        fresh = os.path.join(staging, "new")
        write_files(fresh, problems)
        with open(os.path.join(fresh, "README.txt"), "w", encoding="utf-8") as f:
            f.write(build_readme(contest_title, cdf_filename, args, problems))
        if keep_cdf:
            shutil.copyfile(cdf_path, os.path.join(fresh, cdf_filename))
        else:
            with open(os.path.join(fresh, cdf_filename), "w", encoding="utf-8") as f:
                json.dump(build_cdf(contest_title, problems), f, ensure_ascii=False, separators=(",", ":"))
        replaced = os.path.join(staging, "old")
        if os.path.exists(contest_dir):
            os.rename(contest_dir, replaced)
        try:
            os.rename(fresh, contest_dir)
        except OSError:
            if os.path.exists(replaced):
                os.rename(replaced, contest_dir)
            raise

    if keep_cdf:
        print("[info] 保留已有 %s（--force-cdf 可覆盖）" % cdf_filename)
    else:
        print("[ok] Lemon 比赛文件: %s" % cdf_path)
    print("[ok] Lemon 数据目录: %s" % contest_dir)
    if not args.no_zip:
        zip_path = os.path.join(args.out, "%s-Lemon比赛数据.zip" % folder)
        with spec_support.replacing(zip_path) as partial, \
                zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED, compresslevel=spec_support.ZIP_LEVEL) as z:
            for root, _, files in os.walk(contest_dir):
                for f in files:
                    full = os.path.join(root, f)
                    rel = os.path.relpath(full, args.out).replace(os.sep, "/")
                    z.write(full, rel)
        print("[ok] Lemon zip: %s" % zip_path)


if __name__ == "__main__":
    main()
