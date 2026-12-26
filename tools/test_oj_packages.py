#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
test_oj_packages.py —— Hydro / HOJ / LemonLime 与 SyncOJ / HUSTOJ / QDUOJ / 洛谷 / UOJ / DOMjudge / DMOJ 打包测试（标准库 + g++）。

除了检查包内配置，还按各 OJ 的调用约定真实编译并运行转换后的 checker 与 interactor。
"""

import hashlib
import io
import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import unittest.mock
import xml.etree.ElementTree as ElementTree
import zipfile
from pathlib import Path

GEN = Path(__file__).resolve().parent.parent / "skills" / "algohone" / "generator"
DEMO = GEN.parent / "examples" / "demo"
sys.path.insert(0, str(GEN))
# 其他检查可能同时运行，除了专门的测试，不让机器正忙影响结论。
os.environ["AHO_IGNORE_BUSY"] = "1"

import answer_bound  # noqa: E402
import batch_check  # noqa: E402
import benchmark  # noqa: E402
import build_hoj_package  # noqa: E402
import build_statement_pdf  # noqa: E402
import languages  # noqa: E402
from yaml_lite import load as load_yaml  # noqa: E402
import local_judge  # noqa: E402
import markdown_html  # noqa: E402
import runner  # noqa: E402
import misleading  # noqa: E402
import oj_targets  # noqa: E402
import spec_support  # noqa: E402
import statement_parts  # noqa: E402
import stress_test  # noqa: E402
import verify_oj_package  # noqa: E402
import verify_solutions  # noqa: E402
import solutions  # noqa: E402
import yaml_lite  # noqa: E402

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


# 第 1 点答错、超时、运行错误；其余测试点正确
FIRST_CASE = 'int main() { int a, b; scanf("%%d%%d", &a, &b); if (a == 1) { %s } printf("%%d\\n", a + b); }'
WRONG, SLOW, CRASH = (FIRST_CASE % body for body in ("a++;", "for (;;);", "return 1;"))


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
            (pdir / name).parent.mkdir(exist_ok=True)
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

    # ---------- SyncOJ 原生格式 ----------

    def syncoj(self, pdir):
        """返回 (清单版本, 题目, 数据包配置, 数据包文件, 提示)。"""
        files, notes = self.build(pdir, "syncoj")
        manifest = json.loads(files["syncoj-problems.json"])
        entry = manifest["problems"][0]
        content = files[entry["testdata"]["path"]]
        self.assertEqual(hashlib.sha256(content).hexdigest(), entry["testdata"]["sha256"])
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            data = {name: archive.read(name) for name in archive.namelist()}
        return manifest["version"], entry, json.loads(data["config.json"]), data, " ".join(notes)

    def test_syncoj_traditional(self):
        version, entry, config, data, notes = self.syncoj(self.mixed_subtasks())
        self.assertEqual((version, entry["ident"], entry["io_mode"], entry["time_limit_ms"], entry["memory_limit_mb"]),
                         (1, "sum", "stdio", 1500, 256))
        self.assertEqual(config, {"cases": [{"name": "1", "score": 21}, {"name": "2", "score": 20}],
                                  "subtasks": [{"score": 59, "cases": ["3", "4", "5"]}]})
        self.assertEqual(data["5.ans"], b"6\n")
        self.assertIn("依赖", notes)
        self.assertIn("0.2.0", notes)
        acm = self.syncoj(self.problem(count=5, type="acm"))[2]
        self.assertEqual(acm["subtasks"], [{"score": 100, "cases": ["1", "2", "3", "4", "5"]}])

    def test_syncoj_file_io_and_checker(self):
        pdir = self.problem(io={"type": "file", "input": "a.in", "output": "b.out"}, judge={"spj": True, "checker": "chk.cpp"},
                            compile={"cpp": "-O2 -std=c++17"}, files={"data/chk.cpp": CHECKER, "data/util.h": "\n"})
        version, entry, config, data, _ = self.syncoj(pdir)
        self.assertEqual((version, entry["ident"], entry["io_mode"], entry["input_file"], entry["output_file"], entry["compile_flags"]),
                         (1, "a", "file", "a.in", "b.out", "-O2 -std=c++17"))
        self.assertEqual((config["checker"], config["testlib"]), ("checker.cpp", "bundled"))
        self.assertTrue({"checker.cpp", "testlib.h", "util.h"} <= set(data))

    def test_syncoj_newer_features(self):
        grader = {"data/grader.cpp": '#include "sum.h"\nint main() {}\n', "data/sum.h": "int add(int, int);\n"}
        for judge, files, kind in (({"type": "interactive", "interactor": "it.cpp"}, {"data/it.cpp": INTERACTOR}, "interactive"),
                                   ({"type": "grader"}, grader, "grader"), ({"type": "answer_only"}, {}, "answer_only")):
            with self.subTest(kind):
                pdir = self.problem(judge=judge, files=files)
                version, entry, config, data, notes = self.syncoj(pdir)
                self.assertEqual((version, entry["problem_type"], config["type"]), (2, kind, kind))
                self.assertIn("0.5.0", notes)
                if kind != "interactive":
                    self.refuse(pdir, "uoj", "SyncOJ")
        self.assertIsNone(entry["time_limit_ms"])
        version, entry, _, _, _ = self.syncoj(self.problem(judge={"compare": "strict"}))
        self.assertEqual((version, entry["compare_mode"]), (2, "strict"))
        self.refuse(self.problem(judge={"compare": "loose"}), "syncoj", "judge.compare")

    def test_syncoj_refusals_and_contest(self):
        self.refuse(self.problem(io={"type": "file", "input": "in.txt", "output": "a.out"}), "syncoj", "in.txt")
        self.refuse(self.problem(compile={"cpp": "-O2 -Wl,--stack=1"}), "syncoj", "编译参数")
        self.refuse(self.problem(time="90s"), "syncoj", "时限")
        out = self.root / "contest.zip"
        self.script("build_oj_package.py", self.problem(), DEMO, "--target", "syncoj", "--out", out)
        with zipfile.ZipFile(out) as archive:
            idents = [p["ident"] for p in json.loads(archive.read("syncoj-problems.json"))["problems"]]
        self.assertEqual(idents, ["sum", "demo"])
        with self.assertRaisesRegex(oj_targets.PackageError, "重复"):
            oj_targets.build_syncoj_contest([str(DEMO), str(DEMO)])

    def test_local_judge_grader_and_compare(self):
        grader = '#include <cstdio>\n#include "sum.h"\nint main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", add(a, b)); }\n'
        pdir = self.problem(judge={"type": "grader"}, files={"data/grader.cpp": grader, "data/sum.h": "int add(int, int);\n",
                            "std/std.cpp": '#include "sum.h"\nint add(int a, int b) { return a + b; }\n'})
        self.assertIn("100/100", self.script("local_judge.py", pdir))
        program = '#include <cstdio>\nint main() { int a, b; scanf("%d%d", &a, &b); printf("%d \\n", a + b); }\n'
        for compare, score in (("both", "100/100"), ("strict", "0/100")):
            pdir = self.problem(judge={"compare": compare}, files={"std/std.cpp": program})
            self.assertIn("[result] " + score, self.script("local_judge.py", pdir))

    def judge(self, program=None, **spec):
        """本地评测，返回输出。program 是选手程序，缺省读两个数输出和。"""
        files = spec.pop("files", {})
        program = program or 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); }'
        return self.script("local_judge.py", self.problem(files={
            **files, "std/std.cpp": "#include <bits/stdc++.h>\nusing namespace std;\n" + program + "\n"}, **spec))

    def test_local_judge_scoring(self):
        # 只有第 1 点答错
        wrong = 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a == 1 ? 0 : a + b); }'
        first, rest = {"score": 41, "cases": self.cases(1, 2)}, {"score": 59, "cases": self.cases(3, 4)}
        for kind, score in ((None, 59), ("min", 59), ("sum", 79), ("max", 100)):
            with self.subTest(kind):
                self.assertIn("[result] %d/100" % score, self.judge(wrong, subtasks=[{**first, "type": kind} if kind else first, rest]))
        average = self.judge(wrong, judgeCaseMode="subtask_average", subtasks=[first, rest])
        self.assertIn("[result] 79/100", average)
        depends = self.judge(wrong, subtasks=[{**first, "type": "sum"}, {**rest, "if": [1]}])
        self.assertIn("[result] 20/100", depends)
        self.assertIn("[result] 75/100", self.judge(wrong))
        self.assertIn("[result] 0/100", self.judge(wrong, type="acm"))
        self.assertIn("[result] 100/100", self.judge(type="acm"))

    @unittest.skipIf(os.name == "nt", "Windows 上不检查内存")
    def test_local_judge_memory(self):
        use = 'int main() { int a, b; scanf("%%d%%d", &a, &b); vector<char> v(%d << 20, 1); printf("%%d\\n", a + b + v[a] - 1); }'
        self.assertIn("100/100", self.judge(use % 40, memory="64m"))
        self.assertEqual(self.judge(use % 100, memory="64m").count(": MLE"), 4)
        # 远超限制时直接申请失败，不会占满整机内存
        self.assertEqual(self.judge(use % 3000, memory="64m").count(": RE"), 4)
        # 开了很大的数组但没有用到，不算超限
        self.assertIn("100/100", self.judge("int big[50 << 20];\n" + use % 1, memory="64m"))

    @unittest.skipIf(os.name == "nt", "Windows 上不检查内存")
    def test_local_judge_warm_up_is_limited(self):
        # 预热的输入是 0 0。程序遇到它就不断申请内存时，同样要受限制。
        grow = """int main() { int a, b; scanf("%d%d", &a, &b); long long n = 0;
            if (a == 0) { try { vector<char*> v; for (;; n++) { v.push_back(new char[1 << 20]); memset(v.back(), 1, 1 << 20); } }
                catch (...) { ofstream(getenv("GROWN")) << n; return 0; } }
            printf("%d\\n", a + b); }"""
        grown = self.root / "grown"
        with unittest.mock.patch.dict(os.environ, GROWN=str(grown)):
            self.assertIn("100/100", self.judge(grow, memory="64m"))
        self.assertLess(int(grown.read_text()), 1200)

    def test_run_command_stops_at_the_limit(self):
        start = time.monotonic()
        with self.assertRaises(subprocess.TimeoutExpired):
            local_judge.run_command([sys.executable, "-c", "while True: pass"], 0.3)
        self.assertLess(time.monotonic() - start, 5)
        self.assertEqual(local_judge.run_command([sys.executable, "-c", "raise SystemExit(3)"], 10), 3)

    # ---------- 加速内核 ----------

    @unittest.skipIf(os.name == "nt", "Windows 上不使用加速内核")
    def test_native_core_agrees_with_python(self):
        self.assertIsNotNone(runner.available(), "加速内核没有编译成功")
        source, exe = self.root / "probe.cpp", str(self.root / "probe")
        source.write_text("""#include <bits/stdc++.h>
            #include <unistd.h>
            int main(int argc, char *argv[]) {
                std::string mode = argv[1];
                if (mode == "echo") { std::cout << std::cin.rdbuf(); fputs(argv[2], stderr); }
                if (mode == "cwd") { char path[4096]; puts(getcwd(path, sizeof path)); }
                if (mode == "exit") return 7;
                if (mode == "abort") abort();
                if (mode == "pipe") raise(SIGPIPE);
                if (mode == "spin") for (;;) {}
                if (mode == "sleep") sleep(30);
                if (mode == "grow") { std::vector<char> v(100 << 20, 1); return v[5] - 1; }
                if (mode == "huge") { std::vector<char> v(3000u << 20, 1); return v[5] - 1; }
            }""", encoding="utf-8")
        subprocess.run(["g++", "-O1", "-o", exe, str(source)], check=True)
        (self.root / "given.txt").write_bytes(b"1 2\n\0\xff")
        work = self.root / "work"
        work.mkdir()

        def outcome(*command):
            # 只有不会自己结束的才用很短的时限；其余的在机器繁忙时也要来得及结束，例如 abort 后系统还要处理崩溃
            limits = local_judge.Limits(100 if command[1:2] in (("spin",), ("sleep",)) else 10_000, 64, str(self.root))
            paths = [str(self.root / name) for name in ("given.txt", "stdout", "stderr")]
            try:
                code, elapsed, peak = local_judge.run_program(list(command), limits, *paths, str(work))
                result = code, limits.exceeded(peak)
            except subprocess.TimeoutExpired:
                result = "timeout"
            return result, *(Path(path).read_bytes() for path in paths[1:])

        for mode in ("echo", "cwd", "exit", "abort", "pipe", "spin", "sleep", "grow", "huge"):
            with self.subTest(mode):
                native = outcome(exe, mode, "参数 '\"\n")
                with unittest.mock.patch.object(runner, "_found", [None]):
                    self.assertEqual(native, outcome(exe, mode, "参数 '\"\n"))
        with self.assertRaises(OSError):
            outcome(str(self.root / "missing"))
        self.assertEqual(outcome(exe, "exit")[0], (7, False), "启动失败后仍可继续使用")
        # 常驻进程被杀死时改用原来的方式，不影响结论
        for server in runner._native[0].idle:
            server.process.kill()
        self.assertEqual(outcome(exe, "exit")[0], (7, False))
        self.assertEqual(outcome(exe, "exit")[0], (7, False))

    def test_large_outputs_compare_the_same(self):
        rng = random.Random(1)
        pieces = [b"a", b"7", b" ", b"\t", b"\n", b"\r", b"\r\n", b"\x0b", b"\x1c", b"\0", b"\n\n", b" \n", "中".encode(), b"\xff", b"\xc2\xa0", b"\xc2\x85"]
        # 前面的公共部分让 \\r\\n 恰好落在读取缓冲区的边界上
        heads = [b"", b"x" * 65535, b"y\n" * 32767 + b"z"]
        paths = [str(self.root / name) for name in ("first", "second")]
        decided = 0
        with unittest.mock.patch.object(runner, "COMPARE_BYTES", 0):
            for _ in range(1500):
                body = [rng.choice(pieces[:12] if rng.random() < 0.99 else pieces) for _ in range(rng.randint(0, 6))]
                other = list(body)
                for _ in range(rng.randint(0, 2)):
                    other.insert(rng.randint(0, len(other)), rng.choice(pieces[2:12]))
                head = rng.choice(heads)
                texts = [head + b"".join(part) for part in (body, other)]
                for path, text in zip(paths, texts):
                    Path(path).write_bytes(text)
                compare = rng.choice(["both", "trailing_spaces", "trailing_newlines", "strict"])
                expected = len({local_judge.normalize_output(text.decode("utf-8", "replace"), compare) for text in texts}) == 1
                native = runner.same_output(*paths, compare)
                decided += native is not None
                self.assertIn(native, (None, expected), (compare, texts[0][-20:], texts[1][-20:]))
                self.assertEqual(local_judge.same_output(*paths, compare), expected)
        if os.name != "nt":
            self.assertGreater(decided, 1000)

    @unittest.skipIf(os.name == "nt", "Windows 上不使用常驻解释器")
    def test_python_host_behaves_like_a_fresh_interpreter(self):
        (self.root / "helper_module.py").write_text("log = open('late.txt', 'w')\nlog.write('late')\n", encoding="utf-8")
        programs = {
            "正常": "import sys, random\nrandom.seed(int(sys.argv[1]))\nprint(random.random(), sys.argv[1:], __name__)",
            "读标准输入": "import sys\nprint(input(), sys.stdin.read(), end='')",
            "直接读描述符": "import os, sys\nos.write(1, os.read(0, 100)); print(open(0).read())",
            "没有关闭的文件": "out = open('late.txt', 'w')\nout.write('late')",
            "别的模块没有关闭文件": "import helper_module",
            "替换标准输出": "import sys, io\nsys.stdout = io.TextIOWrapper(sys.stdout.buffer)\nprint(1)",
            "关闭标准输出": "import sys\nprint(1)\nsys.stdout.close()",
            "线程": "import threading, time\nthreading.Thread(target=lambda: (time.sleep(0.1), print(5))).start()",
            "退出时执行": "import atexit\natexit.register(print, 'bye')\nprint(1)",
            "退出码": "import sys\nprint(1)\nsys.exit(3)",
            "退出说明": "raise SystemExit('stop')",
            "异常": "print(1)\n1 / 0",
            "语法错误": "print(",
            "位置": "import os, sys\nprint(os.getcwd(), __file__, sys.path[0], sys.argv[0])",
            "类与序列化": "import pickle\nclass A: pass\nprint(type(pickle.loads(pickle.dumps(A()))).__module__)",
            "超时": "while True: pass",
        }
        (self.root / "given.txt").write_text("first\nsecond\n", encoding="utf-8")
        for name, code in programs.items():
            path = self.root / "program.py"
            path.write_text(code + "\n", encoding="utf-8")
            program = stress_test.Program(str(path), str(self.root), "source", 256)
            results = []
            for env in ({}, {"AHO_NATIVE": "0"}):
                with unittest.mock.patch.dict(os.environ, env):
                    program.hosts = runner.PythonHosts(str(path))
                    self.assertEqual(program.hosts.pool is None, bool(env))
                    for seed in ("1", "2"):
                        work = Path(tempfile.mkdtemp(dir=self.root))
                        error = program.run(str(self.root / "given.txt"), str(work / "out"), str(work), 1, [seed])
                        late = work / "late.txt"
                        text = (work / "out").read_text(encoding="utf-8").replace(str(work), "WORK")
                        results.append((error and (error[0], error[1].split()[:2]), text, late.exists() and late.read_text()))
                    program.hosts.close()
            with self.subTest(name):
                self.assertEqual(results[:2], results[2:])

    def test_local_judge_interactive(self):
        spec = {"judge": {"type": "interactive", "interactor": "it.cpp"}, "files": {"data/it.cpp": INTERACTOR}, "count": 1, "time": "500ms"}
        # interactor 先给出 secret，答案是 secret + 1；直接读到题目输入的程序会多读一个数
        self.assertIn("100/100", self.judge("int main() { int x; cin >> x; cout << x + 1 << endl; int y; assert(!(cin >> y)); }", **spec))
        noisy = 'int main() { int x; cin >> x; for (int i = 0; i < 200000; i++) fputs("log\\n", stderr); cout << x + 1 << endl; }'
        self.assertIn("100/100", self.judge(noisy, **spec))
        self.assertIn(": WA", self.judge("int main() { int x; cin >> x; cout << 0 << endl; for (;;) cin >> x; }", **spec))
        self.assertIn(": TLE", self.judge("int main() { for (;;); }", **spec))
        self.assertIn(": TLE", self.judge("int main() { int x; cin >> x; usleep(4000000); cout << x + 1 << endl; }", **spec))
        self.assertIn("100/100", self.judge("int main() { int x; cin >> x; usleep(700000); cout << x + 1 << endl; }", **spec), "等待的时间不算")
        self.assertIn(": RE", self.judge("int main() { int x; cin >> x; cout << x + 1 << endl; return 3; }", **spec))

    # ---------- 其他语言 ----------

    SUMS = {
        ".c": '#include <stdio.h>\nint main(void) { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); return 0; }\n',
        ".java": "import java.util.*;\n// void main {\npublic class Main { static class Node { int x; }\n"
                 "  public static void main(String[] x) { Scanner s = new Scanner(System.in); System.out.println(s.nextInt() + s.nextInt()); } }\n",
        ".py": "a, b = map(int, input().split())\nprint(a + b)\n",
        ".kt": "fun main() { println(readLine()!!.split(\" \").sumOf { it.toInt() }) }\n",
    }
    TOOLS = {".c": "gcc", ".java": "javac", ".kt": "kotlinc"}

    def usable(self, suffix):
        """没有安装编译器的语言跳过；CI 上不一定都有。"""
        tool = self.TOOLS.get(suffix)
        return tool is None or shutil.which(tool) is not None

    def only_std(self, suffix, **spec):
        """标程只有一份，用指定的语言。"""
        pdir = self.problem(files={"std/std" + suffix: self.SUMS[suffix]}, **{"time": "5000ms", **spec})
        for path in (pdir / "std").iterdir():
            if path.suffix != suffix:
                path.unlink()
        return pdir

    def run_tool(self, name, *args):
        run = subprocess.run([sys.executable, str(GEN / name), *map(str, args)], capture_output=True, text=True, encoding="utf-8",
                             env={**os.environ, "PYTHONIOENCODING": "utf-8", "AHO_SOLUTION_PYTHON": sys.executable})
        return run.returncode, run.stdout + run.stderr

    def test_std_in_every_language(self):
        for suffix in self.SUMS:
            with self.subTest(suffix):
                if not self.usable(suffix):
                    self.skipTest("没有安装 %s" % self.TOOLS[suffix])
                pdir = self.only_std(suffix)
                for native in ("1", "0"):
                    with unittest.mock.patch.dict(os.environ, AHO_NATIVE=native):
                        code, out = self.run_tool("local_judge.py", pdir)
                    self.assertEqual((code, "[result] 100/100" in out), (0, True), out)
                generator = pdir / "generator"
                generator.mkdir(exist_ok=True)
                (generator / "gen_small.py").write_text("import sys\nprint(int(sys.argv[1]) % 5, 1)\n")
                (pdir / "brute.py").write_text(self.SUMS[".py"])
                for native in ("1", "0"):
                    with unittest.mock.patch.dict(os.environ, AHO_NATIVE=native):
                        code, out = self.run_tool("stress_test.py", pdir, "--rounds", "3")
                    self.assertEqual((code, "没有找到反例" in out), (0, True), out)
                (generator / "gen.py").write_text("import sys\nfor i in range(1, 5):\n    open('%s/%d.in' % (sys.argv[1], i), 'w').write('%d 1\\n' % i)\n")
                code, out = self.run_tool("make_data.py", pdir)
                self.assertEqual((code, "不变 4 组" in out), (0, True), out)

    @unittest.skipUnless(shutil.which("javac"), "没有安装 JDK")
    def test_java_beyond_memory_limit_is_mle(self):
        greedy = "class A { static long[][] all = new long[4096][];\n" \
                 "  public static void main(String[] x) { for (int i = 0; i < 4096; i++) all[i] = new long[1 << 17]; } }\n"
        for native in ("1", "0"):
            with unittest.mock.patch.dict(os.environ, AHO_NATIVE=native):
                out, report = self.verify({"wrong_mem.java": greedy, "wrong_crash.java": "class B { public static void main(String[] x) { throw new RuntimeException(); } }\n"},
                                          code=1, count=1, time="5000ms", memory="64m")
            self.assertEqual([[case["verdict"] for case in s["cases"].values()] for s in report["solutions"]], [["AC"], ["RE"], ["MLE"]], out)

    def test_java_class_names(self):
        for source, expected in (
                ("package a.b;\npublic final class Foo { public static void main(String... a) { String s = \"}}{\"; char c = '{'; } }\nclass Z {}", ("Foo", "a.b.Foo")),
                ("class Node {}\nclass Sol { class In {} public static void main(String[] a) {} }", ("Sol", "Sol")),
                ("/* class X { void main */ class Main {}", ("Main", "Main"))):
            self.assertEqual(languages.java_names(source), expected)

    def test_unusable_languages_are_explained(self):
        with unittest.mock.patch.object(languages.shutil, "which", return_value=None):
            self.assertRegex(local_judge.build_program("a.kt", str(self.root), "a")[1], "没有找到 kotlinc")
        self.assertRegex(local_judge.build_program("a.pas", str(self.root), "a")[1], "不支持这种语言")
        self.assertRegex(local_judge.build_program("a.py", str(self.root), "a", grader="g.cpp")[1], "只支持 C\\+\\+")

    def test_std_language_in_packages(self):
        names = {".c": ("C", "C", "std.c"), ".java": ("Java", "Java", "Main.java"), ".py": ("Python", "Python3", "std.py"), ".kt": (None, None, "std.kt")}
        for suffix, (hustoj, other, submission) in names.items():
            with self.subTest(suffix):
                pdir = self.only_std(suffix)
                solution = ElementTree.fromstring(self.build(pdir, "hustoj")[0]["fps.xml"]).find("item/solution")
                self.assertEqual(None if solution is None else solution.get("language"), hustoj)
                files, notes = self.build(pdir, "qduoj")
                answers = json.loads(files["1/problem.json"])["answers"]
                self.assertEqual([answer["language"] for answer in answers], [other] if other else [])
                self.assertEqual(any("没有 Kotlin" in note for note in notes), suffix == ".kt")
                files, notes = self.build(pdir, "uoj")
                self.assertTrue("std.cpp" not in files and any("只收 C++ 标程" in note for note in notes))
                self.assertIn("submissions/accepted/" + submission, self.build(pdir, "domjudge")[0])
                self.assertEqual(build_hoj_package.default_languages(str(pdir)), ["C++"] + ([other] if other else []))
        self.assertEqual(build_hoj_package.default_languages(str(self.problem())), ["C++"])

    # ---------- 编译选项与各语言的时限 ----------

    SLEEPY = "import time\na, b = map(int, input().split())\ntime.sleep(0.75)\nprint(a + b)\n"
    STANDARD = "int main() { int a, b; cin >> a >> b; cout << (__cplusplus %s ? a + b : -1) << endl; }"

    def test_time_factors(self):
        std = {"std/std.cpp": "#include <iostream>\nint main() { int a, b; std::cin >> a >> b; std::cout << a + b; }\n"}
        for factors, verdict, limit in (({}, "AC", 1000), ({"timeFactors": {"java": 3}}, "AC", 1000), ({"timeFactors": {"python": 1}}, "TLE", 500)):
            for native in ("1", "0"):
                with self.subTest(factors=factors, native=native), unittest.mock.patch.dict(os.environ, AHO_NATIVE=native):
                    pdir = self.problem(count=1, files={**std, "brute.py": self.SLEEPY}, **{"time": "500ms", **factors})
                    self.run_tool("verify_solutions.py", pdir, "--no-stress", "--json", self.root / "report.json")
                    report = json.loads((self.root / "report.json").read_text(encoding="utf-8"))
                    std_result, brute = report["solutions"]
                    self.assertEqual((brute["cases"]["1.in"]["verdict"], brute["timeMs"], std_result["timeMs"], report["timeMs"]), (verdict, limit, 500, 500))
        out = self.run_tool("local_judge.py", pdir, "--source", "brute.py", "--time", 1500)[1]
        self.assertTrue("100/100" in out and "各语言相同" in out, out)

    def test_interactive_stops_at_the_cpu_time(self):
        # 经过的时间放得很宽，一直计算的程序仍由 CPU 时间终止。关闭重测，只运行一次。
        self.judging()
        (self.root / "home/retest.json").write_text('{"enabled": false}')
        pdir = self.problem(count=1, files={"data/it.cpp": INTERACTOR, "brute.cpp": "int main() { for (;;); }"}, time="2000ms",
                            judge={"type": "interactive", "interactor": "it.cpp"})
        out = self.run_tool("local_judge.py", pdir, "--source", "brute.cpp")[1]
        self.assertLess(float(re.search(r": TLE .*\(([0-9.]+)ms > 2000ms\)", out).group(1)), 3600, out)

    def test_interactive_time_factor(self):
        code = "import time\nx = int(input())\nwhile time.process_time() < 0.75: pass\nprint(x + 1, flush=True)\n"
        for factor, verdict in ((2, "AC"), (1, "TLE")):
            pdir = self.problem(count=1, files={"data/it.cpp": INTERACTOR, "brute.py": code}, time="500ms", timeFactors={"python": factor},
                                judge={"type": "interactive", "interactor": "it.cpp"})
            self.assertIn(": " + verdict, self.run_tool("local_judge.py", pdir, "--source", "brute.py")[1])

    def test_compile_options(self):
        source = "#include <iostream>\nusing namespace std;\n" + self.STANDARD
        for spec, check in (({}, "== 201402L"), ({"compile": {"cpp": "-std=c++17"}}, "== 201703L"), ({"compile": {"cpp": "-O2 -std=c++20 -static"}}, "> 201703L")):
            with self.subTest(check):
                pdir = self.problem(count=2, files={"std/std.cpp": source % check}, **spec)
                self.assertIn("100/100", self.run_tool("local_judge.py", pdir)[1])
                code, out = self.run_tool("make_data.py", pdir, "--answers")
                self.assertEqual((code, "不变 2 组" in out), (0, True), out)
                files = {"generator/gen_small.py": "import sys\nprint(int(sys.argv[1]) % 5, 1)\n", "brute.py": self.SUMS[".py"], "std/std.cpp": source % check}
                self.assertIn("没有找到反例", self.run_tool("stress_test.py", self.problem(count=2, files=files, **spec), "--rounds", 3)[1])
        optimized = "#ifdef __OPTIMIZE__\n#define OK -1\n#else\n#define OK (a + b)\n#endif\n"
        cpp = "#include <cstdio>\n" + optimized + 'int main() { int a, b; if (scanf("%d%d", &a, &b) == 2) printf("%d", OK); }\n'
        pdir = self.problem(files={"std/std.cpp": cpp, "brute.c": cpp.replace("cstdio", "stdio.h")}, compile={"cpp": "-O0"})
        for name in ("std/std.cpp", "brute.c"):
            out = self.run_tool("local_judge.py", pdir, "--source", name)[1]
            self.assertTrue("100/100" in out and "-O0 -std=c++14 -static" in out, out)

    def test_invalid_options_are_refused(self):
        for spec, message in (({"compile": {"cpp": "-Ofast"}}, "优化级别"), ({"compile": {"cpp": "-std=17"}}, "C\\+\\+ 标准"), ({"compile": {"cpp": 1}}, "应为文字"),
                              ({"timeFactors": {"cpp": 2}}, "不能写 cpp"), ({"timeFactors": {"java": 0.5}}, "1 到 10"), ({"timeFactors": 2}, "应为对象")):
            with self.subTest(message):
                self.refuse(self.problem(**spec), "luogu", message)

    def test_options_in_packages(self):
        def notes(target, **spec):
            return [note for note in self.build(self.problem(**spec), target)[1] if "倍" in note or "-std=" in note]
        for target in ("hustoj", "qduoj", "luogu", "uoj", "domjudge", "dmoj"):
            self.assertEqual(notes(target), [], target)
            self.assertEqual(len(notes(target, compile={"cpp": "-O2 -std=c++20"}, timeFactors={"java": 3})), 2, target)
            self.assertEqual(notes(target, timeFactors={"java": 1, "kotlin": 1, "python": 1}), [], target)
        self.assertEqual(notes("syncoj", compile={"cpp": "-O2 -std=c++20"}, timeFactors={"java": 3}), [])
        package = self.root / "a.zip"
        for spec, rate in (({}, 2), ({"timeFactors": {"java": 1, "python": 2.5}}, 1)):
            self.run_tool("build_package.py", self.problem(**spec), "--out", package)
            with zipfile.ZipFile(package) as archive:
                rates = load_yaml(archive.read("testdata/config.yaml").decode())["time_limit_rate"]
            self.assertEqual((rates["java"], rates["kt.jvm"], rates["py.pypy3"]), (rate, 2, 2.5 if spec else 2))
        for flags, names in (("-O2 -std=c++14", ["C++"]), ("-O2 -std=c++17", ["C++", "C++ 17 With O2"]), ("-O0 -std=c++20", ["C++", "C++ 20"]), ("-O3 -std=c++20", ["C++"])):
            out = self.run_tool("build_hoj_package.py", self.problem(compile={"cpp": flags}), "--out", package)[1]
            with zipfile.ZipFile(package) as archive:
                self.assertEqual(json.loads(archive.read("problem_P7.json"))["languages"], names)
            self.assertEqual("不能指定" in out, "O3" in flags, out)
        self.assertIn("固定把Java的时限放宽为 2 倍", self.run_tool("build_hoj_package.py", self.problem(timeFactors={"java": 3}), "--out", package)[1])

    # ---------- 一键验题 ----------

    def verify(self, files, code=0, options=(), **spec):
        """验题，返回 (输出, 报告)。files 是各份解法的主体，缺省的标程读两个数输出和。"""
        header = "#include <bits/stdc++.h>\nusing namespace std;\n"
        std = 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); }'
        for old in [*self.root.glob("sum/wrong*"), *self.root.glob("sum/brute*")]:
            old.unlink()
        pdir = self.problem(files={name: header + body if name.endswith(".cpp") else body
                                   for name, body in {"std/std.cpp": std, **files}.items()}, **{"time": "300ms", **spec})
        report = self.root / "report.json"
        report.unlink(missing_ok=True)
        run = subprocess.run([sys.executable, str(GEN / "verify_solutions.py"), str(pdir), "--json", str(report), *options],
                             capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        self.assertEqual(run.returncode, code, run.stdout + run.stderr)
        return run.stdout + run.stderr, json.loads(report.read_text(encoding="utf-8")) if report.exists() else None

    def test_verify_reports_where_each_solution_fails(self):
        python = "a, b = map(int, input().split())\nprint(a + b)\n"
        out, report = self.verify({"brute.py": python, "wrong_a.cpp": WRONG, "wrong_b.cpp": SLOW}, count=11, time="1000ms",
                                  solutions=[{"source": "wrong_a.cpp", "expect": "WA", "score": [80, 95]}])
        self.assertEqual([s["source"] for s in report["solutions"]], ["std/std.cpp", "brute.py", "wrong_a.cpp", "wrong_b.cpp"])
        self.assertEqual(report["cases"], ["%d.in" % i for i in range(1, 12)])
        verdicts = [[name for name, case in s["cases"].items() if case["verdict"] != "AC"] for s in report["solutions"]]
        self.assertEqual(verdicts, [[], [], ["1.in"], ["1.in"]])
        self.assertIn("没有写明预期结果，只确认了不能通过：wrong_b.cpp", out)
        self.assertIsNone(report["solutions"][3]["maxMs"])

    def test_verify_rejects_unexpected_results(self):
        right = 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); }'
        wrong_is = lambda **entry: [{"source": "wrong.cpp", **entry}]
        for name, files, solutions, message in (
                ("错解通过", {"wrong.cpp": right}, [], "没有在任何测试点上得到 WA 或 TLE 或 MLE"),
                ("错解只有 RE", {"wrong.cpp": CRASH}, [], "预期之外的 RE"),
                ("应 WA 却 TLE", {"wrong.cpp": SLOW}, wrong_is(expect="WA"), "预期之外的 TLE"),
                ("得分不符", {"wrong.cpp": WRONG}, wrong_is(score=50), "得分 75，预期 50"),
                ("暴力答错", {"brute.cpp": WRONG}, [], "预期之外的 WA"),
                ("标程答错", {"std/std.cpp": WRONG}, [], "预期之外的 WA"),
                ("编译失败", {"wrong.cpp": "broken"}, [], "编译失败")):
            with self.subTest(name):
                out, report = self.verify(files, code=1, solutions=solutions)
                self.assertIn(message, out)
                self.assertFalse(report["ok"])

    def test_verify_harmless_timeouts(self):
        """预期答错的错解已经答错时，个别测试点超时只提醒；会影响得分或没有答错时仍不符合预期。"""
        code = 'int main() { int a, b; scanf("%%d%%d", &a, &b); if (%s) for (volatile int i = 0;; ) i = 1; printf("%%d\\n", a + b + (%s)); }'
        wrong_is = lambda **entry: [{"source": "wrong.cpp", "expect": "WA", **entry}]
        reminder = "1 个测试点超时，不影响结论"
        out, report = self.verify({"wrong.cpp": code % ("a == 1", "a != 1")}, solutions=wrong_is())
        self.assertIn(reminder, out)
        wrong = report["solutions"][-1]
        self.assertEqual((wrong["score"], wrong["problems"], wrong["choices"], len(wrong["timeouts"]), wrong["skipped"]), (0, [], [], 1, []))
        for name, body, fields in (
                ("得分可能超过上限", ("a == 1", "a == 2"), {"score": [0, 74]}),
                ("得分可能超过预期", ("a == 1", "a != 1"), {"score": 0}),
                ("没有答错", ("a == 1", "0"), {})):
            with self.subTest(name):
                out, report = self.verify({"wrong.cpp": code % body}, code=1, solutions=wrong_is(**fields))
                self.assertIn("预期之外的 TLE", out)
                self.assertNotIn(reminder, out)
                self.assertEqual(report["solutions"][-1]["choices"], ["wide", "accept"])

    def test_verify_time_margins(self):
        pause = 'int main() { int a, b; scanf("%%d%%d", &a, &b); usleep(%d); printf("%%d\\n", a + b); }'
        out, report = self.verify({"std/std.cpp": pause % 800000, "wrong.cpp": pause % 1500000}, count=1, time="1000ms")
        self.assertTrue(report["ok"])
        self.assertIn("超过时限 1000ms 的三分之一。这是本机用时，没有换算", out)
        self.assertNotIn("只比时限慢一点", out, "强制结束的不知道慢多少")
        self.assertIn("只比时限慢一点", self.verify({"wrong.cpp": pause % 1250000}, count=1, time="1000ms", options=["--full"])[0])
        out, report = self.verify({"std/std.cpp": pause % 1100000}, 1, count=1, time="1000ms")
        self.assertRegex(out, r"\[retest\] 重测 1 个测试点，0 个没有再超时，用时 1\d\.\d 秒：1（10 次都超时）")
        self.assertEqual(batch_check.conclude("verify", 1, out, report)["retested"]["cases"], 1)
        self.assertNotIn("三分之一", self.verify({"std/std.cpp": pause % 100000}, count=1, time="1000ms")[0])

    def test_verify_caps_scores_by_kind(self):
        right = 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); }'
        kinds = lambda kind, **entry: [{"source": "wrong.cpp", "kind": kind, **entry}]
        small = "import sys\nprint(int(sys.argv[1]) % 7, 1)\n"
        # WRONG 在 11 个测试点中错一个，得 90 分左右。
        for kind, body, code, status, message in (
                ("detail", WRONG, 0, None, "符合预期"),
                ("idea", WRONG, 1, "found", "思路错误的解法不应超过 75 分"),
                ("slow", WRONG, 1, "skipped", "做法太慢的解法不应超过 75 分"),
                (None, WRONG, 0, "found", "用 kind 写明错在哪里")):
            with self.subTest(kind):
                out, report = self.verify({"wrong.cpp": body, "generator/gen_small.py": small}, code=code, count=11,
                                          solutions=kinds(kind) if kind else [])
                self.assertIn(message, out)
                self.assertEqual([entry["stress"]["status"] for entry in report["overscored"]], [status] if status else [])
                if status == "found":
                    self.assertTrue((self.root / "sum" / report["overscored"][0]["stress"]["file"]).is_file())
        out, _ = self.verify({"wrong.cpp": right}, code=1, solutions=kinds("close", expect=["AC", "TLE"]))
        self.assertIn("慢一档的解法不能满分", out)
        self.assertIn("用 keep 写明理由", out)
        out, report = self.verify({"wrong.cpp": right}, solutions=kinds("close", keep="再收紧会误伤正解"))
        self.assertIn("允许满分，理由：再收紧会误伤正解", out)
        self.assertNotIn("没有写明预期结果", out)
        self.assertEqual((report["overscored"], report["solutions"][-1]["keep"]), ([], "再收紧会误伤正解"))
        self.verify({"wrong.cpp": WRONG}, code=1, solutions=kinds("close", keep="答错不能保留"))
        out, report = self.verify({"wrong.cpp": WRONG, "generator/gen_small.py": "raise SystemExit(1)"}, code=1, count=11, solutions=kinds("idea"))
        self.assertEqual(report["overscored"][0]["stress"]["status"], "found", "已保存的反例先重跑")
        shutil.rmtree(self.root / "sum/stress")
        _, report = self.verify({"wrong.cpp": WRONG, "generator/gen_small.py": "raise SystemExit(1)"}, code=1, count=11, solutions=kinds("idea"))
        self.assertIn("生成器", report["overscored"][0]["stress"]["message"])
        self.assertIn("暴力得了满分", self.verify({"brute.cpp": right})[0])

    def judging(self, **settings):
        """在临时的数据目录中写入判断超时的设置，直到测试结束。"""
        home = self.root / "home"
        home.mkdir(exist_ok=True)
        (home / "benchmark.json").write_text(json.dumps({"referenceVersion": benchmark.VERSION, **settings}))
        change = unittest.mock.patch.dict(os.environ, {"AHO_HOME": str(home)})
        change.start()
        self.addCleanup(change.stop)

    def test_verify_stops_early_and_continues_after_a_busy_run(self):
        """一份解法在各种速度下的结论。times 是空闲时各测试点的用时，WA 与 RE 直接写结果；时限 1000ms，共 10 个测试点。"""
        class Fake:
            def __init__(self, times):
                self.pairs, self.times, self.ran, self.load = [("%d.in" % i, "") for i in range(1, len(times) + 1)], times, [], 1
                self.retest_rule = {"enabled": True, "times": 10}
                self.longest = 0

            time_of, factor_of = lambda self, _: 1000, lambda self, _: 1
            total = lambda self, verdicts: (10 * sum(verdict == "AC" for verdict in verdicts.values()), [])
            measure = lambda self: self.speed
            retestable, retest = local_judge.Evaluator.retestable, local_judge.Evaluator.retest

            def run(self, _, names, relax, wait=None):
                limit = 1000 * relax
                for name in names:
                    self.ran.append(name)
                    time = self.times[int(name[:-3]) - 1]
                    if isinstance(time, list):          # 依次给出每一次运行的用时，最后一个重复使用
                        time = time.pop(0) if len(time) > 1 else time[0]
                    verdict, ms = (time, 1) if isinstance(time, str) else ("AC", time * self.load)
                    factor, extra = wait or local_judge.stop_at()
                    stop = limit * factor + extra * 1000
                    case = local_judge.CaseResult(name, "TLE" if ms > limit else verdict, "", None if ms > stop else ms)
                    case.at_least_ms = min(ms, stop)
                    self.longest = max(self.longest, case.at_least_ms)
                    yield case

        # 用 addCleanup 而不是装饰器：judging 也这样还原，次序颠倒时会把这个值留给后面的测试。
        watch = unittest.mock.patch.dict(os.environ, {"AHO_IGNORE_BUSY": "0"})
        watch.start()
        self.addCleanup(watch.stop)
        self.judging()
        idle, busy, slow = benchmark.Sample(75.0), benchmark.Sample(150.0, 2.0, "忙"), benchmark.Sample(150.0, 2.0)

        def verify(role, times, first=idle, load=1, full=False, retest=True, **entry):
            machine = Fake(times)
            machine.retest_rule["enabled"] = retest
            self.machine = machine
            run = verify_solutions.Verification(machine, solutions.Solution("a.cpp", role, **entry), full)

            def go(speed, load):
                machine.speed, machine.load, machine.ran = speed, load, []
                run.run(None, speed)
                report = self.report = run.report
                return ("failed" if report["problems"] else "ok" if report["settled"] else "pending", solutions.score_text(report), len(machine.ran), len(run.todo()))

            return go(first, load), go

        late = [10] * 5 + [9000] * 5
        wrong = {"kind": "slow", "expect": ["TLE"]}
        self.assertEqual(verify("wrong", late, **wrong)[0], ("ok", "不超过 70 分", 8, 0), "三个超时后得分不会超过 75")
        self.assertEqual(verify("wrong", late, full=True, **wrong)[0], ("ok", "50 分", 10, 0))
        self.assertEqual(verify("wrong", late, score=[40, 60], **wrong)[0], ("ok", "不超过 60 分", 9, 0), "写了预期得分时按它判断")
        self.assertEqual(verify("wrong", ["WA"] * 10, kind="idea", expect=["WA"])[0], ("ok", "0 分", 10, 0), "没有超时就全部运行")
        self.assertEqual(verify("brute", late)[0], ("ok", "50 分", 10, 0), "暴力要全部运行，才能发现答错")
        self.assertEqual(verify("wrong", [10] * 8 + [9000] * 2, **wrong)[0], ("failed", "80 分", 10, 0))
        self.assertEqual(verify("wrong", [10] * 8 + ["RE", 9000], **wrong)[0][0], "failed")

        # 机器正忙：不确定的超时只在影响结论时复测，复测只运行这些测试点。
        first, go = verify("std", [600] * 2 + [10] * 8, busy, 2)
        self.assertEqual(first, ("pending", "至少 80 分，2 个测试点未确定", 10, 2))
        self.assertEqual(go(busy, 2), ("pending", "至少 80 分，2 个测试点未确定", 2, 2))
        self.assertEqual(go(idle, 1), ("ok", "100 分", 2, 0))
        self.assertEqual(verify("wrong", ["WA"] * 8 + [600, 10], busy, 2, kind="idea", expect=["WA"])[0],
                         ("ok", "至少 10 分，1 个测试点未确定", 10, 0), "已经答错，超时与否都不影响结论")
        self.assertEqual(verify("std", [9000] + [10] * 9, busy, 2)[0], ("failed", "90 分", 10, 0), "多等一会儿就能确定，不必复测")
        self.assertEqual(verify("std", [400] + [10] * 9, busy, 2)[0], ("ok", "100 分", 10, 1), "对错已定，只重测用时")
        self.assertEqual(verify("std", [100] + [10] * 9, busy, 2)[0], ("ok", "100 分", 10, 0), "忙时也很快，不必重测")
        self.assertEqual(verify("brute", late, busy, 2)[0], ("ok", "至少 50 分，5 个测试点未确定", 10, 0), "暴力能否超时都符合预期")
        self.assertEqual(verify("wrong", ["WA"] * 10, busy, 2, kind="idea", expect=["WA"])[0], ("ok", "0 分", 10, 0))
        self.assertEqual(verify("wrong", late, busy, 2, **wrong)[0], ("ok", "不超过 70 分", 8, 0), "慢得多的不必复测")
        first, go = verify("wrong", [10] * 5 + [1200] * 5, busy, 2, **wrong)
        self.assertEqual((first, go(idle, 1)), (("pending", "至少 50 分，5 个测试点未确定", 10, 5), ("ok", "至少 50 分，2 个测试点未确定", 3, 0)))
        # 没有标准环境：不管本机多慢，超过时限就算超时，慢做法不会通过。
        for speed in (idle, slow, benchmark.Sample(300.0, usual=300.0)):
            self.assertEqual(verify("std", [600] * 2 + [10] * 8, speed, 2)[0], ("failed", "80 分", 20, 0))
        # 超过时限就是超时，在 1.2 倍以内跑完的才重测；倍数只改变强制结束的时间与重测的范围。
        self.assertEqual(verify("std", [1000] + [10] * 9)[0], ("ok", "100 分", 10, 0))
        self.assertEqual(verify("std", [1190] + [10] * 9)[0], ("failed", "90 分", 20, 0), "缺省是 1.2 倍")
        self.assertEqual(verify("std", [[1300, 10]] + [10] * 9)[0], ("failed", "90 分", 10, 0), "强制结束的不重测")
        self.assertEqual(self.machine.longest, 1250, "到 1.2 倍强制结束，另留 50ms 启动")
        self.assertEqual(verify("wrong", [10] * 5 + [1050] * 5, **wrong)[0][0], "ok")
        self.judging(limitFactor=1.5)
        self.assertEqual(verify("std", [1400] + [10] * 9)[0], ("failed", "90 分", 20, 0))
        self.assertEqual(verify("std", [[1400, 990]] + [10] * 9)[0], ("ok", "100 分", 11, 0))
        # 设置了标准环境：按换算后的用时判断，机器正忙时按平时的速度。
        self.judging(referenceMs=75)
        slow, steady = benchmark.Sample(150.0, 2.0), benchmark.Sample(165.0, usual=165.0)
        for speed, load in ((slow, 2), (steady, 2.2), (benchmark.Sample(200.0, reason="忙", usual=165.0), 2.2)):
            self.assertEqual(verify("std", [900] + [10] * 9, speed, load)[0][0], "ok")
        self.assertEqual(verify("std", [1200] + [10] * 9, slow, 2)[0], ("failed", "90 分", 20, 0))
        self.assertEqual(verify("wrong", [10] * 5 + [1200] * 5, slow, 2, **wrong)[0][0], "ok")
        self.assertEqual(verify("std", [900] + [10] * 9, benchmark.Sample(165.0, reason="忙"), 2.2)[0][0], "pending", "不知道平时的速度")
        self.assertEqual(verify("std", [1100] + [10] * 9, benchmark.Sample(40.0))[0][0], "failed", "比标准环境快时不收紧，也不放宽")
        self.assertEqual(benchmark.Sample(40.0, usual=40.0).relax, 1)
        self.assertEqual(verify("std", [[1050, 990]] + [10] * 9, slow, 2)[0], ("ok", "100 分", 11, 0), "超过放宽后的时限才算超时")
        self.judging()
        # “只比时限慢一点”：远远超过时限的不提醒，交互题即使测到了用时也一样。
        self.assertNotIn("只比时限慢一点", str(verify("wrong", [2800] * 10, full=True, **wrong) and self.report["warnings"]))
        self.assertIn("只比时限慢一点", str(verify("wrong", [1250] * 10, full=True, **wrong) and self.report["warnings"]))
        # 能决定是否符合预期时才重测。
        rest = [10] * 9
        self.assertEqual(verify("std", [[1150, 1300, 990]] + rest)[0], ("ok", "100 分", 12, 0), "重测时被强制结束，仍可以再试")
        self.assertEqual((self.report["cases"]["1.in"]["retests"], self.machine.longest), (2, 1250))
        self.assertIn("压线通过：1（第 2 次）", self.report["warnings"][0])
        self.assertEqual(verify("std", [1100] + rest)[0], ("failed", "90 分", 20, 0), "重测 10 次都超时")
        self.assertIn("重测 10 次仍然超时：1", self.report["warnings"][0])
        self.assertEqual(verify("std", [1100] * 10)[0][2], 20, "有一个每次都超时，其他的不再重测")
        self.assertEqual(verify("std", [[1100, 990]] + rest, retest=False)[0], ("failed", "90 分", 10, 0), "关闭开关")
        self.assertEqual(verify("std", [[1100, 1100, "WA"]] + rest)[0], ("failed", "90 分", 12, 0), "重测后答错仍算答错")
        self.assertEqual(verify("std", [[525, 495]] + rest, busy, 2)[0], ("pending", "至少 90 分，1 个测试点未确定", 10, 1), "机器正忙时先待复测")
        self.assertEqual(verify("std", [[525 * 2, 1100, 495]] + rest, busy, 1)[1](idle, 1)[0], "ok", "空闲后仍超时，再重测")
        # 太慢的错解本来就应超时，不重测。测到了用时，才能提醒离时限太近，--full 会多等一会儿。
        self.assertEqual(verify("wrong", [10] * 7 + [1100] * 3, **wrong)[0], ("ok", "70 分", 10, 0))
        self.assertIn("得分会达到 100，超过上限 75", self.report["warnings"][0])
        self.assertEqual(verify("wrong", [10] * 7 + [1290] * 3, **wrong)[0], ("ok", "70 分", 10, 0))
        self.assertEqual(self.report["warnings"], [], "强制结束的不知道慢多少")
        self.assertEqual(verify("wrong", [10] * 7 + [1290] * 3, full=True, **wrong)[0], ("ok", "70 分", 10, 0))
        self.assertIn("得分会达到 100，超过上限 75", self.report["warnings"][0])
        self.assertEqual(verify("brute", [[1100, 990]] + rest, score=[90, 90])[0], ("ok", "90 分", 10, 0))
        self.assertEqual(verify("brute", [[1100, 990]] + rest, score=[100, 100])[0], ("ok", "100 分", 11, 0), "预期得分取决于它时重测")

        # 不该超时的解法超时：可以放宽界限或接受，换处理方式时沿用已有的结果。时限 1000ms，测试点依次为 AC、慢的 WA、AC。
        self.judging()
        answer = {"kind": "idea", "expect": ["WA"]}

        def choose(role, times, before, after, prefer="strict", **entry):
            machine = Fake(times)
            machine.speed, solution, seen = idle, solutions.Solution("a.cpp", role, **entry), None
            for choice in (before, after):
                self.judging(onTimeout=prefer)
                run = verify_solutions.Verification(machine, solution, False, seen, choice)
                machine.ran = []
                if run.todo():
                    run.run(None, idle)
                seen = self.report = run.report
                yield ("failed" if seen["problems"] else "ok", len(machine.ran), seen["timeouts"], seen["choices"])

        class SlowWrong(list):
            """2.in 要 2500ms 才答错；界限不够时表现为超时。"""

        original = Fake.run
        def run(machine, program, names, relax, wait=None):
            for case in original(machine, program, names, relax, wait):
                if isinstance(machine.times, SlowWrong) and case.name == "2.in" and case.verdict == "AC":
                    case.verdict = "WA"
                yield case
        Fake.run = run
        slow_wrong = SlowWrong([10, 2500, 10])
        late = ["2.in"]
        both = ["wide", "accept"]
        self.assertEqual(list(choose("wrong", slow_wrong, None, "wide", **answer)), [("failed", 3, late, both), ("ok", 1, [], [])], "只重跑超时的测试点")
        self.assertIn("放宽后没有超时：2", str(self.report["warnings"]))
        self.assertTrue(self.report["relied"])
        self.assertEqual(list(choose("wrong", slow_wrong, None, "accept", **answer)), [("failed", 3, late, both), ("ok", 0, late, [])], "接受时不用重跑")
        self.assertIn("只提醒：2", str(self.report["warnings"]))
        self.assertEqual([one[:2] for one in choose("wrong", slow_wrong, "wide", None, **answer)], [("ok", 3), ("failed", 3)], "不再放宽时全部重跑")
        self.assertEqual([one[:2] for one in choose("wrong", slow_wrong, "accept", None, **answer)], [("ok", 2), ("failed", 1)], "改回时补上没有运行的")
        self.assertEqual([one[:2] for one in choose("wrong", SlowWrong([10, 2500, "WA"]), "accept", None, **answer)], [("ok", 2), ("ok", 1)], "没有运行的答错了")
        self.assertEqual([one[:2] for one in choose("wrong", slow_wrong, None, None, prefer="wide", **answer)], [("ok", 3), ("ok", 0)], "偏好设置")
        self.assertEqual([one[:2] for one in choose("wrong", slow_wrong, "strict", None, prefer="accept", **answer)], [("failed", 3), ("ok", 0)], "单独的选择优先")
        for times, count in (([10, 1100, "WA"], 3), ([10, [1100, 990], "AC"], 4)):
            self.assertEqual(next(choose("wrong", SlowWrong(times), None, None, **answer))[:2], ("ok", count), "略超时限时重测，即使答错的测试点都超时；已经答错就不用重测")
            self.assertEqual("没有重测：2。它们现在按 0 分计，实际得分可能更高，最多 20 分" in str(self.report["warnings"]), count == 3)
        # 2.in 重测后答错，得 20 分。预期至少 30 分时它决定结论，要重测；至少 20 分时不决定。
        for low, end in ((30, ("failed", 5)), (20, ("ok", 4))):
            times = SlowWrong([10, [1100, 990], 10, "WA"])
            self.assertEqual(next(choose("wrong", times, None, None, score=[low, 40], **answer))[:2], end)
            self.assertEqual("没有重测" in str(self.report["warnings"]), low == 20)
        next(choose("wrong", SlowWrong([10, 1100, "WA", 10]), None, None, score=[30, 40], **answer))
        self.assertIn("重测 10 次仍然超时：2", str(self.report["warnings"]))
        self.assertNotIn("评测机快一点", str(self.report["warnings"]))
        every = SlowWrong([9000] * 3)
        self.assertEqual([one[0] for one in choose("wrong", every, None, "wide", **answer)], ["failed", "failed"], "放宽后仍超时")
        self.assertEqual(self.report["choices"], ["accept"])
        self.assertEqual(list(choose("std", [10, 2500], None, "wide"))[1], ("ok", 1, [], []), "标程也可以放宽")
        self.assertEqual(list(choose("std", [10, 2500], None, "accept"))[1], ("failed", 0, ["2.in"], ["wide"]), "标程不能接受超时")
        self.assertEqual(list(choose("wrong", [10] * 2 + [2500] * 8, None, "wide", **wrong))[1][0], "ok", "预期超时的解法不受影响")
        self.assertEqual(self.report["score"], 20)

    def test_choose_what_an_unexpected_timeout_means(self):
        """选择保存在题目中，验题、单独评测与批量检查都按它处理。"""
        self.judging()
        slow = "int main() { auto end = chrono::steady_clock::now() + chrono::milliseconds(500); while (chrono::steady_clock::now() < end); puts(\"x\"); }"
        out, report = self.verify({"wrong.cpp": slow}, 1, count=2, solutions=[{"source": "wrong.cpp", "kind": "idea", "expect": "WA"}])
        self.assertIn("[choose]", out)
        self.assertEqual((report["solutions"][1]["timeouts"], report["solutions"][1]["choices"]), (["1.in", "2.in"], ["wide", "accept"]))
        pdir, saved = self.root / "sum", self.root / "sum" / ".aho" / "timeouts.json"

        def run(script, *options, code=0):
            done = subprocess.run([sys.executable, str(GEN / script), *map(str, options)], capture_output=True, text=True, encoding="utf-8",
                                  env={**os.environ, "PYTHONIOENCODING": "utf-8"})
            self.assertEqual(done.returncode, code, done.stdout + done.stderr)
            return done.stdout + done.stderr

        self.assertIn("只重跑 1 份解法的 2 个测试点", run("verify_solutions.py", pdir, "--on-timeout", "wrong.cpp=wide"))
        self.assertEqual(json.loads(saved.read_text()), {"wrong.cpp": "wide"})
        judged = run("local_judge.py", pdir, "--source", pdir / "wrong.cpp")
        self.assertIn("超过 900ms 算超时，到 1080ms 强制结束", judged)
        self.assertNotIn("TLE", judged)
        run("verify_solutions.py", pdir, "--on-timeout", "default", code=1)
        self.assertEqual(json.loads(saved.read_text()), {})
        batch = ("batch_check.py", "--root", self.root, "--steps", "verify", "--failed", "--on-timeout")
        self.assertIn("不该超时却超时的解法", run(*batch[:5], code=1))
        self.assertNotIn("没有通过：", run(*batch, "accept"))
        self.assertEqual(json.loads(saved.read_text()), {"wrong.cpp": "accept"})
        run(*batch, "default", code=1)
        for option, text in (("no.cpp=wide", "没有这份解法"), ("std/std.cpp=accept", "标程不能接受超时"), ("wrong.cpp=x", "方式应为")):
            self.assertIn(text, run("verify_solutions.py", pdir, "--on-timeout", option, code=1))
        self.judging(onTimeout="wide")
        run("verify_solutions.py", pdir)
        self.judging(onTimeout="wide", wideFactor=1.3)
        run("verify_solutions.py", pdir, code=1)

    def test_retest_rule(self):
        with tempfile.TemporaryDirectory() as home, unittest.mock.patch.dict(os.environ, {"AHO_HOME": home}):
            path = os.path.join(home, "retest.json")
            for text, rule in (("", (True, 10)), ('{"enabled": false}', (False, 10)), ('{"times": 3, "percent": 5}', (True, 3)),
                               ('{"times": 0}', (True, 10)), ("[]", (True, 10))):
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)
                self.assertEqual(tuple(local_judge.retest_rule().values()), rule, text)

    def test_verify_converts_times(self):
        self.assertIsNone(self.verify({})[1]["solutions"][0]["convertedMs"], "没有标准环境时不换算")
        self.judging(referenceMs=75)
        _, report = self.verify({})
        factor, std = report["machine"]["factor"], report["solutions"][0]
        self.assertAlmostEqual(std["convertedMs"], std["maxMs"] * factor, delta=0.2)
        with tempfile.TemporaryDirectory() as home, unittest.mock.patch.dict(os.environ, {"AHO_HOME": home}):
            self.script("benchmark.py", "--set-reference", 1500)
            self.assertEqual(benchmark.reference_ms(), 150)
            self.script("benchmark.py", "--reset")
            self.assertIsNone(benchmark.reference_ms())
            self.script("benchmark.py", "--limit-factor", 1.5)
            self.assertEqual((benchmark.limit_factor(), benchmark.rules()), (1.5, [1.5, None]))
            self.assertIn("超过时限算超时，到 1.5 倍强制结束。没有设置标准环境", benchmark.rule_text())
            with open(benchmark.settings_path(), "w", encoding="utf-8") as f:
                json.dump({"limitFactor": 1.5, "referenceMs": 72.5}, f)
            self.assertEqual(benchmark.rules(), [1.5, None], "旧版基准程序的用时不能使用")
            self.assertIn("请重新提交 benchmark.cpp", benchmark.rule_text())
            self.script("benchmark.py", "--set-reference", 750)
            self.assertEqual(benchmark.rules(), [1.5, 75])
            machine = benchmark.Machine.__new__(benchmark.Machine)
            machine.flags, machine.samples = "", [benchmark.Sample(75.0), benchmark.Sample(76.0)]
            self.assertFalse(machine.report()["busy"])
            self.assertEqual([machine._compare(wall, True)[0] for wall in [40.0] + [75.0] * 9], [1] * 10, "偶尔一次特别快，不影响平时的速度")
            self.assertEqual([machine._compare(wall, False)[0] for wall in (80.0, 150.0, 300.0, 150.0)], [1, 2, 4, 2])
            machine.samples = [benchmark.Sample(150.0, 2.0)] * 2
            self.assertIn("本机现在比平时慢 2.0 倍", machine.report()["message"])
            self.assertEqual((machine.report()["busy"], machine.report()["factor"]), (False, 0.5), "稳定地慢不算正忙")
            machine.samples = [benchmark.Sample(75.0), benchmark.Sample(150.0)]
            self.assertFalse(machine.report()["busy"], "设置了 AHO_IGNORE_BUSY")
            with unittest.mock.patch.dict(os.environ, {"AHO_IGNORE_BUSY": ""}):
                self.assertTrue(machine.report()["busy"], "前后速度变化很大")
            machine.samples = []
            self.assertIsNone(machine.report())

    def test_batch_jobs_setting(self):
        with tempfile.TemporaryDirectory() as home, unittest.mock.patch.dict(os.environ, {"AHO_HOME": home}):
            for text, jobs in (('{"batchJobs": 3}', 3), ('{"batchJobs": 0}', os.cpu_count()), ('{"batchJobs": true}', os.cpu_count()), ("[]", os.cpu_count())):
                with open(os.path.join(home, "panel.json"), "w", encoding="utf-8") as f:
                    f.write(text)
                self.assertEqual(batch_check.default_jobs(), jobs, text)

    def test_batch_summary_lists_a_problem_once(self):
        def result(status, unfinished=False):
            return {"status": status, "message": status, "unfinished": unfinished, "warnings": []}

        results = {("a", "verify"): result("未通过", True), ("b", "verify"): result("待复测", True), ("c", "verify"): result("待复测", True),
                   ("d", "verify"): result("通过", True), ("a", "stress"): result("通过"), ("b", "stress"): result("未通过"),
                   ("c", "stress"): result("通过"), ("d", "stress"): result("通过")}
        lines, message = batch_check.summarize(["verify", "stress"], list("abcd"), results, {})
        text = "\n".join(lines)
        failed, pending = text.split("没有通过：")[1].split("机器正忙，待复测")
        self.assertEqual([name for name in "abcd" if "- %s，" % name in failed], ["a", "b"])
        self.assertEqual([name for name in "abcd" if "- %s：" % name in pending], ["c", "d"])
        self.assertIn("2 题没有通过", message)

    def test_batch_summary_separates_unsupported_steps(self):
        def result(status, message=""):
            return {"status": status, "message": message, "warnings": []}

        with tempfile.TemporaryDirectory() as pdir:
            with open(os.path.join(pdir, "spec.json"), "w", encoding="utf-8") as f:
                json.dump({"judge": {"type": "interactive"}}, f)
            self.assertEqual(batch_check.missing_reason(pdir, "stress"), batch_check.NO_STRESS)
        results = {("a", "verify"): result("通过"), ("a", "stress"): result("不适用", batch_check.NO_STRESS),
                   ("b", "verify"): result("通过"), ("b", "stress"): result("缺少", "没有暴力解法")}
        lines, message = batch_check.summarize(["verify", "stress"], ["a", "b"], results, {})
        text = "\n".join(lines)
        self.assertIn("缺少文件，没有检查：\n\n- 对拍没有做，没有暴力解法（1 题）：b", text)
        self.assertIn("不适用，不需要处理：\n\n- 对拍，这种题型不支持对拍（1 题）：a", text)
        self.assertEqual(message, "共 2 题：1 题全部通过，0 题没有通过，1 题缺少文件，有的步骤没有做")

    def test_verify_answer_bound(self):
        for text, value in (("2*10^5 * 10^9", 2 * 10 ** 14), ("5000*4999*4998/6", 5000 * 4999 * 833), ("(1e9+7)^2-1", (10 ** 9 + 7) ** 2 - 1)):
            self.assertEqual(answer_bound.evaluate(text), value)
        for text in ("", "1 2", "(2", "x", "1/0", "-3", "9^9^9", "10^99999"):
            with self.subTest(text), self.assertRaises(answer_bound.BoundError):
                answer_bound.evaluate(text)
        for answer, code, message in (
                ({"max": "10^19"}, 1, "超出 long long 的上限"),
                ({"max": "10^19", "type": "__int128"}, 0, "答案可以超过 long long，但 data/ 中最大只有"),
                ({"max": "10^10"}, 0, "答案可以超过 int"),
                ({"max": 1}, 1, "答案超过填写的上界 1"),
                ({"max": 5000}, 0, "请核对 answer.max"),
                ({"max": 500}, 0, "请核对 answer.max"),
                ({"max": 10 ** 18}, 1, "请写成字符串"),
                ({"max": "1", "type": "double"}, 1, "answer.type 应为")):
            with self.subTest(answer):
                out, report = self.verify({}, code=code, answer=answer)
                self.assertIn(message, out)
                self.assertEqual(report["answer"]["ok"], code == 0)
        self.assertNotIn("请核对", self.verify({}, answer={"max": 499})[0])
        self.assertIsNone(self.verify({}, answer={"type": "big"})[1]["answer"])

    def test_check_asks_for_lemon_files_only_when_started(self):
        pdir = self.problem(judge={"type": "interactive", "interactor": "it.cpp"}, files={"data/it.cpp": INTERACTOR})
        check = lambda: subprocess.run([sys.executable, str(GEN.parent / "tools/check_problem.py"), str(pdir)], capture_output=True,
                                       text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"}).stdout
        self.assertNotIn("grader.cpp", check())
        self.assertNotIn("interact.h", check())
        (pdir / "data/interact.h").write_text("int ask(int);\n")
        self.assertIn("还缺少 data/grader.cpp", check())
        (pdir / "data/__grader.cpp").write_text("int main() {}\n")
        self.assertNotIn("LemonLime", check())

    def test_verify_interactor_survives_an_early_exit(self):
        std = "int main() { int x; cin >> x; cout << x + 1 << endl; }"
        body = ('#include "testlib.h"\n#include <csignal>\n#include <iostream>\nint main(int c, char **v) { %s registerInteraction(c, v); '
                'int s = inf.readInt(); std::cout << s << std::endl; %s if (ouf.readInt() != s + 1) quitf(_wa, "no"); quitf(_ok, "ok"); }')
        ignore = "signal(SIGPIPE, SIG_IGN);"
        for start, middle, message in (("", "", "SIGPIPE"), (ignore, "if (ouf.seekEof()) for (;;);", "没有结束"),
                                       (ignore, 'if (ouf.seekEof()) quitf(_fail, "eof");', "报告题目有错"),
                                       (ignore, 'if (ouf.seekEof()) quitf(_ok, "eof");', "判为通过"), (ignore, "", None)):
            with self.subTest(message):
                out, report = self.verify({"std/std.cpp": std, "data/it.cpp": body % (start, middle)}, code=1 if message else 0,
                                          count=1, judge={"type": "interactive", "interactor": "it.cpp"})
                self.assertEqual(report["interactor"]["ok"], message is None)
                self.assertIn(message or "全部符合预期", out)

    def test_verify_checks_the_configuration(self):
        for entry, message in (({"source": "none.cpp"}, "不存在"), ({"source": "../x.cpp"}, "不在题目目录内"), ({}, "source"),
                               ({"source": "std/std.cpp", "expect": "OK"}, "expect"), ({"source": "std/std.cpp", "role": "x"}, "role"),
                               ({"source": "std/std.cpp", "score": [9, 1]}, "score"), ({"source": "std/std.cpp", "kind": "idea"}, "kind"),
                               ({"source": "std/std.cpp", "role": "wrong", "kind": "slow", "keep": "理由"}, "keep"),
                               ({"source": "std/std.cpp", "role": "wrong", "kind": "close", "keep": " "}, "keep")):
            with self.subTest(entry):
                self.assertIn(message, self.verify({}, code=1, solutions=[entry])[0])

    # ---------- Hydro、HOJ 与 LemonLime ----------

    def script(self, name, *args):
        run = subprocess.run([sys.executable, str(GEN / name), *map(str, args)], capture_output=True, text=True,
                             encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        return run.stdout

    def packed(self, pdir, kind):
        out = self.root / (kind + ".zip")
        self.script("build_%s.py" % kind, pdir, "--out", out)
        self.script("verify_%s.py" % kind, out)
        with zipfile.ZipFile(out) as archive:
            return {name: archive.read(name).decode() for name in archive.namelist()}

    def hydro(self, pdir):
        return self.packed(pdir, "package")["testdata/config.yaml"].splitlines()

    def hoj(self, pdir):
        return json.loads(self.packed(pdir, "hoj_package")["problem_P7.json"])

    def lemon(self, *problems):
        """导出整场比赛，返回 (题目列表, 数据目录, 输出)。"""
        log = self.script("export_lemon.py", "--contest", "C", "--no-zip", "--force-cdf", "--out", self.root, "--problems", *problems)
        path = self.root / "C" / "C.cdf"
        return json.loads(path.read_text(encoding="utf-8"))["tasks"] if path.exists() else [], self.root / "C" / "data", log

    def test_failed_lemon_export_keeps_the_previous_one(self):
        """checker 编译失败时，上次导出的目录与用户保存过的比赛文件保持不变。"""
        broken = self.problem(judge={"spj": True, "checker": "chk.cpp"}, files={"data/chk.cpp": "int main() { return oops; }"})
        folder = self.root / "C"
        folder.mkdir()
        (folder / "C.cdf").write_text("saved by the user")
        before = sorted(path.name for path in self.root.iterdir())
        done = subprocess.run([sys.executable, str(GEN / "export_lemon.py"), "--contest", "C", "--out", str(self.root), "--problems", str(broken)],
                              capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"})
        self.assertEqual(done.returncode, 1)
        self.assertIn("checker 编译失败", done.stderr)
        self.assertEqual((folder / "C.cdf").read_text(), "saved by the user")
        self.assertEqual(sorted(path.name for path in self.root.iterdir()), before)

    def test_checker_may_quote_any_bytes(self):
        """checker 引用选手输出的乱码时仍是答案错误，不是评测出错。"""
        checker = '#include <cstdio>\nint main() { fprintf(stderr, "found \\xff\\xfe"); return 1; }\n'
        pdir = self.problem(count=1, judge={"spj": True, "checker": "chk.cpp"}, files={"data/chk.cpp": checker, "std/std.cpp": "int main() {}\n"})
        log = subprocess.run([sys.executable, str(GEN / "local_judge.py"), str(pdir)], capture_output=True, text=True, encoding="utf-8",
                             env={**os.environ, "PYTHONIOENCODING": "utf-8"}).stdout
        self.assertRegex(log, r"1\.in: WA .*found")

    def mixed_subtasks(self):
        return self.problem(count=5, subtasks=[
            {"score": 41, "type": "sum", "cases": self.cases(1, 2)},
            {"score": 59, "if": [1], "cases": self.cases(3, 5)},
        ])

    def test_hydro_samples_do_not_replace_test_data(self):
        """Hydro 把 data/sample/ 也写进测试数据，同名样例会覆盖测试点。"""
        pdir, package = self.problem(), self.root / "sum.zip"
        (pdir / "sample" / "1.in").write_text("5 5\n")
        subprocess.run([sys.executable, str(GEN / "build_package.py"), str(pdir), "--out", str(package)], check=True, capture_output=True)
        with zipfile.ZipFile(package) as archive:
            self.assertEqual([archive.read(name) for name in ("testdata/1.in", "additional_file/1.in")], [b"1 1\n", b"5 5\n"])
            self.assertFalse([name for name in archive.namelist() if name.startswith("data/sample/")])
        verify = [sys.executable, str(GEN / "verify_package.py"), str(package)]
        self.assertEqual(subprocess.run(verify, capture_output=True).returncode, 0)
        with zipfile.ZipFile(package, "a") as archive:
            archive.writestr("data/sample/1.in", "5 5\n")
        self.assertNotEqual(subprocess.run(verify, capture_output=True).returncode, 0)

    def test_hydro_takes_the_checker_from_either_folder(self):
        """checker 放在 checker/ 时也要进 testdata/，检查题目也不能说缺少。"""
        spec = {"judge": {"spj": True, "checker": "spj.cpp"}}
        pdir, package = self.problem(**spec), self.root / "sum.zip"
        build = [sys.executable, str(GEN / "build_package.py"), str(pdir), "--out", str(package)]
        check = [sys.executable, str(GEN.parent / "tools" / "check_problem.py"), str(pdir)]
        self.assertNotEqual(subprocess.run(build, capture_output=True).returncode, 0)
        self.assertIn("缺少 checker", subprocess.run(check, capture_output=True, encoding="utf-8").stdout)
        (pdir / "checker").mkdir()
        for name in ("spj.cpp", "tools.h", "notes.txt"):
            (pdir / "checker" / name).write_text("// %s\n" % name)
        subprocess.run(build, check=True, capture_output=True)
        with zipfile.ZipFile(package) as archive:
            self.assertEqual(archive.read("testdata/spj.cpp"), b"// spj.cpp\n")
            self.assertIn("testdata/tools.h", archive.namelist())
            self.assertNotIn("testdata/notes.txt", archive.namelist())
        self.assertNotIn("缺少 checker", subprocess.run(check, capture_output=True, encoding="utf-8").stdout)

    def test_acm_samples_do_not_publish_test_data(self):
        """按题通过的题目缺省不把 data/6 作为大样例公开。"""
        samples = [sys.executable, str(GEN / "package_samples.py"), "--problems"]
        for mode, expected in (("traditional", True), ("acm", False)):
            pdir = self.problem(count=6, judge={"mode": mode})
            subprocess.run([*samples, str(pdir)], check=True, capture_output=True)
            with zipfile.ZipFile(pdir / "additional_file" / "sum_samples.zip") as archive:
                self.assertEqual("3.in" in archive.namelist(), expected, mode)
        # 以前生成的题面仍引用大样例时要提醒，否则选手找不到文件。
        done = subprocess.run([*samples, str(pdir)], check=True, capture_output=True, encoding="utf-8")
        self.assertNotIn("仍写着大样例", done.stdout)
        with (pdir / "problem.md").open("a", encoding="utf-8") as statement:
            statement.write("\n## 样例 3\n\n见选手目录下的 sum/3.in 与 sum/3.out。\n")
        done = subprocess.run([*samples, str(pdir)], check=True, capture_output=True, encoding="utf-8")
        self.assertIn("仍写着大样例", done.stdout)
        subprocess.run([*samples, str(pdir), "--big-points", "2"], check=True, capture_output=True)
        with zipfile.ZipFile(pdir / "additional_file" / "sum_samples.zip") as archive:
            self.assertEqual(archive.read("3.in"), b"2 1\n")

    def test_blind_review_ignores_code_syntax(self):
        """代码块中的括号是语法；代码块以外仍然检查。"""
        folder = self.root / "blind" / "solution"
        folder.mkdir(parents=True)
        review = [sys.executable, str(GEN / "blind_review.py"), "--problem", str(folder.parent)]
        code = '```cpp\nfreopen("a.in", "r", stdin);\nif (n == 2 || !!x) f();\n```\n'
        (folder / "solution.md").write_text("逆序对不再增加。\n\n" + code, encoding="utf-8")
        done = subprocess.run(review, capture_output=True, encoding="utf-8")
        self.assertEqual(done.returncode, 0, done.stdout)
        (folder / "solution.md").write_text(code + "数据由（生成器）给出。\n", encoding="utf-8")
        self.assertNotEqual(subprocess.run(review, capture_output=True).returncode, 0)

    def test_hydro_file_io_uses_filename(self):
        lines = self.hydro(self.problem(io={"type": "file", "input": "a.in", "output": "a.out"}))
        self.assertIn("filename: a", lines)
        self.assertNotIn("inputFile", "".join(lines))
        pdir = self.problem(io={"type": "file", "input": "a.in", "output": "b.out"})
        run = subprocess.run([sys.executable, str(GEN / "build_package.py"), str(pdir), "--check"], capture_output=True)
        self.assertNotEqual(run.returncode, 0)

    def test_hydro_subtask_types(self):
        types = [line.strip() for line in self.hydro(self.mixed_subtasks()) if "type:" in line]
        self.assertEqual(types, ["type: sum", "type: min"])
        lines = self.hydro(self.problem(type="acm"))
        self.assertEqual([line.strip() for line in lines if "type:" in line or "score:" in line],
                         ["score: 100", "score: 100", "type: min"])

    def test_hoj_scores_follow_its_group_rules(self):
        average = self.hoj(self.problem(judgeCaseMode="subtask_average", subtasks=[
            {"score": 30, "cases": self.cases(1, 2)}, {"score": 70, "cases": self.cases(3, 4)}]))
        self.assertEqual(average["problem"]["judgeCaseMode"], "subtask_average")
        self.assertEqual([c["score"] for c in average["samples"]], [30, 30, 70, 70])
        payload = self.hoj(self.mixed_subtasks())
        self.assertEqual(payload["problem"]["judgeCaseMode"], "subtask_lowest")
        self.assertEqual([(c["score"], c["groupNum"]) for c in payload["samples"]],
                         [(21, 1), (20, 2), (59, 3), (59, 3), (59, 3)])
        self.assertEqual(payload["problem"]["ioScore"], 100)

    def test_extra_statement_sections_reach_every_oj(self):
        """题面模板可以增加小节，拆分题面的打包器不能把它们丢掉。"""
        pdir = self.problem()
        text = STATEMENT.replace("## 输入格式", "## 背景\n\nEXTRA-BEFORE\n\n## 输入格式", 1) + "\n## 命题人的话\n\nEXTRA-AFTER\n"
        (pdir / "problem.md").write_text(text, encoding="utf-8")
        problem = self.hoj(pdir)["problem"]
        self.assertIn("EXTRA-BEFORE", problem["description"])
        self.assertIn("EXTRA-AFTER", problem["hint"])
        # SyncOJ、洛谷、UOJ 与 DMOJ 的包不含题面。
        for target in ("hustoj", "qduoj", "domjudge"):
            with self.subTest(target):
                content = b"".join(self.build(pdir, target)[0].values()).decode("utf-8", "replace")
                self.assertIn("EXTRA-BEFORE", content)
                self.assertIn("EXTRA-AFTER", content)

    PARTS = """# 求和

