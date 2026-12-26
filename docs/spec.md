# `spec.json` 字段

本文列出题目配置文件 `spec.json` 的全部常用字段，供查阅。面板与 agent 会替你填写大部分内容，手工修改后请[检查题目](checking.md)。

## 基本信息

| 字段 | 作用 | 不写时 |
|---|---|---|
| `title` | 题名 | 题目目录的名称 |
| `pid` | 题目编号，也是发布和更新时使用的编号 | Hydro 自动编号，HOJ 使用 `P1001` |
| `tags` | 知识点，用于[按条件选题](contests.md#按条件选题)，也会写进题目包 | 没有标签 |
| `difficulty` | 难度，1 到 10 的整数，用于选题，也会写进 Hydro 与 HOJ 题目包 | 不参与按难度选题 |
| `hidden` | Hydro 题目包导入后是否隐藏 | `false` |
| `auth` | HOJ 题目的可见性：`1` 公开，`2` 私有，`3` 比赛中 | `1` |
| `examplesLimit` | HOJ 等题目包的题面中，取自 `sample/` 的样例组数 | `2` |
| `source` | 题目来源，写进 HOJ 等题目包 | HOJ 显示 `AlgoHone` |

## 限制与读写

| 字段 | 作用 | 不写时 |
|---|---|---|
| `time` | 每个测试点的时限，适用于 C 与 C++，例如 `1000ms`、`1.5s`，没有单位时按毫秒 | `1000ms` |
| `timeFactors` | 其他语言的时限是 `time` 的几倍，例如 `{"java": 2, "kotlin": 2, "python": 3}`，取 1 到 10 的数字 | 三种语言都是 2 倍 |
| `memory` | 内存限制，例如 `256m`、`1g`，没有单位时按 MB | `256m` |
| `stackLimit` | 栈空间，写法与 `memory` 相同 | HOJ 与内存限制相同，其他由 OJ 决定 |
| `io` | `{"type": "file", "input": "a.in", "output": "a.out"}` 表示文件读写 | 标准输入输出 |
| `compile.cpp` | C++ 解法的编译选项，例如 `-O2 -std=c++20 -static`，见[下文](#编译选项) | `-O2 -std=c++14 -static` |
| `languages` | HOJ 上允许提交的语言，使用 HOJ 中的名称。连接设置了[语言映射](panel.md#语言映射)时，`C++`、`Java` 等本地语言的名称换成映射中的语言 | `["C++"]`，再加上与 `compile.cpp` 对应的 C++ 版本，以及标程使用的 C、Java 或 Python |

无法识别的时限、倍数、编译选项与内存写法会报错，不会改用默认值。Hydro 的文件读写只支持主名相同的 `.in` 与 `.out`。

### 编译选项

`compile.cpp` 中可以选择两项，没有写的使用默认值：

- 标准，例如 `-std=c++14`、`-std=c++17`、`-std=c++20`。本机的 g++ 支持的更新标准也可以使用；
- 优化级别：`-O0`（不开优化）、`-O1`、`-O2` 或 `-O3`。C 解法使用相同的级别。

本地评测、一键验题、对拍、重造数据与整卷 PDF 都使用它。本地编译总是加上 `-static`，其他参数只写进 SyncOJ 题目包。
checker、interactor、校验程序与数据生成器固定使用 `-O2 -std=c++14 -static`。

新题的编译选项与时限倍数取自[模板预设](presets.md)。修改预设不影响已经写在 `spec.json` 中的值。

## 测试点与计分

`cases` 与 `subtasks` 选一种。两者都不写时，使用 `data/` 中的全部测试点，按 100 分平均分配。

**逐点计分**用 `cases`，`score` 可以省略：

```json
"cases": [
  { "input": "1.in", "output": "1.out", "score": 40 },
  { "input": "2.in", "output": "2.out", "score": 60 }
]
```

**捆绑计分**用 `subtasks`，各组分值合计 100：

```json
"subtasks": [
  { "score": 30, "cases": [{ "input": "1.in", "output": "1.out" }] },
  { "score": 70, "if": [1], "cases": [{ "input": "2.in", "output": "2.out" }] }
]
```

| 字段 | 作用 |
|---|---|
| `subtasks[].type` | `min` 整组通过才得分（默认），`sum` 各点得分相加，`max` 取最高分 |
| `subtasks[].if` | 依赖的子任务编号，从 1 开始。所列子任务全部通过后，本组才计分 |
| `judge.mode` | `traditional` 逐点计分，`subtask` 捆绑计分，`acm` 全部通过才得分。不写时，有 `subtasks` 就按捆绑计分，否则按逐点计分 |

各 OJ 支持的计分方式不同，见[生成器说明中的对照表](../skills/algohone/generator/README.md#其他-ojbuild_oj_packagepy)。

## 特殊评测

checker、interactor 与 grader 的源码放在题目的 `data/` 或 `checker/` 中，字段里只写文件名。checker 与 interactor 用 testlib 编写。

| 题型 | 写法 | 可以打包到 |
|---|---|---|
| 自定义 checker | `"judge": { "spj": true, "checker": "checker.cpp" }` | 除 QDUOJ 外的 OJ |
| 交互题 | `"judge": { "type": "interactive", "interactor": "interactor.cpp" }` | Hydro、HOJ、SyncOJ、DOMjudge、DMOJ |
| 函数交互题 | `"judge": { "type": "grader", "grader": "grader.cpp" }` | SyncOJ、LemonLime |
| 提交答案题 | `"judge": { "type": "answer_only" }` | SyncOJ |

没有 checker 时，`judge.compare` 决定怎样比较输出。除 `both` 外只能打包到 SyncOJ：

| 取值 | 比较方式 |
|---|---|
| `both` | 忽略行末空白与文末空行，默认 |
| `trailing_spaces` | 只忽略行末空白 |
| `trailing_newlines` | 只忽略文末空行 |
| `strict` | 逐字节比较 |

## 数据与解法

| 字段 | 作用 | 不写时 |
|---|---|---|
| `generator` | 怎样生成数据，格式见[生成器说明](../skills/algohone/generator/README.md#一键重造数据make_datapy) | 使用 `generator/gen.py` 或 `gen.cpp` |
| `answer` | 按题面范围推算的答案上界，用来[核对溢出](checking.md#答案上界)，例如 `{"max": "2*10^5 * 10^9"}` | 不核对，检查题目时提醒 |
| `solutions` | 各份解法的预期结果与类别，见[一键验题](checking.md#一键验题) | 按文件名判断 |

## 题面

`statement` 决定选手看到的题面包含哪些部分，`problem.md` 不变。整个字段可以省略，省略时全部显示：

```json
"statement": { "hide": ["bigSamples", "来源"], "misleading": true, "trap": "wrong_greedy.cpp" }
```

| 字段 | 作用 |
|---|---|
| `statement.hide` | 不显示的部分：`background` 题目背景，`explanation` 样例解释，`bigSamples` 大样例，`table` 测试点表格与特殊性质，`limits` 时间与空间限制，`notes` 说明与提示，或自己增加的小节的标题 |
| `statement.misleading` | 样例解释是[误导向](authoring.md#误导向样例解释)的 |
| `statement.trap` | 样例解释引向的错误解法，要写在 `solutions` 中 |

不显示大样例时，打包样例也不会自动加入大样例。已经放进 `additional_file/` 的附件不会删除。

## 只用于 HOJ 的字段

| 字段 | 作用 | 不写时 |
|---|---|---|
| `hint` | 题目的「提示」区 | 题面的「数据范围」、样例解释与自己增加的小节 |
| `codeShare` | 允许分享代码 | `true` |
| `openCaseResult` | 公开各测试点的结果，赛后分析需要它 | `true` |
| `isRemoveEndBlank` | 比较时忽略行末空白 | `true` |

## 旧写法

下面的写法仍然有效，新题请使用右边的写法：

| 旧写法 | 现在的写法 |
|---|---|
| `"fileIO": { "input": "a.in", "output": "a.out" }` | `"io": { "type": "file", … }` |
| `"judge": { "type": "special" }` | `"judge": { "spj": true, … }` |
| `"type": "acm"` | `"judge": { "mode": "acm" }` |
