#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
merge_solutions.py —— 把一场比赛各题的题解按题目顺序合并成一份。

用法：
  python generator/merge_solutions.py --contest 模拟赛 --problems apple tree --out dist

生成：
  <比赛>-题解.md      合并后的题解
  <比赛>-题解图片/    题解引用的本地图片，没有图片时不生成
  <比赛>-题解.pdf     需要 XeLaTeX，没有安装或排版失败时只给出提示

说明：
  - 读取每题的 solution/solution.md，不要求固定的小节。每题成为一章，原有标题整体降级，相对层次不变；
  - 开头写着题名的一级标题由章标题代替；
  - 没有题解的题保留一章并写明暂缺，同时输出 [warn]；全部没有题解时报错；
  - 图片依次在 solution/、additional_file/ 与题目目录中查找，只读取题目目录内的文件。
"""
import argparse
import json
import os
import re
import shutil
import sys
import tempfile
from urllib.parse import quote, unquote

import spec_support

MISSING_TEXT = "这道题暂缺题解。"
# LaTeX 能直接插入的图片
PDF_IMAGES = (".png", ".jpg", ".jpeg", ".pdf")

FENCE = re.compile(r" {0,3}(`{3,}|~{3,})(.*)$")
HEADING = re.compile(r" {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$")
MD_LINK = re.compile(r"(!?)\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*(<[^>]*>|[^)\s]+)((?:\s+[\"'][^)]*[\"'])?)\s*\)")
HTML_IMAGE = re.compile(r"(<img\b[^>]*?\bsrc\s*=\s*[\"'])([^\"']+)([\"'])", re.I)


def solution_path(problem_dir):
    return os.path.join(problem_dir, "solution", "solution.md")


def read_solution(problem_dir):
    """题解原文；没有文件或内容为空时返回 None。"""
    path = solution_path(problem_dir)
    if not os.path.isfile(path):
        return None
    try:
        with open(path, encoding="utf-8-sig") as f:
            text = f.read()
    except UnicodeDecodeError:
        sys.exit("[error] 题解不是 UTF-8 编码：%s" % path)
    return text if text.strip() else None


def split_code(text):
    """逐行标出是否属于代码块，返回 [(行, 是否代码)]；没有结束的代码块在末尾补上结束标记。"""
    rows, fence = [], None
    for line in text.splitlines():
        m = FENCE.match(line)
        if fence:
            rows.append((line, True))
            if m and m.group(1).startswith(fence) and not m.group(2).strip():
                fence = None
        elif m and not (m.group(1)[0] == "`" and "`" in m.group(2)):
            fence = m.group(1)
            rows.append((line, True))
        else:
            rows.append((line, False))
    if fence:
        rows.append((fence, True))
    return rows


def atx_headings(rows):
    """把下划线形式的标题改成井号形式，之后只需要处理一种。"""
    out = []
    for line, code in rows:
        mark = re.fullmatch(r" {0,3}(=+|-+)\s*", line) if not code else None
        above = out[-1] if out else ("", True)
        if mark and not above[1] and above[0].strip() and not re.match(r"\s*(?:[#>|]|[-*+]\s|\d+[.)]\s)", above[0]):
            out[-1] = ("%s %s" % ("#" if mark.group(1)[0] == "=" else "##", above[0].strip()), False)
        else:
            out.append((line, code))
    return out


def chapter_rows(text, title):
    """去掉开头的题名标题，并把其余标题的最高一级调整为二级。"""
    rows = atx_headings(split_code(text))
    levels = [len(m.group(1)) for m in (HEADING.match(line) for line, code in rows if not code) if m]
    first = next((k for k, (line, _) in enumerate(rows) if line.strip()), None)
    head = HEADING.match(rows[first][0]) if first is not None and not rows[first][1] else None
    if head and len(head.group(1)) == 1 and levels.count(1) == 1:
        name = head.group(2) or ""
        if title in name or re.search(r"题解|solution|editorial", name, re.I):
            del rows[:first + 1]
            levels.remove(1)
    shift = 2 - min(levels) if levels else 0
    return shift_headings(rows, shift)


def shift_headings(rows, shift):
    out = []
    for line, code in rows:
        m = None if code else HEADING.match(line)
        if m:
            line = "%s %s" % ("#" * min(6, max(1, len(m.group(1)) + shift)), m.group(2) or "")
        out.append((line, code))
    return out


def find_file(problem_dir, source):
    """题解引用的本地文件；网址、找不到与题目目录之外的都返回 None。"""
    name = unquote(re.sub(r"^file://", "", source, flags=re.I).split("#")[0].split("?")[0])
    root = os.path.realpath(problem_dir)
    for folder in ("solution", "additional_file", ""):
        path = os.path.realpath(os.path.join(root, folder, name))
        if path.startswith(root + os.sep) and os.path.isfile(path):
            return path
    return None


def is_remote(source):
    return re.match(r"(?!file:)[a-z][a-z0-9+.-]*:|//|#", source, re.I) is not None


class Images:
    """收集各题引用的图片，保证合并后不重名。"""

    def __init__(self):
        self.files = {}   # 来源路径 -> 新文件名
        self.warnings = []

    def rewrite(self, rows, problem_dir, index, folder):
        def move(source):
            source = source.strip("<>")
            if is_remote(source):
                return None
            path = find_file(problem_dir, source)
            if path is None:
                self.warnings.append("第 %d 题的图片没有找到：%s" % (index, source))
                return None
            if path not in self.files:
                self.files[path] = "%d-%d%s" % (index, len(self.files) + 1, os.path.splitext(path)[1].lower())
            return "%s/%s" % (quote(folder), self.files[path])

        def link(m):
            bang, text, source, title = m.groups()
            if bang:
                return "![%s](%s%s)" % (text, move(source) or source, title)
            if not is_remote(source.strip("<>")):
                self.warnings.append("第 %d 题链接的本地文件没有一起导出：%s" % (index, source.strip("<>")))
            return m.group(0)

        def convert(text):
            # 行内代码中的内容不是链接
            parts = re.split(r"(`+[^`]+`+)", text)
            for k in range(0, len(parts), 2):
                parts[k] = HTML_IMAGE.sub(lambda m: m.group(1) + (move(m.group(2)) or m.group(2)) + m.group(3),
                                          MD_LINK.sub(link, parts[k]))
            return "".join(parts)

        return [(line if code else convert(line), code) for line, code in rows]


def merge(problem_dirs, folder):
    """返回 (各章, 图片)；每章是 {index, title, rows}，没有题解时 rows 为 None。"""
    images, chapters = Images(), []
    for index, problem_dir in enumerate(problem_dirs, 1):
        try:
            with open(os.path.join(problem_dir, "spec.json"), encoding="utf-8-sig") as f:
                title = str(json.load(f).get("title") or "").strip()
        except (OSError, ValueError, AttributeError) as error:
            sys.exit("[error] 无法读取 %s 的 spec.json：%s" % (problem_dir, error))
        title = title or os.path.basename(os.path.normpath(problem_dir))
        text = read_solution(problem_dir)
        rows = chapter_rows(text, title) if text else []
        if any(line.strip() for line, _ in rows):
            rows = images.rewrite(rows, problem_dir, index, folder)
        else:
            rows = None
        chapters.append({"index": index, "title": title, "rows": rows})
    return chapters, images


def chapter_title(chapter):
    return "第 %d 题 %s" % (chapter["index"], chapter["title"])


def to_markdown(contest, chapters):
    parts = ["# %s 题解" % contest]
    for chapter in chapters:
        parts.append("## " + chapter_title(chapter))
        rows = chapter["rows"]
        parts.append(MISSING_TEXT if rows is None else "\n".join(line for line, _ in shift_headings(rows, 1)).strip("\n"))
    return "\n\n".join(parts) + "\n"


def to_pdf(contest, chapters, images, folder, out_path):
    import build_statement_pdf as pdf

    names = {"%s/%s" % (quote(folder), name): path for path, name in images.files.items()}
    with tempfile.TemporaryDirectory(prefix="oiwb-pdf-", ignore_cleanup_errors=True) as tmp:
        def image(source, alt):
            path = names.get(source)
            if path is None or not path.lower().endswith(PDF_IMAGES):
                print("[warn] PDF 中没有显示图片：%s" % (os.path.basename(path) if path else source))
                return pdf.esc_specials("[图片：%s]" % (alt or os.path.basename(source)))
            name = images.files[path]
            shutil.copyfile(path, os.path.join(tmp, name))
            return "\\fitimage{%s}" % name

        heading = pdf.esc_specials(contest)
        doc = [pdf.preamble(heading, "题解", ""), "\\begin{center}{\\LARGE\\bfseries %s\\quad 题解}\\end{center}" % heading,
               "\\begin{enumerate}"]
        doc += ["\\item{} %s%s" % (pdf.convert_inline(c["title"]), "，暂缺题解" if c["rows"] is None else "") for c in chapters]
        doc.append("\\end{enumerate}")
        for chapter in chapters:
            title = "第 %d 题\\quad %s" % (chapter["index"], pdf.convert_inline(chapter["title"]))
            body = MISSING_TEXT if chapter["rows"] is None else pdf.md_to_latex("\n".join(line for line, _ in chapter["rows"]), image)
            doc.append("\\clearpage\n\\problemheader{%s}\n\n\\begin{center}{\\Large\\bfseries %s}\\end{center}\n\n%s" % (title, title, body))
        doc.append("\\end{document}")
        pdf.compile_pdf("\n\n".join(doc), tmp, out_path)


def main():
    ap = argparse.ArgumentParser(description="把各题题解按比赛顺序合并成一份")
    ap.add_argument("--contest", required=True, help="比赛名称")
    ap.add_argument("--problems", nargs="+", required=True, help="按比赛顺序排列的题目目录")
    ap.add_argument("--out", default="dist", help="输出目录")
    ap.add_argument("--skip-pdf", action="store_true", help="只生成 Markdown")
    args = ap.parse_args()

    prefix = os.path.join(os.path.abspath(args.out), spec_support.file_stem(args.contest))
    folder = os.path.basename(prefix) + "-题解图片"
    chapters, images = merge(args.problems, folder)
    missing = [chapter_title(c) for c in chapters if c["rows"] is None]
    if len(missing) == len(chapters):
        sys.exit("[error] 所有题目都没有题解，没有导出。题解应写在每题的 solution/solution.md")

    os.makedirs(os.path.dirname(prefix), exist_ok=True)
    markdown, pdf_path, image_dir = prefix + "-题解.md", prefix + "-题解.pdf", prefix + "-题解图片"
    # 上一次导出的内容可能对应旧题解，不能和新的混在一起
    if os.path.exists(pdf_path):
        os.remove(pdf_path)
    shutil.rmtree(image_dir, ignore_errors=True)
    if images.files:
        os.makedirs(image_dir)
        for path, name in images.files.items():
            shutil.copyfile(path, os.path.join(image_dir, name))
    with open(markdown, "w", encoding="utf-8", newline="\n") as f:
        f.write(to_markdown(args.contest, chapters))

    if missing:
        print("[warn] 缺少题解：%s" % "、".join(missing))
    for warning in images.warnings:
        print("[warn] " + warning)
    if not args.skip_pdf:
        if not shutil.which("xelatex"):
            print("[warn] 没有找到 xelatex，只导出 Markdown。安装 TeX Live 后重新导出即可得到 PDF")
        else:
            try:
                to_pdf(args.contest, chapters, images, folder, pdf_path)
                print("[ok] PDF: %s" % pdf_path)
            except SystemExit as error:
                print("[warn] PDF 没有生成，Markdown 不受影响。原因：%s" % str(error).replace("[error] ", ""))
    print("[ok] 已合并 %d 道题的题解：%s" % (len(chapters) - len(missing), markdown))


if __name__ == "__main__":
    main()