## 题目背景

P-BACKGROUND

## 题目描述

求和。

```text
## 样例解释 9
```

## 输入格式

两个数。

## 输出格式

一个数。

## 样例输入 1

```
1 1
```

## 样例输出 1

```
2
```

## 样例解释 1

P-EXPLANATION

### 细节

P-DETAIL

## 样例 3

P-BIG

## 数据范围

P-RANGE

| 测试点 | $n$ | 特殊性质 |
|---|---|---|
| $1\\sim 4$ | P-TABLE | A |

特殊性质 A：P-PROPERTY。

时间限制：1.5s；空间限制：256MB。

## 说明与澄清

P-NOTES

## 来源

P-SOURCE
"""

    def test_statement_parts_can_be_left_out(self):
        """每一部分只影响自己，固定的部分与代码块不受影响。"""
        marks = {"background": ["P-BACKGROUND"], "explanation": ["P-EXPLANATION", "P-DETAIL"], "bigSamples": ["P-BIG"],
                 "table": ["P-TABLE", "P-PROPERTY"], "limits": ["时间限制"], "notes": ["P-NOTES"], "来源": ["P-SOURCE"]}
        self.assertEqual([part["key"] for part in statement_parts.list_parts(self.PARTS, {})], list(marks))
        self.assertTrue(all(part["present"] and part["shown"] for part in statement_parts.list_parts(self.PARTS, {})))
        self.assertEqual(statement_parts.visible_text(self.PARTS, {}), self.PARTS)
        for key in marks:
            with self.subTest(key):
                text = statement_parts.visible_text(self.PARTS, {"statement": {"hide": [key]}})
                for other, words in marks.items():
                    for word in words:
                        self.assertEqual(word in text, other != key, word)
                for word in ("求和。", "## 样例解释 9", "## 样例输出 1", "P-RANGE"):
                    self.assertIn(word, text)
        self.assertEqual(statement_parts.setting_errors({"statement": {"hide": ["table", "来源"], "misleading": True, "trap": "wrong.cpp"}}), [])
        for wrong in ([], {"hide": "table"}, {"hide": ["输入格式"]}, {"misleading": 1}, {"trap": 3}, {"show": []}):
            self.assertEqual(len(statement_parts.setting_errors({"statement": wrong})), 1, wrong)

    def test_left_out_parts_reach_no_package(self):
        hidden = ["explanation", "table", "来源"]
        for hide, seen in (([], True), (hidden, False)):
            pdir = self.problem(statement={"hide": hide}, files={"problem.md": self.PARTS})
            package = self.root / "sum.zip"
            subprocess.run([sys.executable, str(GEN / "build_package.py"), str(pdir), "--out", str(package)], check=True, capture_output=True)
            with zipfile.ZipFile(package) as archive:
                texts = {"hydro": archive.read("problem.md").decode("utf-8")}
            texts["hoj"] = json.dumps(self.hoj(pdir), ensure_ascii=False)
            texts["pdf"] = build_statement_pdf.load_problem(str(pdir))["md"]
            for target in ("hustoj", "qduoj", "domjudge"):
                texts[target] = b"".join(self.build(pdir, target)[0].values()).decode("utf-8", "replace")
            for target, text in texts.items():
                with self.subTest(target, hide=hide):
                    for word in ("P-EXPLANATION", "P-TABLE", "P-SOURCE"):
                        self.assertEqual(word in text, seen, word)
                    self.assertIn("P-RANGE", text)
            self.assertEqual((pdir / "problem.md").read_text(encoding="utf-8"), self.PARTS)

    def test_misleading_explanation_needs_a_caught_solution(self):
        wrong = "#include <cstdio>\nint main() { int a, b; scanf(\"%d %d\", &a, &b); printf(\"%d\\n\", 2 * a); }\n"
        std = wrong.replace("2 * a", "a + b")
        files = {"problem.md": self.PARTS, "std/std.cpp": std, "wrong_double.cpp": wrong, "solution/solution.md": "# 求和\n"}
        check = lambda pdir: subprocess.run([sys.executable, str(GEN.parent / "tools" / "check_problem.py"), str(pdir)], capture_output=True, encoding="utf-8").stdout
        verify = lambda pdir: subprocess.run([sys.executable, str(GEN / "verify_solutions.py"), str(pdir), "--no-stress"], capture_output=True, encoding="utf-8").stdout

        self.assertNotIn("误导", check(self.problem(files=files)))
        self.assertIn("没有写明引向哪份错解", check(self.problem(files=files, statement={"misleading": True})))
        self.assertIn("不是解法清单中的错解", check(self.problem(files=files, statement={"misleading": True, "trap": "std/std.cpp"})))
        self.assertIn("样例解释设为不显示", check(self.problem(files=files, statement={"misleading": True, "hide": ["explanation"]})))
        chosen = {"statement": {"misleading": True, "trap": "wrong_double.cpp"}, "solutions": [{"source": "wrong_double.cpp", "kind": "idea"}]}
        pdir = self.problem(files=files, **chosen)
        self.assertIn("请重新验题", check(pdir))
        verify(pdir)
        # a = b = 1 时恰好正确，其余三个测试点答错。
        self.assertEqual(misleading.trap_state(str(pdir), chosen)["status"], "caught")
        self.assertNotIn("误导向样例解释：", check(pdir))
        self.assertEqual(len(misleading.solution_errors(str(pdir), "先排序。")), 1)
        self.assertEqual(misleading.solution_errors(str(pdir), "样例解释只在 a = b 时成立。"), [])
        for number in range(2, 5):
            (pdir / "data" / ("%d.in" % number)).write_text("%d %d\n" % (number, number))
            (pdir / "data" / ("%d.out" % number)).write_text("%d\n" % (2 * number))
        self.assertEqual(misleading.trap_state(str(pdir), chosen)["status"], "unverified")
        verify(pdir)
        self.assertEqual(misleading.trap_state(str(pdir), chosen)["status"], "alive")

    def test_default_memory_is_the_same_everywhere(self):
        pdir = self.problem()
        spec = json.loads((pdir / "spec.json").read_text())
        del spec["memory"]
        (pdir / "spec.json").write_text(json.dumps(spec))
        self.assertIn("256m", "".join(line for line in self.hydro(pdir) if "memory" in line))
        self.assertEqual(self.hoj(pdir)["problem"]["memoryLimit"], 256)
        self.assertEqual(self.lemon(pdir)[0][0]["testCases"][0]["memoryLimit"], 256)
        self.assertEqual(build_statement_pdf.load_problem(str(pdir), None)["memory"], "256 MiB")

    def test_limits_are_read_the_same_everywhere(self):
        for time, memory, ms, mb in (("1.5s", "1g", 1500, 1024), (2000, "0.5GiB", 2000, 512), ("250", "262144k", 250, 256)):
            with self.subTest(time=time, memory=memory):
                pdir = self.problem(time=time, memory=memory)
                config = "".join(self.hydro(pdir))
                self.assertIn("time: %dms" % ms, config)
                self.assertIn("memory: %dm" % mb, config)
                payload = self.hoj(pdir)["problem"]
                self.assertEqual((payload["timeLimit"], payload["memoryLimit"]), (ms, mb))
                case = self.lemon(pdir)[0][0]["testCases"][0]
                self.assertEqual((case["timeLimit"], case["memoryLimit"]), (ms, mb))
                problem = oj_targets.load_problem(str(pdir))
                self.assertEqual((problem.time_ms, problem.memory_mb), (ms, mb))

    def test_unreadable_limits_are_refused(self):
        pdir = self.problem(time="1 分钟", memory="1t")
        self.refuse(pdir, "domjudge", "time 的时间限制无法识别.*memory 的内存限制无法识别")
        for script in ("build_package.py", "build_hoj_package.py", "local_judge.py"):
            done = subprocess.run([sys.executable, str(GEN / script), str(pdir)], cwd=self.root, capture_output=True, text=True)
            self.assertNotEqual(done.returncode, 0, script)
            self.assertIn("内存限制无法识别: 1t", done.stdout + done.stderr, script)
        check = subprocess.run([sys.executable, str(GEN.parent / "tools" / "check_problem.py"), str(pdir)], capture_output=True, encoding="utf-8")
        self.assertNotEqual(check.returncode, 0)
        self.assertIn("内存限制无法识别: 1t", check.stdout)

    def test_failed_build_keeps_the_previous_package(self):
        target = self.root / "sum.zip"
        target.write_text("old")
        with self.assertRaises(RuntimeError), spec_support.replacing(str(target)) as partial:
            Path(partial).write_text("half")
            raise RuntimeError
        self.assertEqual(target.read_text(), "old")
        with spec_support.replacing(str(target)) as partial:
            Path(partial).write_text("new")
        self.assertEqual(target.read_text(), "new")
        self.assertEqual([path.name for path in self.root.iterdir()], ["sum.zip"])

    def test_hoj_interactor_source(self):
        pdir = self.problem(judge={"type": "interactive", "interactor": "it.cpp"}, files={"data/it.cpp": INTERACTOR})
        payload = self.hoj(pdir)
        self.assertEqual((payload["judgeMode"], payload["problem"]["spjCode"]), ("interactive", INTERACTOR))

    def test_lemon_scores_and_io(self):
        scores = [10, 20, 30, 40]
        task = self.lemon(self.problem(cases=[{**c, "score": s} for c, s in zip(self.cases(1, 4), scores)]))[0][0]
        self.assertEqual([c["fullScore"] for c in task["testCases"]], scores)
        self.assertTrue(task["standardInputCheck"] and task["standardOutputCheck"])
        task = self.lemon(self.problem(io={"type": "file", "input": "a.in", "output": "a.out"}))[0][0]
        self.assertFalse(task["standardInputCheck"] or task["standardOutputCheck"])
        self.assertEqual((task["inputFileName"], task["outputFileName"]), ("a.in", "a.out"))

    def test_lemon_subtasks(self):
        tasks, data, log = self.lemon(self.mixed_subtasks())
        self.assertEqual([(c["fullScore"], len(c["inputFiles"])) for c in tasks[0]["testCases"]], [(21, 1), (20, 1), (59, 3)])
        self.assertEqual((data / "sum" / "sum5.in").read_text(), "5 1\n")
        self.assertIn("依赖", log)

    def test_lemon_checker_and_interactive(self):
        tasks, data, _ = self.lemon(self.problem(judge={"spj": True, "checker": "chk.cpp"}, files={"data/chk.cpp": CHECKER}))
        self.assertEqual((tasks[0]["comparisonMode"], (data / "sum" / "chk.cpp").read_text()), (5, CHECKER))
        self.assertTrue((data / tasks[0]["specialJudge"]).is_file())
        pdir = self.problem(judge={"type": "interactive", "interactor": "it.cpp"}, files={"data/it.cpp": INTERACTOR})
        tasks, _, log = self.lemon(pdir, DEMO)
        self.assertEqual([task["sourceFileName"] for task in tasks], ["demo"])
        self.assertIn("未导出 sum", log)
        for name in ("grader.cpp", "interact.h"):
            (pdir / "data" / name).write_text("int add(int, int);\n")
        task = self.lemon(pdir)[0][0]
        self.assertEqual((task["taskType"], task["grader"]), (2, "sum/__grader.cpp"))


class YamlLite(unittest.TestCase):
    def test_reads_exported_and_handwritten_files(self):
        text = """# 注释
