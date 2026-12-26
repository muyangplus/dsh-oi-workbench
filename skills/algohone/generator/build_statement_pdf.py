#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_statement_pdf.py —— 生成一份“官方风格”的整卷 PDF 题面。

能力来源：CSP-S 模拟卷实战经验。
组织方式参考官方 CSP 试卷：
  封面（比赛信息表 + 提交源程序文件名 + 编译选项 + 注意事项）
  + 每题分页（页眉含比赛名与题名，页脚“第 X 页 共 Y 页”）
  + 题目描述 / 输入格式 / 输出格式 / 样例（带行号）/ 样例解释 / 数据范围

用法：
  python generator/build_statement_pdf.py \
      --contest "LKCP 非专业级软件能力认证" \
      --subtitle "2026 第二轮认证" \
      --level "提高级" \
      --time "2026 年 8 月 22 日 13:00~16:00" \
      --problems drafts/csp-s-mock/climb drafts/csp-s-mock/signal \
      --out paper.pdf

说明：
  - 每题目录需含 spec.json（title/io/time/memory/cases）与 problem.md；
  - 若题面用“故事强化版”存放在单独目录，可用 --story-dir 指向含 <英文名>.md 的目录；
  - 注意事项、封面样式与缺省的副标题、级别取自模板预设，见 generator/presets.py；没有内容的不出现在卷面上；
  - 依赖 XeLaTeX（TeX Live）+ Fandol 中文字体，Python 仅用标准库。
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

import presets
import spec_support
import statement_parts

# ---------- 元数据 ----------

def load_problem(problem_dir, story_dir=None):
    spec_path = os.path.join(problem_dir, "spec.json")
    with open(spec_path, encoding="utf-8") as f:
        spec = json.load(f)
    errors = spec_support.limit_errors(spec)
    if errors:
        sys.exit("[error] %s: %s" % (spec_path, "；".join(errors)))
    io_mode, io_in, io_out = spec_support.resolve_io(spec)
    stem = os.path.splitext(io_in)[0] if io_mode == "file" else os.path.basename(os.path.normpath(problem_dir))
    if story_dir:
        md_path = os.path.join(story_dir, stem + ".md")
    else:
        md_path = os.path.join(problem_dir, "problem.md")
    with open(md_path, encoding="utf-8") as f:
        md = statement_parts.visible_text(f.read(), spec)
    subtasks = spec.get("subtasks") or []
    cases = spec.get("cases") or [c for subtask in subtasks for c in subtask.get("cases") or []]
    scores = [c.get("score") for c in cases if c.get("score") is not None]
    points = len(cases)
    if not points and os.path.isdir(os.path.join(problem_dir, "data")):
        points = sum(name.endswith(".in") for name in os.listdir(os.path.join(problem_dir, "data")))
    judge = spec_support.resolve_judge(spec)
    if judge["interactor"] or judge["type"] in ("interactive", "grader"):
        kind = "交互型"
    else:
        kind = "提交答案型" if judge["type"] == "answer_only" else "传统型"
    return {
        "file": stem,
        "name": spec.get("title", stem),
        "cpp": stem + ".cpp",
        "kind": kind,
        "input": io_in if io_mode == "file" else "标准输入",
        "output": io_out if io_mode == "file" else "标准输出",
        "time": spec_support.time_text(spec.get("time", "1000ms")),
        "memory": spec_support.memory_text(spec.get("memory", spec_support.DEFAULT_MEMORY)),
        "compile": spec_support.resolve_compile(spec).flags,
        "factors": spec_support.resolve_time_factors(spec) if "timeFactors" in spec else {},
        "points": str(points),
        "equal": "否" if subtasks or len(set(scores)) > 1 else "是",
        "md": md,
    }


# ---------- Markdown -> LaTeX ----------

LATEX_ESCAPES = {
    **{c: "\\" + c for c in "&%#_{}$"},
    "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}",
}


def esc_specials(s):
    return "".join(LATEX_ESCAPES.get(c, c) for c in s)


