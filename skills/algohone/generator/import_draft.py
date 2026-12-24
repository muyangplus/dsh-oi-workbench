#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
import_draft.py —— 导入题目包的公用部分：读取 zip、保存读取结果、换算分值、写出题目目录。

各格式的读取规则在 import_formats.py，命令行入口是 import_package.py。
"""

import json
import bisect
import contextlib
import os
import re
import shutil
import stat
import zipfile
import zlib
from dataclasses import dataclass, field

from solutions import STD_SOURCES

MAX_FILES = 50_000
MAX_BYTES = 4 * 1024 ** 3
MAX_TEXT = 32 * 1024 ** 2


class ImportFailure(Exception):
    """这道题或这个包不能导入。"""


# ---------- 压缩包 ----------

class Archive:
    """题目包里的文件。路径统一为正斜杠，跳过目录、链接与指向包外的路径。"""

    def __init__(self, path):
        try:
            self.zip = zipfile.ZipFile(path)
        except (OSError, zipfile.BadZipFile) as error:
            raise ImportFailure("不是可以读取的 zip 文件: %s" % error) from error
        self.files, total = {}, 0
        infos = self.zip.infolist()
        if len(infos) > MAX_FILES:
            raise ImportFailure("包内文件超过 %d 个" % MAX_FILES)
        for info in infos:
            name = self.decode(info)
            parts = [part for part in name.replace("\\", "/").split("/") if part not in ("", ".")]
            if info.is_dir() or not parts or stat.S_ISLNK(info.external_attr >> 16):
                continue
            if ".." in parts or re.match(r"[A-Za-z]:", parts[0]) or parts[0] == "__MACOSX" or parts[-1] == ".DS_Store":
                continue
            if info.flag_bits & 1:
                raise ImportFailure("题目包有密码，请先解压并重新打包")
            total += info.file_size
            self.files["/".join(parts)] = info
        if total > MAX_BYTES:
            raise ImportFailure("解压后超过 %d GB" % (MAX_BYTES // 1024 ** 3))
        self.order = sorted(self.files)

    @staticmethod
    def decode(info):
        """没有声明 UTF-8 的文件名由 zipfile 按 cp437 解读，这里还原成常见的中文编码。"""
        if info.flag_bits & 0x800:
            return info.filename
        try:
            raw = info.filename.encode("cp437")
        except UnicodeEncodeError:
            return info.filename
        for encoding in ("utf-8", "gb18030"):
            try:
                return raw.decode(encoding)
            except UnicodeDecodeError:
                pass
        return info.filename

    def open(self, name):
        try:
            return self.zip.open(self.files[name])
        except (NotImplementedError, RuntimeError, zipfile.BadZipFile) as error:
            raise ImportFailure("无法读取包内的 %s: %s" % (name, error)) from error

    def read(self, name):
        if self.files[name].file_size > MAX_TEXT:
            raise ImportFailure("%s 太大，不像文本文件" % name)
        with self.open(name) as f, reporting_damage(name):
            return f.read()

    def below(self, prefix):
        """以 prefix 开头的文件名。包里题目很多时，不必为每道题查看全部文件。"""
        start = end = bisect.bisect_left(self.order, prefix)
        while end < len(self.order) and self.order[end].startswith(prefix):
            end += 1
        return self.order[start:end]


@contextlib.contextmanager
def reporting_damage(name):
    """读取包内文件时，把数据损坏说成这道题不能导入。"""
    try:
        yield
    except (zipfile.BadZipFile, EOFError, zlib.error) as error:
        raise ImportFailure("包内的 %s 已损坏: %s" % (name, error)) from error


class Folder:
    """题目包里的一个目录，名称都相对这个目录。"""

    def __init__(self, archive, prefix=""):
        self.archive, self.prefix = archive, prefix
        self.names = sorted((n[len(prefix):] for n in archive.below(prefix)), key=natural)
        self.index = set(self.names)

    def __contains__(self, name):
        return name in self.index

    def under(self, folder):
        """目录下的文件名，不含子目录。"""
        return [n for n in self.names if n.startswith(folder + "/") and "/" not in n[len(folder) + 1:]]

    def open(self, name):
        return self.archive.open(self.prefix + name)

    def size(self, name):
        return self.archive.files[self.prefix + name].file_size

    def read(self, name):
        return self.archive.read(self.prefix + name)

    def text(self, name):
        return decode_text(self.read(name), name)


def natural(name):
    return [(0, int(part), "") if part.isdigit() else (1, 0, part) for part in re.split(r"([0-9]+)", name)]


def decode_text(raw, name):
    for encoding in ("utf-8-sig", "gb18030"):
        try:
            return raw.decode(encoding).replace("\r\n", "\n")
        except UnicodeDecodeError:
            pass
    raise ImportFailure("%s 不是 UTF-8 或 GBK 文本" % name)


# ---------- 转换中的题目 ----------

@dataclass
class Case:
    """一个测试点。input 与 output 是包内的文件名，或直接给出内容（bytes）。"""
    input: object
    output: object
    score: float = None


@dataclass
class Group:
    """一组测试点，type 与 spec.json 的 subtask 相同；depends 是所依赖的组，从 1 开始。"""
    cases: list
    score: float = None
    type: str = "sum"
    depends: list = field(default_factory=list)


@dataclass
class Draft:
    """各格式的读取结果。files 是 {题目目录中的路径: 包内文件名或内容}。"""
    title: str
    folder: Folder
    pid: str = ""
    tags: list = field(default_factory=list)
    time_ms: int = 1000
    memory_mb: int = 256
    markdown: str = ""
    samples: list = field(default_factory=list)      # [(输入, 输出)]，内容或包内文件名
    groups: list = field(default_factory=list)
    acm: bool = False
    average: bool = False                            # HOJ 的 subtask_average
    judge: dict = field(default_factory=dict)
    io: tuple = None                                 # 文件读写时的 (输入文件名, 输出文件名)
    solutions: list = field(default_factory=list)    # spec.json 的 solutions
    extra: dict = field(default_factory=dict)        # 直接写进 spec.json 的其他字段
    files: dict = field(default_factory=dict)
    used: set = field(default_factory=set)           # 已处理、不需要另外保留的包内文件
    unix_newlines: bool = False                      # 把测试数据的换行统一成 \n
    notes: list = field(default_factory=list)
    source: str = ""                                 # 来源格式的名称，写进 import/report.txt

    def note(self, text):
        if text not in self.notes:
            self.notes.append(text)

    def add(self, target, source):
        """放一个文件到题目目录；重名时返回 False。"""
        if target in self.files:
            return False
        self.files[target] = source
        if isinstance(source, str):
            self.used.add(source)
        return True


def safe_name(name, fallback="file"):
    """可以在各系统上使用的文件名。"""
    name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", str(name)).strip(" .")
    if re.match(r"(?i)(con|prn|aux|nul|com\d|lpt\d)(\.|$)", name):
        name = "_" + name
    return name[:100] or fallback


def add_judge_source(draft, role, source, name, text):
    """登记 checker 或 interactor。工作台按 testlib 的约定调用它们，其他写法只保留源码。"""
    label = "checker" if role == "checker" else "交互程序"
    target = safe_name(name)
    draft.judge["spj"] = True
    if role == "interactor":
        draft.judge["type"] = "interactive"
    if not re.search(r"\.(cpp|cc|cxx|c\+\+)$", target, re.I):
        draft.add("data/" + target, source)
        draft.note("%s %s 不是 C++ 源码，工作台无法使用。请用 testlib 改写后填到 spec.json 的 judge.%s，否则不能评测与打包" % (label, target, role))
        return
    if not re.search(r'#\s*include\s*[<"]testlib\.h[>"]', text):
        draft.add("data/" + target, source)
        draft.note("%s %s 没有使用 testlib，调用约定可能不同。请改写后填到 spec.json 的 judge.%s，否则不能评测与打包" % (label, target, role))
        return
    draft.add("data/" + target, source)
    draft.judge[role] = target


def drop_empty(sections):
    return "\n\n".join("## %s\n\n%s" % (title, body.strip()) for title, body in sections if body and body.strip())


def fenced(text):
    """放进代码块；内容里有 ``` 时用更长的围栏。"""
    longest = max(map(len, re.findall(r"`+", text)), default=0)
    fence = "`" * max(3, longest + 1)
    return "%s\n%s\n%s" % (fence, text.strip("\n"), fence)


