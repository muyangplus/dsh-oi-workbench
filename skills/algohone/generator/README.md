# 生成器与本地评测（generator/）

本文说明 `generator/` 中各脚本的参数、输入与产物，包括打包、评测、数据、整场比赛与盲审。
命令中的路径以技能目录为基准，PowerShell 中同样可以使用正斜杠。

## 使用

```bash
# Hydro 包
python generator/build_package.py examples/demo --out P01.zip
python generator/verify_package.py P01.zip

# HOJ 包
python generator/build_hoj_package.py examples/demo --out P01-hoj.zip
python generator/verify_hoj_package.py P01-hoj.zip

# 其他 OJ：syncoj / hustoj / qduoj / luogu / uoj / domjudge / dmoj
python generator/build_oj_package.py examples/demo --target luogu --out P01-luogu.zip
python generator/verify_oj_package.py P01-luogu.zip --target luogu

# 本地评测（C++ 按 spec.json 的 compile.cpp 编译，其他语言见 languages.py），不写 --source 时评测标程
python generator/local_judge.py examples/demo

# 一键验题：运行标程、暴力解法与全部错误解法，核对 spec.json 中的预期结果
python generator/verify_solutions.py examples/demo

# 批量检查：对整个题库校验、验题、对拍与检查题目，可以中断后继续
python generator/batch_check.py <题库目录>

# 原题查重：检查 similar.txt 是否脱敏，列出查重网站，不联网
python generator/find_similar.py examples/demo

# 题目审查（可选）：取得审查要求，保存与查看结果
python generator/review_problem.py examples/demo --plan --items statement,difficulty,mistakes
python generator/review_problem.py examples/demo --save review.json

# 故事卡生成
python generator/story_card.py --title 登山选拔 --topic 最长上升子序列 --characters "队长:冷面王" --output story.md

# 连续剧情/连载连续性检查
python generator/story_continuity.py templates/story.yaml
python generator/story_continuity.py --all <剧本仓库目录>

# 构建整场比赛：完整样例、整卷 PDF、Lemon 数据、Hydro 与 HOJ 题目包
python generator/build_contest.py --contest LKCP --problems <题目目录>... --story-dir <故事目录> --out dist

# 按描述文件生成整场比赛
python generator/generate_contest.py --manifest contest.json

# 验证 checker 与 interactor：标程应通过，错误程序应被卡住
python generator/validate_spj.py --problem <题目目录>

# 校验 reference/ 中的全部参考题
python generator/build_all_reference.py
# 构建并校验它们的 Hydro 与 HOJ 题目包
python generator/build_all_reference.py --build --out tmp/reference-zips

# 盲审：代码发布前审读仓库文本
python generator/blind_review.py --release
# 盲审：生成题目文件后审读该题目目录
python generator/blind_review.py --problem examples/demo
```

## 题目目录结构

```text
P01/
├── spec.json      # 配置（title/pid/tags/time/memory/subtasks/judgeCaseMode/fileIO/...）
├── problem.md     # 题面 Markdown
├── data/          # 隐藏测试数据 1.in/1.out（必需）
├── sample/        # 样例（可选）
├── std/           # 标程（可选）
└── solution/      # 题解（可选）
```

## spec.json 示例（OI 部分分，双 OJ 通用）

```json
{
  "title": "合并果子",
  "pid": "P1001",
  "tags": ["贪心", "堆"],
  "time": "1000ms",
  "memory": "256m",
  "stackLimit": 256,
  "type": "oi",
  "judgeCaseMode": "default",
  "languages": ["C++"],
  "cases": [
    {"input": "1.in", "output": "1.out", "score": 5},
    {"input": "2.in", "output": "2.out", "score": 5}
  ],
  "compile": {"cpp": "-O2 -std=c++14 -static"}
}
```

## 生成物布局

### Hydro（build_package.py）

| zip 内路径 | 导入行为 |
|---|---|
| `problem.yaml` | 标题/pid/标签/难度 |
| `problem.md` | 题面内容 |
| `testdata/config.yaml` | 评测配置：time/memory/subtasks/checker |
| `testdata/*.in/.out` | 测试数据 |
| `additional_file/*` | 附加文件，包括 `sample/` 中的样例。不能放进 `data/sample/`，Hydro 会用它覆盖同名的测试点 |
| `std/*` | 导入为 AC 评测记录 |
| `solution/*` | 题解 |