# 正文字体没有的常用符号，改用数学字体
_SYMBOLS = {"≤": "\\le", "≥": "\\ge", "≠": "\\ne", "≈": "\\approx", "→": "\\to", "←": "\\gets", "⇒": "\\Rightarrow",
            "∈": "\\in", "∞": "\\infty", "∑": "\\sum", "√": "\\surd", "⌊": "\\lfloor", "⌋": "\\rfloor", "⌈": "\\lceil",
            "⌉": "\\rceil", "⊕": "\\oplus", "∎": "\\blacksquare"}

# 依次为：行内代码、独立公式、行内公式、HTML 注释、图片、被转义的标点
_ATOMS = re.compile(
    r"(`+)(?P<code>.+?)(?<!`)\1(?!`)"
    r"|\$\$(?P<display>.+?)\$\$|\$(?P<math>[^$]+)\$"
    r"|(?P<comment><!--.*?-->)"
    r"|!\[(?P<alt>[^\]]*)\]\((?P<image><[^>]*>|[^)\s]*)(?:\s+\"[^\"]*\")?\)"
    r"|\\(?P<escaped>[\\`*_{}\[\]()#+.!$|<>~-])", re.S)


def convert_inline(s, image=None):
    """image 把图片地址变成 LaTeX 代码；缺省时图片只保留说明文字。"""
    atoms = []

    def hold(latex):
        atoms.append(latex)
        return "\x00%d\x00" % (len(atoms) - 1)

    def atom(m):
        kind = m.lastgroup
        value = m.group(kind)
        if kind == "code":
            return hold("\\texttt{%s}" % esc_specials(value.strip()))
        if kind == "display":
            value = value.strip()
            # 这些环境自己就是独立公式，不能再套一层
            if re.match(r"\\begin\{(?:align|gather|equation|multline)\*?\}", value):
                return hold(value)
            return hold("\\[\n%s\n\\]" % value)
        if kind == "math":
            return hold("$%s$" % value)
        if kind == "comment":
            return ""
        if kind == "image":
            alt = m.group("alt")
            return (hold(image(value.strip("<>"), alt)) if image else alt)
        return hold(esc_specials(value))

    text = _ATOMS.sub(atom, s.replace("\x00", ""))
    text = re.sub(r"<br\s*/?>", " ", text)
    # 链接在纸面上只保留文字。
    text = re.sub(r"\[([^\]]+)\]\([^)\s]*(?:\s+\"[^\"]*\")?\)", r"\1", text)
    text = "".join("$%s$" % _SYMBOLS[c] if c in _SYMBOLS else c for c in esc_specials(text))
    text = re.sub(r"\*\*(.+?)\*\*", r"\\textbf{\1}", text)
    text = re.sub(r"(?<![*\w])\*(?=\S)([^*]+?)(?<=\S)\*(?![*\w])", r"\\emph{\1}", text)
    # 从后往前放回：图片说明里可能含有先取出的内容
    for index in range(len(atoms) - 1, -1, -1):
        text = text.replace("\x00%d\x00" % index, atoms[index])
    return text


def heading_latex(h):
    h = h.strip()
    if h.startswith("样例输入"):
        return "【样例 %s 输入】" % h[len("样例输入"):].strip()
    if h.startswith("样例输出"):
        return "【样例 %s 输出】" % h[len("样例输出"):].strip()
    if h.startswith("样例解释"):
        return "【样例 %s 解释】" % h[len("样例解释"):].strip()
    return "【%s】" % h


def table_to_latex(rows, image=None):
    rows = [row for row in rows if not all(re.fullmatch(r":?-+:?", c.strip()) for c in row)]
    ncols = max(len(row) for row in rows)
    # 按中文一格、西文半格估算每列宽度，一行放不下时按比例分配并自动换行
    widths = [max([2] + [sum(1 if ord(c) > 0x2E7F else 0.5 for c in row[k]) for row in rows if k < len(row)])
              for k in range(ncols)]
    if sum(widths) + ncols <= 40:
        colspec = "|" + "c|" * ncols
    else:
        shares = [min(w, 30) for w in widths]
        colspec = "|" + "".join(
            "p{\\dimexpr %.3f\\linewidth-2\\tabcolsep-\\arrayrulewidth\\relax}|" % (share / sum(shares) * 0.99) for share in shares)
    lines = ["\\begin{center}", "\\begin{tabular}{%s}" % colspec, "\\hline"]
    for row in rows:
        cells = [convert_inline(c.strip(), image) for c in row] + [""] * (ncols - len(row))
        lines.append(" & ".join(cells) + " \\\\")
        lines.append("\\hline")
    lines.append("\\end{tabular}")
    lines.append("\\end{center}")
    return "\n".join(lines)