def sample_sections(samples):
    sections = []
    for number, (given, expected) in enumerate(samples, 1):
        sections += [("样例输入 %d" % number, fenced(given) if given.strip() else "```\n\n```"),
                     ("样例输出 %d" % number, fenced(expected) if expected.strip() else "```\n\n```")]
    return sections


def with_newline(text):
    return (text.strip("\n") + "\n").encode("utf-8")


# ---------- 分值 ----------

def largest_remainder(weights, total):
    """把 total 按比例分成整数。"""
    whole = sum(weights)
    exact = [weight * total / whole for weight in weights]
    parts = [int(value) for value in exact]
    order = sorted(range(len(parts)), key=lambda i: (parts[i] - exact[i], i))
    for i in order[:total - sum(parts)]:
        parts[i] += 1
    return parts


def settle_scores(draft):
    """工作台的满分固定为 100，分值为整数；其他情况按比例换算。"""
    slots = []
    for group in draft.groups:
        if group.type == "sum" and not draft.average:
            slots += group.cases
        else:
            slots.append(group)
    if draft.acm:
        return
    if all(slot.score is None for slot in slots):
        for slot, score in zip(slots, largest_remainder([1] * len(slots), 100)):
            slot.score = score
        draft.note("题目包没有写分值，已按测试点或子任务平均分配 100 分")
    weights = [slot.score or 0 for slot in slots]
    total = sum(weights)
    if any(weight < 0 for weight in weights) or total <= 0:
        raise ImportFailure("分值不正确：总分是 %g" % total)
    if total != 100 or any(weight != int(weight) for weight in weights):
        draft.note("原包满分是 %g，已按比例换算成满分 100 的整数分值，请核对题面中的分值说明" % total)
        weights = largest_remainder(weights, 100)
        if any(score == 0 and slot.score for slot, score in zip(slots, weights)):
            draft.note("换算后有测试点变成 0 分，请手动调整 spec.json 的分值")
    for slot, weight in zip(slots, weights):
        slot.score = int(weight)
    for group in draft.groups:
        if group.type == "sum" and not draft.average:
            group.score = sum(case.score for case in group.cases)


