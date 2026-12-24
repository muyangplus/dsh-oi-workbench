#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_import.py —— 题目包导入测试（标准库 + g++）。

题目包按 Hydro、HOJ 与 Polygon 的包结构在测试中生成。导入后的题目会用本地评测与打包脚本再跑一遍。
"""

import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent / "skills" / "algohone"
GEN = SKILL / "generator"
sys.path.insert(0, str(GEN))

import import_package  # noqa: E402
from import_draft import ImportFailure  # noqa: E402
from tex_markdown import convert  # noqa: E402

STD = "#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b << std::endl; }\n"
WRONG = "#include <iostream>\nint main() { int a, b; std::cin >> a >> b; std::cout << (a > 5 ? 0 : a + b) << std::endl; }\n"
CHECKER = """#include "testlib.h"
#include "tool.h"
int main(int argc, char *argv[]) {
    registerTestlibCmd(argc, argv);
    if (ouf.readInt() != ans.readInt()) quitf(WRONG, "differs");
    quitf(_ok, "ok");
}
"""
VALIDATOR = """#include "testlib.h"
int main(int argc, char *argv[]) {
    registerValidation(argc, argv);
    inf.readInt(0, 100, "a"); inf.readSpace(); inf.readInt(0, 100, "b"); inf.readEoln(); inf.readEof();
}
"""


def pack(files):
    """返回 zip 内容；files 是 {路径: 文本或 bytes}。"""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name, data)
    return buffer.getvalue()


def data(count, folder, output="out", start=1):
    files = {}
    for i in range(start, start + count):
        files["%s/%d.in" % (folder, i)] = "%d %d\n" % (i, i)
        files["%s/%d.%s" % (folder, i, output)] = "%d\n" % (2 * i)
    return files


class ImportCase(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def results(self, files, **options):
        path = self.root / "package.zip"
        path.write_bytes(files if isinstance(files, bytes) else pack(files))
        kind, results = import_package.import_archive(str(path), str(self.root / "out"), **options)
        self.assertEqual([p.name for p in (self.root / "out").glob(".*")] if (self.root / "out").exists() else [], [])
        return kind, results

    def one(self, files, **options):
        """导入一道题，返回 (目录, spec, 提示全文)。"""
        _, (result,) = self.results(files, **options)
        self.assertTrue(result["ok"], result.get("error"))
        folder = Path(result["dir"])
        return folder, json.loads((folder / "spec.json").read_text(encoding="utf-8")), "\n".join(result["notes"])

    def error(self, files, **options):
        _, (result,) = self.results(files, **options)
        self.assertFalse(result["ok"], result)
        return result["error"]

    def run_script(self, script, *args, code=0):
        done = subprocess.run([sys.executable, str(GEN / script), *map(str, args)], capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(done.returncode, code, done.stdout + done.stderr)
        return done.stdout


HYDRO_YAML = "pid: P7\nowner: 2\ntitle: 求和\ntag:\n  - 模拟\nnSubmit: 3\n"
HYDRO_MD = "# Description\n\n求和。\n\n# Input Format\n\n两个数\n\n# Output Format\n\n和\n\n# Samples\n\n```input1\n1 1\n```\n\n```output1\n2\n```\n\n# Limitation\n\n无\n"


class Hydro(ImportCase):
    def package(self, config=None, extra=None, count=4, root="12/", meta=HYDRO_YAML, statement=HYDRO_MD):
        files = {root + "problem.yaml": meta, **data(count, root + "testdata")}
        if statement:
            files[root + "problem.md"] = statement
        if config is not None:
            files[root + "testdata/config.yaml"] = config
        return {**files, **{root + name: text for name, text in (extra or {}).items()}}

    def test_exported_problem(self):
        meta = HYDRO_YAML + "statements:\n  - name: en.md\n    lang: en\n    source: problem_en.md\n  - name: zh.md\n    lang: zh\n    source: problem_zh.md\n"
        folder, spec, notes = self.one(self.package("time: 1.5s\nmemory: 128m\nfilename: sum\n", {
            "problem_zh.md": HYDRO_MD, "problem_en.md": "English", "additional_file/a.txt": "x"}, meta=meta, statement=None))
        self.assertEqual(folder.name, "P7")
        self.assertEqual((spec["title"], spec["pid"], spec["tags"], spec["time"], spec["memory"]), ("求和", "P7", ["模拟"], "1500ms", "128m"))
        self.assertEqual(spec["io"], {"type": "file", "input": "sum.in", "output": "sum.out"})
        self.assertEqual([case["score"] for case in spec["cases"]], [25] * 4)
        text = (folder / "problem.md").read_text(encoding="utf-8")
        for part in ("# 求和\n\n## 题目描述\n", "## 输入格式\n", "## 样例输入 1\n\n```\n1 1\n```", "## 样例输出 1", "## Limitation"):
            self.assertIn(part, text)
        self.assertEqual((folder / "sample/1.in").read_text(), "1 1\n")
        self.assertTrue((folder / "additional_file/a.txt").is_file())
        self.assertEqual((folder / "import/files/problem_en.md").read_text(), "English")
        self.assertIn("多种语言", notes)
        self.assertIn("没有列出测试点", notes)
        self.assertIn("std/std.cpp", notes)
        english = self.one(self.package("time: 1s\n", {"problem_zh.md": HYDRO_MD, "problem_en.md": "English"}, meta=meta, statement=None),
                           language="en", name="second")[0]
        self.assertIn("English", (english / "problem.md").read_text(encoding="utf-8"))

    def test_std_in_other_languages(self):
        folder, _, notes = self.one(self.package("time: 1s\n", {"std/Main.java": "class A {}", "std/b.py": "print(1)", "std/c.pas": "x"}))
        self.assertEqual(sorted(path.name for path in (folder / "std").iterdir()), ["b.py", "std.java"])
        self.assertNotIn("可以使用的标程", notes)

    def test_scores_follow_hydro(self):
        # 除不尽时 Hydro 让后面的测试点多得 1 分。
        cases = "".join("  - {input: %d.in, output: %d.out%s}\n" % (i, i, ", score: 41" if i == 1 else "") for i in range(1, 8))
        spec = self.one(self.package("cases:\n" + cases, count=7))[1]
        self.assertEqual([case["score"] for case in spec["cases"]], [41, 9, 10, 10, 10, 10, 10])

    def test_subtasks_dependencies_and_limits(self):
        config = """time: 1s
