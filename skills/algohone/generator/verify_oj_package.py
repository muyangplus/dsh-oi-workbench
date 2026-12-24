#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
verify_oj_package.py —— 校验 build_oj_package.py 生成的题目包（纯标准库）。

用法:
    python verify_oj_package.py <题目包.zip> --target <OJ>

从 zip 重新读出评测配置，核对它引用的数据齐全、没有多余的测试点，且分值之和为 100。
"""

import argparse
import hashlib
import io
import json
import re
import sys
import xml.etree.ElementTree as ElementTree
import zipfile

LAYOUT = {
    "syncoj": ["syncoj-problems.json"],
    "hustoj": ["fps.xml"],
    "qduoj": ["1/problem.json"],
    "luogu": ["config.yml"],
    "uoj": ["problem.conf"],
    "domjudge": ["problem.yaml", "domjudge-problem.ini", "problem.html", "submissions/accepted/std.cpp"],
    "dmoj": [],
}


def verify(content, target):
    """返回错误列表，空列表表示通过。"""
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        files = {name: archive.read(name) for name in archive.namelist() if not name.endswith("/")}
    missing = [name for name in LAYOUT[target] if name not in files]
    if missing:
        return ["包内缺少 %s" % name for name in missing]
    try:
        return CHECKS[target](files)
    except (KeyError, ValueError, StopIteration, ElementTree.ParseError, zipfile.BadZipFile) as error:
        return ["配置无法解析: %s: %s" % (type(error).__name__, error)]


def match_cases(files, referenced, folder="", suffix="out"):
    """referenced 是配置引用的 (输入, 输出)；必须与 folder 下的数据一一对应。"""
    present = {name for name in files if re.fullmatch(re.escape(folder) + r"[^/]*\.(in|%s)" % suffix, name)}
    wanted = {folder + name for pair in referenced for name in pair}
    errors = ["配置引用的数据不存在: %s" % name for name in sorted(wanted - present)]
    errors += ["数据没有被配置引用: %s" % name for name in sorted(present - wanted)]
    if not referenced:
        errors.append("没有测试点")
    return errors


def full_score(total):
    return [] if total == 100 else ["分值之和是 %d，应为 100" % total]


def check_hustoj(files):
    root = ElementTree.fromstring(files["fps.xml"])
    errors = []
    for item in root.findall("item"):
        errors += ["缺少 <%s>" % tag for tag in ("title", "time_limit", "memory_limit", "description") if not item.findtext(tag)]
        for kind in ("sample", "test"):
            if len(item.findall(kind + "_input")) != len(item.findall(kind + "_output")):
                errors.append("%s 的输入与输出数量不一致" % kind)
        if not item.findall("test_input"):
            errors.append("没有测试点")
    return errors if root.tag == "fps" and root.findall("item") else ["不是 FPS 题目文件"]


def check_qduoj(files):
    problem = json.loads(files["1/problem.json"])
    cases = problem["test_case_score"]
    errors = ["缺少字段 %s" % key for key in ("display_id", "title", "time_limit", "memory_limit") if not problem.get(key)]
    return errors + match_cases(files, [(c["input_name"], c["output_name"]) for c in cases], "1/testcase/") \
        + full_score(sum(c["score"] for c in cases))


def check_luogu(files):
    groups, names, current, plain = {}, [], {}, 0
    errors = ["数据包不能有子目录: %s" % name for name in files if "/" in name]
    for line in files["config.yml"].decode().splitlines():
        key, value = line.split(":")
        if not line.startswith(" "):
            names.append(key)
            current = {}
        else:
            current[key.strip()] = int(value)
            if key.strip() == "score":
                plain += int(value)
            if key.strip() == "subtaskId":
                groups[int(value)] = current["score"]
    return errors + match_cases(files, [(n, n[:-3] + ".out") for n in names]) \
        + full_score(sum(groups.values()) if groups else plain)


def check_uoj(files):
    conf = dict(line.split(" ", 1) for line in files["problem.conf"].decode().splitlines())
    count = int(conf["n_tests"])
    names = [("%s%s%d.%s" % (prefix, conf["input_pre"], i, conf["input_suf"]),
              "%s%s%d.%s" % (prefix, conf["output_pre"], i, conf["output_suf"]))
             for prefix, n in (("", count), ("ex_", int(conf["n_ex_tests"]))) for i in range(1, n + 1)]
    errors = ["数据包不能有子目录: %s" % name for name in files if "/" in name] + match_cases(files, names)
    if "use_builtin_checker" not in conf and "chk.cpp" not in files:
        errors.append("既没有内置 checker 也没有 chk.cpp")
    if "n_subtasks" in conf:
        n = int(conf["n_subtasks"])
        if int(conf["subtask_end_%d" % n]) != count:
            errors.append("subtask 没有覆盖全部测试点")
        return errors + full_score(sum(int(conf["subtask_score_%d" % i]) for i in range(1, n + 1)))
    return errors + full_score(sum(int(conf["point_score_%d" % i]) for i in range(1, count + 1)))


def check_domjudge(files):
    errors = []
    for folder in ("data/sample/", "data/secret/"):
        inputs = sorted(name[len(folder):] for name in files if name.startswith(folder) and name.endswith(".in"))
        if inputs or folder.endswith("secret/"):
            errors += match_cases(files, [(name, name[:-3] + ".ans") for name in inputs], folder, "ans")
    custom = b"validation: custom" in files["problem.yaml"]
    if custom != any(name.startswith("output_validators/") for name in files):
        errors.append("validation 设置与 output_validators/ 不一致")
    return errors


def check_dmoj(files):
    init = next(name for name in files if name.endswith("/init.yml"))
    folder, text = init[:-len("init.yml")], files[init].decode()
    if not re.fullmatch(r"[a-z0-9]+/", folder):
        return ["题目编号只能用小写字母和数字: %s" % folder]
    with zipfile.ZipFile(io.BytesIO(files[folder + "data.zip"])) as archive:
        data = {name: b"" for name in archive.namelist()}
    errors = ["缺少 %s" % name for name in re.findall(r"files: (\S+)", text) if folder + name not in files]
    return errors + match_cases(data, re.findall(r"in: ([^,}]+), out: ([^,}]+)", text)) \
        + full_score(sum(map(int, re.findall(r"points: (\d+)", text))))


def check_syncoj(files):
    manifest = json.loads(files["syncoj-problems.json"])
    if manifest["format"] != "syncoj-judge" or manifest["version"] not in (1, 2):
        return ["不是 SyncOJ 原生题目包"]
    errors, idents = [], [p["ident"] for p in manifest["problems"]]
    if not idents or len({ident.lower() for ident in idents}) != len(idents):
        errors.append("没有题目，或题目标识重复")
    for problem in manifest["problems"]:
        content = files[problem["testdata"]["path"]]
        if hashlib.sha256(content).hexdigest() != problem["testdata"]["sha256"]:
            errors.append("%s: 数据包的 sha256 与清单不符" % problem["ident"])
        newer = problem["problem_type"] != "traditional" or problem["compare_mode"] != "both" or problem["io_mode"] == "auto"
        if newer and manifest["version"] < 2:
            errors.append("%s: 用到了版本 2 的功能，清单却写着版本 1" % problem["ident"])
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            names = set(archive.namelist())
            config = json.loads(archive.read("config.json"))
        single, groups = config.get("cases", []), config.get("subtasks", [])
        cases = [c["name"] for c in single] + [name for g in groups for name in g["cases"]]
        found = match_cases(names, [(n + ".in", n + ".ans") for n in cases], suffix="ans")
        found += full_score(sum(item["score"] for item in single + groups))
        sources = [config[key] for key in ("checker", "interactor", "grader") if key in config] + config.get("grader_files", [])
        found += ["缺少 %s" % name for name in sources if name not in names]
        if config.get("type", "traditional") != problem["problem_type"]:
            found.append("数据包与清单的题型不一致")
        errors += ["%s: %s" % (problem["ident"], error) for error in found]
    return errors


CHECKS = {
    "syncoj": check_syncoj,
    "hustoj": check_hustoj, "qduoj": check_qduoj, "luogu": check_luogu,
    "uoj": check_uoj, "domjudge": check_domjudge, "dmoj": check_dmoj,
}


def main():
    ap = argparse.ArgumentParser(description="校验其他 OJ 的题目包")
    ap.add_argument("package")
    ap.add_argument("--target", required=True, choices=sorted(CHECKS))
    args = ap.parse_args()
    with open(args.package, "rb") as f:
        errors = verify(f.read(), args.target)
    if errors:
        sys.exit("\n".join("[error] %s" % e for e in errors))
    print("[ok] %s 校验通过（%s）" % (args.package, args.target))


if __name__ == "__main__":
    main()
