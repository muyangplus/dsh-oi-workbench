#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ci_quality.py —— CI 代码质量检查（仅 Python 标准库，无需 g++）。

覆盖（决定 CI 是否放行）：
  1. 版本一致性：package.json version == version-records/VERSION.md 当前版本
     == .claude-plugin/plugin.json == gemini-extension.json，
     且 version-records/changelog/v<version>.md 存在；
  2. spec_support：io（新字段 / 旧 fileIO / 缺省）、judge（special→spj、interactive、
     checker）、mode（显式 / type=acm / subtasks / 缺省）解析断言；
  3. build_package 的 config.yaml 映射（纯函数）：file IO 输出 filename；
     spj 输出 checker/testlib；subtasks 输出 subtasks；
  4. generator 打包器 --check 一个内置参考题（build_package / build_hoj_package）；
  5. 示例题与参考题的题面符合题面规范；
  6. 文档：相对链接与标题锚点有效，docs/ 中的文档已登记，使用者文档不链接仅供开发的文档，格式与用词符合文档规范；
  7. 参考文档：docs/reference.md 没有遗漏命令、MCP 工具、环境变量与脚本；
  8. 名称：旧名称只出现在认出旧数据的文件、更新日志与标明的测试行中。

英文文档落后于中文时只显示提醒，见 tools/docs_en.py。

退出码 0 = 全绿。
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import unquote

HERE = Path(__file__).resolve()
REPO = HERE.parent.parent               # tools/ -> 仓库根
SKILL = REPO / "skills" / "algohone"
GEN = SKILL / "generator"
sys.path.insert(0, str(GEN))

failures = []


def check(name, fn):
    try:
        fn()
        print("[ok] %s" % name)
    except AssertionError as e:
        failures.append(name)
        print("[FAIL] %s: %s" % (name, e))
    except Exception as e:  # noqa: BLE001 —— CI 报告用
        failures.append(name)
        print("[FAIL] %s: %s: %s" % (name, type(e).__name__, e))


def version_consistency():
    pkg = json.loads((REPO / "package.json").read_text(encoding="utf-8"))
    ver = str(pkg["version"])
    vm = (REPO / "version-records" / "VERSION.md").read_text(encoding="utf-8")
    assert ("| 当前版本 | %s |" % ver) in vm, "VERSION.md 未记录当前版本 %s" % ver
    for name in (".claude-plugin/plugin.json", "gemini-extension.json"):
        manifest = json.loads((REPO / name).read_text(encoding="utf-8"))
        assert manifest["version"] == ver, "%s 版本 %s != %s" % (name, manifest["version"], ver)
    cl = REPO / "version-records" / "changelog" / ("v%s.md" % ver)
    assert cl.is_file(), "缺少 changelog/v%s.md" % ver


def spec_io_check():
    from spec_support import resolve_io
    assert resolve_io({"io": {"type": "file", "input": "a.in", "output": "a.out"}}) == ("file", "a.in", "a.out")
    assert resolve_io({"fileIO": {"input": "b.in", "output": "b.out"}}) == ("file", "b.in", "b.out")
    assert resolve_io({"io": {"type": "standard"}})[0] == "standard"
    assert resolve_io({})[0] == "standard"


def spec_judge_check():
    from spec_support import resolve_judge
    j = resolve_judge({"judge": {"type": "special", "checker": "spj.cpp"}})
    assert j["spj"] is True and j["checker"] == "spj.cpp" and j["type"] == "default"
    assert resolve_judge({"judge": {"spj": True}})["spj"] is True
    assert resolve_judge({"judge": {"type": "interactive", "interactor": "i.cpp"}})["interactor"] == "i.cpp"
    assert resolve_judge({})["spj"] is False


def spec_mode_check():
    from spec_support import resolve_mode
    assert resolve_mode({"judge": {"mode": "acm"}}) == "acm"
    assert resolve_mode({"judge": {"mode": "subtask"}}) == "subtask"
    assert resolve_mode({"type": "acm"}) == "acm"
    assert resolve_mode({"subtasks": [{"score": 100, "cases": []}]}) == "subtask"
    assert resolve_mode({}) == "traditional"