def split_cells(line):
    """按竖线拆开表格的一行；公式、行内代码与转义的竖线不拆。"""
    line = re.sub(r"^\||(?<!\\)\|$", "", line.strip())
    cells = re.findall(r"((?:`[^`]*`|\$[^$]*\$|\\.|[^|])*)(?:\||$)", line)
    return [c.strip() for c in (cells[:-1] if len(cells) > 1 and not line.endswith("|") else cells)]


_FENCE = re.compile(r"(`{3,}|~{3,})")
_ITEM = re.compile(r"(\s*)([-*+]|\d{1,9}[.)])\s+(?=\S)")
_RULE = re.compile(r"([-*_])(?:\s*\1){2,}")


def list_to_latex(lines, i, image):
    """从第 i 行起读一个列表，返回 (LaTeX, 下一行的序号)。"""
    first = _ITEM.match(lines[i])
    base, ordered = len(first.group(1).expandtabs(4)), first.group(2)[0].isdigit()
    items = []
    while i < len(lines):
        line = lines[i].expandtabs(4)
        indent = len(line) - len(line.lstrip())
        m = _ITEM.match(line)
        if m and indent <= base + 1:
            if m.group(2)[0].isdigit() != ordered:
                break
            offset = m.end()
            items.append([line[offset:]])
        elif not line.strip():
            following = next((x.expandtabs(4) for x in lines[i + 1:] if x.strip()), "")
            sibling = _ITEM.match(following)
            if len(following) - len(following.lstrip()) <= base and not (sibling and sibling.group(2)[0].isdigit() == ordered):
                break
            items[-1].append("")
        elif indent <= base and (not items[-1][-1] or re.match(r"#{1,6}\s|>|\||`{3}|~{3}", line.strip())):
            break
        else:
            items[-1].append(line[min(indent, offset):])
        i += 1
    env = "enumerate" if ordered else "itemize"
    number = int(re.match(r"\d+", first.group(2)).group()) if ordered else 1
    out = ["\\begin{%s}" % env]
    if ordered and number != 1:
        # 计数器名称随嵌套层数变化，用当前层的
        out.append("\\setcounter{\\csname @enumctr\\endcsname}{%d}" % (number - 1))
    # 空的花括号避免以方括号开头的内容被当成 \item 的参数
    out += ["\\item{} %s" % md_to_latex("\n".join(item), image) for item in items]
    out.append("\\end{%s}" % env)
    return "\n".join(out), i