subtasks:
  - id: 5
    score: 70
    type: min
    if: [2]
    time: 3s
    cases:
      - {input: 2.in, output: 2.out}
      - {input: 3.in, output: 3.out}
      - {input: 1.in, output: 1.out}
  - id: 2
    score: 30
    type: sum
    cases:
      - {input: 1.in, output: 1.out}
      - {input: 4.in, output: 4.out}
"""
        folder, spec, notes = self.one(self.package(config, {"std/std.cpp": STD}))
        self.assertEqual([(s["score"], s["type"], s.get("if"), len(s["cases"])) for s in spec["subtasks"]], [(30, "sum", None, 2), (70, "min", [1], 3)])
        self.assertEqual([c["score"] for c in spec["subtasks"][0]["cases"]], [15, 15])
        self.assertEqual(spec["time"], "3000ms")
        self.assertIn("时限不同", notes)
        # 同一份数据用在两个子任务里，导入后各有一份。
        self.assertEqual((folder / "data/1.in").read_text(), (folder / "data/5.in").read_text())
        self.assertIn("100/100", self.run_script("local_judge.py", folder, "--source", "std/std.cpp").replace(" ", ""))
        for script in ("build_package.py", "build_hoj_package.py"):
            self.run_script(script, folder, "--out", self.root / "again.zip")
        self.assertIn("不在它之前", self.error(self.package(config.replace("[2]", "[5]"))))

    def test_other_totals_are_scaled(self):
        config = "subtasks:\n" + "".join("  - {score: %d, type: min, cases: [{input: %d.in, output: %d.out}, {input: %d.in, output: %d.out}]}\n"
                                         % (score, i, i, i + 1, i + 1) for i, score in ((1, 50), (3, 100)))
        _, spec, notes = self.one(self.package(config))
        self.assertEqual([s["score"] for s in spec["subtasks"]], [33, 67])
        self.assertIn("满分是 150", notes)

    def test_checkers(self):
        config = "checker_type: testlib\nchecker: chk.cc\n"
        source = CHECKER.replace("WRONG", "_wa")
        folder, spec, _ = self.one(self.package(config, {
            "testdata/chk.cc": source, "testdata/tool.h": "", "testdata/testlib.h": "old", "std/std.cpp": STD}))
        self.assertEqual(spec["judge"], {"spj": True, "checker": "chk.cc"})
        self.assertFalse((folder / "data/testlib.h").exists())
        self.assertIn("100/100", self.run_script("local_judge.py", folder, "--source", "std/std.cpp").replace(" ", ""))

        folder, spec, _ = self.one(self.package("checker_type: testlib\nchecker: rcmp6\n", {"std/std.cpp": STD}), name="real")
        self.assertEqual(spec["judge"]["checker"], "rcmp6.cpp")
        self.assertIn("100/100", self.run_script("local_judge.py", folder, "--source", "std/std.cpp").replace(" ", ""))

        # 调用约定不同的 checker 不能直接用，打包要停下来，而不是按全文比较误判。
        folder, spec, notes = self.one(self.package("checker_type: syzoj\nchecker: chk.cc\n", {"testdata/chk.cc": source}), name="other")
        self.assertEqual(spec["judge"], {"spj": True})
        self.assertIn("syzoj", notes)
        self.run_script("build_package.py", folder, "--out", self.root / "x.zip", code=1)
        self.assertEqual(self.one(self.package("checker_type: strict\n"), name="strict")[1]["judge"], {"compare": "strict"})

    def test_automatic_groups(self):
        files = {"testdata/a%d-%d.in" % (g, i): "1 1\n" for g in (1, 2) for i in (1, 2, 10)}
        files.update({name.replace(".in", ".ans"): "2\n" for name in files})
        folder, spec, _ = self.one(self.package(None, files, count=0))
        self.assertEqual([(s["score"], s["type"], len(s["cases"])) for s in spec["subtasks"]], [(50, "min", 3)] * 2)
        self.assertIn("3.in, 3.out <- testdata/a1-10.in, testdata/a1-10.ans", (folder / "import/report.txt").read_text(encoding="utf-8"))

    def test_statement_inside_yaml(self):
        content = json.dumps({"zh": [{"type": "Text", "sectionTitle": "描述", "text": "求和"}, {"type": "Sample", "sampleId": 1, "payload": ["1 1", "2"]}]})
        folder = self.one(self.package("time: 1s\n", meta=HYDRO_YAML + "content: %s\n" % json.dumps(content), statement=None))[0]
        self.assertIn("## 题目描述\n\n求和\n\n## 样例输入 1", (folder / "problem.md").read_text(encoding="utf-8"))
        self.assertEqual((folder / "sample/1.out").read_text(), "2\n")

    def test_overwritten_cases_are_reported(self):
        samples = {name.replace("testdata", "data/sample"): text for name, text in data(2, "testdata").items()}
        self.assertIn("与样例完全相同", self.one(self.package("time: 1s\n", samples))[2])

    def test_refuses_what_cannot_be_judged(self):
        for config, reason in (("type: objective\n", "客观题"), ("type: communication\n", "通信"), ("multi_pass: 2\n", "多轮"),
                               ("cases:\n  - {input: 9.in, output: 9.out}\n", "9.in"), ("time: abc\n", "时限"), ("a: !!x y\n", "config.yaml")):
            with self.subTest(config=config):
                self.assertIn(reason, self.error(self.package(config)))
        self.assertIn("没有找到测试数据", self.error(self.package(count=0)))
        self.assertFalse((self.root / "out" / "P7").exists())

    def test_several_problems_and_existing_folder(self):
        files = {**self.package(root="1/"), **self.package(root="2/", meta=HYDRO_YAML.replace("P7", "P8")),
                 **self.package("type: objective\n", root="3/", meta=HYDRO_YAML.replace("P7", "P9"))}
        kind, results = self.results(files)
        self.assertEqual((kind, [r["ok"] for r in results]), ("hydro", [True, True, False]))
        marker = self.root / "out" / "P7" / "problem.md"
        marker.write_text("我改过的题面", encoding="utf-8")
        self.assertIn("没有覆盖", self.error(self.package()))
        self.assertEqual(marker.read_text(encoding="utf-8"), "我改过的题面")
        with self.assertRaises(ImportFailure):
            self.results(files, name="x")


class Hoj(ImportCase):
    def package(self, problem=None, samples=None, extra=None, count=4, **data_fields):
        samples = samples if samples is not None else [{"input": "%d.in" % i, "output": "%d.out" % i, "score": 25} for i in range(1, count + 1)]
        body = {"judgeMode": "default", "languages": ["C++"], "samples": samples, "tags": ["模拟"], "codeTemplates": [{"code": "", "language": "C++"}],
                "problem": {"problemId": "H-1", "title": "求和", "type": 1, "timeLimit": 2000, "memoryLimit": 64, "description": "求和。",
                            "input": "两个数", "output": "和", "examples": "<input>1 1</input><output>2</output>", "hint": "先读入",
                            **(problem or {})}, **data_fields}
        return {"problem_1.json": json.dumps(body), "problem_1/info": "{}", **data(count, "problem_1"), **(extra or {})}

    def test_plain_problem(self):
        folder, spec, _ = self.one(self.package())
        self.assertEqual((folder.name, spec["time"], spec["memory"], spec["hint"]), ("H-1", "2000ms", "64m", "先读入"))
        self.assertEqual([case["score"] for case in spec["cases"]], [25] * 4)
        text = (folder / "problem.md").read_text(encoding="utf-8")
        self.assertIn("## 提示\n\n先读入", text)
        self.assertIn("```\n1 1\n```", text)
        self.assertFalse((folder / "import/files").exists())

    def test_acm_file_io_and_server_paths(self):
        samples = [{"input": "/judge/test_case/problem_1/%d.in" % i, "output": "/judge/test_case/problem_1/%d.out" % i} for i in (1, 2)]
        _, spec, _ = self.one(self.package({"type": 0, "isFileIO": True, "ioReadFileName": "a.in", "ioWriteFileName": "b.txt"}, samples, count=2))
        self.assertEqual((spec["type"], spec["judge"]["mode"], spec["io"]["output"]), ("acm", "acm", "b.txt"))
        self.assertEqual(spec["cases"], [{"input": "%d.in" % i, "output": "%d.out" % i} for i in (1, 2)])

    def test_groups(self):
        def samples(scores):
            return [{"input": "%d.in" % i, "output": "%d.out" % i, "score": s, "groupNum": g} for i, (s, g) in enumerate(scores, 1)]
        folder, spec, _ = self.one(self.package({"judgeCaseMode": "subtask_lowest"}, samples([(40, 1), (60, 2), (40, 1), (60, 2)])))
        self.assertEqual([(s["score"], s["type"], len(s["cases"])) for s in spec["subtasks"]], [(40, "min", 2), (60, "min", 2)])
        folder, spec, _ = self.one(self.package({"judgeCaseMode": "subtask_average"}, samples([(40, 1), (40, 1), (60, 2), (60, 2)])), name="average")
        self.assertEqual((spec["judgeCaseMode"], [s["score"] for s in spec["subtasks"]]), ("subtask_average", [40, 60]))
        self.run_script("build_hoj_package.py", folder, "--out", self.root / "again.zip")
        with zipfile.ZipFile(self.root / "again.zip") as z:
            built = json.loads(z.read("problem_H-1.json"))
        self.assertEqual([(s["score"], s["groupNum"]) for s in built["samples"]], [(40, 1), (40, 1), (60, 2), (60, 2)])

    def test_judge_programs(self):
        problem = {"spjCode": CHECKER.replace("WRONG", "_wa"), "spjLanguage": "C++"}
        folder, spec, _ = self.one(self.package(problem, judgeMode="spj", judgeExtraFile={"tool.h": "// x"}))
        self.assertEqual(spec["judge"]["checker"], "checker.cpp")
        self.assertEqual((folder / "data/tool.h").read_text(), "// x")
        _, spec, notes = self.one(self.package({"spjCode": "int main() {}", "spjLanguage": "C"}, judgeMode="spj"), name="plain")
        self.assertNotIn("checker", spec["judge"])
        self.assertIn("改写", notes)
        self.assertIn("没有附带", self.error(self.package(judgeMode="interactive"), name="none"))
        self.assertIn("远程", self.error(self.package({"isRemote": True}), name="remote"))


class Polygon(ImportCase):
    def package(self, tests=None, groups="", extra=None, assets="", present=(1, 2, 3)):
        tests = tests or '<test method="manual" sample="true"/><test cmd="gen 1" method="generated"/><test cmd="gen 2" method="generated"/>'
        xml = """<?xml version="1.0" encoding="utf-8" standalone="no"?>