def config_mapping_check():
    import build_package
    cfg = build_package.build_config_yaml(
        {"title": "t", "io": {"type": "file", "input": "a.in", "output": "a.out"}}, ["1.in", "2.in"], None)
    assert "filename: a" in cfg.splitlines(), cfg
    cfg2 = build_package.build_config_yaml(
        {"title": "t", "judge": {"spj": True, "checker": "spj.cpp"}}, ["1.in", "2.in"], None)
    assert "checker_type: testlib" in cfg2 and "checker: spj.cpp" in cfg2, cfg2
    cfg3 = build_package.build_config_yaml(
        {"title": "t", "subtasks": [{"score": 40, "cases": [{"input": "1.in", "output": "1.out"}]}]},
        ["1.in", "2.in"], None)
    assert "subtasks:" in cfg3, cfg3


def generator_check():
    ref = SKILL / "reference" / "entry" / "max-number"
    for script in ("build_package.py", "build_hoj_package.py"):
        r = subprocess.run([sys.executable, str(GEN / script), str(ref), "--check"],
                           capture_output=True, text=True)
        assert r.returncode == 0, "%s: %s%s" % (script, r.stdout, r.stderr)


def reference_consistency_check():
    """参考题一致性：测试点表格点数 == data 对数 == spec cases 数（以题面为准）。"""
    import regenerate_reference
    regenerate_reference.ensure_all()   # 无提交 data：先按生成器+std 现场重造
    import re as _re
    for level in ("entry", "intermediate"):
        ldir = SKILL / "reference" / level
        if not ldir.is_dir():
            continue
        for p in sorted(ldir.iterdir()):
            if not (p / "spec.json").is_file():
                continue
            spec = json.loads((p / "spec.json").read_text(encoding="utf-8"))
            subtasks = spec.get("subtasks") or []
            cases = spec.get("cases") or []
            if subtasks:
                n_cases = sum(len(st.get("cases") or []) for st in subtasks)
            else:
                n_cases = len(cases)
            data_count = len(list((p / "data").glob("*.in"))) if (p / "data").is_dir() else 0
            md = (p / "problem.md").read_text(encoding="utf-8")
            m_table = _re.search(r"^\| 测试点[^\n]*\n(?:\|[^\n]+\n)+", md, _re.M)
            total = 0
            if m_table:
                for row in m_table.group(0).splitlines()[1:]:
                    cells = [c.strip() for c in row.strip().strip("|").split("|")]
                    if not cells:
                        continue
                    first = cells[0].replace("$", "").replace("\\sim", "-")
                    for part in first.split(","):
                        part = part.strip()
                        mm = _re.match(r"^(\d+)\s*[-–]\s*(\d+)$", part)
                        if mm:
                            total += int(mm.group(2)) - int(mm.group(1)) + 1
                        elif _re.match(r"^\d+$", part):
                            total += 1
            name = "%s/%s" % (level, p.name)
            assert n_cases == data_count, "%s: spec cases(%d) != data 点数(%d)" % (name, n_cases, data_count)
            assert total == data_count, "%s: 题面表格点数(%d) != data 点数(%d)" % (name, total, data_count)


def heading_anchors(text):
    """按 GitHub 的规则生成标题锚点。"""
    anchors, seen = set(), {}
    for title in re.findall(r"^#{1,6}\s+(.+?)\s*#*$", text, re.M):
        title = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", title)
        slug = re.sub(r"[^\w\- ]", "", title.lower()).replace(" ", "-")
        count = seen.get(slug, 0)
        seen[slug] = count + 1
        anchors.add("%s-%d" % (slug, count) if count else slug)
    return anchors


