#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
oj_targets.py —— HUSTOJ / QDUOJ / 洛谷 / UOJ / DOMjudge / DMOJ 的题目包生成规则（纯标准库）。

Hydro 与 HOJ 有各自的打包器；这里的六种 OJ 共用一份归一化后的题目，再分别输出。
各 OJ 能表达的内容不同：会改变评测结果的差异直接报错，只影响展示或计分粒度的差异给出提示。
命令行入口是 build_oj_package.py，校验是 verify_oj_package.py。
"""

import io
import json
import os
import re
import zipfile
from dataclasses import dataclass, field
from xml.sax.saxutils import escape, quoteattr

import build_hoj_package as hoj
import markdown_html
import spec_support

HERE = os.path.dirname(os.path.abspath(__file__))


class PackageError(Exception):
    """目标 OJ 无法正确评测这道题。"""


@dataclass
class Group:
    """score 分的一组测试点。单点即普通测试点；多点表示全部通过才得分。"""
    score: int
    cases: list                                     # [(输入路径, 输出路径)]
    depends: list = field(default_factory=list)     # 依赖的组，从 1 开始


@dataclass
class Problem:
    code: str
    title: str
    tags: list
    time_ms: int
    memory_mb: int
    markdown: str
    sections: list                                  # [(标题, 正文)]
    samples: list
    groups: list
    bundled: bool                                   # 是否存在捆绑测试点
    acm: bool
    checker: str = None
    interactor: str = None
    std: str = None
    attachments: list = field(default_factory=list)
    source: str = ""
    notes: list = field(default_factory=list)

    @property
    def cases(self):
        return [case for group in self.groups for case in group.cases]


# ---------- 读取题目 ----------

def natural(name):
    return [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", name)]


def read_bytes(path):
    with open(path, "rb") as f:
        return f.read()


def read_text(path):
    try:
        return read_bytes(path).decode("utf-8-sig").replace("\r\n", "\n")
    except UnicodeDecodeError as error:
        raise PackageError("文件不是 UTF-8 文本: %s" % path) from error


def split_sections(markdown):
    """按标题切分题面，忽略代码块里的 #。"""
    sections, fenced = [["", []]], False
    for line in markdown.split("\n"):
        if line.strip().startswith("```"):
            fenced = not fenced
        heading = None if fenced else re.match(r"^#{1,3}\s+(.*)$", line.strip())
        if heading:
            sections.append([heading.group(1).strip(), []])
        else:
            sections[-1][1].append(line)
    return [(title, "\n".join(body).strip()) for title, body in sections if "\n".join(body).strip()]


def find_source(pdir, name, role):
    for folder in ("data", "checker"):
        path = os.path.join(pdir, folder, name)
        if os.path.isfile(path):
            return path
    raise PackageError("%s 源码不存在: %s（应放在 data/ 或 checker/）" % (role, name))


def paired_files(folder):
    pairs = sorted(hoj.data_pairs(folder), key=lambda pair: natural(pair["input"]))
    return [(os.path.join(folder, p["input"]), os.path.join(folder, p["output"])) for p in pairs]


