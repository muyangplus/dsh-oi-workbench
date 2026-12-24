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

import build_statement_pdf  # noqa: E402
import local_judge  # noqa: E402
import markdown_html  # noqa: E402
import oj_targets  # noqa: E402
import spec_support  # noqa: E402
import verify_oj_package  # noqa: E402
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

    def test_local_judge_interactive(self):
        spec = {"judge": {"type": "interactive", "interactor": "it.cpp"}, "files": {"data/it.cpp": INTERACTOR}, "count": 1, "time": "500ms"}
        # interactor 先给出 secret，答案是 secret + 1；直接读到题目输入的程序会多读一个数
        self.assertIn("100/100", self.judge("int main() { int x; cin >> x; cout << x + 1 << endl; int y; assert(!(cin >> y)); }", **spec))
        noisy = 'int main() { int x; cin >> x; for (int i = 0; i < 200000; i++) fputs("log\\n", stderr); cout << x + 1 << endl; }'
        self.assertIn("100/100", self.judge(noisy, **spec))
        self.assertIn(": WA", self.judge("int main() { int x; cin >> x; cout << 0 << endl; for (;;) cin >> x; }", **spec))
        self.assertIn(": TLE", self.judge("int main() { for (;;); }", **spec))
        self.assertIn(": TLE", self.judge("int main() { int x; cin >> x; usleep(700000); cout << x + 1 << endl; }", **spec))
        self.assertIn(": RE", self.judge("int main() { int x; cin >> x; cout << x + 1 << endl; return 3; }", **spec))

    # ---------- 一键验题 ----------

    def verify(self, files, code=0, **spec):
        """验题，返回 (输出, 报告)。files 是各份解法的主体，缺省的标程读两个数输出和。"""
        header = "#include <bits/stdc++.h>\nusing namespace std;\n"
        std = 'int main() { int a, b; scanf("%d%d", &a, &b); printf("%d\\n", a + b); }'
        for old in [*self.root.glob("sum/wrong*"), *self.root.glob("sum/brute*")]:
            old.unlink()
        pdir = self.problem(files={name: body if name.endswith(".py") else header + body
                                   for name, body in {"std/std.cpp": std, **files}.items()}, **{"time": "300ms", **spec})
        report = self.root / "report.json"
        report.unlink(missing_ok=True)
        run = subprocess.run([sys.executable, str(GEN / "verify_solutions.py"), str(pdir), "--json", str(report)],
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

    def test_verify_time_margins(self):
        pause = 'int main() { int a, b; scanf("%%d%%d", &a, &b); usleep(%d); printf("%%d\\n", a + b); }'
        out, report = self.verify({"std/std.cpp": pause % 500000, "wrong.cpp": pause % 1100000}, count=1, time="1000ms")
        self.assertTrue(report["ok"])
        self.assertIn("超过时限 1000ms 的三分之一", out)
        self.assertIn("只比时限慢一点", out)
        self.assertNotIn("三分之一", self.verify({"std/std.cpp": pause % 100000}, count=1, time="1000ms")[0])

    def test_verify_checks_the_configuration(self):
        for entry, message in (({"source": "none.cpp"}, "不存在"), ({"source": "../x.cpp"}, "不在题目目录内"), ({}, "source"),
                               ({"source": "std/std.cpp", "expect": "OK"}, "expect"), ({"source": "std/std.cpp", "role": "x"}, "role"),
                               ({"source": "std/std.cpp", "score": [9, 1]}, "score")):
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
