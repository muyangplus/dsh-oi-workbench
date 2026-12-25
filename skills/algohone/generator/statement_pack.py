# -*- coding: utf-8 -*-
"""
statement_pack.py —— 盲审用的题面包：只导出选手在比赛中能看到的内容。供 review_problem.py 使用。

    from statement_pack import export_pack
    pack = export_pack(pdir, folder, guide)    folder 为 None 时新建临时目录

包中有去掉注释的 problem.md、sample/ 中的样例、题面引用到的图片与附件，以及写给审题者的 README.md。
难度、标签、标程、题解、测试数据与题目目录的位置都不写进去；题面没有引用的附件不导出，只告诉出题人。
英文题名可能写着做法，因此图片与附件按次序重新命名，其余地方换成统一的 problem，见 neutral_names.py。
"""

import os
import re
import shutil
import tempfile
import zipfile
from urllib.parse import unquote

from check_state import read_spec
from misleading import enabled
from neutral_names import Names
from spec_support import resolve_io, resolve_judge
from statement_parts import read_statement

IMAGES = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg")
SAMPLES = (".in", ".out", ".ans")
# Markdown 的链接与图片、HTML 的 src 与 href
REFERENCE = re.compile(r"\]\(\s*<?([^)>\s]+)|\b(?:src|href)\s*=\s*[\"']([^\"']+)", re.I)
FENCED = re.compile(r"(^[ \t]*(`{3,}|~{3,}).*?^[ \t]*\2[`~]*[ \t]*$)", re.M | re.S)
COMMENT = re.compile(r"<!--.*?(?:-->|\Z)", re.S)
# 题面中单独一行写出的难度、标签等，会让审题者提前知道结论
REVEALING = re.compile(r"^[\s>#*|-]*(难度|标签|算法标签|知识点|考点|算法|标程|题解)[\s*|]*[:：|].*$", re.M)
JUDGES = {"interactive": "交互题", "grader": "函数交互题", "answer_only": "提交答案题"}


class PackError(ValueError):
    """无法导出题面。"""


def is_inside(path, folder):
    """path 是否就是 folder 或在它里面，按真实路径比较。"""
    path, folder = (os.path.normcase(os.path.realpath(entry)) for entry in (path, folder))
    return path == folder or path.startswith(folder.rstrip(os.sep) + os.sep)


def public_text(text):
    """去掉代码块以外的 HTML 注释：选手看不到，出题人却常在里面写提示。"""
    parts = FENCED.split(text)
    # split 的结果依次为 正文、代码块、围栏，围栏已含在代码块中。
    return "".join(COMMENT.sub("", part) if index % 3 == 0 else part for index, part in enumerate(parts) if index % 3 != 2)


def _referenced(pdir, text):
    """题面引用的本地文件：({包中的相对路径: 原文件}, 改用新路径的题面)。只取附件与图片，不取题目目录中的其他文件。"""
    found, extra = {}, os.path.join(pdir, "additional_file")

    def locate(source):
        if re.match(r"(?!file:)[a-z][a-z0-9+.-]*:|//|#", source, re.I):
            return None
        name = os.path.normpath(unquote(re.sub(r"^file://", "", source, flags=re.I).split("#")[0].split("?")[0]))
        for path, folder, allowed in ((os.path.join(extra, name), extra, True), (os.path.join(pdir, name), pdir, name.lower().endswith(IMAGES))):
            if allowed and os.path.isfile(path) and is_inside(path, folder):
                return os.path.realpath(path)
        return None

    def rename(match):
        group = 1 if match.group(1) else 2
        path = locate(match.group(group))
        if path is None:
            return match.group(0)
        new = next((name for name, known in found.items() if known == path), None)
        if new is None:
            suffix = os.path.splitext(path)[1].lower()
            new = "files/%s-%d%s" % ("image" if suffix in IMAGES else "attachment", len(found) + 1, suffix)
            found[new] = path
        start, end = match.start(group) - match.start(), match.end(group) - match.start()
        return match.group(0)[:start] + new + match.group(0)[end:]

    text = REFERENCE.sub(rename, text)
    # 链接文字或正文中也常写着文件名
    for new, path in found.items():
        text = re.sub(r"(?<![\w./-])%s(?![\w-])" % re.escape(os.path.basename(path)), os.path.basename(new), text)
    return found, text


