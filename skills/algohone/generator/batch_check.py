#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
batch_check.py —— 批量检查：对整个题库依次做校验、验题、对拍与题目检查，最后给出汇总表。

用法:
    python batch_check.py [<题库目录或题目目录> ...] [--steps validate,verify,stress,check]
        [--jobs N] [--rerun | --failed] [--full] [--on-timeout <方式>] [--rounds 10000] [--seconds 120] [--root <题库目录>] [--json <文件>] [--events]

    没有写目录时检查 AHO_ROOT 或当前目录中的全部题目，查找范围与管理面板相同。

步骤，总是按下面的次序进行，一步做完全部题目再做下一步：
    data      重造数据（make_data.py）。会改写 data/，旧文件照常备份，因此要在 --steps 中写明才做
    validate  校验数据（validate_data.py）
    verify    一键验题（verify_solutions.py）
    stress    自动对拍（stress_test.py）
    check     检查题目（check_problem.py），含英文名重名

并行与计时:
    --jobs 是最多同时处理的题数，缺省为 algohone config batch-jobs 或面板中设置的数，没有设置时为核数。题数不足时，剩余的份额分给每道题内部使用。
    验题要测用时，因此总是逐题进行，期间不做别的事，结果与单独验题一样可靠；--jobs 只限制它同时编译几份程序。
    对拍的 --seconds 按单独对拍时占满全部核心计算，每题分到的核心少时会相应延长。

中断与续跑:
    每做完一题就保存。按 Ctrl+C 中断后，再运行同一条命令，已经通过、之后又没有改动的会跳过，
    没有通过的重做。全部重做时加 --rerun。换了工具版本，或改了 --rounds 与 --seconds，也会重做。
    --failed 只重跑上次没有通过、无法运行或待复测的题目。上次通过的直接沿用，换了工具版本或改动过也不重做，
    改动过的会在表中注明；从来没有做过的不补做。

超时:
    验题时有不该超时的解法超时，全部做完后在汇总中列出，中途不询问。用 --on-timeout 对它们一起选择 wide、accept 或 default，
    含义见 verify_solutions.py。同时只验这些题：algohone batch --steps verify --failed --on-timeout wide

机器正忙:
    验题时的对错与得分照常保留，只有结论取决于用时的测试点记为“待复测”，见 verify_solutions.py。
    全部题目验完后再复测一次，仍然忙就留到下次：再次运行同一条命令，只重跑这些测试点。

结果:
    <题库>/.aho/batch.md               最近一次的汇总表
    <题目>/.aho/batch-<步骤>.log        这一步的完整输出
    没有通过、得分过高的错解与各项提醒列在汇总表下面。
    缺少校验程序、生成器、暴力解法等而没有做的，记为“缺少”，不算失败，但会在汇总中列出。
    题型不支持的步骤（例如交互题的对拍）记为“不适用”，不影响这道题算作“全部通过”。
    这次没有做的步骤，以前的结果没有通过或已过期时，这道题不算“全部通过”，单独列出，不影响退出码。