# ---------- 写出 ----------

class Writer:
    def __init__(self, draft, target):
        self.draft, self.target = draft, target

    def path(self, name):
        path = os.path.join(self.target, *name.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        return path

    def put(self, name, source, unix_newlines=False):
        """source 是包内文件名或内容。"""
        with open(self.path(name), "wb") as out:
            if isinstance(source, bytes):
                out.write(source.replace(b"\r\n", b"\n") if unix_newlines else source)
                return
            self.draft.used.add(source)
            with self.draft.folder.open(source) as f, reporting_damage(source):
                if not unix_newlines:
                    shutil.copyfileobj(f, out, 1 << 20)
                    return
                held = b""
                while True:
                    chunk = f.read(1 << 20)
                    data = held + chunk
                    held = b"\r" if chunk and data.endswith(b"\r") else b""
                    out.write((data[:-1] if held else data).replace(b"\r\n", b"\n"))
                    if not chunk:
                        return

    def write(self):
        draft = self.draft
        spec = {"title": draft.title}
        if draft.pid:
            spec["pid"] = draft.pid
        spec["type"] = "acm" if draft.acm else "oi"
        if draft.average:
            spec["judgeCaseMode"] = "subtask_average"
        if draft.tags:
            spec["tags"] = draft.tags
        spec["time"] = "%dms" % draft.time_ms
        spec["memory"] = "%dm" % draft.memory_mb
        mapping = []
        number = 0
        shaped = []
        for group in draft.groups:
            cases = []
            for case in group.cases:
                number += 1
                names = "%d.in" % number, "%d.out" % number
                for name, source in zip(names, (case.input, case.output)):
                    self.put("data/" + name, source, draft.unix_newlines)
                entry = {"input": names[0], "output": names[1]}
                if group.type == "sum" and not draft.acm and not draft.average:
                    entry["score"] = case.score
                cases.append(entry)
                mapping.append((names, case))
            shaped.append((group, cases))
        # 没有捆绑与依赖时写成逐点计分，与工作台自己的题目一致。
        plain = not draft.average and not any(g.depends for g in draft.groups) and (
            draft.acm or all(g.type == "sum" or len(g.cases) == 1 for g in draft.groups))
        if plain:
            spec["cases"] = [entry if draft.acm else {**entry, "score": entry.get("score", group.score)}
                             for group, cases in shaped for entry in cases]
        else:
            spec["subtasks"] = [{"score": group.score, "type": group.type, **({"if": group.depends} if group.depends else {}),
                                 "cases": cases} for group, cases in shaped]
        if draft.acm:
            draft.judge["mode"] = "acm"
        if draft.judge:
            spec["judge"] = draft.judge
        if draft.io:
            spec["io"] = {"type": "file", "input": draft.io[0], "output": draft.io[1]}
        if draft.solutions:
            spec["solutions"] = draft.solutions
        spec.update(draft.extra)

        if any(isinstance(c.input, str) and draft.folder.size(c.input) == 0 for _, c in mapping):
            draft.note("有测试点的输入是空文件，请确认题目包完整")
        self.put("problem.md", (draft.markdown.strip() + "\n").encode("utf-8"))
        for index, (given, expected) in enumerate(draft.samples, 1):
            self.put("sample/%d.in" % index, given, draft.unix_newlines)
            self.put("sample/%d.out" % index, expected, draft.unix_newlines)
        for name, source in draft.files.items():
            self.put(name, source)
        if not any(source in draft.files for source in STD_SOURCES):
            draft.note("包里没有可以使用的标程，请补上 std/std.cpp，否则检查不通过，也不能验题")
        self.leftovers()
        with open(self.path("spec.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(spec, f, ensure_ascii=False, indent=2)
            f.write("\n")
        self.report(mapping)

    def leftovers(self):
        kept = [name for name in self.draft.folder.names if name not in self.draft.used]
        taken = set()
        for name in kept:
            parts = [safe_name(part) for part in name.split("/")]
            target = "/".join(parts)
            while target.lower() in taken:
                target += "_"
            taken.add(target.lower())
            self.put("import/files/" + target, name)
        if kept:
            shown = "、".join(kept[:5]) + (" 等" if len(kept) > 5 else "")
            self.draft.note("%d 个文件没有对应位置，保存在 import/files/: %s" % (len(kept), shown))

    def report(self, mapping):
        lines = ["来源格式: %s" % self.draft.source, "", "需要核对或处理的事项:"]
        lines += ["- " + note for note in self.draft.notes] or ["- 无"]
        renamed = [(names, case) for names, case in mapping if isinstance(case.input, str)]
        if renamed:
            lines += ["", "测试点与原文件:"]
            lines += ["%s, %s <- %s, %s" % (*names, case.input, case.output if isinstance(case.output, str) else "(包内文本)")
                      for names, case in renamed]
        self.put("import/report.txt", ("\n".join(lines) + "\n").encode("utf-8"))


def check_draft(draft):
    count = sum(len(group.cases) for group in draft.groups)
    if not count:
        raise ImportFailure("没有找到测试数据")
    missing = [name for group in draft.groups for case in group.cases for name in (case.input, case.output)
               if isinstance(name, str) and name not in draft.folder]
    if missing:
        raise ImportFailure("缺少 %d 个测试数据文件: %s" % (len(missing), "、".join(missing[:5])))
    if not draft.markdown.strip():
        draft.note("没有找到题面，请补写 problem.md")
        draft.markdown = "# %s" % draft.title
    if re.search(r"!\[[^\]]*\]\((?!file://|data:)[^)]*\)|<img\b", draft.markdown):
        draft.note("题面引用了包外的图片，请下载后放进 additional_file/，并改用 file:// 引用")
    if re.search(r"</?(?:p|div|span|table|br|ul|ol|li|h\d|strong|em)\b[^>]*>", draft.markdown, re.I):
        draft.note("题面含有 HTML 标签，面板预览与整卷 PDF 不会按标签排版，建议改写成 Markdown")
    statement_samples = [tuple(as_bytes(draft, part).split() for part in pair) for pair in draft.samples]
    first = [case for group in draft.groups for case in group.cases][:len(statement_samples)]
    if draft.source != "Polygon" and len(first) > 1 and [tuple(as_bytes(draft, part).split() for part in (c.input, c.output)) for c in first] == statement_samples:
        draft.note("前 %d 个测试点与样例完全相同。如果不是有意为之，可能是以前导入 OJ 时被样例覆盖，请核对" % len(first))


def as_bytes(draft, source):
    if isinstance(source, bytes):
        return source
    if draft.folder.size(source) > MAX_TEXT:
        return source.encode("utf-8")
    return draft.folder.read(source)