def docs_check():
    """文档链接、登记与格式。"""
    def body(path):  # 代码块里的 # 与链接不是文档结构
        return re.sub(r"^( *)```.*?^\1```", "", path.read_text(encoding="utf-8"), flags=re.M | re.S)

    dev_docs = REPO / "docs" / "dev"
    pages = [p for p in (REPO / "README.md", REPO / "DEVELOPMENT.md", REPO / "NOTICE.md") if p.is_file()]
    for folder in ("docs", "version-records", "skills"):
        pages += sorted((REPO / folder).rglob("*.md"))
    problems = []
    for page in pages:
        name = page.relative_to(REPO).as_posix()
        text = re.sub(r"`[^`\n]*`", "", body(page))
        for link in re.findall(r"\]\(([^)\s]+)\)", text) + re.findall(r'\bsrc(?:set)?="([^"\s]+)"', text):
            if re.match(r"[a-z][a-z0-9+.-]*:", link):
                continue
            path, _, anchor = unquote(link).partition("#")
            target = (page.parent / path).resolve() if path else page
            if not target.exists():
                problems.append("%s: 链接不存在 %s" % (name, link))
            elif anchor and target.suffix == ".md" and anchor not in heading_anchors(body(target)):
                problems.append("%s: 锚点不存在 %s" % (name, link))
            internal = page.name == "DEVELOPMENT.md" or dev_docs in page.parents or page.name == "contributing.md"
            if SKILL in page.parents and target != SKILL and SKILL not in target.parents:
                problems.append("%s: 技能单独安装时链接会失效 %s" % (name, link))
            if not internal and (target == REPO / "DEVELOPMENT.md" or target == dev_docs or dev_docs in target.parents):
                problems.append("%s: 使用者文档链接了开发文档 %s" % (name, link))
    for folder in (REPO / "docs", REPO / "docs" / "en", dev_docs):
        if folder.is_dir():
            index = (folder / "README.md").read_text(encoding="utf-8")
            problems += ["%s 未在目录 README.md 中登记" % p.relative_to(REPO).as_posix()
                         for p in sorted(folder.glob("*.md")) if p.name != "README.md" and "(%s)" % p.name not in index]
    for page in pages:
        if page.name in ("README.md", "DEVELOPMENT.md", "VERSION.md", "ROADMAP.md") or REPO / "docs" in page.parents:
            problems += ["%s: %s" % (page.relative_to(REPO).as_posix(), text) for text in format_problems(page, body(page))]
    assert not problems, "\n  ".join([""] + problems)


# 使用说明中容易混用的词，与 docs/dev/docs-style.md 的「用词」一致。
WORDING = {"帐号": "账号", "登陆": "登录", "题包": "题目包", "缺省": "默认", "如何": "怎样"}


def format_problems(page, text):
    """一份文档不符合文档规范的地方；text 是去掉代码块后的正文。"""
    found = []
    raw = page.read_text(encoding="utf-8")
    opening = True
    for line in raw.splitlines():
        if line.lstrip().startswith("```"):
            if opening and line.strip() == "```":
                found.append("有代码块没有标注语言")
            opening = not opening
    if not raw.endswith("\n") or raw.endswith("\n\n"):
        found.append("文件末尾应当有且只有一个换行")
    levels = [len(marks) for marks in re.findall(r"^(#{1,6}) ", text, re.M)]
    if levels[:1] != [1] or levels.count(1) != 1:
        found.append("应当以唯一的一级标题开头")
    if any(after > before + 1 for before, after in zip(levels, levels[1:])):
        found.append("标题跳级")
    lead = [line for line in text.splitlines()[1:] if line.strip()]
    if not lead or lead[0].startswith(("#", "|", "- ")):
        found.append("一级标题下缺少说明")
    # 规范本身要列出不使用的词；技能中的说明沿用脚本输出的用词。
    if page.name != "docs-style.md" and SKILL not in page.parents:
        prose = re.sub(r"`[^`\n]*`", "", text)
        found += ["用词：「%s」应写作「%s」" % pair for pair in WORDING.items() if pair[0] in prose]
    return found


# 能直接运行，但只供其他脚本调用或自测，不写进参考文档。
INTERNAL_SCRIPTS = {"run_limited.py", "python_host.py", "password_vault.py", "hoj_api.py"}