<problem revision="3" short-name="a-plus-b" url="x">
  <names><name language="russian" value="Сумма"/><name language="english" value="A plus B"/></names>
  <judging cpu-name="x" input-file="" output-file="">
    <testset name="pretests"><test-count>0</test-count></testset>
    <testset name="tests"><time-limit>1500</time-limit><memory-limit>268435456</memory-limit><test-count>3</test-count>
      <input-path-pattern>tests/%%02d</input-path-pattern><answer-path-pattern>tests/%%02d.a</answer-path-pattern>
      <tests>%s</tests>%s</testset>
  </judging>
  <files>
    <resources><file path="files/testlib.h" type="h.g++"/><file path="files/tool.h" type="h.g++"/></resources>
    <executables><executable><source path="files/gen.cpp" type="cpp.g++17"/></executable>
      <executable><source path="files/check.cpp" type="cpp.g++17"/></executable></executables>
  </files>
  <assets>
    <checker name="std::ncmp.cpp" type="testlib"><source path="files/check.cpp" type="cpp.g++17"/></checker>
    <validators><validator><source path="files/val.cpp" type="cpp.g++17"/></validator></validators>
    <solutions><solution tag="main"><source path="solutions/ok.cpp" type="cpp.g++17"/></solution>
      <solution tag="wrong-answer"><source path="solutions/bad.cpp" type="cpp.g++17"/></solution>
      <solution tag="accepted"><source path="solutions/old.pas" type="pas.fpc"/></solution></solutions>%s
  </assets>
  <tags><tag value="math"/></tags>