### HOJ（build_hoj_package.py）

以 HOJ 官方「导出题目」zip 格式为基准：

```text
P01-hoj.zip
├── problem_P1001.json   # HOJ 导入 JSON（judgeMode/languages/samples/tags/problem/codeTemplates）
└── problem_P1001/       # 测试数据 1.in/1.out ... + info（官方导出必需）
```

- `problem_P1001/` 内必须包含 `info`（mode/judgeCaseMode/version/testCasesSize/testCases，
  每个测试点含 outputMd5/outputSize/allStrippedOutputMd5/EOFStrippedOutputMd5）。
- `problem.hint` 默认自动填充题面 `## 数据范围` 小节（也可在 spec.json 用 `hint` 覆盖），
  导入后显示在 HOJ 题目的「提示」区。
- `verify_hoj_package.py` 检查：info 存在、info.testCases 与 samples 一致、outputMd5 匹配、
  samples 文件存在、OI 总分 100、judgeMode/judgeCaseMode 合法、problem 关键字段齐全。

### 其他 OJ（build_oj_package.py）

| `--target` | 包内容 | 题面 | 分值与 subtask | testlib checker | 交互题 |
|---|---|---|---|---|---|
| `syncoj` | 原生格式 `syncoj-problems.json` + `<标识>/testdata.zip` | 不携带 | 分值与捆绑，不支持依赖 | 有 | 有 |
| `hustoj` | FPS 格式 `fps.xml` | 有 | 不携带 | 有，自动调整参数顺序 | 不支持 |
| `qduoj` | `1/problem.json` + `1/testcase/` | 有 | 逐点分值，不支持捆绑 | 不支持 | 不支持 |
| `luogu` | 数据 + `config.yml` + `checker.cpp` | 需手动粘贴 | 分值与分组，取最小值和依赖需在网页设置 | 有 | 不支持 |
| `uoj` | 数据 + `problem.conf` + `chk.cpp` | 需手动粘贴 | 分值、捆绑与依赖 | 有 | 不支持 |
| `domjudge` | ICPC 题目包 | 有，HTML | 全部通过才算对 | 有，自动转换 | 有，自动转换 |
| `dmoj` | `<编号>/init.yml` + `data.zip` | 需手动填写 | 分值、捆绑与依赖 | 有 | 有 |

- 数据按评测顺序重新编号，从 `1.in` 开始。
- 除 SyncOJ 外都不能写编译选项与各语言的时限，与缺省不同或题目写了 `timeFactors` 时给出提示。
  Hydro 写入 `time_limit_rate`；HOJ 的 `languages` 加上对应的 C++ 版本，倍数固定为 2。
- 求和型 subtask 拆成单个测试点；`max` 型不支持；ACM 模式按全部通过得 100 分处理。
- 除 SyncOJ 外都只支持标准输入输出，`io.type=file` 的题目会报错。
- 会改变评测结果的差异报 `[error]` 且不生成文件；其余差异以 `[note]` 列出，需要在导入后处理。
- checker 与 interactor 必须使用 testlib；HUSTOJ、DOMjudge 与 DMOJ 的包已并入 `testlib.h`。
- 这些包由用户在网页上导入，格式依据各 OJ 的公开文档与解析代码。
  UOJ 社区版、QDUOJ、DOMjudge 与 DMOJ 在本地搭建的实例上导入并评测过，HUSTOJ 与洛谷尚未在真实实例上验收。
- 整场构建加 `--also luogu uoj` 可同时生成这些包；`--also syncoj` 把整场比赛写进一个包。

#### SyncOJ

直接生成 SyncOJ 自己的 `syncoj-judge` 格式，导入时不经过其他 OJ 格式的转换。

| `spec.json` 设置 | SyncOJ 中的结果 | 最低版本 |
|---|---|---|
| 默认 | 传统题，标准输入输出 | 0.2.0 |
| `io.type=file` | 传统题，文件读写，文件名照写 | 0.2.0 |
| `judge.checker` | testlib checker，连同同目录的头文件与 `testlib.h` | 0.2.0 |
| `subtasks`、`judge.mode=acm` | 捆绑的子任务；求和型拆成单点 | 0.2.0 |
| `judge.compare` | 比较方式 `trailing_spaces`、`trailing_newlines`、`strict` | 0.5.0 |
| `judge.type=interactive` + `judge.interactor` | 交互题，评测机要使用 isolate 沙箱 | 0.5.0 |
| `judge.type=grader` + `judge.grader` | 函数交互题，`grader.cpp` 与同目录的头文件一起写入 | 0.5.0 |
| `judge.type=answer_only` | 提交答案题，答案文件名为 `<标识>1.out` 起 | 0.5.0 |

