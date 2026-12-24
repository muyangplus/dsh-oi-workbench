#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
docs_en.py —— 找出 docs/en/ 中落后于中文文档的章节（仅 Python 标准库）。

中文是主版本。docs/en/.source.json 记录每份英文文档译自哪一版中文，按二级标题分节保存摘要。
中文改动后，对应的章节会列为「落后」，直到更新英文并重新登记。

用法：
    python tools/docs_en.py                     列出落后的章节，以及两种语言中对不上的标题与代码
    python tools/docs_en.py --update            英文更新后，登记全部文档
    python tools/docs_en.py --update checking   只登记一份或几份

退出码：有问题返回 1，否则返回 0。ci_quality.py 只把这里的结果显示为提醒，不影响是否通过。
"""

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
EN = REPO / "docs" / "en"
RECORD = EN / ".source.json"
CJK = re.compile(r"[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]")
FENCED = re.compile(r"^( *)```.*?^\1```", re.M | re.S)


def source_of(name):
    """英文文档对应的中文文档；英文首页译自仓库首页。"""
    return REPO / "README.md" if name == "README.md" else REPO / "docs" / name


def source_text(name):
    text = source_of(name).read_text(encoding="utf-8")
    if name == "README.md":  # 两个仓库的首页只有开头不同，从正文第一行算起
        text = text[max(0, text.find("\n算砚 AlgoHone") + 1):]
    return text


def sections(text):
    """按二级标题分节，返回 {标题: 摘要}；代码块里的 # 不是标题。"""
    found, title, fenced = {"开头": []}, "开头", False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
        elif not fenced and line.startswith("## "):
            title = line[3:].strip()
            found[title] = []
        found[title].append(line.rstrip())
    return {name: hashlib.sha256("\n".join(lines).strip().encode("utf-8")).hexdigest()[:12]
            for name, lines in found.items()}


def outline(text):
    return [len(marks) for marks in re.findall(r"^(#{1,6}) ", FENCED.sub("", text), re.M)]


def code_spans(text):
    """行内代码；含中文或 <占位> 的写法两种语言不同，不比较。"""
    spans = re.findall(r"`([^`\n]+)`", FENCED.sub("", text))
    return Counter(span for span in spans if not CJK.search(span) and "<" not in span)


def differences(name):
    """两种语言内容应当相同的部分：标题的层级，以及行内代码。"""
    chinese, english = source_text(name), (EN / name).read_text(encoding="utf-8")
    problems = []
    if outline(chinese) != outline(english):
        problems.append("%s: 标题的数量或层级与中文不同" % name)
    ours, theirs = code_spans(chinese), code_spans(english)
    for label, extra in (("缺少", set(ours) - set(theirs)), ("多出", set(theirs) - set(ours))):
        if extra:
            problems.append("%s: 英文%s代码 %s" % (name, label, "、".join("`%s`" % span for span in sorted(extra))))
    return problems


def report():
    """返回全部问题；没有英文文档时为空。"""
    if not RECORD.is_file():
        return []
    record = json.loads(RECORD.read_text(encoding="utf-8"))
    problems = []
    for path in sorted((REPO / "docs").glob("*.md")):
        if path.name != "README.md" and not (EN / path.name).is_file():
            problems.append("%s: 没有英文版" % path.name)
    for page in sorted(EN.glob("*.md")):
        name = page.name
        if not source_of(name).is_file():
            problems.append("%s: 对应的中文文档已经不存在" % name)
            continue
        now, then = sections(source_text(name)), record.get(name, {})
        stale = [title for title in now if now[title] != then.get(title)]
        stale += ["%s（已删除或改名）" % title for title in then if title not in now]
        if stale:
            problems.append("%s: 落后的章节 %s" % (name, "、".join(stale)))
        elif name != "README.md":  # 英文首页兼作目录，结构不同
            problems += differences(name)
    return problems


def update(names):
    record = json.loads(RECORD.read_text(encoding="utf-8")) if RECORD.is_file() else {}
    pages = sorted(page.name for page in EN.glob("*.md") if source_of(page.name).is_file())
    chosen = [name if name.endswith(".md") else name + ".md" for name in names] or pages
    unknown = [name for name in chosen if name not in pages]
    if unknown:
        sys.exit("[error] docs/en/ 中没有或没有对应的中文：%s" % "、".join(unknown))
    record.update({name: sections(source_text(name)) for name in chosen})
    record = {name: record[name] for name in sorted(record) if name in pages}
    RECORD.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("[ok] 已登记 %s" % "、".join(chosen))


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    parser = argparse.ArgumentParser(description="找出落后于中文的英文文档")
    parser.add_argument("--update", nargs="*", metavar="文档", help="英文更新后登记，不写名称时登记全部")
    args = parser.parse_args()
    if args.update is not None:
        update(args.update)
    problems = report()
    for problem in problems:
        print("[warn] " + problem)
    print("[result] %s" % ("%d 处需要处理" % len(problems) if problems else "英文文档与中文一致"))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