def resolve_groups(spec, data_dir):
    """把 cases / subtasks / acm 归一为 Group 列表，返回 (groups, 是否捆绑)。"""
    def paths(case):
        pair = tuple(os.path.join(data_dir, case[key]) for key in ("input", "output"))
        for path in pair:
            if not os.path.isfile(path):
                raise PackageError("测试数据不存在: %s" % path)
        return pair

    def scored(case, score):
        return Group(int(score), [paths(case)])

    subtasks = spec.get("subtasks")
    if spec_support.resolve_mode(spec) == "acm":
        cases = [c for st in subtasks for c in st.get("cases") or []] if subtasks else hoj.build_case_list(
            spec, sorted(hoj.data_pairs(data_dir), key=lambda pair: natural(pair["input"])))
        groups = [Group(100, [paths(c) for c in cases])] if cases else []
        return groups, True
    if not subtasks:
        cases = hoj.build_case_list(spec, sorted(hoj.data_pairs(data_dir), key=lambda pair: natural(pair["input"])))
        if any(c.get("score") is None for c in cases) and any(c.get("score") is not None for c in cases):
            raise PackageError("cases 中只有部分测试点写了 score，请全部写明或全部省略")
        return [scored(c, c["score"]) for c in hoj.fill_default_scores(cases)], False

    # 求和型 subtask 等价于每点一组；依赖它就是依赖它的每一组。
    groups, members, bundled = [], {}, False
    average = spec.get("judgeCaseMode") == "subtask_average"
    for index, subtask in enumerate(subtasks, 1):
        cases = subtask.get("cases") or []
        if not cases:
            raise PackageError("subtask %d 没有测试点" % index)
        kind = subtask.get("type") or ("sum" if average else "min")
        if kind == "max" and len(cases) > 1:
            raise PackageError("subtask %d 取最高分（max），只有 Hydro 支持" % index)
        depends = []
        for dependency in subtask.get("if") or []:
            if int(dependency) not in members:
                raise PackageError("subtask %d 依赖的 subtask %s 不在它之前" % (index, dependency))
            depends += members[int(dependency)]
        start = len(groups) + 1
        if kind == "sum" and len(cases) > 1:
            for case in hoj.build_case_list({"subtasks": [subtask]}, []):
                groups.append(Group(int(case["score"]), [paths(case)], list(depends)))
        else:
            groups.append(Group(int(subtask.get("score") or 0), [paths(c) for c in cases], depends))
            bundled = bundled or len(cases) > 1
        members[index] = list(range(start, len(groups) + 1))
    return groups, bundled or any(g.depends for g in groups)


def load_problem(pdir):
    pdir = os.path.normpath(pdir)
    data_dir = os.path.join(pdir, "data")
    if not os.path.isdir(data_dir):
        raise PackageError("缺少 data/ 目录: %s" % data_dir)
    spec = hoj.load_spec(pdir)
    if spec_support.resolve_io(spec)[0] == "file":
        raise PackageError("题目要求读写文件，目标 OJ 只支持标准输入输出")
    groups, bundled = resolve_groups(spec, data_dir)
    if not groups:
        raise PackageError("data/ 下没有可用的测试数据")
    total = sum(g.score for g in groups)
    if total != 100:
        raise PackageError("测试点分值之和是 %d，应为 100" % total)
    statement = os.path.join(pdir, "problem.md")
    if not os.path.isfile(statement):
        raise PackageError("缺少题面 problem.md")
    markdown = read_text(statement)
    judge = spec_support.resolve_judge(spec)
    if judge["interactor"]:
        judge["checker"] = None
    elif judge["type"] == "interactive":
        raise PackageError("交互题未指定 judge.interactor")
    elif judge["spj"] and not judge["checker"]:
        raise PackageError("特殊评测未指定 judge.checker")
    limit = spec.get("examplesLimit", hoj.DEFAULT_EXAMPLES_LIMIT)
    std = os.path.join(pdir, "std", "std.cpp")
    extra = os.path.join(pdir, "additional_file")
    return Problem(
        code=str(spec.get("pid") or os.path.basename(pdir)),
        title=str(spec["title"]),
        tags=[str(tag) for tag in spec.get("tags") or []],
        time_ms=hoj.parse_time_ms(spec["time"]),
        memory_mb=hoj.parse_memory_mb(spec["memory"]),
        markdown=markdown,
        sections=split_sections(markdown),
        samples=paired_files(os.path.join(pdir, "sample"))[:limit],
        groups=groups,
        bundled=bundled,
        acm=spec_support.resolve_mode(spec) == "acm",
        checker=find_source(pdir, judge["checker"], "checker") if judge["checker"] else None,
        interactor=find_source(pdir, judge["interactor"], "interactor") if judge["interactor"] else None,
        std=std if os.path.isfile(std) else None,
        attachments=[os.path.join(extra, f) for f in sorted(os.listdir(extra))
                     if os.path.isfile(os.path.join(extra, f))] if os.path.isdir(extra) else [],
        source=str(spec.get("source") or ""),
    )


# ---------- 公用部件 ----------