def reference_coverage_check():
    """命令、MCP 工具、环境变量与可以直接运行的脚本都要写进 docs/reference.md。"""
    reference = (REPO / "docs" / "reference.md").read_text(encoding="utf-8")
    cli = (REPO / "lib" / "cli.js").read_text(encoding="utf-8")
    expected = {"algohone " + name for name in re.findall(r"^  algohone (\w+)", cli, re.M)}
    expected |= set(re.findall(r"^  (AHO_\w+) ", cli, re.M))
    expected |= set(re.findall(r"'(algohone_\w+)'", (REPO / "lib" / "mcp.js").read_text(encoding="utf-8")))
    assert len(expected) > 20, "没有从 lib/ 中读出命令与工具，请检查这里的写法"
    for folder in ("generator", "tools", "hydro-bridge", "hoj-bridge", "syncoj-bridge", "oj-bridge"):
        for script in (SKILL / folder).glob("*.py"):
            code = script.read_text(encoding="utf-8")
            expected |= set(re.findall(r"environ\.get\(\s*[\"']((?:HYDRO|HOJ|SYNCOJ|DOMJUDGE|QDUOJ|UOJ)_\w+)", code))
            if script.name not in INTERNAL_SCRIPTS and re.search(r"^if __name__ ==", code, re.M):
                expected.add(script.name)
    missing = sorted(name for name in expected if not re.search(r"(?<![\w-])%s(?!\w)" % re.escape(name), reference))
    assert not missing, "docs/reference.md 没有写到: " + "、".join(missing)


# 认出旧版本留下的内容，旧名称集中写在这里。
LEGACY_FILES = {"src/api/legacy.ts", "skills/algohone/generator/legacy.py"}


def legacy_name_check():
    """旧名称 oiwb 不再用于变量、环境变量、目录等；测试中用来构造旧数据的行要写明“旧名称”。"""
    listed = subprocess.run(["git", "-C", str(REPO), "ls-files", "-z"], capture_output=True, check=True).stdout.decode("utf-8")
    found = []
    for name in filter(None, listed.split("\0")):
        path = REPO / name
        if name in LEGACY_FILES or name.startswith(("lib/", "version-records/changelog/")) or not path.is_file():
            continue
        for number, line in enumerate(path.read_bytes().decode("utf-8", "ignore").splitlines(), 1):
            if "旧名称" not in line and re.search("oiwb", line, re.I):  # 旧名称
                found.append("%s:%d" % (name, number))
    assert not found, "仍在使用旧名称: " + "、".join(found[:20])


def example_style_check():
    """示例题与参考题是题面的范本，必须通过出题时要求的题面检查。"""
    for problem in [SKILL / "examples" / "demo", *sorted((SKILL / "reference").glob("*/*/"))]:
        if (problem / "problem.md").is_file():
            r = subprocess.run([sys.executable, str(GEN / "check_statement_style.py"), str(problem)],
                               capture_output=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
            assert r.returncode == 0, r.stdout + r.stderr


def english_docs_notice():
    """英文文档可以晚于中文更新，只提醒，不影响是否通过。"""
    import docs_en
    problems = docs_en.report()
    for problem in problems:
        print("[warn] docs/en/%s" % problem)
    if problems:
        print("[warn] 更新英文后运行 python tools/docs_en.py --update <文档>")


def main():
    try:  # 参考题 data 不入库：任何检查前先确保现场重造（新鲜克隆/CI 无 data）
        import regenerate_reference
        regenerate_reference.ensure_all()
    except Exception as e:
        print("[warn] regenerate_reference: %s" % e)
    for name, fn in [
        ("version-consistency", version_consistency),
        ("spec-io", spec_io_check),
        ("spec-judge", spec_judge_check),
        ("spec-mode", spec_mode_check),
        ("config-mapping", config_mapping_check),
        ("generator-check", generator_check),
        ("reference-consistency", reference_consistency_check),
        ("example-style", example_style_check),
        ("docs", docs_check),
        ("reference-coverage", reference_coverage_check),
        ("legacy-names", legacy_name_check),
    ]:
        check(name, fn)
    english_docs_notice()
    if failures:
        print("[result] %d 项失败: %s" % (len(failures), ", ".join(failures)))
        sys.exit(1)
    print("[result] 全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
