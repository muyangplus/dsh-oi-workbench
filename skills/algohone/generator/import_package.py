#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
import_package.py —— 把 Hydro、HOJ 与 Polygon 的题目包转成工作台的题目目录（纯标准库）。

用法:
    python import_package.py <题目包.zip> [--out <目录>] [--format hydro|hoj|polygon]
                             [--name <目录名>] [--language <语言>] [--json <文件>]

一个包里有多道题时逐题转换，每道题一个目录。目录已存在时不覆盖，该题按失败处理。
只读取文件，不编译也不运行包里的任何程序。

生成的题目目录：
    problem.md、spec.json、data/、sample/、std/、additional_file/、solution/ 等，与手工出题相同
    import/report.txt   来源、测试点与原文件的对应关系、需要处理的事项
    import/files/       包里有、但没有对应位置的文件

输出：
    [ok]     转换完成的题目
    [note]   需要核对或手动处理的事项
    [error]  没有转换的题目与原因；工作台不能正确评测的题目不会导入
退出码：全部成功为 0，有题目失败为 1。
"""

import argparse
import json
import os
import shutil
import sys
import tempfile

import import_formats
from import_draft import Archive, Folder, ImportFailure, Writer, check_draft, natural, safe_name, settle_scores

FORMATS = {"hydro": "Hydro", "hoj": "HOJ", "polygon": "Polygon"}


def detect(archive):
    """返回 (格式, [题目所在的目录前缀])。"""
    def roots(marker):
        found = [name[:-len(marker)] for name in archive.files if name == marker or name.endswith("/" + marker)]
        return sorted((root for root in found if not any(root != other and root.startswith(other) for other in found)), key=natural)
    polygon = roots("problem.xml")
    if polygon:
        return "polygon", polygon
    hoj = [name[:-5] for name in archive.files
           if name.endswith(".json") and any(other.startswith(name[:-5] + "/") for other in archive.files)]
    hydro = roots("problem.yaml")
    if hydro:
        return "hydro", hydro
    if hoj:
        return "hoj", sorted(hoj, key=natural)
    return None, []


def read_draft(kind, archive, root, language):
    if kind == "hoj":
        return import_formats.read_hoj(archive, root)
    reader = import_formats.read_hydro if kind == "hydro" else import_formats.read_polygon
    return reader(Folder(archive, root), language)


def convert(kind, archive, root, out_dir, name=None, language=None):
    """转换一道题，返回 (目录, 标题, 提示)。先写到临时目录，完成后再改名，失败时不留下半成品。"""
    draft = read_draft(kind, archive, root, language)
    draft.source = FORMATS[kind]
    check_draft(draft)
    settle_scores(draft)
    fallback = root.rstrip("/").split("/")[-1]
    folder = safe_name(name or draft.pid or fallback or draft.title, "problem")
    if folder.startswith("."):
        folder = "_" + folder
    target = os.path.join(out_dir, folder)
    if os.path.lexists(target):
        raise ImportFailure("目录已存在，没有覆盖: %s" % target)
    os.makedirs(out_dir, exist_ok=True)
    staging = tempfile.mkdtemp(prefix=".import-", dir=out_dir)
    try:
        work = os.path.join(staging, "problem")
        os.mkdir(work)
        Writer(draft, work).write()
        os.rename(work, target)
    finally:
        shutil.rmtree(staging, ignore_errors=True)
    return target, draft.title, draft.notes


def import_archive(path, out_dir, kind=None, name=None, language=None):
    """转换整个包，返回每道题的结果。整个包都无法识别时抛出 ImportFailure。"""
    archive = Archive(path)
    with archive.zip:
        found, roots = detect(archive)
        if found is None:
            raise ImportFailure("无法识别题目包：没有找到 Hydro 的 problem.yaml、HOJ 的 problem_*.json 或 Polygon 的 problem.xml")
        if kind and kind != found:
            raise ImportFailure("这是 %s 的题目包，不是 %s" % (FORMATS[found], FORMATS[kind]))
        if name and len(roots) > 1:
            raise ImportFailure("包里有 %d 道题，不能只指定一个目录名" % len(roots))
        results = []
        for root in roots:
            source = root.rstrip("/")
            try:
                target, title, notes = convert(found, archive, root, out_dir, name, language)
                results.append({"ok": True, "source": source, "dir": target, "title": title, "notes": notes})
            except ImportFailure as error:
                results.append({"ok": False, "source": source, "error": str(error)})
            except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError, RecursionError) as error:
                results.append({"ok": False, "source": source, "error": "题目包内容不正确: %s: %s" % (type(error).__name__, error)})
        return found, results


def main():
    ap = argparse.ArgumentParser(description="把 Hydro、HOJ 与 Polygon 的题目包转成题目目录")
    ap.add_argument("package", help="题目包 zip，可以含多道题")
    ap.add_argument("--out", default=".", help="在这个目录下为每道题新建目录，默认当前目录")
    ap.add_argument("--format", choices=sorted(FORMATS), help="题目包的格式，默认自动识别")
    ap.add_argument("--name", help="题目目录名，默认取题目编号；只能用于含一道题的包")
    ap.add_argument("--language", help="有多种语言的题面时选用哪一种，例如 zh、chinese、english，默认优先中文")
    ap.add_argument("--json", help="把结果另存为 JSON 文件")
    args = ap.parse_args()
    if args.name and safe_name(args.name) != args.name:
        sys.exit("[error] 目录名不能包含特殊字符: %s" % args.name)
    try:
        kind, results = import_archive(args.package, os.path.abspath(args.out), args.format, args.name, args.language)
    except ImportFailure as error:
        sys.exit("[error] %s" % error)
    for result in results:
        if result["ok"]:
            print("[ok] %s（%s）-> %s" % (result["title"], FORMATS[kind], result["dir"]))
            for note in result["notes"]:
                print("     [note] %s" % note)
        else:
            print("[error] %s" % ": ".join(filter(None, (result["source"], result["error"]))), file=sys.stderr)
    done = sum(result["ok"] for result in results)
    print("[result] 导入 %d 道题%s" % (done, "，%d 道失败" % (len(results) - done) if done < len(results) else ""))
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump({"format": kind, "problems": results}, f, ensure_ascii=False)
    sys.exit(0 if done == len(results) else 1)


if __name__ == "__main__":
    main()