def statement_parts(problem):
    """拆成 描述 / 输入 / 输出 / 提示；样例由各 OJ 自己的样例字段展示。"""
    parts = {"description": [], "input": [], "output": [], "hint": []}
    for title, body in problem.sections:
        name = title.replace("格式", "").strip()
        if name in ("输入", "输出"):
            parts["input" if name == "输入" else "output"].append(body)
        elif re.match(r"^(样例|输入样例|输出样例)", title) and not re.search(r"解释|说明", title):
            continue
        elif not parts["input"]:
            parts["description"].append(body if title in ("", "题目描述", "题面", "Description") else "**%s**\n\n%s" % (title, body))
        else:
            parts["hint"].append("**%s**\n\n%s" % (title, body))
    if not parts["description"]:
        raise PackageError("题面缺少「题目描述」小节")
    if problem.attachments:
        problem.notes.append("附件不在包内，需要在网页上另行提供: %s" % "、".join(map(os.path.basename, problem.attachments)))
    return {key: "\n\n".join(value) for key, value in parts.items()}


def standalone_source(path, prelude="", adapter=""):
    """把 testlib.h 并入源码，得到不依赖外部头文件的单文件程序。"""
    include = re.compile(r'^[ \t]*#[ \t]*include[ \t]*[<"]testlib\.h[>"].*$', re.M)
    source = read_text(path)
    if not include.search(source):
        raise PackageError("%s 没有使用 testlib.h，无法适配目标 OJ 的调用约定" % os.path.basename(path))
    testlib = read_text(os.path.join(HERE, "testlib", "testlib.h"))
    return "\n".join([prelude, testlib, adapter, include.sub("", source), ""])


# DOMjudge 以 42 / 43 表示通过 / 不通过；其余退出码都算评测程序故障。
DOMJUDGE_EXIT_CODES = """#define OK_EXIT_CODE 42
#define WA_EXIT_CODE 43
#define PE_EXIT_CODE 43
#define DIRT_EXIT_CODE 43
#define POINTS_EXIT_CODE 43
#define UNEXPECTED_EOF_EXIT_CODE 43
"""

# 参数为 输入 答案 反馈目录，选手输出来自标准输入。
DOMJUDGE_CHECKER = """
static void oiwbRegisterChecker(int argc, char *argv[]) {
    if (argc < 4) quit(_fail, "expected: input answer feedback_dir");
    static std::string output = std::string(argv[3]) + "/team_output.txt";
    std::FILE *file = std::fopen(output.c_str(), "wb");
    if (file == NULL) quit(_fail, "cannot write to feedback_dir");
    static char buffer[1 << 16];
    for (size_t n; (n = std::fread(buffer, 1, sizeof buffer, stdin)) > 0;) std::fwrite(buffer, 1, n, file);
    std::fclose(file);
    char *args[] = {argv[0], argv[1], &output[0], argv[2]};
    registerTestlibCmd(4, args);
}
#define registerTestlibCmd oiwbRegisterChecker
"""

DOMJUDGE_INTERACTOR = """
static void oiwbRegisterInteractor(int argc, char *argv[]) {
    if (argc < 4) quit(_fail, "expected: input answer feedback_dir");
    static std::string output = std::string(argv[3]) + "/interactor_output.txt";
    char *args[] = {argv[0], argv[1], &output[0], argv[2]};
    registerInteraction(4, args);
}
#define registerInteraction oiwbRegisterInteractor
"""

# HUSTOJ 的参数顺序是 输入 答案 选手输出，退出码 0 为通过。
HUSTOJ_CHECKER = """
static void oiwbRegisterChecker(int argc, char *argv[]) {
    if (argc < 4) quit(_fail, "expected: input answer output");
    char *args[] = {argv[0], argv[1], argv[3], argv[2]};
    registerTestlibCmd(4, args);
}
#define registerTestlibCmd oiwbRegisterChecker
"""


def numbered(cases, prefix="", output="out"):
    """按评测顺序重新编号，返回 {包内文件名: 内容}。"""
    files = {}
    for i, (inp, out) in enumerate(cases, 1):
        files["%s%d.in" % (prefix, i)] = read_bytes(inp)
        files["%s%d.%s" % (prefix, i, output)] = read_bytes(out)
    return files


