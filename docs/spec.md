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
| `time` | 每个测试点的时限，例如 `1000ms`、`1.5s`，没有单位时按毫秒 | `1000ms` |
| `memory` | 内存限制，例如 `256m`、`1g`，没有单位时按 MB | `256m` |
| `stackLimit` | 栈空间，写法与 `memory` 相同 | HOJ 与内存限制相同，其他由 OJ 决定 |
| `io` | `{"type": "file", "input": "a.in", "output": "a.out"}` 表示文件读写 | 标准输入输出 |
| `compile.cpp` | 编译参数，写进 SyncOJ 题目包 | SyncOJ 的默认参数 |
| `languages` | HOJ 上允许提交的语言 | `["C++"]` |

无法识别的时限与内存写法会报错，不会改用默认值。Hydro 的文件读写只支持主名相同的 `.in` 与 `.out`。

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
| `solutions` | 各份解法的预期结果，见[一键验题](checking.md#一键验题) | 按文件名判断 |

## 只用于 HOJ 的字段

| 字段 | 作用 | 不写时 |
|---|---|---|
| `hint` | 题目的「提示」区 | 题面的「数据范围」与自己增加的小节 |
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