def md_to_latex(text, image=None):
    out, para = [], []
    lines = text.splitlines()
    i, n = 0, len(lines)

    def flush_para():
        if para:
            out.append(convert_inline(" ".join(para).strip(), image))
            para.clear()

    while i < n:
        line, stripped = lines[i], lines[i].strip()
        fence = _FENCE.match(stripped)
        heading = re.match(r"(#{1,6})\s*(.*?)\s*#*$", stripped)
        if fence:
            flush_para()
            mark, code = fence.group(1), []
            indent = len(line) - len(line.lstrip())
            i += 1
            while i < n and not re.fullmatch(r"%s{%d,}" % (re.escape(mark[0]), len(mark)), lines[i].strip()):
                code.append(re.sub(r"^ {0,%d}" % indent, "", lines[i]))
                i += 1
            out.append("\\begin{Verbatim}[numbers=left,numbersep=8pt,frame=single,fontsize=\\small]\n"
                       + "\n".join(code).replace("\\end{Verbatim}", "\\end {Verbatim}") + "\n\\end{Verbatim}")
            i += 1
        elif stripped.startswith("$$") and stripped.count("$$") % 2:
            # 跨多行的公式：其中的空行、减号与竖线不是 Markdown
            flush_para()
            block = [stripped]
            i += 1
            while i < n:
                block.append(lines[i].strip())
                i += 1
                if "$$" in block[-1]:
                    break
            out.append(convert_inline("\n".join(x for x in block if x), image))
        elif heading:
            flush_para()
            level, title = len(heading.group(1)), heading.group(2)
            if level == 2:
                out.append("\\par\\bigskip\\noindent{\\large\\bfseries %s}\\par" % convert_inline(heading_latex(title), image))
            elif level > 2:
                out.append("\\par\\medskip\\noindent\\textbf{%s}\\par" % convert_inline(title, image))
            i += 1
        elif stripped.startswith("|"):
            flush_para()
            table = []
            while i < n and lines[i].strip().startswith("|"):
                table.append(split_cells(lines[i]))
                i += 1
            out.append(table_to_latex(table, image))
        elif _RULE.fullmatch(stripped):
            flush_para()
            i += 1
        elif _ITEM.match(line):
            flush_para()
            latex, i = list_to_latex(lines, i, image)
            out.append(latex)
        elif stripped.startswith(">"):
            flush_para()
            quoted = []
            while i < n and lines[i].strip().startswith(">"):
                quoted.append(re.sub(r"^\s*> ?", "", lines[i]))
                i += 1
            out.append("\\begin{quote}\n%s\n\\end{quote}" % md_to_latex("\n".join(quoted), image))
        else:
            if stripped:
                para.append(stripped)
            else:
                flush_para()
            i += 1
    flush_para()
    return "\n\n".join(out)


# ---------- 封面 / 题目页 ----------

def row(label, values):
    return "%s & %s \\\\" % (label, " & ".join(str(v) for v in values))


def cover_latex(args, problems):
    head = [
        "\\begin{center}",
        "{\\LARGE %s}\\\\[2pt]" % args.contest,
        *(["{\\LARGE %s}\\\\[2pt]" % args.subtitle] if args.subtitle else []),
        *(["{\\Huge\\bfseries %s}\\\\[6pt]" % args.level] if args.level else []),
        *(["时间：%s" % args.time] if args.time else []),
        "\\end{center}",
        "\\vspace{0.5em}",
        "\\small",
        *(contest_tables(problems, args.languages) if args.listing else exam_tables(problems)),
        *(["\\par\\noindent 可以使用的语言：" + args.languages_text] if len(args.languages) > 1 else []),
    ]
    # 空的 enumerate 会让 LaTeX 报错
    if args.notes:
        head += ["\\par\\medskip\\noindent\\textbf{注意事项}", "\\begin{enumerate}\\setlength{\\itemsep}{1pt}"]
        head += ["\\item{} %s" % convert_inline(note) for note in args.notes]
        head.append("\\end{enumerate}")
    head.append("\\normalsize")
    return "\n".join(head)


def compile_lines(problems):
    """编译选项；各题不同时逐题列出。"""
    chosen = {p["compile"] for p in problems}
    text = "\\texttt{%s}" % chosen.pop() if len(chosen) == 1 else "；".join(
        "%s 为 \\texttt{%s}" % (convert_inline(p["name"]), p["compile"]) for p in problems)
    return ["\\vspace{0.4em}", "\\noindent\\textbf{编译选项}", "\\par\\noindent 对于 C++ 语言：" + text]


def factor_lines(problems, languages):
    """写明了 timeFactors、并且有可用的语言放宽时限时说明；各题不同时逐题列出。"""
    allowed = [{name: factor for name, factor in p["factors"].items() if name in languages} for p in problems]
    texts = [spec_support.factors_text(factors) if any(factor != 1 for factor in factors.values()) else "" for factors in allowed]
    if not any(texts):
        return []
    text = texts[0] if len(set(texts)) == 1 else "；".join(
        "%s 为 %s" % (convert_inline(p["name"]), text) for p, text in zip(problems, texts) if text)
    return ["\\par\\noindent 上表的时间限制适用于 C 与 C++，其他语言：" + text]


