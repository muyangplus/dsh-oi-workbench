#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
package_samples.py —— 为每道题打包“完整测试样例”zip（平铺格式）。

规则：
  - zip 内平铺 1.in/1.out、2.in/2.out、3.in/3.out、4.in/4.out ...；
  - 样例 1、2 取题目目录 sample/1.*、sample/2.*；
  - 样例 3 及之后为大样例。sample/3.* 存在时直接使用；否则取 data/6，没有或题目按题通过时不加；也可以用 --big-points 指定多个；
  - 题面“样例 N”引用使用通用 PDF 风格：
      见选手目录下的 <题目>/3.in 与 <题目>/3.out。
      该样例满足测试点 <区间> 的约束条件。（给出 --big-ranges 时才写）
  - 题面已经有样例 3 时保留原文，用 --big-points 明确指定大样例时才改写；
  - 若 sample/2 缺失（如交互题），会跳过该文件并给出警告，不中断打包。
"""
import argparse
import json
import os
import re
import sys
import zipfile

import spec_support
import statement_parts


def load_spec(problem_dir):
    with open(os.path.join(problem_dir, "spec.json"), encoding="utf-8") as f:
        return json.load(f)


def load_stem(problem_dir):
    spec = load_spec(problem_dir)
    mode, io_in, _ = spec_support.resolve_io(spec)
    if mode == "file":
        return os.path.splitext(io_in)[0]
    return os.path.basename(os.path.normpath(problem_dir))


def split_sections(text):
    lines = text.splitlines(keepends=True)
    sections = []
    cur = None
    for ln in lines:
        if ln.startswith("## ") and not ln.startswith("### "):
            if cur is not None:
                sections.append(cur)
            cur = [ln, []]
        else:
            if cur is None:
                cur = ["", []]
            cur[1].append(ln)
    if cur is not None:
        sections.append(cur)
    return sections


def join_sections(sections):
    out = []
    for head, body in sections:
        if head:
            out.append(head)
        out.extend(body)
    return "".join(out)


def reorder_explain(sections):
    idx_explain = next((i for i, (h, _) in enumerate(sections)
                        if re.fullmatch(r"## 样例解释\s*1?\s*", h)), None)
    idx_out1 = next((i for i, (h, _) in enumerate(sections)
                     if h.startswith("## 样例输出 1")), None)
    if idx_explain is None or idx_out1 is None or idx_explain == idx_out1 + 1:
        return sections
    sec = sections.pop(idx_explain)
    if idx_explain < idx_out1:
        idx_out1 -= 1
    sections.insert(idx_out1 + 1, sec)
    return sections


def remove_old_sample3(sections):
    keep = []
    for sec in sections:
        h = sec[0]
        if h.startswith("## 样例") and "解释" not in h:
            num_str = h[len("## 样例"):].strip().split()[0] if h[len("## 样例"):].strip() else ""
            if num_str.isdigit() and int(num_str) >= 3:
                continue
        keep.append(sec)
    return keep


def replace_sample3(sections, ref_lines_list):
    sections = remove_old_sample3(sections)
    insert_at = len(sections)
    for i, (h, _) in enumerate(sections):
        if h.startswith("## 数据范围"):
            insert_at = i
            break
    new_secs = []
    for ref_lines in ref_lines_list:
        new_secs.append([ref_lines[0], ref_lines[1:]])
    sections[insert_at:insert_at] = new_secs
    return sections


def has_sample3(sections):
    return any(re.match(r"## 样例\D*([3-9]|[1-9]\d)", head) for head, _ in sections)


def refers_to_big_sample(path):
    if not os.path.exists(path):
        return False
    with open(path, encoding="utf-8") as f:
        return re.search(r"见选手目录下的 \S+/3\.in", f.read()) is not None


def update_md(path, ref_lines_list, replace):
    if not os.path.exists(path):
        return False
    text = open(path, encoding="utf-8").read()
    secs = split_sections(text)
    secs = reorder_explain(secs)
    if ref_lines_list and (replace or not has_sample3(secs)):
        secs = replace_sample3(secs, ref_lines_list)
    new_text = join_sections(secs)
    if new_text != text:
        open(path, "w", encoding="utf-8").write(new_text)
        return True
    return False


def sample_files(problem_dir, big_points):
    """返回 (zip 内文件名, 源文件)；big_points 从样例 3 开始编号。"""
    files = []
    number = 1
    while number <= 2 or (not big_points and os.path.exists(os.path.join(problem_dir, "sample", "%d.in" % number))):
        for ext in ("in", "out"):
            name = "%d.%s" % (number, ext)
            source = os.path.join(problem_dir, "sample", name)
            if os.path.exists(source):
                files.append((name, source))
            else:
                print("  [warn] 缺少样例文件: %s" % source)
        number += 1
    for number, point in enumerate(big_points, start=3):
        for ext in ("in", "out"):
            source = os.path.join(problem_dir, "data", "%d.%s" % (point, ext))
            if not os.path.exists(source):
                sys.exit("[error] 大样例缺少数据文件: %s" % source)
            files.append(("%d.%s" % (number, ext), source))
    return files


def default_big_points(problem_dir):
    if os.path.exists(os.path.join(problem_dir, "sample", "3.in")):
        return []
    spec = load_spec(problem_dir)
    if statement_parts.hides(spec, "bigSamples"):
        print("  [note] %s 的题面不显示大样例，样例包中也不加。可用 --big-points 指定" % os.path.basename(problem_dir))
        return []
    if spec_support.resolve_mode(spec) == "acm":
        print("  [note] %s 按题通过，不公开测试点，不加大样例。可用 --big-points 指定" % os.path.basename(problem_dir))
        return []
    if all(os.path.exists(os.path.join(problem_dir, "data", "6." + ext)) for ext in ("in", "out")):
        return [6]
    print("  [note] %s 没有 data/6，不加大样例。可用 --big-points 指定" % os.path.basename(problem_dir))
    return []


def write_zip(path, files):
    with spec_support.replacing(path) as partial, \
            zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED, compresslevel=spec_support.ZIP_LEVEL) as z:
        for name, source in files:
            z.write(source, name)
    print("  [ok] %s" % path)


def reference_sections(stem, big_points, big_ranges):
    sections = []
    for i in range(len(big_points)):
        number = i + 3
        lines = ["## 样例 %d\n" % number, "\n",
                 "见选手目录下的 %s/%d.in 与 %s/%d.out。\n" % (stem, number, stem, number)]
        if big_ranges:
            lines.append("该样例满足测试点 %s 的约束条件。\n" % big_ranges[i])
        sections.append(lines + ["\n"])
    return sections


def main():
    ap = argparse.ArgumentParser(description="打包完整测试样例 zip（平铺 1/2/3/...）")
    ap.add_argument("--problems", nargs="+", required=True,
                    help="一个或多个题目目录（含 spec.json、sample/、data/）")
    ap.add_argument("--big-points", nargs="+", type=int, default=None,
                    help="大样例对应的隐藏数据点编号列表，例如 --big-points 6 12 18")
    ap.add_argument("--big-ranges", nargs="+", default=None,
                    help="每个大样例满足的测试点区间，例如 --big-ranges \"6, 7, 8\" \"12, 13, 14\"")
    ap.add_argument("--big-point", type=int, default=None, help="兼容旧参数：单大样例数据点编号")
    ap.add_argument("--big-range", default=None, help="兼容旧参数：单大样例测试点区间")
    ap.add_argument("--story-dir", default=None, help="故事强化版题面目录（可选）")
    ap.add_argument("--combined", default=None, help="汇总 zip 路径（可选）")
    args = ap.parse_args()

    chosen = args.big_points or ([args.big_point] if args.big_point is not None else None)
    ranges = args.big_ranges or ([args.big_range] if args.big_range else None)
    if ranges and len(ranges) != len(chosen or [6]):
        raise SystemExit("--big-points 与 --big-ranges 数量必须一致")

    combined = []
    print("== 打包每题完整样例 zip（平铺 1/2/3/...） ==")
    for problem_dir in args.problems:
        stem = load_stem(problem_dir)
        big_points = chosen or default_big_points(problem_dir)
        files = sample_files(problem_dir, big_points)
        folder = os.path.join(problem_dir, "additional_file")
        os.makedirs(folder, exist_ok=True)
        write_zip(os.path.join(folder, "%s_samples.zip" % stem), files)
        combined += [("%s/%s" % (stem, name), source) for name, source in files]

        references = reference_sections(stem, big_points, ranges)
        paths = [os.path.join(problem_dir, "problem.md")]
        if args.story_dir:
            paths.append(os.path.join(args.story_dir, stem + ".md"))
        for path in paths:
            shown = not statement_parts.hides(load_spec(problem_dir), "bigSamples")
            if shown and not any(name.startswith("3.") for name, _ in files) and refers_to_big_sample(path):
                print("  [warn] %s 仍写着大样例 3.in，样例包中没有它，请删去这一节或用 --big-points 指定" % path)
            if update_md(path, references, replace=bool(chosen)):
                print("  [md] 已更新样例说明: %s" % path)

    if args.combined:
        print("== 打包汇总完整样例 zip ==")
        write_zip(args.combined, combined)
    print("done")


if __name__ == "__main__":
    main()
