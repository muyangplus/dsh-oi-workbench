#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_hoj_package.py —— 生成 HOJ（HimitZH/HOJ）原生导入 zip。

文件格式以 HOJ 官方“导出题目”zip 为基准（problem_<pid>.json + problem_<pid>/
内含数据文件与 info），并补充校验。参考实例：HOJ 后台「导出」产物。

用法:
    python build_hoj_package.py <题目目录> [--out <输出.zip>] [--check]

题目目录结构与 Hydro 打包器一致（spec.json / problem.md / data/ / sample/ / std/ ...）。

生成物:
    problem_<pid>.zip
    ├── problem_<pid>.json
    └── problem_<pid>/
        ├── 1.in
        ├── 1.out
        ├── ...
        └── info          # 测试点元数据（mode/judgeCaseMode/version/testCasesSize/testCases）
"""

import argparse
import hashlib
import json
import os
import re
import sys
import time
import zipfile

import spec_support
import statement_parts
from languages import CPP, language_of
from solutions import main_std

# HOJ 自带的 C++ 语言名称。没有列出的标准与优化级别，HOJ 上没有对应的语言。
CPP_NAMES = {"c++14": "C++", "c++17": "C++ 17", "c++20": "C++ 20"}
OPTIMIZE_NAMES = {"O0": "", "O2": " With O2"}
# HOJ 给 C 与 C++ 以外的语言固定两倍时限与内存，不能按题目修改。它没有 Kotlin。
TIME_RATES = {"java": 2, "python": 2}
VALID_JUDGE_MODES = {"default", "spj", "interactive"}
VALID_CASE_MODES = {"default", "subtask_lowest", "subtask_average"}
DEFAULT_CODE_TEMPLATES = [{"code": "", "language": "C++"}]

# 题面内联样例条数：按规范『样例 1-2 内联，大样例只随附件 zip 提供』，
# HOJ 的 problem.examples 默认只放前 2 组；spec.json 可用 examplesLimit 覆盖
# （None 表示不限制，例如确有 3 组小样例的题目）。
DEFAULT_EXAMPLES_LIMIT = 2


def load_spec(pdir):
    spec_path = os.path.join(pdir, "spec.json")
    if os.path.exists(spec_path):
        with open(spec_path, encoding="utf-8") as f:
            spec = json.load(f)
    else:
        spec = {}
    spec.setdefault("title", os.path.basename(os.path.normpath(pdir)))
    spec.setdefault("time", "1000ms")
    spec.setdefault("memory", spec_support.DEFAULT_MEMORY)
    return spec


def sanitize(name):
    return re.sub(r"[^0-9A-Za-z_-]", "_", str(name))


def data_pairs(data_dir):
    pairs = []
    if not os.path.isdir(data_dir):
        return pairs
    for f in sorted(os.listdir(data_dir)):
        if f.endswith(".in"):
            base = f[:-3]
            out = base + ".out"
            if os.path.exists(os.path.join(data_dir, out)):
                pairs.append({"input": f, "output": out})
            else:
                ans = base + ".ans"
                if os.path.exists(os.path.join(data_dir, ans)):
                    pairs.append({"input": f, "output": ans})
    return pairs


def resolve_case_mode(spec):
    """返回 HOJ 的 judgeCaseMode。

    HOJ 整题只有一种分组方式；同时存在捆绑与求和的 subtask 时用 subtask_lowest，求和的拆成单点。
    """
    mode = spec_support.resolve_mode(spec)
    if mode == "acm":
        return "default"
    case_mode = str(spec.get("judgeCaseMode") or "").lower()
    subtasks = spec.get("subtasks")
    if subtasks:
        average = case_mode == "subtask_average" and all((st.get("type") or "sum") == "sum" for st in subtasks)
        return "subtask_average" if average else "subtask_lowest"
    if case_mode in VALID_CASE_MODES and case_mode != "default":
        return case_mode
    return "subtask_lowest" if mode == "subtask" else "default"


def total_score(cases, case_mode):
    """HOJ 实际给出的满分：subtask_lowest 取每组最低分，subtask_average 取每组平均分，再相加。"""
    scores = [int(c.get("score") or 0) for c in cases]
    if case_mode == "default":
        return sum(scores)
    groups = {}
    for index, (case, score) in enumerate(zip(cases, scores)):
        groups.setdefault(case.get("groupNum") or "case-%d" % index, []).append(score)
    if case_mode == "subtask_lowest":
        return sum(min(group) for group in groups.values())
    return sum(int(sum(group) / len(group) + 0.5) for group in groups.values())


def build_case_list(spec, pairs):
    """把 spec 的 cases/subtasks 展开为统一 case 列表。

    每个 case: {input, output, score?, groupNum?}
    捆绑的 subtask 中每点都写整组的分值，因为 HOJ 按组内最低分（或平均分）计分；求和的 subtask 每点一组。
    """
    cases = []
    subtasks = spec.get("subtasks")
    if subtasks:
        average = str(spec.get("judgeCaseMode") or "").lower() == "subtask_average"
        by_average = resolve_case_mode(spec) == "subtask_average"
        group = 0
        for st in subtasks:
            st_cases = st.get("cases") or []
            total = int(st.get("score") or 0)
            if by_average or (st.get("type") or ("sum" if average else "min")) != "sum":
                group += 1
                cases += [{"input": c["input"], "output": c["output"], "score": total, "groupNum": group}
                          for c in st_cases]
                continue
            n = max(1, len(st_cases))
            base = total // n
            rem = total % n
            for j, c in enumerate(st_cases):
                entry = {"input": c["input"], "output": c["output"]}
                if c.get("score") is not None:
                    entry["score"] = int(c["score"])
                else:
                    entry["score"] = base + (1 if j < rem else 0)
                group += 1
                entry["groupNum"] = group
                cases.append(entry)
        return cases

    # 逐点模式
    spec_cases = spec.get("cases")
    if spec_cases:
        for c in spec_cases:
            entry = {"input": c["input"], "output": c["output"]}
            if c.get("score") is not None:
                entry["score"] = int(c["score"])
            if c.get("groupNum") is not None:
                entry["groupNum"] = int(c["groupNum"])
            cases.append(entry)
        return cases

    # data/ 自动发现
    n = len(pairs)
    for i, p in enumerate(pairs, 1):
        entry = {"input": p["input"], "output": p["output"]}
        cases.append(entry)
    return cases


def fill_default_scores(cases):
    """OI 逐点模式没有明确 score 时按等分 100 分。"""
    if not cases:
        return cases
    if all(c.get("score") is None for c in cases):
        n = len(cases)
        base = 100 // n
        rem = 100 % n
        for i, c in enumerate(cases):
            c["score"] = base + (1 if i < rem else 0)
    return cases


def cpp_language(options):
    """与编译选项一致的 HOJ 语言名称，没有时返回 None。"""
    name, suffix = CPP_NAMES.get(options.standard), OPTIMIZE_NAMES.get(options.optimize)
    return None if name is None or suffix is None else name + suffix


def package_notes(spec, pdir):
    """HOJ 不能表达的编译选项与语言时限。"""
    std = main_std(pdir)
    compiles = cpp_language(spec_support.resolve_compile(spec)) is not None and not spec.get("languages")
    return spec_support.language_notes(spec, "HOJ", language_of(std) if std else None, compiles, TIME_RATES)


def default_languages(pdir, options=spec_support.CompileOptions()):
    """没有写 languages 时允许提交的语言：C++，与编译选项一致的 C++，以及标程使用的语言。"""
    std = main_std(pdir)
    language = language_of(std) if std else CPP
    if language.oj_name is None:
        print("[warn] HOJ 没有 %s，题目只允许提交 C++。请在 spec.json 的 languages 中写明允许的语言" % language.name)
    chosen = None if options.usual else cpp_language(options)
    return ["C++"] + ([chosen] if chosen and chosen != "C++" else []) + ([language.oj_name] if language is not CPP and language.oj_name else [])


def parse_problem_md_sections(pdir):
    """解析题面显示的部分的二级标题，返回 {标题: 内容}。"""
    if not os.path.exists(os.path.join(pdir, "problem.md")):
        return {}
    text = statement_parts.read_statement(pdir, load_spec(pdir))
    sections = {}
    cur_title = None
    cur_lines = []
    for line in text.splitlines():
        m = re.match(r"^#{1,3}\s+(.*)$", line.strip())
        if m:
            if cur_title is not None:
                sections[cur_title] = "\n".join(cur_lines).strip()
            cur_title = m.group(1).strip()
            cur_lines = []
        else:
            cur_lines.append(line)
    if cur_title is not None:
        sections[cur_title] = "\n".join(cur_lines).strip()
    return sections


def parse_problem_md(pdir):
    """返回 (description, input, output, hint)。

    hint 是『数据范围』与自己增加的小节；spec.json 写了 hint 时用它代替，见 build_package。
    """
    sections = parse_problem_md_sections(pdir)

    def pick(*names):
        """按小节标题取内容（精确匹配，或忽略『格式』二字后匹配）。

        必须排除『样例输入 N』『样例输出 N』：这两个标题里含有『输入』『输出』，
        早期用子串匹配会把样例正文塞进输入/输出格式里，导致题面上出现两份样例。
        样例统一由 sample/ 目录渲染进 problem.examples。
        """
        norm = {n.replace("格式", "").strip() for n in names}
        vals = []
        for title, content in sections.items():
            t = title.strip()
            if not content or "样例" in t:
                continue
            if t in names or t.replace("格式", "").strip() in norm:
                vals.append(content)
        return "\n\n".join(vals).strip()

    desc = pick("题目描述", "Description", "题面") or (sections.get("题目描述") or "")
    inp = pick("输入格式", "输入")
    out = pick("输出格式", "输出")
    data_range = pick("数据范围", "数据范围与约定", "Constraints")
    fixed = {"描述", "题目描述", "Description", "题面", "输入", "输出", "数据范围", "数据范围与约定", "Constraints"}
    # 自己增加的小节与样例解释：在输入格式之前的放进描述，其余放进提示。样例由 examples 展示。
    before, after, passed = [], [], False
    for title, body in sections.items():
        name = title.replace("格式", "").strip()
        passed = passed or name == "输入"
        if body and name not in fixed and ("样例" not in title or re.search(r"解释|说明", title)):
            (after if passed else before).append("**%s**\n\n%s" % (title, body))
    if not desc:
        return "\n".join(sections.values()).strip(), inp, out, data_range
    return "\n\n".join([desc, *before]), inp, out, "\n\n".join(filter(None, [data_range, *after]))


def build_examples_html(sample_dir, limit=DEFAULT_EXAMPLES_LIMIT):
    """把 sample/ 下的前 limit 组样例渲染成 HOJ 的 examples 字段。

    limit=None 表示不限制；大样例（第 3 组及以后）不应进题面。
    """
    if not os.path.isdir(sample_dir):
        return ""
    blocks = []
    files = sorted(os.listdir(sample_dir),
                   key=lambda x: int(re.sub(r"\D", "", os.path.splitext(x)[0]) or 0))
    for f in files:
        if limit is not None and len(blocks) >= int(limit):
            break
        if f.endswith(".in"):
            base = f[:-3]
            out_path = os.path.join(sample_dir, base + ".out")
            if not os.path.exists(out_path):
                out_path = os.path.join(sample_dir, base + ".ans")
            if not os.path.exists(out_path):
                continue
            with open(os.path.join(sample_dir, f), encoding="utf-8") as fi:
                inp = fi.read().rstrip("\n")
            with open(out_path, encoding="utf-8") as fo:
                oup = fo.read().rstrip("\n")
            blocks.append(f"<input>{inp}</input><output>{oup}</output>")
    return "".join(blocks)


def md5_bytes(b):
    return hashlib.md5(b).hexdigest()


def stripped_all(b):
    return b.replace(b" ", b"").replace(b"\t", b"").replace(b"\r", b"").replace(b"\n", b"")


def stripped_eof(b):
    return b.rstrip()


def build_info(ordered_cases, data_dir, judge_mode="default", case_mode="default"):
    """生成 HOJ 题目目录内的 info 文件内容（与官方导出一致）。"""
    test_cases = []
    for i, c in enumerate(ordered_cases, 1):
        out_name = c["output"]
        out_path = os.path.join(data_dir, out_name)
        if not os.path.exists(out_path):
            out_path = os.path.join(data_dir, os.path.splitext(out_name)[0] + ".ans")
        with open(out_path, "rb") as f:
            out_bytes = f.read()
        test_cases.append({
            "caseId": 100000 + i,
            "score": int(c.get("score") or 0),
            "inputName": c["input"],
            "outputName": out_name,
            "outputMd5": md5_bytes(out_bytes),
            "outputSize": len(out_bytes),
            "allStrippedOutputMd5": md5_bytes(stripped_all(out_bytes)),
            "EOFStrippedOutputMd5": md5_bytes(stripped_eof(out_bytes)),
        })
        if c.get("groupNum") is not None:
            test_cases[-1]["groupNum"] = int(c["groupNum"])
    return {
        "mode": judge_mode,
        "judgeCaseMode": case_mode,
        "version": str(int(time.time() * 1000)),
        "testCasesSize": len(test_cases),
        "testCases": test_cases,
    }


def judge_source_name(spec):
    """写进 spjCode 的源码文件名：交互题是 interactor，其余是 checker。"""
    judge = spec_support.resolve_judge(spec)
    if judge["interactor"] or judge["type"] == "interactive":
        return judge["interactor"]
    return (spec.get("judge") or {}).get("spjCode") or judge["checker"]


def find_judge_source(spec, pdir):
    name = judge_source_name(spec)
    for folder in ("data", "checker"):
        path = os.path.join(pdir, folder, name or "")
        if name and os.path.isfile(path):
            return path
    return None


def build_hoj_payload(spec, cases, pdir):
    data_dir = os.path.join(pdir, "data")
    pairs = data_pairs(data_dir)
    case_lookup = {c["input"]: c for c in cases}
    ordered_cases = []
    seen_inputs = set()
    for p in pairs:
        c = case_lookup.get(p["input"], p)
        if c["input"] in seen_inputs:
            continue
        seen_inputs.add(c["input"])
        ordered_cases.append(dict(c))
    for c in cases:
        if c["input"] not in seen_inputs:
            if not os.path.exists(os.path.join(data_dir, c["input"])):
                continue
            ordered_cases.append(dict(c))
            seen_inputs.add(c["input"])
    if not ordered_cases:
        ordered_cases = [dict(c) for c in cases]
    # 数值顺序：1.in, 2.in, ..., 10.in
    ordered_cases.sort(key=lambda c: int(re.sub(r"\D", "", os.path.splitext(c["input"])[0]) or 0))
    ordered_cases = fill_default_scores(ordered_cases)

    mode = spec_support.resolve_mode(spec)
    type_oi = str(spec.get("type", "oi")).lower() in ("1", "oi", "true")
    if mode == "acm":
        type_oi = False
    judge_spec = spec.get("judge") or {}
    judge = spec_support.resolve_judge(spec)
    judge_mode = judge["type"]
    if judge_mode not in VALID_JUDGE_MODES:
        judge_mode = "default"
    if judge.get("interactor"):
        judge_mode = "interactive"
    elif judge.get("spj") or judge.get("checker"):
        judge_mode = "spj"

    jcm = resolve_case_mode(spec)
    if jcm != "default":
        # HOJ 把没有组号的测试点归为同一组，这里让它们各自成组。
        used = max([int(c.get("groupNum") or 0) for c in ordered_cases] + [0])
        for c in ordered_cases:
            if c.get("groupNum") is None:
                used += 1
                c["groupNum"] = used

    for c in ordered_cases:
        if type_oi:
            if c.get("score") is None:
                c["score"] = 0
        else:
            c.pop("score", None)
            c.pop("groupNum", None)

    full_score = total_score(ordered_cases, jcm) if type_oi else None

    desc, inp, out, notes = parse_problem_md(pdir)
    sample_dir = os.path.join(pdir, "sample")
    examples = build_examples_html(sample_dir, spec.get("examplesLimit", DEFAULT_EXAMPLES_LIMIT))
    memory = spec_support.parse_memory_mb(spec.get("memory", spec_support.DEFAULT_MEMORY))
    io_mode, io_in, io_out = spec_support.resolve_io(spec)
    file_io = {"input": io_in, "output": io_out} if io_mode == "file" else {}
    languages = spec.get("languages") or default_languages(pdir, spec_support.resolve_compile(spec))
    tags = spec.get("tags") or []
    code_templates = spec.get("codeTemplates") or DEFAULT_CODE_TEMPLATES
    hint = spec.get("hint")
    if not hint:
        hint = notes

    problem = {
        "problemId": str(spec.get("pid") or "P1001"),
        "title": spec["title"],
        "type": 1 if type_oi else 0,
        "judgeMode": judge_mode,
        "judgeCaseMode": jcm,
        "timeLimit": spec_support.parse_time_ms(spec.get("time", "1000ms")),
        "memoryLimit": memory,
        "stackLimit": spec_support.parse_memory_mb(spec.get("stackLimit", memory)),
        "description": spec.get("description", desc),
        "input": spec.get("input", inp),
        "output": spec.get("output", out),
        "examples": spec.get("examples", examples),
        "difficulty": int(spec.get("difficulty", 0) or 0),
        "ioScore": full_score if full_score is not None else spec.get("ioScore", 100),
        "codeShare": bool(spec.get("codeShare", True)),
        "isRemoveEndBlank": bool(spec.get("isRemoveEndBlank", True)),
        "openCaseResult": bool(spec.get("openCaseResult", True)),
        "auth": int(spec.get("auth", 1)),
        "source": spec.get("source", "AlgoHone"),
        "hint": hint,
        "isRemote": False,
        "isFileIO": bool(file_io),
        "ioReadFileName": file_io.get("input") if file_io else None,
        "ioWriteFileName": file_io.get("output") if file_io else None,
        "isGroup": False,
        "isUploadCase": True,
    }

    if judge_mode in ("spj", "interactive"):
        spj_path = find_judge_source(spec, pdir)
        if spj_path:
            with open(spj_path, encoding="utf-8") as f:
                problem["spjCode"] = f.read()
        problem["spjLanguage"] = judge_spec.get("language", "C++")
        if judge_spec.get("userExtraFile"):
            problem["userExtraFile"] = judge_spec["userExtraFile"]
        if judge_spec.get("judgeExtraFile"):
            problem["judgeExtraFile"] = judge_spec["judgeExtraFile"]

    samples = []
    for c in ordered_cases:
        s = {"input": c["input"], "output": c["output"]}
        if type_oi:
            s["score"] = int(c.get("score") or 0)
        if jcm in ("subtask_lowest", "subtask_average") and c.get("groupNum") is not None:
            s["groupNum"] = int(c["groupNum"])
        samples.append(s)

    payload = {
        "judgeMode": judge_mode,
        "languages": languages,
        "samples": samples,
        "tags": tags,
        "problem": problem,
        "codeTemplates": code_templates,
    }
    if spec.get("userExtraFile"):
        payload["userExtraFile"] = spec["userExtraFile"]
    if spec.get("judgeExtraFile"):
        payload["judgeExtraFile"] = spec["judgeExtraFile"]
    return payload, ordered_cases


def validate_spec(spec, cases, data_dir):
    reason = spec_support.unsupported_reason(spec)
    errors = ([reason] if reason else []) + spec_support.limit_errors(spec)
    if not cases:
        errors.append("samples 为空：data/ 下没有可用测试数据")
    for c in cases:
        inp, out = c.get("input"), c.get("output")
        if not inp or not out:
            errors.append(f"case 缺少 input/output: {c}")
            continue
        if not os.path.exists(os.path.join(data_dir, inp)):
            errors.append(f"case 输入不存在: {inp}")
        if not os.path.exists(os.path.join(data_dir, out)) and not os.path.exists(
                os.path.join(data_dir, os.path.splitext(inp)[0] + ".ans")):
            errors.append(f"case 输出不存在: {out}")
    type_oi = str(spec.get("type", "oi")).lower() in ("1", "oi", "true")
    if type_oi and cases and all(c.get("score") is not None for c in cases):
        total = total_score(cases, resolve_case_mode(spec))
        if total != 100:
            errors.append(f"HOJ 计出的满分 = {total}（应为 100）")
    if any(st.get("type") == "max" and len(st.get("cases") or []) > 1 for st in spec.get("subtasks") or []):
        errors.append("HOJ 不支持取最高分（max）的 subtask")
    judge = spec_support.resolve_judge(spec)
    name = judge_source_name(spec)
    if judge["type"] == "interactive" and not name:
        errors.append("交互题未指定 judge.interactor")
    elif name and not find_judge_source(spec, os.path.dirname(os.path.abspath(data_dir))):
        errors.append(f"评测程序源码不存在: {name}（应放在 data/ 或 checker/）")
    return errors


def main():
    ap = argparse.ArgumentParser(description="生成 HOJ 原生导入 zip")
    ap.add_argument("problem_dir")
    ap.add_argument("--out", default=None)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--problem-id", default=None,
                    help="覆盖题目展示 ID（例如整卷批量上传时统一编号成 X1241）")
    args = ap.parse_args()

    pdir = os.path.normpath(args.problem_dir)
    if not os.path.isdir(pdir):
        sys.exit(f"题目目录不存在: {pdir}")
    data_dir = os.path.join(pdir, "data")
    spec = load_spec(pdir)
    if args.problem_id:
        spec["pid"] = str(args.problem_id)
    pairs = data_pairs(data_dir)
    cases = build_case_list(spec, pairs)

    errors = validate_spec(spec, cases, data_dir)
    if errors:
        for e in errors:
            print(f"[error] {e}")
        sys.exit("HOJ 包校验失败")

    payload, ordered = build_hoj_payload(spec, cases, pdir)
    pid = payload["problem"]["problemId"]
    base = f"problem_{sanitize(pid)}"
    out_zip = args.out or (base + ".zip")

    if args.check:
        print(f"[ok] {len(ordered)} 个测试点；将生成 {base}.json + {base}/（含 info）")
        print(f"     题型={'OI' if payload['problem']['type'] == 1 else 'ACM'} "
              f"judgeMode={payload['judgeMode']} judgeCaseMode={payload['problem']['judgeCaseMode']} "
              f"time={payload['problem']['timeLimit']}ms memory={payload['problem']['memoryLimit']}MB")
        return

    if not os.path.isdir(data_dir):
        sys.exit(f"缺少 data/ 目录: {data_dir}")

    info = build_info(ordered, data_dir, payload["judgeMode"], payload["problem"]["judgeCaseMode"])

    with spec_support.replacing(out_zip) as partial, \
            zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED, compresslevel=spec_support.ZIP_LEVEL) as z:
        z.writestr(f"{base}.json", json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
        z.writestr(f"{base}/info", json.dumps(info, ensure_ascii=False, separators=(",", ":")))
        for root, _, files in os.walk(data_dir):
            for f in files:
                full = os.path.join(root, f)
                z.write(full, f"{base}/{f}")
        sample_dir = os.path.join(pdir, "sample")
        if os.path.isdir(sample_dir):
            existing = set(z.namelist())
            for f in sorted(os.listdir(sample_dir)):
                full = os.path.join(sample_dir, f)
                if os.path.isfile(full) and f"{base}/{f}" not in existing:
                    z.write(full, f"{base}/{f}")

    print(f"[ok] 已生成 {out_zip}")
    print(f"     布局: {base}.json + {base}/（{len(ordered)} 个测试点 + info）")
    print("     导入: HOJ 后台『题目管理 → 导入题目』选择本 zip，或 POST /api/file/import-problem")
    if payload["problem"]["type"] == 1:
        print(f"     OI 总分: {payload['problem']['ioScore']}")
    if any(st.get("if") for st in spec.get("subtasks") or []):
        print("[note] HOJ 不支持 subtask 依赖，依赖未写入包内，得分可能偏高")
    for note in package_notes(spec, pdir):
        print(f"[note] {note}")


if __name__ == "__main__":
    main()