pid: P1001
title: 'it''s 题目'
tag: &ref_0
  - 图论
  - "a\\tb"
again: *ref_0
empty:
ratio: 1.5
content: >-
  第一行
  接着

  第二段
code: |
  if x:
    # 不是注释
  end
subtasks:
- score: 30
  if: [1, 2]
  cases:
    - {input: 1.in, output: "1.out"}   # 行内
    - input: 2.in
      output: 2.out
-   score: 70
    type: min
"""
        self.assertEqual(yaml_lite.load(text), {
            "pid": "P1001", "title": "it's 题目", "tag": ["图论", "a\tb"], "again": ["图论", "a\tb"], "empty": None, "ratio": 1.5,
            "content": "第一行 接着\n第二段", "code": "if x:\n  # 不是注释\nend\n",
            "subtasks": [
                {"score": 30, "if": [1, 2], "cases": [{"input": "1.in", "output": "1.out"}, {"input": "2.in", "output": "2.out"}]},
                {"score": 70, "type": "min"},
            ],
        })
        self.assertIsNone(yaml_lite.load("# 只有注释\n"))

    def test_rejects_what_it_cannot_read(self):
        for text in ("a: 1\na: 2\n", "a: !!python/none x\n", "a: *b\n", "a: [1, 2\n", "a: 'x\n", "a:\n\tb: 1\n",
                     "a: b: c\n", "a: 1\n---\nb: 2\n", "? a\n: b\n", "<<: x\n", "a: " + "[" * 99 + "\n"):
            with self.subTest(text=text), self.assertRaises(yaml_lite.YamlError):
                yaml_lite.load(text)


if __name__ == "__main__":
    unittest.main()