def _limits(spec, names):
    """选手能看到的评测设置，不含难度、标签与英文题名。"""
    mode, source, target = resolve_io(spec)
    judge = resolve_judge(spec)
    lines = ["时限：%s" % spec.get("time", "没有设置"), "内存：%s" % spec.get("memory", "没有设置"),
             "读写：%s" % ("文件 %s 与 %s" % (names.path(source), names.path(target)) if mode == "file" else "标准输入输出")]
    kind = JUDGES.get(judge["type"]) or ("答案不唯一，由 checker 判断" if judge["spj"] else None)
    return lines + (["题型：%s" % kind] if kind else [])


def _folder(pdir, folder):
    if folder is None:
        return tempfile.mkdtemp(prefix="algohone-blind-")
    folder = os.path.abspath(folder)
    if is_inside(folder, pdir):
        raise PackError("导出目录不能放在题目目录中，审题者会看到标程与难度：%s" % folder)
    if os.path.exists(folder) and (not os.path.isdir(folder) or os.listdir(folder)):
        raise PackError("导出目录已存在且不为空：%s" % folder)
    os.makedirs(folder, exist_ok=True)
    return folder


def export_pack(pdir, folder, guide):
    """导出题面包，返回 {folder, notes}。guide(评测设置) 给出 README.md 的内容；notes 是要告诉出题人的事。"""
    try:
        text = public_text(read_statement(pdir, read_spec(pdir)))
    except (OSError, UnicodeDecodeError) as error:
        raise PackError("无法读取 problem.md：%s" % error)
    if not text.strip():
        raise PackError("problem.md 没有内容")
    names = Names(pdir, text)
    limits = _limits(read_spec(pdir), names)
    files, text = _referenced(pdir, text)
    text = names.text(text)
    samples = os.path.join(pdir, "sample")
    for name in sorted(os.listdir(samples)) if os.path.isdir(samples) else ():
        if name.endswith(SAMPLES) and os.path.isfile(os.path.join(samples, name)):
            files["sample/" + names.path(name)] = os.path.join(samples, name)
    extra = os.path.join(pdir, "additional_file")
    skipped = [name for name in sorted(os.listdir(extra)) if os.path.realpath(os.path.join(extra, name)) not in files.values()] if os.path.isdir(extra) else []

    folder, unchecked = _folder(pdir, folder), []
    for name, source in files.items():
        target = os.path.join(folder, *name.split("/"))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        try:
            if source.lower().endswith(".zip") and names.copy_zip(source, target):
                continue
        except (OSError, ValueError, RuntimeError, NotImplementedError, zipfile.BadZipFile) as error:
            unchecked.append("压缩包 %s 不能改名，其中的路径可能露出题名：%s" % (os.path.basename(source), error))
        shutil.copyfile(source, target)
    for name, content in (("problem.md", text), ("README.md", guide(limits))):
        with open(os.path.join(folder, name), "w", encoding="utf-8", newline="\n") as f:
            f.write(content.strip() + "\n")

    notes = ["题面中有一行可能透露结论，建议先确认：%s" % match.group(0).strip()[:80] for match in REVEALING.finditer(FENCED.sub("", text))]
    notes += unchecked
    left = names.left(text)
    if left:
        notes.append("题面正文中还有英文题名 %s，它也可能是普通用词，没有替换。会透露做法时请先改题面" % "、".join(left))
    if enabled(read_spec(pdir)):
        notes.append("样例解释是有意误导的，没有告诉审题者。他被引偏属于预期，不算题面的问题；说它与题面矛盾或让题意有歧义时才需要修改")
    if skipped:
        notes.append("题面没有引用这些附件，没有导出：%s" % "、".join(skipped[:8]))
    return {"folder": folder, "notes": notes}