退出码: 0 没有失败，1 有题目没有通过、待复测或无法运行，130 中断。
"""

import argparse
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed

import benchmark
from check_state import (FOLDER, JUDGE_KEYS, KINDS, changed_files, check_states, input_names, load_record, match_files,
                         now, state_folder, state_path, take_snapshot, timeout_choices, tools_digest, write_record)
from legacy import home_dir, setting
from library import find_problems, library_root
from local_judge import CACHE_VARIABLE, load_spec
from make_data import MANUAL, DataError, find_commands
from solutions import SolutionError, find_solution, load_solutions
from spec_support import resolve_judge
from validate_data import find_validator, input_files
from verify_solutions import PENDING_CODE

HERE = os.path.dirname(os.path.abspath(__file__))
STEPS = {
    "data": ("造数据", "make_data.py"),
    "validate": ("校验", "validate_data.py"),
    "verify": ("验题", "verify_solutions.py"),
    "stress": ("对拍", "stress_test.py"),
    "check": ("检查", os.path.join("..", "tools", "check_problem.py")),
}
DEFAULT_STEPS = "validate,verify,stress,check"
# 重造数据时，spec.json 中影响结果的字段。
DATA_KEYS = JUDGE_KEYS + ("generator",)
PASS, FAIL, ERROR, PENDING, MISSING, SKIPPED = "通过", "未通过", "无法运行", "待复测", "缺少", "不适用"
NO_STRESS = "这种题型不支持对拍"
# 每道题的校验程序、checker 与 interactor。
HELPERS_PER_PROBLEM = 3
MAX_CACHE = 400


def read_json(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            value = json.load(f)
        return value if isinstance(value, dict) else {}
    except (OSError, ValueError):
        return {}


def missing_reason(pdir, step):
    """这道题为什么做不了这一步；能做时返回 None。配置有误时交给对应的脚本报告。"""
    spec = read_json(os.path.join(pdir, "spec.json"))
    try:
        if step == "data":
            manual = input_files(pdir, os.path.join("generator", MANUAL))
            return None if manual or find_commands(pdir, spec) else "没有数据生成器"
        if step == "validate":
            return None if find_validator(pdir) else "没有校验程序 validator.cpp"
        if step == "verify":
            return None if find_solution(pdir, spec, "std") else "没有标程"
        if step == "stress":
            judge = resolve_judge(spec)
            if judge["type"] in ("interactive", "grader", "answer_only") or judge["interactor"]:
                return NO_STRESS
            if not find_solution(pdir, spec, "std"):
                return "没有标程"
            if not find_solution(pdir, spec, "brute"):
                return "没有暴力解法"
            if not match_files(pdir, "generator/gen_small.py", "generator/gen_small.cpp"):
                return "没有小数据生成器 generator/gen_small.py"
    except (SolutionError, DataError, AttributeError, TypeError):
        pass
    return None


def data_files(pdir):
    """重造数据用到与写出的文件。"""
    names = input_names(pdir, "verify") | match_files(pdir, "validator.cpp", "std/*")
    for folder, _, files in os.walk(os.path.join(pdir, "generator")):
        if os.path.basename(folder) != "__pycache__":
            names |= {os.path.relpath(os.path.join(folder, name), pdir).replace(os.sep, "/") for name in files}
    return names


class Interrupted(Exception):
    """用户中断，正在运行的程序已经停止。"""


class Runner:
    """逐题运行各个脚本。中断时停止全部子进程，并清理它们的临时文件。"""

    def __init__(self, args, root, problems, tmp):
        self.args, self.root, self.tmp = args, root, tmp
        self.tools = tools_digest()
        self.lock = threading.Lock()
        self.stopped, self.running = False, set()
        self.env = {**os.environ, "PYTHONIOENCODING": "utf-8", "TMPDIR": tmp, "TEMP": tmp, "TMP": tmp,
                    CACHE_VARIABLE: str(min(MAX_CACHE, max(20, HELPERS_PER_PROBLEM * len(problems))))}

    def options(self, step, jobs):
        """返回 (影响结果的参数, 其余参数)。"""
        if step == "check":
            return [], ["--root", self.root]
        if step == "stress":
            seconds = self.args.seconds * max(1, (os.cpu_count() or 1) / jobs)
            return ["--rounds", str(self.args.rounds)], ["--seconds", "%g" % seconds, "--jobs", str(jobs)]
        if step == "verify" and self.args.full:
            return ["--full"], ["--jobs", str(jobs)]
        return [], ["--jobs", str(jobs)]

    def identity(self, step):
        limits = [self.args.rounds, self.args.seconds] if step == "stress" else ["full"] if step == "verify" and self.args.full else []
        return [self.tools, *limits, *(benchmark.rules() if step == "verify" else [])]

    # ── 沿用以前的结果 ──────────────────────────────────────────────────

    def reuse(self, pdir, step):
        """之前批量检查时通过、之后没有改动的结果；没有时返回 None。"""
        entry = read_json(state_path(pdir, "batch.json")).get(step)
        try:
            if self.args.rerun or entry["result"]["status"] != PASS or entry["result"].get("unfinished"):
                return None
            if entry["identity"] != self.identity(step) and not self.args.failed:
                return None
            if step == "verify" and not self.same_rules(pdir, entry["result"].get("relied") or {}):
                return None
            if step == "data":
                snapshot, names = entry["snapshot"], data_files(pdir)
            else:
                record = load_record(pdir, step)
                # 之后单独运行过这项检查时，以重做为准。
                if record is None or record["finishedAt"] != entry["finishedAt"]:
                    return None
                snapshot, names = record["snapshot"], input_names(pdir, step)
            changed = changed_files(pdir, snapshot, names)
            if changed and not self.args.failed:
                return None
            return {**entry["result"], "reused": True, "changed": changed}
        except (KeyError, TypeError, ValueError):
            return None

    def same_rules(self, pdir, relied):
        """靠放宽或接受超时才通过的解法，现在是否仍按同样的方式处理。"""
        if self.args.on_timeout in ("strict", "default") and timeout_choices(pdir):
            return False
        if not relied:
            return True
        choices = timeout_choices(pdir)
        modes = {one.source: one.on_timeout(choices.get(one.source)) for one in load_solutions(pdir, load_spec(pdir))}
        return all(rule == [modes.get(source), benchmark.wide_factor() if rule[0] == "wide" else None] for source, rule in relied.items())

    def tried(self, pdir, step):
        """以前批量检查时做过这一步，不论结果。检查题目不保存结果，总是重做。"""
        return step == "check" or step in read_json(state_path(pdir, "batch.json"))

    def keep(self, pdir, step, result, started):
        """保存一题一步的结果，供下次沿用。"""
        entry = {"identity": self.identity(step), "result": result}
        if step == "data":
            entry["snapshot"] = take_snapshot(pdir, data_files(pdir), DATA_KEYS)
        else:
            record = load_record(pdir, step)
            if record is not None and record["finishedAt"] >= started:
                entry["finishedAt"] = record["finishedAt"]
            elif result["status"] == PASS:
                return
        saved = read_json(state_path(pdir, "batch.json"))
        try:
            write_record(pdir, "batch", {**saved, step: entry})
        except OSError as error:
            print("[note] 没有保存 %s 的结果，下次会重做: %s" % (self.name(pdir), error))

    # ── 运行 ────────────────────────────────────────────────────────────

    def event(self, step, pdir, result=None):
        """--events 时输出一行 JSON，供面板显示进度；result 为 None 表示开始做这一步。"""
        if self.args.events:
            done = {"status": result["status"], "message": result["message"], "warnings": len(result["warnings"]),
                    "reused": bool(result.get("reused")), "unfinished": bool(result.get("unfinished")),
                    "timeouts": sorted({mode for modes in (result.get("timeouts") or {}).values() for mode in modes})} if result else {}
            # 一次写出，前面也换行：主线程的 print 分两次写出文字与换行，可能正好写到一半。
            sys.stdout.write("\n[event] %s\n" % json.dumps({"dir": pdir, "step": step, **done}))
            sys.stdout.flush()

    def name(self, pdir):
        return os.path.relpath(pdir, self.root).replace(os.sep, "/") if pdir != self.root else os.path.basename(pdir)

    def execute(self, command, log):
        """运行一个脚本，输出写入 log，返回退出码。"""
        options = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
        with open(log, "wb") as output:
            with self.lock:
                if self.stopped:
                    raise Interrupted
                process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
                                           env=self.env, **options)
                self.running.add(process)
            try:
                code = process.wait()
            finally:
                with self.lock:
                    self.running.discard(process)
        if self.stopped:
            raise Interrupted
        return code

    def stop(self):
        """停止全部子进程，连同它们启动的程序。"""
        with self.lock:
            self.stopped, running = True, list(self.running)
        for force in (False, True):
            for process in running:
                try:
                    if os.name == "nt":
                        subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], capture_output=True)
                    else:
                        os.killpg(process.pid, signal.SIGKILL if force else signal.SIGTERM)
                except OSError:
                    pass
            deadline = time.monotonic() + 3
            while not force and time.monotonic() < deadline and any(p.poll() is None for p in running):
                time.sleep(0.05)

    def run(self, pdir, step, jobs, retest=False):
        """做一题的一步，返回 {status, message, warnings, seconds, reused?, std?}。retest 表示只复测刚才待复测的测试点。"""
        reason = missing_reason(pdir, step)
        if reason:
            return {"status": SKIPPED if reason == NO_STRESS else MISSING, "message": reason, "warnings": [], "seconds": 0}
        reused = self.reuse(pdir, step)
        if reused:
            return reused
        if self.args.failed and not self.tried(pdir, step):
            return None
        fixed, other = self.options(step, jobs)
        folder = tempfile.mkdtemp(prefix="batch-", dir=self.tmp)
        log, report = os.path.join(folder, "output.log"), os.path.join(folder, "report.json")
        command = [sys.executable, os.path.join(HERE, STEPS[step][1]), pdir, *fixed, *other]
        if step == "verify":
            command += ["--on-timeout", self.args.on_timeout] if self.args.on_timeout and not retest else []
            command += ["--json", report] + (["--rerun"] if self.args.rerun and not retest else [])
        began, started = time.monotonic(), now()
        try:
            code = self.execute(command, log)
            with open(log, encoding="utf-8", errors="replace") as f:
                result = conclude(step, code, f.read(), read_json(report))
            result["seconds"] = round(time.monotonic() - began, 1)
            self.save_log(pdir, step, log)
            if step != "check":
                self.keep(pdir, step, result, started)
            return result
        finally:
            shutil.rmtree(folder, ignore_errors=True)

    def save_log(self, pdir, step, log):
        try:
            shutil.copyfile(log, os.path.join(state_folder(pdir), "batch-%s.log" % step))
        except OSError as error:
            print("[note] 没有保存 %s 的输出: %s" % (self.name(pdir), error))


def tagged(output, tag):
    return [line.strip()[len(tag):].strip() for line in output.splitlines() if line.strip().startswith(tag)]


def conclude(step, code, output, report):
    """从退出码、输出与验题报告得出一步的结论。"""
    results, errors, warnings = (tagged(output, tag) for tag in ("[result]", "[error]", "[warn]"))
    result = {"status": PASS if code == 0 else FAIL, "warnings": warnings}
    if step == "verify" and report:
        solutions = report.get("solutions") or []
        result["warnings"] = list(report.get("warnings") or []) + [
            "%s：%s" % (one["source"], text) for one in solutions for text in one["warnings"]]
        details = list(report.get("problems") or []) + ["%s：%s" % (one["source"], text) for one in solutions for text in one["problems"]]
        stds = [one for one in solutions if one["role"] == "std" and one["maxMs"] is not None]
        if stds:
            slowest = max(stds, key=lambda one: one["maxMs"])
            result["std"] = {"maxMs": slowest["maxMs"], "convertedMs": slowest.get("convertedMs"), "timeMs": slowest["timeMs"]}
        result["overscored"] = [{"source": one["source"], "score": one["score"], "limit": one["limit"], "message": one["stress"]["message"]}
                                for one in report.get("overscored") or []]
        result["unfinished"] = bool(report.get("unfinished"))
        again = [case for one in solutions for case in one["cases"].values() if case.get("retests")]
        if again:
            result["retested"] = {"cases": len(again), "saved": sum(case["verdict"] != "TLE" for case in again),
                                  "seconds": round(sum(one.get("retestSeconds") or 0 for one in solutions), 1)}
        result["relied"] = {one["source"]: one["rule"] for one in solutions if one.get("relied")}
        result["timeouts"] = {one["source"]: one["choices"] for one in solutions if one.get("choices")}
        if code == PENDING_CODE:
            result["status"] = PENDING
        result["message"] = "；".join(details) if code != 0 and details else report.get("message") or "".join(results[-1:])
    elif step == "check":
        result["message"] = "；".join(errors)
    elif results:
        result["message"] = results[-1]
    if code != 0 and not result.get("message"):
        lines = [line.strip() for line in output.splitlines() if line.strip()]
        result["status"] = ERROR
        result["message"] = errors[-1] if errors else lines[-1] if lines else "退出码 %d" % code
    return result


# ── 汇总 ────────────────────────────────────────────────────────────────

def width(text):
    return sum(2 if unicodedata.east_asian_width(char) in "WF" else 1 for char in text)


def table(rows):
    """Markdown 表格，并按显示宽度对齐，直接在终端里也能看。"""
    rows = [[cell.replace("|", "/") for cell in row] for row in rows]
    widths = [max(3, *(width(row[i]) for row in rows)) for i in range(len(rows[0]))]
    lines = ["| %s |" % " | ".join(cell + " " * (size - width(cell)) for cell, size in zip(row, widths)) for row in rows]
    lines.insert(1, "|%s|" % "|".join("-" * (size + 2) for size in widths))
    return lines


def cell(result):
    if result is None:
        return "未做"
    count = len(result["warnings"])
    changed = "，之后有改动" if result.get("changed") else ""
    return result["status"] + changed + ("，%d 条提醒" % count if count else "")


def time_cell(std):
    """标程最慢测试点的用时；设置了标准环境时是换算后的，见 benchmark.py。"""
    if not std:
        return ""
    if std["convertedMs"] is None:
        return "%.0f / %d ms" % (std["maxMs"], std["timeMs"])
    return "换算 %.0f / %d ms" % (std["convertedMs"], std["timeMs"])


def older_problems(pdir, steps):
    """这次没有做的检查中，以前的结果没有通过、待复测或已过期的，返回说明。"""
    found = []
    for state in check_states(pdir):
        if state["kind"] not in steps and (state["changed"] or not state["ok"]):
            found.append("%s%s" % (state["label"], "结果已过期" if state["changed"] else "待复测" if state["pending"] else "没有通过"))
    return found


def summarize(steps, names, results, older):
    """返回 (汇总的各行, 结论)。results 是 {(题目, 步骤): 结果}，older 是 {题目: older_problems 的结果}。"""
    timed = "verify" in steps
    header = ["题目"] + [STEPS[step][0] for step in steps] + (["标程用时 / 时限"] if timed else [])
    rows = [header]
    for name in names:
        std = (results.get((name, "verify")) or {}).get("std")
        rows.append([name] + [cell(results.get((name, step))) for step in steps]
                    + ([time_cell(std)] if timed else []))
    lines = table(rows)

    def section(title, entries):
        if entries:
            lines.extend(["", title, ""] + ["- " + entry for entry in entries])

    found = [(name, step, results[name, step]) for name in names for step in steps if (name, step) in results]
    failed = [name for name in names if any((results.get((name, step)) or {}).get("status") in (FAIL, ERROR) for step in steps)]
    section("没有通过：", ["%s，%s%s：%s" % (name, STEPS[step][0], one["status"], one["message"])
                       for name, step, one in found if one["status"] in (FAIL, ERROR)])
    # 已经列为没有通过的题不再列出，它的待复测结果在表格中。
    section("机器正忙，待复测，空闲后再次运行只重跑这些测试点：", ["%s：%s" % (name, one["message"])
                                                  for name, _, one in found if name not in failed and (one["status"] == PENDING or one.get("unfinished"))])
    section("这次没有做，但以前的结果需要处理：", ["%s：最近一次%s" % (name, "、".join(older[name])) for name in names if older.get(name)])
    section("得分过高的解法：", ["%s，%s：%d 分，上限 %d 分。%s" % (name, bad["source"], bad["score"], bad["limit"], bad["message"])
                          for name, _, one in found for bad in one.get("overscored", [])])
    section("超时后重测：", ["%s：%d 个测试点，%d 个没有再超时，用时 %.0f 秒" % (name, one["retested"]["cases"], one["retested"]["saved"], one["retested"]["seconds"])
                       for name, _, one in found if one.get("retested") and not one.get("reused")])
    missing = {}
    for name, step, one in found:
        if one["status"] == MISSING:
            missing.setdefault("%s没有做，%s" % (STEPS[step][0], one["message"]), []).append(name)
    section("缺少文件，没有检查：", ["%s（%d 题）：%s" % (text, len(who), "、".join(who)) for text, who in missing.items()])
    unsuited = {}
    for name, step, one in found:
        if one["status"] == SKIPPED:
            unsuited.setdefault("%s，%s" % (STEPS[step][0], one["message"]), []).append(name)
    section("不适用，不需要处理：", ["%s（%d 题）：%s" % (text, len(who), "、".join(who)) for text, who in unsuited.items()])
    # 同一条提醒往往许多题都有，合并成一条。
    warned = {}
    for name, step, one in found:
        for text in one["warnings"]:
            if step == "check" and any(text.startswith(("最近一次%s" % label, "%s结果已过期" % label)) for label in KINDS.values()):
                continue        # 上面已经列出
            if step == "verify" and one.get("unfinished") and "空闲后再次验题" in text:
                continue
            warned.setdefault("%s：%s" % (STEPS[step][0], text), []).append(name)
    section("提醒：", ["%s（%s）" % (text, "、".join(dict.fromkeys(who))) for text, who in warned.items()])

    undone = [name for name in names if any((name, step) not in results for step in steps)]
    pending = [name for name in names if name not in failed and any((results.get((name, step)) or {}).get("status") == PENDING for step in steps)]
    undone = [name for name in undone if name not in failed and name not in pending]
    taken = set(failed) | set(pending) | set(undone)
    partial = [name for name in names if name not in taken and any(results[name, step]["status"] == MISSING for step in steps)]
    taken |= set(partial)
    # 每题只算在一类中，因此“全部通过”的题没有任何需要处理的结果。
    stale = [name for name in names if name not in taken and (older.get(name) or any(results[name, step].get("changed") for step in steps))]
    parts = ["%d 题全部通过" % (len(names) - len(taken) - len(stale)), "%d 题没有通过" % len(failed)]
    parts += ["%d 题待复测" % len(pending)] if pending else []
    parts += ["%d 题这次通过，但有以前的结果没有通过或已过期" % len(stale)] if stale else []
    parts += ["%d 题缺少文件，有的步骤没有做" % len(partial)] if partial else []
    parts += ["%d 题没有做完" % len(undone)] if undone else []
    return lines, "共 %d 题：%s" % (len(names), "，".join(parts))


def duration(seconds):
    return "%d 秒" % seconds if seconds < 90 else "%d 分钟" % round(seconds / 60)


def retest(runner, problems, jobs, results):
    """全部题目验完后，复测机器正忙时留下的测试点。仍然忙时不再继续，留到下次。"""
    waiting = [pdir for pdir in problems if (results.get((runner.name(pdir), "verify")) or {}).get("unfinished")]
    if waiting:
        print("复测 %d 题中受机器正忙影响的测试点" % len(waiting), flush=True)
    for index, pdir in enumerate(waiting, 1):
        name = runner.name(pdir)
        before = results[name, "verify"]
        runner.event("verify", pdir)
        result = runner.run(pdir, "verify", jobs, retest=True)
        result["seconds"] = round(result["seconds"] + before["seconds"], 1)
        results[name, "verify"] = result
        runner.event("verify", pdir, result)
        print("[复测 %d/%d] %s  %s" % (index, len(waiting), name, cell(result)), flush=True)
        if result.get("unfinished"):
            print("机器仍然忙，其余的留到下次。空闲后再次运行同一条命令，只会重跑这些测试点", flush=True)
            break


def run_step(runner, step, problems, jobs, results):
    """对全部题目做一步。"""
    label, total = STEPS[step][0], len(problems)
    workers = 1 if step == "verify" else min(jobs, total)
    lock, waiting, spent, worked = threading.Lock(), [total], 0.0, 0
    began = time.monotonic()

    def one(pdir):
        with lock:      # 剩下的题比并行数少时，每题多分一些
            share = jobs if step == "verify" else max(1, jobs // min(workers, waiting[0]))
        try:
            runner.event(step, pdir)
            result = runner.run(pdir, step, share)
            if result is not None:
                runner.event(step, pdir, result)
            return result
        finally:
            with lock:
                waiting[0] -= 1

    print("\n== %s：%d 题%s ==" % (label, total, "，逐题进行" if step == "verify" else "，最多同时 %d 题" % workers), flush=True)
    with ThreadPoolExecutor(workers) as pool:
        futures = {pool.submit(one, pdir): runner.name(pdir) for pdir in problems}
        try:
            for index, future in enumerate(as_completed(futures), 1):
                result, name = future.result(), futures[future]
                if result is None:
                    print("[%s %d/%d] %s  以前没有做过，跳过" % (label, index, total, name), flush=True)
                    continue
                results[name, step] = result
                fresh = not result.get("reused") and result["status"] not in (MISSING, SKIPPED)
                spent, worked = spent + result["seconds"] * fresh, worked + fresh
                left = spent / worked * (total - index) / workers if worked else 0
                print("[%s %d/%d] %s  %s%s%s" % (
                    label, index, total, name, cell(result),
                    "，沿用上次结果" if result.get("changed") else "，没有改动，沿用上次结果" if result.get("reused") else "，%.1f 秒" % result["seconds"] if fresh else "，" + result["message"],
                    "（最多还需约 %s）" % duration(left) if left >= 60 else ""), flush=True)
                if result["status"] in (FAIL, ERROR, PENDING):
                    print("    %s" % result["message"], flush=True)
            if step == "verify":
                pool.submit(retest, runner, problems, jobs, results).result()
        except BaseException:
            runner.stop()
            raise
    print("%s用时 %s" % (label, duration(time.monotonic() - began)), flush=True)


def default_jobs():
    """这台电脑设置的并行数，由面板或 algohone config 写入 <数据目录>/panel.json；没有写或写错的用核数。"""
    try:
        with open(os.path.join(home_dir(), "panel.json"), encoding="utf-8") as f:
            saved = json.load(f)
    except (OSError, ValueError):
        saved = None
    jobs = saved.get("batchJobs") if isinstance(saved, dict) else None
    return jobs if type(jobs) is int and 1 <= jobs <= 256 else os.cpu_count() or 1


def parse_args():
    parser = argparse.ArgumentParser(description="批量检查整个题库，可以中断后继续，最后给出汇总表")
    parser.add_argument("paths", nargs="*", metavar="目录", help="题库目录或题目目录，缺省为 AHO_ROOT 或当前目录")
    parser.add_argument("--steps", default=DEFAULT_STEPS, metavar="步骤",
                        help="要做的步骤，用逗号分隔，可选 %s，缺省 %s。data 会改写 data/" % ("、".join(STEPS), DEFAULT_STEPS))
    parser.add_argument("--jobs", type=int, default=default_jobs(), metavar="N", help="最多同时处理几题，缺省为设置的并行数，没有设置时为核数；验题总是逐题进行")
    again = parser.add_mutually_exclusive_group()
    again.add_argument("--rerun", action="store_true", help="全部重做，不沿用以前的结果")
    again.add_argument("--failed", action="store_true", help="只重跑上次没有通过或待复测的题目，其余沿用上次结果")
    parser.add_argument("--full", action="store_true", help="验题时，得分已有定论也运行剩下的测试点")
    parser.add_argument("--on-timeout", choices=(*benchmark.ON_TIMEOUT, "default"), metavar="方式",
                        help="验题时，对上次有测试点意外超时的解法选择 wide（放宽后重测）、accept（接受超时）、strict 或 default（按偏好设置）")
    parser.add_argument("--rounds", type=int, default=10000, help="每题对拍的轮数，缺省 10000")
    parser.add_argument("--seconds", type=float, default=120, help="每题对拍最长多少秒，按占满全部核心计算，缺省 120")
    parser.add_argument("--root", metavar="题库目录", help="在这个目录中查找重名的题目，并保存汇总表")
    parser.add_argument("--json", metavar="文件", help="把完整结果写入 JSON 文件")
    parser.add_argument("--events", action="store_true", help="每题每步开始与结束时各输出一行 [event] 加 JSON，供其他程序显示进度")
    args = parser.parse_args()
    given = [step.strip() for step in args.steps.split(",") if step.strip()]
    unknown = [step for step in given if step not in STEPS]
    if unknown or not given:
        parser.error("未知的步骤 %s，可选 %s" % ("、".join(unknown), "、".join(STEPS)))
    args.steps = [step for step in STEPS if step in given]
    if args.jobs < 1 or args.rounds < 1 or args.seconds <= 0:
        parser.error("--jobs、--rounds 与 --seconds 必须大于 0")
    args.paths = args.paths or [args.root or setting("AHO_ROOT") or os.getcwd()]
    for path in args.paths + ([args.root] if args.root else []):
        if not os.path.isdir(path):
            sys.exit("[error] 目录不存在: %s" % path)
    return args


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")        # 题名中可能有终端编码写不出的字
    args = parse_args()
    problems = list(dict.fromkeys(os.path.realpath(pdir) for path in args.paths for pdir in find_problems(path)))
    if not problems:
        sys.exit("[error] 没有找到题目，题目目录中要有 spec.json: %s" % "、".join(args.paths))
    root = os.path.realpath(library_root(args.paths, args.root))

    # 用 nohup 或在后台运行时，有的信号本来就是忽略的，保持不变。
    signals = [getattr(signal, name) for name in ("SIGINT", "SIGTERM", "SIGHUP") if hasattr(signal, name)]
    signals = [number for number in signals if signal.getsignal(number) != signal.SIG_IGN]

    def interrupt(*_):
        for number in signals:      # 只中断一次，之后要停止子进程并给出汇总
            signal.signal(number, signal.SIG_IGN)
        raise KeyboardInterrupt

    for number in signals:
        signal.signal(number, interrupt)

    results, interrupted = {}, False
    with tempfile.TemporaryDirectory(prefix="aho-batch-", ignore_cleanup_errors=True) as tmp:
        runner = Runner(args, root, problems, tmp)
        names = [runner.name(pdir) for pdir in problems]
        print("题库 %s，%d 题" % (root, len(problems)), flush=True)
        try:
            for step in args.steps:
                run_step(runner, step, problems, args.jobs, results)
        except (KeyboardInterrupt, Interrupted):
            interrupted = True

    lines, message = summarize(args.steps, names, results, {runner.name(pdir): older_problems(pdir, args.steps) for pdir in problems})
    if "verify" in args.steps:
        lines += ["", "超时的判断方式：%s。" % benchmark.rule_text()]
        late = [(name, sorted(result["timeouts"])) for (name, step), result in results.items() if step == "verify" and result.get("timeouts")]
        if late:
            lines += ["", "不该超时却超时的解法，可能只是这台电脑较慢：", "", *("- %s：%s" % (name, "、".join(sources)) for name, sources in sorted(late)), "",
                      "要放宽后重测时运行 algohone batch --steps verify --failed --on-timeout wide，接受超时改为 accept。只处理其中一份见 verify_solutions.py。"]
    print("\n" + "\n".join(lines))
    finished = now()
    try:
        path = os.path.join(state_folder(root), "batch.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write("# 批量检查\n\n%s\n\n%s\n" % (message, "\n".join(lines)))
        print("\n汇总表已保存到 %s，各题的完整输出在题目的 %s/batch-*.log" % (path, FOLDER))
    except OSError as error:
        print("\n[note] 没有保存汇总表: %s" % error)
    ok = not interrupted and all(result["status"] in (PASS, MISSING, SKIPPED) for result in results.values())
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"ok": ok, "interrupted": interrupted, "message": message, "finishedAt": finished, "root": root, "steps": args.steps,
                       "problems": [{"dir": name, "results": {step: results[name, step] for step in args.steps if (name, step) in results}}
                                    for name in names]}, f, ensure_ascii=False)
    print("[result] %s%s" % ("已中断，再次运行同一条命令可以继续。" if interrupted else "", message))
    sys.exit(130 if interrupted else 0 if ok else 1)


if __name__ == "__main__":
    main()