</problem>""" % (tests, groups, assets)
        sections = "statement-sections/english/"
        files = {"problem.xml": xml, "files/testlib.h": "old", "files/tool.h": "// tool", "files/gen.cpp": "int main() {}",
                 "files/check.cpp": CHECKER.replace("WRONG", "_wa"), "files/val.cpp": VALIDATOR, "solutions/ok.cpp": STD, "solutions/bad.cpp": WRONG,
                 "solutions/old.pas": "x", "doall.sh": "x", sections + "name.tex": "A plus B",
                 sections + "legend.tex": "Find \\textbf{sum}, 50\\% of $a_i$.\n\\begin{itemize}\n\\item one\n\\item two\n\\end{itemize}",
                 sections + "input.tex": "Two numbers", sections + "output.tex": "Sum", sections + "tutorial.tex": "Add.",
                 sections + "example.01": "1 1\r\n", sections + "example.01.a": "2\r\n", "statement-sections/russian/legend.tex": "Сумма"}
        for i in present:
            files["tests/%02d" % i] = "%d %d\r\n" % (3 * i, i)
            files["tests/%02d.a" % i] = "%d\r\n" % (4 * i)
        return {**files, **(extra or {})}

    def test_full_package(self):
        folder, spec, notes = self.one(self.package())
        self.assertEqual((folder.name, spec["title"], spec["type"], spec["time"], spec["memory"]), ("a-plus-b", "A plus B", "acm", "1500ms", "256m"))
        text = (folder / "problem.md").read_text(encoding="utf-8")
        self.assertIn("Find **sum**, 50% of $a_i$.\n\n- one\n- two\n\n## 输入格式", text)
        self.assertEqual((folder / "data/2.in").read_bytes(), b"6 2\n")
        self.assertEqual((folder / "sample/1.in").read_bytes(), b"1 1\n")
        self.assertIn("Add.", (folder / "solution/solution.md").read_text(encoding="utf-8"))
        self.assertIn("2: gen 1", (folder / "import/polygon-tests.txt").read_text(encoding="utf-8"))
        for name in ("generator/gen.cpp", "generator/tool.h", "data/tool.h", "import/files/solutions/old.pas", "import/files/statement-sections/russian/legend.tex"):
            self.assertTrue((folder / name).is_file(), name)
        self.assertIn("C++17", notes)
        self.assertEqual(spec["solutions"], [{"source": "solutions/bad.cpp", "role": "wrong", "expect": ["WA"]}])
        self.assertIn("全部符合预期", self.run_script("verify_solutions.py", folder))
        self.assertIn("4/4", self.run_script("validate_data.py", folder))
        for script in ("build_package.py", "build_hoj_package.py"):
            self.run_script(script, folder, "--out", self.root / "again.zip")

    def test_solutions_in_other_languages(self):
        package = self.package(extra={"solutions/Main.java": "class A {}", "solutions/slow.kt": "fun main() {}"})
        package["problem.xml"] = package["problem.xml"].replace('solutions/ok.cpp" type="cpp.g++17"', 'solutions/Main.java" type="java11"') \
            .replace('solutions/old.pas" type="pas.fpc"', 'solutions/slow.kt" type="kotlin"')
        folder, spec, notes = self.one(package)
        self.assertEqual((folder / "std/std.java").read_text(), "class A {}")
        self.assertIn("solutions/slow.kt", [entry["source"] for entry in spec["solutions"]])
        self.assertNotIn("可以使用的标程", notes)

    def test_groups_and_points(self):
        tests = "".join('<test method="manual" points="%s" group="%s"/>' % pair for pair in (("0", "0"), ("30", "2"), ("20.5", "1"), ("19.5", "1"), ("30", "2")))
        groups = """<groups><group name="0" points-policy="each-test"/>
          <group name="1" points-policy="each-test"><dependencies><dependency group="0"/></dependencies></group>
          <group name="2" points-policy="complete-group"><dependencies><dependency group="1"/></dependencies></group></groups>"""
        folder, spec, notes = self.one(self.package(tests, groups, present=range(1, 6)))
        self.assertEqual([(s["score"], s["type"], s.get("if")) for s in spec["subtasks"]], [(0, "sum", None), (40, "sum", [1]), (60, "min", [2])])
        self.assertEqual(sum(c["score"] for c in spec["subtasks"][1]["cases"]), 40)
        self.assertEqual((folder / "data/4.in").read_text(), "6 2\n")
        self.assertIn("0 分", notes)

    def test_standard_package_lacks_tests(self):
        reason = self.error(self.package(present=(1,)))
        self.assertIn("缺少 2 个测试点", reason)
        self.assertIn("full", reason)

    def test_interactive(self):
        extra = {"files/interact.cpp": '#include "testlib.h"\nint main(int argc, char *argv[]) { registerInteraction(argc, argv); }\n'}
        folder, spec, _ = self.one(self.package(extra=extra, assets='<interactor><source path="files/interact.cpp" type="cpp.g++17"/></interactor>'))
        self.assertEqual((spec["judge"]["type"], spec["judge"]["interactor"]), ("interactive", "interact.cpp"))
        self.assertNotIn("checker", spec["judge"])
        self.assertTrue((folder / "checker/check.cpp").is_file())

    def test_entities_are_refused(self):
        files = self.package()
        files["problem.xml"] = files["problem.xml"].replace("<problem ", '<!DOCTYPE x [<!ENTITY a "b">]>\n<problem ', 1)
        self.assertIn("声明", self.error(files))

    def test_tex(self):
        for source, expected in (
            ("{\\bf a} \\t{b\\_c} ``q'' --- $x_1$", "**a** `b_c` “q” — $x_1$"),
            ("a % note\nb", "a b"), ("\\includegraphics[width=1cm]{p.png}", "![](file://p.png)"),
            ("\\begin{tabular}{|c|c|}\\hline a & $b|c$ \\\\ \\hline\\end{tabular}", "| a | $b\\|c$ |\n| --- | --- |"),
            ("\\begin{verbatim}\n a_% \n\\end{verbatim}", "```text\n a_% \n```"), ("$$x$$", "$$\nx\n$$"),
        ):
            with self.subTest(source=source):
                self.assertEqual(convert(source), (expected, []))
        self.assertEqual(convert("\\foo{x}"), ("x", ["foo"]))


class Archives(ImportCase):
    def test_unsafe_paths_stay_inside(self):
        base = Hydro.package(self)
        link = zipfile.ZipInfo("12/additional_file/link")
        link.external_attr = 0o120777 << 16
        buffer = io.BytesIO(pack({**base, "../evil.txt": "x", "12/additional_file/../../../evil2.txt": "x", "/abs.txt": "x",
                                  "12/additional_file/con.txt": "x", "__MACOSX/12/problem.yaml": "x"}))
        with zipfile.ZipFile(buffer, "a") as z:
            z.writestr(link, "/etc/passwd")
        folder, _, _ = self.one(buffer.getvalue())
        self.assertEqual(sorted(p.name for p in self.root.iterdir()), ["out", "package.zip"])
        self.assertEqual([p.name for p in (folder / "additional_file").iterdir()], ["_con.txt"])
        meta = HYDRO_YAML.replace("P7", "'../../x'")
        self.assertEqual(self.one(Hydro.package(self, meta=meta))[0].parent, self.root / "out")

    def test_unreadable_packages(self):
        for content in (b"not a zip", pack({"a.txt": "x"}), pack({"problem.json": "{}"})):
            with self.subTest(content=content[:20]), self.assertRaises(ImportFailure):
                self.results(content)
        with self.assertRaises(ImportFailure):
            self.results(Hydro.package(self), kind="hoj")
        self.assertIn("title", self.error({"problem.yaml": "pid: P1\n"}))
        self.assertIn("JSON", self.error({"problem_1.json": "[", "problem_1/1.in": "x"}))
        damaged = bytearray(pack({**Hydro.package(self), "12/testdata/1.in": os.urandom(4000)}))
        damaged[damaged.find(b"12/testdata/1.in") + 200] ^= 0xFF
        self.assertIn("损坏", self.error(bytes(damaged)))
        self.assertEqual(list((self.root / "out").iterdir()), [])

    def test_damage_is_reported_per_problem(self):
        """一道题的配置或题面损坏时，包里其余题目照常导入。"""
        packages = ((Hydro.package(self), Hydro.package(self, root="13/", meta=HYDRO_YAML.replace("P7", "P8")), "12/problem.yaml"),
                    (Hoj.package(self), {name.replace("problem_1", "problem_2"): body for name, body in Hoj.package(self, {"problemId": "H-2"}).items()},
                     "problem_1.json"))
        for damaged, intact, name in packages:
            raw = bytearray(pack({**damaged, **intact}))
            raw[raw.find(name.encode()) + len(name)] ^= 0xFF
            with self.subTest(name=name):
                _, results = self.results(bytes(raw))
                self.assertEqual([result["ok"] for result in results], [False, True], results)
                self.assertIn("损坏", results[0]["error"])

    def test_gbk_names(self):
        raw = pack({**Hydro.package(self), "12/additional_file/XXXX.txt": "x"}).replace(b"XXXX", "说明".encode("gbk"))
        self.assertEqual([p.name for p in (self.one(raw)[0] / "additional_file").iterdir()], ["说明.txt"])

    def test_command(self):
        path = self.root / "p.zip"
        path.write_bytes(pack({**Hydro.package(self), **Hydro.package(self, "type: objective\n", root="13/", meta=HYDRO_YAML.replace("P7", "P8"))}))
        out = self.run_script("import_package.py", path, "--out", self.root / "o", "--json", self.root / "r.json", code=1)
        self.assertIn("[result] 导入 1 道题，1 道失败", out)
        report = json.loads((self.root / "r.json").read_text(encoding="utf-8"))
        self.assertEqual((report["format"], [p["ok"] for p in report["problems"]]), ("hydro", [True, False]))


if __name__ == "__main__":
    unittest.main()