def contest_tables(problems, languages):
    """XCPC 与 IOI 封面：题目列表与限制，没有文件名与测试点。"""
    rows = [" & ".join((spec_support.letter(k), convert_inline(p["name"]), p["time"], p["memory"])) + " \\\\ \\hline"
            for k, p in enumerate(problems)]
    return ["\\begin{center}", "\\renewcommand{\\arraystretch}{1.3}", "\\begin{tabular}{|c|p{7cm}|c|c|}", "\\hline",
            "题号 & 题目名称 & 时间限制 & 内存限制 \\\\ \\hline", *rows, "\\end{tabular}", "\\end{center}",
            *compile_lines(problems), *factor_lines(problems, languages)]


def exam_tables(problems):
    """NOI 封面：文件名、限制与测试点。"""
    colspec = "|p{4.6cm}|" + "c|" * len(problems)
    return [
        "\\begin{center}",
        "\\renewcommand{\\arraystretch}{1.3}",
        "\\begin{tabular}{%s}" % colspec,
        "\\hline",
        row("题目名称", [convert_inline(p["name"]) for p in problems]),
        "\\hline",
        row("题目类型", [p["kind"] for p in problems]),
        "\\hline",
        row("目录", [esc_specials(p["file"]) for p in problems]),
        "\\hline",
        row("可执行文件名", [esc_specials(p["file"]) for p in problems]),
        "\\hline",
        row("输入文件名", [esc_specials(p["input"]) for p in problems]),
        "\\hline",
        row("输出文件名", [esc_specials(p["output"]) for p in problems]),
        "\\hline",
        row("每个测试点时限", [p["time"] for p in problems]),
        "\\hline",
        row("内存限制", [p["memory"] for p in problems]),
        "\\hline",
        row("测试点数目", [p["points"] for p in problems]),
        "\\hline",
        row("测试点是否等分", [p["equal"] for p in problems]),
        "\\hline",
        "\\end{tabular}",
        "\\end{center}",
        "\\vspace{0.5em}",
        "\\noindent\\textbf{提交源程序文件名}",
        "\\begin{center}",
        "\\renewcommand{\\arraystretch}{1.3}",
        "\\begin{tabular}{%s}" % colspec,
        "\\hline",
        row("对于 C++ 语言", [esc_specials(p["cpp"]) for p in problems]),
        "\\hline",
        "\\end{tabular}",
        "\\end{center}",
        *compile_lines(problems),
    ]


def problem_latex(p):
    body, name = md_to_latex(p["md"]), convert_inline(p["name"])
    return "\\problemheader{%s}\n\n\\begin{center}{\\Large\\bfseries %s}\\end{center}\n\n%s" % (
        name, name, body)


# ---------- 文档 ----------

PREAMBLE = r"""\documentclass[11pt,a4paper]{article}
\usepackage[a4paper,top=2.2cm,bottom=2.2cm,left=2.2cm,right=2.2cm]{geometry}
\usepackage{xeCJK}
\usepackage{amsmath,amssymb}
\usepackage{fancyvrb}
\usepackage{graphicx}
% 没有 fvextra 时照常排版，只是过长的代码行不换行
\IfFileExists{fvextra.sty}{\usepackage{fvextra}\fvset{breaklines,breakanywhere}}{}
\usepackage{fancyhdr}
\usepackage{lastpage}

\setCJKmainfont{FandolSong-Regular.otf}[BoldFont=FandolSong-Bold.otf]
\setCJKsansfont{FandolHei-Regular.otf}
\setCJKmonofont{FandolSong-Regular.otf}
\setlength{\parindent}{2em}
\linespread{1.25}

\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\small @CL@ \quad @CS@}
\fancyhead[R]{\small @LV@}
\fancyfoot[C]{\small 第 \thepage\ 页 \quad 共 \pageref{LastPage}\ 页}
\renewcommand{\headrulewidth}{0pt}

\newcommand{\problemheader}[1]{%
  \fancyhead[R]{\small @LV@ \quad #1}}

% 图片保持原大小，超出版面时缩小
\newcommand{\fitimage}[1]{\begingroup\sbox0{\includegraphics{#1}}%
  \ifdim\wd0>.9\linewidth\includegraphics[width=.9\linewidth,height=.7\textheight,keepaspectratio]{#1}%
  \else\ifdim\ht0>.7\textheight\includegraphics[height=.7\textheight]{#1}\else\usebox0\fi\fi\endgroup}

\begin{document}
\thispagestyle{empty}
"""