- 只有包里用到 0.5.0 的功能时才写格式版本 2，其余写版本 1。低于 0.5.0 的 SyncOJ 会拒绝整个版本 2 的包。
- 题目标识是选手的目录与源文件名：文件读写题取输入文件的主名，其余取题目目录名，不合规时取 `pid`。
- `compile.cpp` 会写成该题的编译参数，其中标准与优化级别以外的参数只有 SyncOJ 使用。不写时使用 SyncOJ 的默认参数 `-O2 -std=c++14`。
- 题面、样例、附件、subtask 依赖与 `stackLimit` 没有对应的位置，不会写入。
- `judge.type=grader` 与 `answer_only`、非默认的 `judge.compare` 不能打包到 Hydro、HOJ 等 OJ，会报错；LemonLime 支持函数交互题。

## 盲审（blind_review.py）

找出脱离上下文、读者看不懂的表述，只检查文字，不评估题目。请独立的审题者评估题目见[题目审查](#题目审查review_problempy)。发布代码前与生成题目文件后各运行一次：

```bash
# 代码发布前：扫仓库用户面向文本
python generator/blind_review.py --release
# 生成题目文件后：审读题目目录（problem.md / solution / spec.json 等）
python generator/blind_review.py --problem <题目目录>
# 通用：审读指定文件/目录；--fix 只做安全修复（去行尾空白/BOM）
python generator/blind_review.py <路径>...
```

检查项：

- 无上下文内部语境泄漏：括号里带“批次 + 数字”的注解、批次数字后带冒号的标题、
  “版本号相关内部措辞”、按内部路线图文档分批推进的表述，以及 changelog / ROADMAP / v0.x 版本号等；
- 硬件规格泄漏：CPU 型号、主频数值、内存规格、核开关特性、评测机器硬件信息等；
- 无上下文时间/事件注解：形如“某某后固定”“某某定稿”的括号注解；
- 题目文件内部术语泄漏：spec.json / 生成器 / 对拍 / 击杀矩阵 / 本地评测 / 打包 等；
- 占位 / 半成品残留：TODO / TBD / FIXME / XXX / 待补充 / 待完善 / 占位 等（路线图条目内 TODO 豁免）；
- 编码问题（非法 UTF-8 / 替换符 / NUL）、行尾空白、异常重复标点、以“，：、；”收尾的未完句。

退出码：发现问题返回 1（发布/打包前应清零）；BOM 仅提示、不阻断。

## 本地评测（local_judge.py）

- 编译：`g++ -O2 -std=c++14 -static`，标准与优化级别取自 `compile.cpp`，见 `spec_support.py` 的 `resolve_compile`。
  checker、interactor、校验程序与生成器总是用这一组
- 时限：C 与 C++ 用 `time`，其他语言乘以 `timeFactors` 中的倍数，缺省都是 2；写了 `--time` 时各语言都用它。
  倍数在 Python 中计算，两种评测实现收到的时限相同
- 超时：用时达到判断超时的界限就终止，判 TLE，界限见[怎样判断超时](#怎样判断超时benchmarkpy)
- 重测：超过时限、但在 1.2 倍以内跑完的测试点最多重测 10 次，有一次没有超过时限就按那一次的结果，并提醒压线通过；被强制结束的不重测。
  有一个测试点每次都超时，之后的跳过重测。开关与次数保存在数据目录的 `retest.json`，用 `algohone config retest` 与 `retest-times` 修改
- 支持 stdio 与 `spec.json` 中的 `fileIO`
- 输出比较：OI 全文比较（过滤行末空格及文末换行）
- 逐点输出 AC/WA/TLE/MLE/RE 与得分
- 计分：逐点相加；`acm` 模式全部通过才得分；`subtasks` 按 `type` 取最低（`min`，缺省）、求和（`sum`）或最高（`max`），
  依赖的子任务全部通过后才计分
- 内存：峰值超过题目的 `memory` 时判 MLE；Windows 上不检查
- 支持 testlib checker（`judge.checker`）与交互题 interactor（`judge.interactor`）：
  自动加 `-I generator/testlib`；内置 testlib.h v0.9.41（MIT，见 `testlib/README.md`）
- Windows 本地时间仅参考；正式时限以目标 OJ 的评测机为准
- 启动程序与比较大输出由 C++ 加速内核 `native_core.cpp` 完成，首次使用时自动编译并缓存。
  Windows 上、编译失败或设置 `AHO_NATIVE=0` 时改用 Python 实现，结论相同，每个测试点约多 20 毫秒

## 导入题目包（import_package.py）

```bash
python generator/import_package.py problems.zip                      # 每道题在当前目录下新建一个目录
python generator/import_package.py poly.zip --out problems --name sum --language english
```

- 自动识别 Hydro、HOJ 与 Polygon，一个包可以含多道题；`--format` 可以指定格式，不符时报错。
- `--name` 指定目录名，只能用于含一道题的包；`--language` 指定题面语言，默认优先中文。
- 不运行包里的程序，不覆盖已有目录，失败的题目不留下半成品。只要有一道题失败，退出码就是 1。
- 需要人工处理的内容以 `[note]` 列出，同时写入题目的 `import/report.txt`；没有对应位置的文件在 `import/files/`。
- 跳过包里的链接与越界路径；超过 50000 个文件或解压后超过 4 GB 时拒绝。

## 一键重造数据（make_data.py）

```bash
python generator/make_data.py examples/demo             # 重新生成全部输入，再用标程生成答案
python generator/make_data.py examples/demo --dry-run   # 只报告哪些测试点会变化
python generator/make_data.py examples/demo --answers   # 保留现有输入，只重算答案
```

生成器按下面的顺序确定：

1. `spec.json` 的 `generator`，可以是一个文件，也可以逐点写明命令：

   ```json
   "generator": [
     {"run": "generator/gen_all.py"},
     {"run": "generator/gen_tree.cpp 100000 7", "input": "21.in"}
   ]
   ```

   没有 `input` 的命令一次写出多个测试点，第一个参数是输出目录，`run` 中的参数接在后面；有 `input` 的命令只生成这个测试点，内容写到标准输出。
2. `generator/gen.py` 或 `gen.cpp`。
3. `generator/` 中唯一的 `gen*.py` 或 `gen*.cpp`，不计 `gen_small`。

- 手工编写的输入放在 `generator/manual/`，文件名就是测试点名，例如 `26.in`。
- C++ 生成器可以使用 testlib。
- 生成器必须固定随机种子。每次都运行两遍，结果不同就停止。
- 生成器在题目的临时副本中运行，把数据写到当前目录或脚本旁边 `data/` 的旧生成器不用修改。
- 有 `validator.cpp` 时，全部输入合法后才生成答案。
- `spec.json` 引用的测试点没有生成，或 `data/` 中有生成器没有给出的输入时停止，不会丢掉手工数据。
- 全部成功后才写入 `data/`。有变化的旧文件先备份到 `data-backup/<时间>/`，不进入题目包；没有变化的文件不改写。
- 交互题的答案文件由生成器一起写出，其他题目的答案总是取自标程。样例与附件不会改动。
- 退出码：0 成功，1 失败；失败时输出 `[error]`，没有 `[result]`，`data/` 保持原样。

## 数据合法性校验（validate_data.py）

```bash
python generator/validate_data.py examples/demo
```

- 用题目根目录的 `validator.cpp` 检查 `data/` 与 `sample/` 中的每个 `.in`，任何一个不合法时退出码为 1。
- 没有 `validator.cpp` 时只给出 `[note]`，退出码为 0，打包不受影响。
- 校验程序使用 testlib，以 `registerValidation(argc, argv)` 开头，以 `inf.readEof()` 结尾。空格与换行必须和题面格式完全一致。
- `validator.group()` 是测试点名（`data/7.in` 为 `"7"`），用来检查各档的范围与特殊性质；为空时必须按总体范围检查。
- `[warn] data/ 中没有取到` 列出没有达到总体上下界的变量，样例不计入。变量名不能含数字；
  确实取不到的界，在名字前（下界）或后（上界）加 `~`，例如 `inf.readInt(1, n, "~k")`。

## 自动对拍（stress_test.py）

```bash
python generator/stress_test.py examples/demo                          # 标程与暴力，1 万轮
python generator/stress_test.py examples/demo --source wrong_int.cpp   # 寻找能击杀错解的数据
```

- 小数据由 `generator/gen_small.py`（或 `gen_small.cpp`）生成：第一个参数是种子，向标准输出写一组输入。
- 有 `validator.cpp` 时每组数据先经过校验，不合法就停止并指出种子。
- 反例保存为 `stress/<程序名>-<种子>.in`、`.ans`（参考程序的输出）与 `.out`（被测程序的输出），保留找到的最短一组。
  它们写进 `stress/.gitignore`，不会被 git 提交；自己放进 `stress/` 的数据和自己写的 `.gitignore` 不受影响。
  不会自动加入 `data/`，也不进入题目包。下次运行先重跑已保存的反例。
- `--rounds`、`--seed`、`--seconds`（缺省最多运行 120 秒）、`--reference`、`--generator` 见 `--help`。
- 退出码：0 没有反例，1 找到反例或无法对拍；无法对拍时输出 `[error]`，没有 `[result]`。
- 支持文件读写与 checker，不支持交互题、函数交互题与提交答案题。不检查内存限制，用时只用来发现死循环。
- Python 写的生成器与解法由常驻的解释器运行，每轮在新的进程中从头执行，不必改写成 C++。Windows 上仍逐轮启动。

## 批量检查（batch_check.py）

```bash
python generator/batch_check.py <题库目录>                                 # 校验、验题、对拍、检查题目
python generator/batch_check.py <题库目录> --steps data,validate,verify    # 重造数据后再校验与验题
python generator/batch_check.py <题库目录> --failed                        # 只重跑上次没有通过或待复测的
python generator/batch_check.py <题目目录> <题目目录> --steps stress --rounds 1000 --jobs 2
```

- 步骤总是按 `data`、`validate`、`verify`、`stress`、`check` 的次序，一步做完全部题目再做下一步。`data` 会改写 `data/`，不在缺省的步骤中。
- `--jobs` 是最多同时处理的题数。验题要测用时，总是逐题进行，期间不运行别的检查。
- 每做完一题就保存。中断后再运行同一条命令，已经通过、之后没有改动的跳过，没有通过的重做；`--rerun` 全部重做。
- `--failed` 只重跑上次没有通过、无法运行或待复测的，上次通过的一律沿用，更新工具后也不重做；之后改动过的在表中注明，不算“全部通过”。
- 验题时有不该超时的解法超时，做完后在汇总中列出。`--on-timeout wide` 或 `accept` 对它们一起选择，与 `--steps verify --failed` 一起用时只处理没有通过的。
- 机器正忙时留下的“待复测”在全部题目验完后复测一次，仍然忙就留到下次，再次运行只重跑这些测试点。
- 这次没有做的检查，以前的结果没有通过或已过期时，这道题单独列出，不算“全部通过”，不影响退出码。
- 汇总表写入 `<题库目录>/.aho/batch.md`，各步的完整输出写入 `<题目目录>/.aho/batch-<步骤>.log`，`--json` 给出供程序读取的结果。
- 缺少校验程序、生成器、暴力解法或小数据生成器的步骤记为“缺少”，不算失败。交互题等题型不支持对拍，记为“不适用”，不影响“全部通过”。
- 退出码：0 没有失败，1 有题目没有通过、待复测或无法运行，130 中断。
- 它逐题调用各个脚本，依赖它们的退出码、`[result]`、`[warn]`、`[error]` 与 `verify_solutions.py --json`，修改这些输出时要一并核对。

## 一键验题（verify_solutions.py）

```bash
python generator/verify_solutions.py examples/demo
python generator/verify_solutions.py examples/demo --no-stress          # 错解得分过高时不自动对拍
python generator/verify_solutions.py examples/demo --full               # 不提前停止，测出超时的实际用时
python generator/verify_solutions.py examples/demo --stress-seconds 60  # 每份错解最多对拍 60 秒，缺省 20
```

- 解法的查找方式、预期结果与类别 `kind` 见 `solutions.py` 开头，各类最多得多少分见 `specs/data-design.md` 的“得分标准”。
- 得分过高的错解在最后单独列出。思路或细节有错的，自动拿它与标程对拍，反例存入 `stress/`；太慢的做法答案正确，不对拍。
- 交互题会试一次选手程序立即退出，interactor 崩溃、5 秒内没有结束、判为通过或报告 `_fail` 时算失败。
- 填写了 `answer` 时核对[答案上界](#答案上界answer_boundpy)，没有通过时算失败。
- `--jobs` 限制编译与对拍的线程数。评测总是逐份进行，不受影响。
- 错解出现超时，并且剩下的测试点不会让它得分过高时，跳过剩下的，因此看不到它们可能出现的其他结果。
  `--full` 运行全部测试点，并在超时后多等一会儿，测出实际用时。
- 超时的测试点，通过与否会决定这份解法是否符合预期时才重测，因此太慢的错解不会靠重测通过。
  预期会答错（WA）的错解已经答错，超时的测试点按答对与按答错计算都符合要求时，也不重测，提醒中写明没有重测与最多可能得多少分。
- 预期会答错（WA）的错解已经在其他测试点上答错，并且超时的测试点都按答对计算时，得分仍符合预期得分与上限，超时就只提醒。
- 其他预期中没有 TLE 的解法超时后怎么办，由偏好设置决定：`strict`（缺省，算不符合预期）、`wide`（时限放宽到 3 倍）或 `accept`（错解与暴力只提醒），
  用 `algohone config on-timeout`、`wide-factor` 修改。`--on-timeout wrong.cpp=wide` 只为一份解法选择，保存在 `.aho/timeouts.json`，`default` 为清除。
  题目没有改动时，放宽只重跑超时的测试点。是否放宽或接受由用户决定，不要替用户选择。
- 机器正忙时，可能影响结论的超时记为“待复测”。题目没有改动时再次运行，只重跑这些测试点；`--rerun` 全部重做。
- 退出码：0 全部符合预期，1 有不符合的，3 没有不符合的，但还有待复测的。

## 怎样判断超时（benchmark.py）

```bash
python generator/benchmark.py                        # 显示现在的判断方式，并测一次本机速度，约一秒
python generator/benchmark.py --limit-factor 1.5     # 到时限的 1.5 倍才强制结束
python generator/benchmark.py --set-reference 1450   # 设置标准环境
python generator/benchmark.py --reset                # 清除标准环境
```

- 用时超过时限就算超时。在时限的 1.2 倍以内跑完的可以重测，有一次没有超过时限就算通过；到 1.2 倍还没有跑完就强制结束，不重测。
  倍数可以修改，只决定强制结束的时间与重测的范围，不放宽时限。
- 没有标准环境时（缺省），用本机实测的用时，不按本机快慢换算。
- 设置了标准环境时，按换算后的用时判断：本机更慢时，时限按同样的倍数放宽；更快时不收紧。上面的规则不变。
- 标准环境是正式评测的机器：把 `benchmark.cpp` 当作普通程序提交到 OJ，时限设为 10 秒，再把显示的毫秒数填给 `--set-reference`。它的计算量变化后，以前填写的用时失效，按没有标准环境处理并提示重新填写。
- 换算是估计值，两台机器的快慢之比因程序而异，结论仍以 OJ 为准。
- 交互题按选手程序的 CPU 时间判断，等待 interactor 的时间不算，经过的时间不能超过时限的三倍再加一秒。Windows 上测不到 CPU 时间，用经过的时间。
- 分不到完整的核心、其他程序占用一半以上的核心，或评测期间速度变化很大时，提醒机器正忙。速度稳定、只是比平时慢很多时不算正忙，只提醒。
- 设置保存在 `~/.algohone/benchmark.json`，面板与 `algohone config` 修改的是同一个文件。修改后以前的验题结果会重新做。
- 设置环境变量 `AHO_IGNORE_BUSY=1` 时不判断机器是否正忙，也不换算。


## 比对这台电脑的速度（speed_check.py）

```bash
python generator/speed_check.py [--json]
```

- 运行 `speed_check.cpp` 约两秒，与内置标准环境比较整数运算、内存访问、排序与 STL、读写数据四类用时，输出慢几倍。
- 不保存设置，也不改变怎样判断超时。`algohone speed` 与面板的引导按结果给出倍数的建议。

## 答案上界（answer_bound.py）

`spec.json` 写明按题面范围推算的答案上界，由 `tools/check_problem.py` 与一键验题核对：

```json
"answer": { "max": "2*10^5 * 10^9", "type": "long long" }
```

- `max` 是输出中整数绝对值的上界，可以写算式，支持 `+ - * / ^`、括号与 `1e9`。超过 2^53 的数要写成字符串。
- `type` 是标程保存答案的类型：`int`、`unsigned int`、`long long`（缺省）、`unsigned long long`、`__int128` 或 `big`。`big` 表示高精度，可以不写 `max`。
- 上界超出类型范围，或 `data/`、`sample/` 中有答案超过上界时，检查失败。
- 上界超过 `int` 或 `long long`，数据中却没有这么大的答案时，提醒补极限数据。
- 上界是 `data/` 中最大答案的 100 倍以上时，提醒核对上界是否填错，或补答案更大的数据。
- 只核对最终答案，不核对中间结果。

## 检查结果（check_state.py）

`verify_solutions.py`、`validate_data.py` 与 `stress_test.py` 结束时，把结论与输入文件的指纹写入题目目录的 `.aho/`。
`tools/check_problem.py` 据此提醒已过期或没有通过的结果，也可以单独查看：

```bash
python generator/check_state.py <题目目录>
```

- 指纹取自检查开始之前，运行期间的改动也会让结果过期。
- `spec.json` 只比较影响结果的字段，例如 `time`、`cases` 与 `solutions`。
- 其他脚本可以用其中的 `take_snapshot` 与 `changed_files` 判断一组文件是否改动过，用法见文件开头。

## 题目审查（review_problem.py）

审查由 agent 或出题人按 `specs/problem-review.md` 进行，脚本给出要求与题目现状，检查报告格式并保存结果，不判断题目好坏。

```bash
python generator/review_problem.py <题目目录>                                  # 查看上次的结果
python generator/review_problem.py <题目目录> --plan --items difficulty,limits  # 审查要求、题目现状与报告格式
python generator/review_problem.py <题目目录> --save review.json                # 保存结果，- 表示标准输入
python generator/review_problem.py <题目目录> --plan --items blind [--out <目录>] # 盲审：只导出题面，交给独立的审题者
```

- 各项都可以单独选：`statement`、`difficulty`、`mistakes`、`idea`、`scores`、`limits`、`blind`。不写 `--items` 时为前三项。
- 结果按项合并到 `.aho/review.json`，每一项各自判断是否过期，不影响 `tools/check_problem.py` 的结果。
- 错解是否被数据卡住取自最近一次验题。思路与实现类的错解要 WA，复杂度类要 TLE 或 MLE，否则显示为没有按预期的方式出错。
- 报告有误时列出全部问题，不保存，退出码为 1。
- 多道题的盲审用 `blind_batch.py`，规则与单题相同：

```bash
python generator/blind_batch.py export <题库目录> --out <目录> --group 5   # 分组导出题面，各组要说的话在 prompts.md
python generator/blind_batch.py save <题库目录>                            # 保存交回的报告并汇总，--from 指明在哪里查找报告
python generator/blind_batch.py summary <题库目录> --json blind.json       # 只汇总，另存一份供程序读取
```

- 汇总表写入 `<题库目录>/.aho/blind.md`。`export` 跳过已有结果的与正在等报告的题目，`--redo` 全部重新导出。
- 要求中不列出现有难度，保存以后才显示对照。
- 盲审由 `statement_pack.py` 导出题面，不含难度、标签、标程、题解与测试数据。最近一次导出记录在 `.aho/blind.json`，
  报告中的 `id` 要与它相同；是否过期与导出时的题面比较。选了 `blind` 时其余的项要等盲审保存以后再取得要求。

## 完整样例、整卷 PDF 与 Lemon

```bash
# 完整样例打包：additional_file/<题>_samples.zip 平铺 1/2/3 + 更新题面引用
python generator/package_samples.py --problems examples/demo --story-dir <故事题面目录> --combined samples.zip

# 整卷 PDF：官方风格封面信息表/注意事项/页眉页脚/样例行号
python generator/build_statement_pdf.py --contest "LKCP" --subtitle "2026 第二轮认证" \
    --problems examples/demo --story-dir <故事题面目录> --out paper.pdf

# Lemon 评测机比赛数据：<比赛>.cdf + data/<题>/<题><编号>.in/.out + source/std 选手
python generator/export_lemon.py --contest LKCP --problems examples/demo --out dist/lemon
# 可自定义 .cdf 的 contestTitle 与文件名（默认 contestTitle=--contest，文件=<contest>.cdf）
python generator/export_lemon.py --contest LKCP --contest-title "LKCP 非专业级软件能力认证" \
    --cdf-name LKCP2026.cdf --problems examples/demo --out dist/lemon
```

封面的表格、注意事项、缺省副标题与级别取自[模板预设](../specs/user-content.md)，`--preset <预设>` 指定另一套，
`python generator/presets.py --preset <预设>` 查看它的内容。按题通过的预设在封面上列出题号、名称与限制，不列文件名与测试点。

合并题解：

```bash
python generator/merge_solutions.py --contest LKCP --problems <题目目录>... --out dist
```

- 读取每题的 `solution/solution.md`，按给出的顺序各成一章，原有标题整体降级，不要求固定的小节。
- 输出 `<比赛>-题解.md`；题解引用的图片复制到 `<比赛>-题解图片/`。装有 XeLaTeX 时同时生成 `<比赛>-题解.pdf`，`--skip-pdf` 不生成。
- 缺题解的题保留一章并写明暂缺，同时输出 `[warn]`；全部没有题解时报错。
- PDF 只能插入 PNG、JPEG 与 PDF 图片。排版失败时保留 Markdown 并说明原因。

约定：

- **完整样例 zip 平铺**：`1.in/1.out`、`2.in/2.out`、`3.in/3.out`，无大/小样例子目录、无 readme；
  样例 3 为大样例：有 `sample/3.*` 时直接使用，否则取 `data/6`，也可以用 `--big-points` 指定。
  题面已有样例 3 时保留原文，明确指定大样例时才改写。
- **PDF 大样例引用**：`见选手目录下的 <题>/3.in 与 <题>/3.out。`
  给出 `--big-ranges` 时再写该样例满足哪些测试点的约束条件。
- **Lemon 目录**：`<contest>.cdf`（LemonLime 比赛文件）+ `data/<英文题名>/<英文题名><编号>.in/.out`
  + `source/std/<英文题名>.cpp`（std 选手）。

## 导入 OJ

- Hydro：网页「从 Hydro 导入」或 `python hydro-bridge/publish_problem.py`
- HOJ：后台「题目管理 → 导入题目」或 `python hoj-bridge/publish_problem.py`

## 赛后分析（analyze_contest.py）

```bash
python generator/analyze_contest.py 成绩.csv --problems <题目目录>...
python hydro-bridge/fetch_results.py --base <实例> --user <账号> --contest <网址或 id> --out results.json
python generator/analyze_contest.py results.json --problems <题目目录>... --json report.json
```

- 读取 `.csv`、`.xlsx` 成绩表，或两个 bridge 的 `fetch_results.py` 取回的 `.json`。成绩表的格式：每行一名选手，每题一列得分，
  逐点结果用 `<题目列名>#<序号>` 列。
- `--problems` 按比赛顺序给出题目目录，用来显示测试点名称并统计子任务；`--columns` 指定得分列，`--full` 指定每题满分，缺省为 100。
- `--scores 文件` 另外写出每个人的用户名与各题得分率，供面板的多场分析使用，`--account` 指定用户名所在的列；`fetch_results.py` 取成绩时要加 `--names`。
  这些文件含有个人信息，不要放进题目目录或提交到 git。
- 以 `[note]` 列出偏难（平均低于满分的 20%）、偏易（高于 85%）、区分度低于 0.2 的题目，无人通过、通过率低于 5% 或人人通过的测试点，
  以及通过者完全相同的相邻子任务。参赛不足 10 人时不下结论。

## 与管理面板的对应

- 「题目」页的检查、构建、本地评测、数据校验、自动对拍与重造数据按钮，分别调用 `tools/check_problem.py`、
  `build_package.py`（或 `build_hoj_package.py`、`build_oj_package.py`）、`local_judge.py`、`validate_data.py`、`stress_test.py`、`make_data.py`，参数与本文命令一致。
- 「题目」页的「导入题目包」调用 `import_package.py`。
- 「比赛」页的一键构建调用 `build_contest.py`，赛后分析调用 `analyze_contest.py`；「总览」页显示 root、插件版本与题目数。
- 面板的结构、接口与安全边界见 `specs/native-panel.md`。
