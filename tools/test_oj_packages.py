#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_oj_packages.py —— HUSTOJ / QDUOJ / 洛谷 / UOJ / DOMjudge / DMOJ 打包测试（标准库 + g++）。

除了检查包内配置，还按各 OJ 的调用约定真实编译并运行转换后的 checker 与 interactor。
"""

import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ElementTree
import zipfile
from pathlib import Path

GEN = Path(__file__).resolve().parent.parent / "skills" / "oi-workbench" / "generator"
DEMO = GEN.parent / "examples" / "demo"
sys.path.insert(0, str(GEN))

import markdown_html  # noqa: E402
import oj_targets  # noqa: E402
import verify_oj_package  # noqa: E402

STATEMENT = """# 求和

## 题目描述

求 $a+b$，见 [附件](file://x.zip)。

```
# 不是标题
```

## 输入格式

两个整数。

## 输出格式

一个整数。

## 样例输入 1

```
1 1
```

## 样例输出 1

```
2
```

## 数据范围

| 测试点 | 约束 |
|---|---|
| $1$ | $\\lVert a\\rVert\\le 10^{9}$ |
"""

CHECKER = """#include "testlib.h"
int main(int argc, char *argv[]) {
    registerTestlibCmd(argc, argv);
    int a = inf.readInt(), expected = ans.readInt(), found = ouf.readInt();
    if (expected != found) quitf(_wa, "expected %d found %d (a=%d)", expected, found, a);
    quitf(_ok, "ok ]]> done");
}
"""

INTERACTOR = """#include "testlib.h"
int main(int argc, char *argv[]) {
    registerInteraction(argc, argv);
    int secret = inf.readInt();
    std::cout << secret << std::endl;
    if (ouf.readInt() != ans.readInt()) quitf(_wa, "wrong");
    quitf(_ok, "ok");
}
"""


class PackageTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def problem(self, count=4, files=None, **spec):
        pdir = self.root / "sum"
        for name in ("data", "sample", "std"):
            (pdir / name).mkdir(parents=True, exist_ok=True)
        for i in range(1, count + 1):
            (pdir / "data" / ("%d.in" % i)).write_text("%d 1\n" % i)
            (pdir / "data" / ("%d.out" % i)).write_text("%d\n" % (i + 1))
        (pdir / "sample" / "1.in").write_text("1 1\n")
        (pdir / "sample" / "1.out").write_text("2\n")
        (pdir / "std" / "std.cpp").write_text("int main() {}\n")
        (pdir / "problem.md").write_text(STATEMENT, encoding="utf-8")
        for name, content in (files or {}).items():
            (pdir / name).write_text(content, encoding="utf-8")
        (pdir / "spec.json").write_text(json.dumps({"title": "求和: A", "pid": "P7", "time": "1500ms", "memory": "256m", **spec}))
        return pdir

    def build(self, pdir, target):
        """打包、通过校验，并返回 (包内文件, 提示)。"""
        problem, content = oj_targets.build(str(pdir), target)
        self.assertEqual(verify_oj_package.verify(content, target), [])
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            return {name: archive.read(name) for name in archive.namelist()}, problem.notes

    def refuse(self, pdir, target, message):
        with self.assertRaisesRegex(oj_targets.PackageError, message):
            oj_targets.build(str(pdir), target)

    def compile(self, source, name):
        path = self.root / (name + ".cpp")
        path.write_bytes(source)
        subprocess.run(["g++", "-O0", "-std=c++14", "-w", "-o", str(self.root / name), str(path)], check=True)
        return str(self.root / name)

    @staticmethod
    def cases(first, last):
        return [{"input": "%d.in" % i, "output": "%d.out" % i} for i in range(first, last + 1)]

    def test_demo_builds_for_every_target(self):
        for target in oj_targets.TARGETS:
            with self.subTest(target):
                self.build(DEMO, target)

    def test_command_line(self):
        out = self.root / "out.zip"
        script = str(GEN / "build_oj_package.py")
        run = subprocess.run([sys.executable, script, str(self.problem()), "--target", "uoj", "--out", str(out)],
                             capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertIn("[note]", run.stdout)
        verify = [sys.executable, str(GEN / "verify_oj_package.py"), str(out), "--target"]
        self.assertEqual(subprocess.run(verify + ["uoj"], capture_output=True).returncode, 0)
        self.assertNotEqual(subprocess.run(verify + ["luogu"], capture_output=True).returncode, 0)

    def test_data_is_renumbered_in_natural_order(self):
        files, _ = self.build(self.problem(count=12, type="oi"), "luogu")
        self.assertEqual(files["2.in"], b"2 1\n")
        self.assertEqual(files["12.in"], b"12 1\n")

    def test_uneven_scores(self):
        scores = [10, 20, 30, 40]
        pdir = self.problem(cases=[{**c, "score": s} for c, s in zip(self.cases(1, 4), scores)])
        self.assertEqual([c["score"] for c in json.loads(self.build(pdir, "qduoj")[0]["1/problem.json"])["test_case_score"]], scores)
        self.assertIn(b"point_score_4 40", self.build(pdir, "uoj")[0]["problem.conf"])
        self.assertIn(b"- {in: 4.in, out: 4.out, points: 40}", self.build(pdir, "dmoj")[0]["p7/init.yml"])
        self.assertIn("分值", " ".join(self.build(pdir, "hustoj")[1]))

    def test_subtasks(self):
        pdir = self.problem(subtasks=[
            {"score": 30, "type": "sum", "cases": self.cases(1, 2)},
            {"score": 70, "type": "min", "if": [1], "cases": self.cases(3, 4)},
        ])
        conf = self.build(pdir, "uoj")[0]["problem.conf"].decode().splitlines()
        # 求和的 subtask 拆成单点，依赖它就要依赖拆出的每一点。
        for line in ("n_subtasks 3", "subtask_score_1 15", "subtask_end_3 4", "subtask_score_3 70",
                     "subtask_dependence_3 many", "subtask_dependence_3_1 1", "subtask_dependence_3_2 2"):
            self.assertIn(line, conf)
        self.assertIn(b"dependencies: [1, 2]", self.build(pdir, "dmoj")[0]["p7/init.yml"])
        files, notes = self.build(pdir, "luogu")
        self.assertIn(b"4.in:\n  timeLimit: 1500\n  memoryLimit: 262144\n  score: 70\n  subtaskId: 3\n", files["config.yml"])
        self.assertIn("依赖", " ".join(notes))
        self.refuse(pdir, "qduoj", "捆绑")
        best = self.problem(subtasks=[{"score": 100, "type": "max", "cases": self.cases(1, 4)}])
        self.refuse(best, "uoj", "max")

    def test_acm_is_all_or_nothing(self):
        pdir = self.problem(type="acm")
        self.assertIn(b"subtask_end_1 4\nsubtask_score_1 100", self.build(pdir, "uoj")[0]["problem.conf"])
        self.assertEqual(json.loads(self.build(pdir, "qduoj")[0]["1/problem.json"])["rule_type"], "ACM")

    def test_refusals(self):
        self.refuse(self.problem(io={"type": "file", "input": "a.in", "output": "a.out"}), "uoj", "标准输入输出")
        self.refuse(self.problem(judge={"spj": True}), "uoj", "judge.checker")
        self.refuse(self.problem(judge={"spj": True, "checker": "none.cpp"}), "uoj", "不存在")
        self.refuse(self.problem(cases=[{**c, "score": 1} for c in self.cases(1, 4)]), "uoj", "分值之和")
        checker = self.problem(judge={"spj": True, "checker": "chk.cpp"}, files={"data/chk.cpp": CHECKER})
        self.refuse(checker, "qduoj", "标准答案")
        interactor = self.problem(judge={"type": "interactive", "interactor": "it.cpp"}, files={"data/it.cpp": INTERACTOR})
        for target in ("hustoj", "qduoj", "luogu", "uoj"):
            self.refuse(interactor, target, "交互题")
        self.refuse(self.problem(files={"data/1.in": "\x01"}), "hustoj", "控制字符")

    def test_verify_detects_broken_packages(self):
        for target, dropped in (("luogu", "2.out"), ("uoj", "data2.in"), ("qduoj", "1/testcase/1.in"),
                                ("domjudge", "data/secret/1.ans"), ("hustoj", "fps.xml")):
            with self.subTest(target):
                files, _ = self.build(self.problem(), target)
                del files[dropped]
                self.assertNotEqual(verify_oj_package.verify(oj_targets.zip_bytes(files), target), [])

    def test_statement(self):
        item = ElementTree.fromstring(self.build(self.problem(), "hustoj")[0]["fps.xml"]).find("item")
        self.assertEqual(item.find("time_limit").attrib, {"unit": "ms"})
        self.assertIn("# 不是标题", item.findtext("description"))
        self.assertIn("数据范围", item.findtext("hint"))
        self.assertNotIn("样例", item.findtext("hint"))
        files, notes = self.build(self.problem(), "domjudge")
        page = files["problem.html"].decode()
        self.assertIn("10<sup>9</sup>", page)
        self.assertNotIn("file://", page)
        self.assertIn("\\lVert", " ".join(notes))
        self.assertIn('name: "求和: A"', files["problem.yaml"].decode())

    def test_markdown(self):
        convert = markdown_html.to_html
        self.assertEqual(convert("a < b & $x<y$"), "<p>a &lt; b &amp; $x&lt;y$</p>")
        self.assertEqual(convert("$2^{31}-1$ $x^10$", math="html"), "<p>2<sup>31</sup>-1 x<sup>1</sup>0</p>")
        self.assertIn("<td>$|a|$</td><td>b</td>", convert("| x | y |\n|---|---|\n| $|a|$ | b |"))
        self.assertEqual(convert("1. a\n2. b"), "<ol><li>a</li><li>b</li></ol>")

    def test_checkers_follow_each_calling_convention(self):
        pdir = self.problem(judge={"spj": True, "checker": "chk.cpp"}, files={"data/chk.cpp": CHECKER})
        paths = {}
        for name, text in (("in", "5 1\n"), ("ans", "6\n"), ("good", "6\n"), ("bad", "7\n")):
            paths[name] = self.root / name
            paths[name].write_text(text)

        dom = self.compile(self.build(pdir, "domjudge")[0]["output_validators/checker/checker.cpp"], "dom")
        for name, code in (("good", 42), ("bad", 43)):
            with open(paths[name], "rb") as output:
                run = subprocess.run([dom, paths["in"], paths["ans"], self.root], stdin=output, capture_output=True)
            self.assertEqual(run.returncode, code, run.stderr)

        xml = ElementTree.fromstring(self.build(pdir, "hustoj")[0]["fps.xml"])
        hust = self.compile(xml.find("item/spj").text.encode(), "hust")
        dmoj = self.compile(self.build(pdir, "dmoj")[0]["p7/checker.cpp"], "dmoj")
        for name, code in (("good", 0), ("bad", 1)):
            self.assertEqual(subprocess.run([hust, paths["in"], paths["ans"], paths[name]], capture_output=True).returncode, code)
            self.assertEqual(subprocess.run([dmoj, paths["in"], paths[name], paths["ans"]], capture_output=True).returncode, code)
        self.assertEqual(self.build(pdir, "uoj")[0]["chk.cpp"], CHECKER.encode())
        self.assertEqual(self.build(pdir, "luogu")[0]["checker.cpp"], CHECKER.encode())

    def test_domjudge_interactor(self):
        pdir = self.problem(judge={"type": "interactive", "interactor": "it.cpp"}, files={"data/it.cpp": INTERACTOR})
        files, _ = self.build(pdir, "domjudge")
        self.assertIn(b"validation: custom interactive", files["problem.yaml"])
        self.assertIn(b"interactive:\n  files: interactor.cpp", self.build(pdir, "dmoj")[0]["p7/init.yml"])
        program = self.compile(files["output_validators/interactor/interactor.cpp"], "it")
        (self.root / "in").write_text("5\n")
        (self.root / "ans").write_text("6\n")
        for reply, code in ((b"6\n", 42), (b"5\n", 43)):
            run = subprocess.run([program, self.root / "in", self.root / "ans", self.root], input=reply, capture_output=True)
            self.assertEqual((run.returncode, run.stdout), (code, b"5\n"), run.stderr)


if __name__ == "__main__":
    unittest.main()