def preamble(contest, subtitle, level):
    return PREAMBLE.replace("@CL@", contest).replace("@CS@", subtitle).replace("@LV@", level)


def main():
    ap = argparse.ArgumentParser(description="生成官方风格整卷 PDF 题面")
    ap.add_argument("--contest", default="LKCP 非专业级软件能力认证")
    ap.add_argument("--subtitle", default=None, help="缺省用模板预设中的，写成空字符串时不显示")
    ap.add_argument("--level", default=None, help="同上")
    ap.add_argument("--time", default="")
    ap.add_argument("--problems", nargs="+", required=True,
                    help="一个或多个题目目录（含 spec.json 与 problem.md）")
    ap.add_argument("--story-dir", default=None,
                    help="故事强化版题面目录：按 <英文文件名>.md 读取（缺省用各题 problem.md）")
    ap.add_argument("--preset", default=None, help="封面与注意事项采用的模板预设 id，缺省为正在使用的预设")
    ap.add_argument("--out", default="paper.pdf")
    ap.add_argument("--workdir", default=None, help="XeLaTeX 工作目录，会保留 .tex 与日志（默认用临时目录）")
    args = ap.parse_args()
    if not shutil.which("xelatex"):
        sys.exit("[error] 没有找到 xelatex，请先安装 TeX Live（包含中文支持）")

    problems = [load_problem(p, args.story_dir) for p in args.problems]
    try:
        preset = presets.Preset(args.preset)
    except ValueError as error:
        sys.exit("[error] %s" % error)
    args.notes, args.languages, args.languages_text = preset.cover["notes"], preset.rules["languages"], preset.languages_text()
    # 从标准输入读入的比赛没有文件名可列。
    args.listing = preset.rules["contest"] == "acm" or (preset.rules["contest"] == "ioi" and preset.rules["io"] == "standard")
    args.subtitle = preset.cover["subtitle"] if args.subtitle is None else args.subtitle
    args.level = preset.cover["level"] if args.level is None else args.level
    for field in ("contest", "subtitle", "level", "time"):
        setattr(args, field, esc_specials(getattr(args, field)))
    args.time = args.time.replace(LATEX_ESCAPES["~"], "$\\sim$")

    doc = [preamble(args.contest, args.subtitle, args.level), cover_latex(args, problems), "\\clearpage"]
    for p in problems:
        doc.append(problem_latex(p))
        doc.append("\\clearpage")
    doc.append("\\end{document}")

    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if args.workdir:
        os.makedirs(args.workdir, exist_ok=True)
        compile_pdf("\n\n".join(doc), os.path.abspath(args.workdir), out_path)
    else:
        with tempfile.TemporaryDirectory(prefix="aho-pdf-", ignore_cleanup_errors=True) as tmp:
            compile_pdf("\n\n".join(doc), tmp, out_path)
    print("[ok] PDF: %s" % out_path)


def compile_pdf(tex, workdir, out_path):
    with open(os.path.join(workdir, "exam.tex"), "w", encoding="utf-8") as f:
        f.write(tex)
    # 两次编译以得到正确的“共 Y 页”
    for _ in range(2):
        r = subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", "exam.tex"],
                           cwd=workdir, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        log = r.stdout.decode("utf-8", "replace")
        if r.returncode != 0:
            # 以 ! 开头的行是错误原因，其后几行给出位置
            sys.exit("[error] XeLaTeX 编译失败\n%s" % log[max(0, log.find("\n! ")):][:2000].strip())
    with open(os.path.join(workdir, "exam.log"), encoding="utf-8", errors="replace") as f:
        lost = sorted(set(re.findall(r"Missing character: There is no (\S+)", f.read())))
    if lost:
        print("[warn] 字体中没有这些字符，PDF 中不显示：%s" % " ".join(lost[:20]))
    shutil.copyfile(os.path.join(workdir, "exam.pdf"), out_path)


if __name__ == "__main__":
    main()