def yaml_text(value):
    """JSON 字符串是合法的 YAML 双引号字符串。"""
    return json.dumps(str(value), ensure_ascii=False)


def note_lost_scores(problem, name):
    if problem.acm:
        return
    if problem.bundled or len({g.score for g in problem.groups}) > 1:
        problem.notes.append("%s 的题目包不能携带分值，原有的分值、捆绑与依赖设置没有写入" % name)


# ---------- 各 OJ ----------

def build_hustoj(p):
    if p.interactor:
        raise PackageError("HUSTOJ 题目包不支持交互题")
    note_lost_scores(p, "HUSTOJ")
    parts = statement_parts(p)

    def text(path):
        value = read_text(path)
        if re.search(r"[^\t\n\r\x20-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]", value):
            raise PackageError("数据含有 XML 不允许的控制字符: %s" % path)
        return value

    def cdata(value):
        return "<![CDATA[%s]]>" % value.replace("]]>", "]]]]><![CDATA[>")

    def node(tag, value, **attrs):
        return "<%s%s>%s</%s>" % (tag, "".join(" %s=%s" % (k, quoteattr(v)) for k, v in attrs.items()), cdata(value), tag)

    seconds = p.time_ms % 1000 == 0
    rows = [node("title", p.title),
            node("time_limit", str(p.time_ms // 1000 if seconds else p.time_ms), unit="s" if seconds else "ms"),
            node("memory_limit", str(p.memory_mb), unit="mb")]
    for key in ("description", "input", "output"):
        rows.append(node(key, "[md]\n%s\n[/md]" % parts[key]))
    for tag, cases in (("sample", p.samples), ("test", p.cases)):
        for i, (inp, out) in enumerate(cases, 1):
            attrs = {"name": str(i)} if tag == "test" else {}
            rows += [node(tag + "_input", text(inp), **attrs), node(tag + "_output", text(out), **attrs)]
    if parts["hint"]:
        rows.append(node("hint", "[md]\n%s\n[/md]" % parts["hint"]))
    rows.append(node("source", " ".join(p.tags) or p.source))
    if p.std:
        rows.append(node("solution", read_text(p.std), language="C++"))
    if p.checker:
        rows.append(node("spj", standalone_source(p.checker, adapter=HUSTOJ_CHECKER), language="C++"))
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<fps version="1.2" url="https://github.com/zhblue/freeproblemset/">\n' \
          '<generator name="OI Workbench" url=""/>\n<item>\n%s\n</item>\n</fps>\n' % "\n".join(rows)
    return {"fps.xml": xml}


def build_qduoj(p):
    if p.interactor or p.checker:
        raise PackageError("QDUOJ 的特殊评测程序拿不到标准答案文件，testlib checker 与交互题无法直接使用")
    if p.bundled and not p.acm:
        raise PackageError("QDUOJ 不支持捆绑测试点或 subtask 依赖")
    parts = statement_parts(p)
    if len(p.code) > 24:
        raise PackageError("QDUOJ 的题目编号不能超过 24 个字符: %s" % p.code)

    def rich(markdown):
        return {"format": "html", "value": markdown_html.to_html(markdown)}

    n = len(p.cases)
    scores = [g.score for g in p.groups] if not p.acm else [100 // n + (i < 100 % n) for i in range(n)]
    payload = {
        "display_id": p.code, "title": p.title, "tags": p.tags or ["OI Workbench"],
        "description": rich(parts["description"]),
        "input_description": rich(parts["input"]),
        "output_description": rich(parts["output"]),
        "hint": rich(parts["hint"]),
        "test_case_score": [{"score": score, "input_name": "%d.in" % i, "output_name": "%d.out" % i}
                            for i, score in enumerate(scores, 1)],
        "time_limit": p.time_ms, "memory_limit": p.memory_mb,
        "samples": [{"input": read_text(i), "output": read_text(o)} for i, o in p.samples],
        "template": {}, "spj": None, "rule_type": "ACM" if p.acm else "OI",
        "source": p.source,
        "answers": [{"language": "C++", "code": read_text(p.std)}] if p.std else [],
    }
    files = {"1/problem.json": json.dumps(payload, ensure_ascii=False, indent=2)}
    files.update(numbered(p.cases, "1/testcase/"))
    return files


def build_luogu(p):
    if p.interactor:
        raise PackageError("洛谷的交互题需要专用的交互库，不能由 testlib interactor 自动转换")
    if len(p.cases) > 50:
        p.notes.append("共有 %d 个测试点，超过洛谷文档给出的 50 个，上传可能被拒绝" % len(p.cases))
    config, index = [], 0
    for number, group in enumerate(p.groups, 1):
        for _ in group.cases:
            index += 1
            config += ["%d.in:" % index, "  timeLimit: %d" % p.time_ms, "  memoryLimit: %d" % (p.memory_mb * 1024),
                       "  score: %d" % group.score]
            if p.bundled:
                config.append("  subtaskId: %d" % number)
    files = numbered(p.cases)
    files["config.yml"] = "\n".join(config) + "\n"
    if p.checker:
        files["checker.cpp"] = read_text(p.checker)
        p.notes.append("需要给题目加上 Special Judge 标签")
    if p.bundled:
        p.notes.append("每个测试点的分值写的是所在 subtask 的总分，请在网页上把 subtask 计分方式设为取最小值，并核对总分")
        if any(g.depends for g in p.groups):
            p.notes.append("subtask 依赖没有写入，请在网页上设置")
    p.notes.append("洛谷的数据包不含题面，请把 problem.md 粘贴到题目编辑页")
    return files


def build_uoj(p):
    if p.interactor:
        raise PackageError("UOJ 交互题的 interactor 要用 registerTestlibCmd，不能由 testlib interactor 自动转换")
    seconds = ("%.3f" % (p.time_ms / 1000)).rstrip("0").rstrip(".")
    conf = ["use_builtin_judger on"]
    if not p.checker:
        conf.append("use_builtin_checker wcmp")
    conf += ["n_tests %d" % len(p.cases), "n_ex_tests %d" % len(p.samples), "n_sample_tests %d" % len(p.samples),
             "input_pre data", "input_suf in", "output_pre data", "output_suf out",
             "time_limit %s" % seconds, "memory_limit %d" % p.memory_mb, "output_limit 64"]
    if p.bundled:
        conf.append("n_subtasks %d" % len(p.groups))
        end = 0
        for i, group in enumerate(p.groups, 1):
            end += len(group.cases)
            conf += ["subtask_end_%d %d" % (i, end), "subtask_score_%d %d" % (i, group.score)]
            if len(group.depends) == 1:
                conf.append("subtask_dependence_%d %d" % (i, group.depends[0]))
            elif group.depends:
                conf.append("subtask_dependence_%d many" % i)
                conf += ["subtask_dependence_%d_%d %d" % (i, j, d) for j, d in enumerate(group.depends, 1)]
    else:
        conf += ["point_score_%d %d" % (i, group.score) for i, group in enumerate(p.groups, 1)]
    files = {"problem.conf": "\n".join(conf) + "\n"}
    files.update(numbered(p.cases, "data"))
    files.update(numbered(p.samples, "ex_data"))
    if p.checker:
        files["chk.cpp"] = read_text(p.checker)
    if p.std:
        files["std.cpp"] = read_text(p.std)
    if "." in seconds:
        p.notes.append("时限是小数秒，旧版 UOJ 只支持整数秒")
    p.notes.append("UOJ 的数据包不含题面，请把 problem.md 粘贴到题目编辑页；没有数据校验器 val.cpp 时请关闭 Hack")
    return files


def build_domjudge(p):
    note_lost_scores(p, "DOMjudge")
    if not p.std:
        raise PackageError("DOMjudge 题目包需要标程 std/std.cpp")
    body = markdown_html.to_html(p.markdown, math="html")
    leftover = markdown_html.leftover_tex(body)
    if leftover:
        p.notes.append("DOMjudge 不渲染公式，这些命令没有转换: %s" % " ".join(leftover))
    validation = "custom interactive" if p.interactor else "custom" if p.checker else "default"
    files = {
        "domjudge-problem.ini": "timelimit = %s\n" % ("%.3f" % (p.time_ms / 1000)).rstrip("0").rstrip("."),
        "problem.yaml": "name: %s\nvalidation: %s\nlimits:\n  memory: %d\n" % (yaml_text(p.title), validation, p.memory_mb),
        "problem.html": '<!DOCTYPE html>\n<html lang="zh">\n<head><meta charset="utf-8"><title>%s</title></head>\n<body>\n%s\n</body>\n</html>\n'
                        % (escape(p.title), body),
        "submissions/accepted/std.cpp": read_text(p.std),
    }
    files.update(numbered(p.samples, "data/sample/", "ans"))
    files.update(numbered(p.cases, "data/secret/", "ans"))
    if p.checker:
        files["output_validators/checker/checker.cpp"] = standalone_source(p.checker, DOMJUDGE_EXIT_CODES, DOMJUDGE_CHECKER)
    if p.interactor:
        files["output_validators/interactor/interactor.cpp"] = standalone_source(
            p.interactor, DOMJUDGE_EXIT_CODES, DOMJUDGE_INTERACTOR)
    for path in p.attachments:
        files["attachments/" + os.path.basename(path)] = read_bytes(path)
    p.notes.append("DOMjudge 以全部测试点通过为准，没有部分分")
    return files


def build_dmoj(p):
    code = re.sub(r"[^a-z0-9]", "", p.code.lower())
    if not code:
        raise PackageError("DMOJ 的题目编号只能用小写字母和数字，请在 spec.json 设置 pid")
    init = ["archive: data.zip"]
    if p.checker:
        init += ["checker:", "  name: bridged", "  args:", "    files: checker.cpp", "    lang: CPP17", "    type: testlib"]
    if p.interactor:
        init += ["interactive:", "  files: interactor.cpp", "  lang: CPP17", "  type: testlib"]
    init.append("test_cases:")
    index = 0
    for group in p.groups:
        names = []
        for _ in group.cases:
            index += 1
            names.append("{in: %d.in, out: %d.out" % (index, index))
        if p.bundled:
            init += ["- points: %d" % group.score, "  batched:"] + ["  - %s}" % name for name in names]
            if group.depends:
                init.append("  dependencies: [%s]" % ", ".join(map(str, group.depends)))
        else:
            init.append("- %s, points: %d}" % (names[0], group.score))
    files = {code + "/init.yml": "\n".join(init) + "\n", code + "/data.zip": zip_bytes(numbered(p.cases))}
    if p.checker:
        files[code + "/checker.cpp"] = standalone_source(p.checker)
    if p.interactor:
        files[code + "/interactor.cpp"] = standalone_source(p.interactor)
    p.notes.append("请把 %s/ 解压到评测机的题目目录，并在网站上新建编号为 %s 的题目，填写题面、时限 %gs、内存 %d MB"
                   % (code, code, p.time_ms / 1000, p.memory_mb))
    return files


@dataclass(frozen=True)
class Target:
    label: str
    build: object
    usage: str


TARGETS = {
    "hustoj": Target("HUSTOJ", build_hustoj, "后台「导入问题」上传，zip 与其中的 fps.xml 都可以"),
    "qduoj": Target("QDUOJ", build_qduoj, "后台 Problem → Import QDUOJ Problems 上传"),
    "luogu": Target("洛谷", build_luogu, "题目管理页的「测试数据」中上传"),
    "uoj": Target("UOJ", build_uoj, "题目管理页的「数据」中上传，然后同步数据"),
    "domjudge": Target("DOMjudge", build_domjudge, "后台 Problems 中按 ICPC 题目包导入，文件名会成为题目的外部编号"),
    "dmoj": Target("DMOJ", build_dmoj, "解压到评测机的题目目录"),
}


def zip_bytes(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED, compresslevel=spec_support.ZIP_LEVEL) as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    return buffer.getvalue()


def build(pdir, target):
    """返回 (problem, zip 内容)；problem.notes 是需要告诉用户的事项。"""
    problem = load_problem(pdir)
    return problem, zip_bytes(TARGETS[target].build(problem))
