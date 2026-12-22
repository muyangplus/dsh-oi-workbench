# 出题指南

本文说明出题流程、题目目录的组成，以及如何使用自己的知识库和生成整场比赛。

## 让 agent 出题

在存放题目的目录里打开会话，描述需求。写清楚下面几项，结果会更接近你的预期：

- 级别与知识点，例如入门级、贪心加堆；
- 测试点数量与特殊性质，例如 25 个测试点、2 个特殊性质档；
- 是否需要背景故事、大样例附件；
- 目标 OJ。

agent 按 [SKILL.md](../skills/oi-workbench/SKILL.md) 的流程工作：

1. **锁定知识点**：确定级别、一个主知识点和最多三个辅助知识点，检查是否超纲。
2. **设计测试点与分数表**：划分数据规模与特殊性质。
3. **编写代码**：标程、暴力解法和若干典型错误解法。
4. **构造数据**：用暴力解法对拍，并确认每种错误解法都会在某些测试点上失败。这份对应关系称为击杀矩阵。
5. **编写题面与样例**：不透露做法，大样例放进附件。
6. **盲审**：检查题面中脱离上下文的表述。
7. **打包**，需要时**发布**，见[打包与发布](publishing.md)。

会话中每完成一个阶段会显示一次进度，例如 `apple  ■■■■□□ 4/6  待完成：题解、打包`。
进度只表示对应文件已经存在，不表示评测和数据检验已经通过。

## 题目目录

每道题是一个含 `spec.json` 的目录：

```text
apple/
├── spec.json            # 题目配置，必需
├── problem.md           # 题面，必需
├── std/std.cpp          # 标程，必需
├── data/                # 测试数据 1.in、1.out ……，checker 与 interactor 源码也放这里
├── sample/              # 题面样例 1.in、1.out ……
├── solution/solution.md # 题解
├── brute.cpp            # 暴力解法，用于对拍
├── wrong_*.cpp          # 典型错误解法
├── generator/           # 数据生成器
├── additional_file/     # 附件，例如大样例压缩包
└── VERIFICATION.md      # 验证记录
```

可以参考完整的示例题 [examples/demo](../skills/oi-workbench/examples/demo/)
和八道[原创参考题](../skills/oi-workbench/reference/README.md)。

### 配置文件 `spec.json`

```json
{
  "title": "合并果子",
  "pid": "P1001",
  "tags": ["贪心", "堆"],
  "time": "1000ms",
  "memory": "256m",
  "cases": [
    { "input": "1.in", "output": "1.out", "score": 50 },
    { "input": "2.in", "output": "2.out", "score": 50 }
  ]
}
```

常用的可选字段：

| 字段 | 作用 |
|---|---|
| `io` | `{"type": "file", "input": "a.in", "output": "a.out"}` 表示文件读写，缺省为标准输入输出 |
| `judge.mode` | `traditional` 逐点计分，`subtask` 捆绑计分，`acm` 全部通过才得分 |
| `judge.spj` 与 `judge.checker` | 使用自定义 checker |
| `judge.interactor` | 交互题的 interactor |
| `subtasks` | 捆绑测试点的分组与依赖，代替 `cases` |

完整字段见 [templates/problem.yaml](../skills/oi-workbench/templates/problem.yaml)。

## 检查与评测

在 agent 会话中可以直接要求检查或评测，也可以在[管理面板](panel.md)中操作。命令行用法如下，
其中 `<技能目录>` 是 `skills/oi-workbench` 的实际位置：

```bash
python <技能目录>/tools/check_problem.py apple
python <技能目录>/generator/local_judge.py apple --source std/std.cpp
python <技能目录>/generator/check_statement_style.py apple
python <技能目录>/generator/blind_review.py --problem apple
```

时限以目标 OJ 的评测机为准，本机计时只作参考。

## 自定义知识库与参考题

你可以添加自己的知识点卡片和参考题，它们存放在用户主目录，更新工作台时不受影响：

```text
~/.dsh-oi-workbench/
├── kb/<层级>/<主题>.md           # 知识点卡片
└── reference/<层级>/<题目>/      # 参考题，结构与题目目录相同
```

内置层级的目录名是 `level-1-basic`、`level-2-intermediate`、`level-3-expert`，也可以新建自己的层级。
主题同名时，以你的卡片为准。卡片格式见[模板](../skills/oi-workbench/templates/kb-card.md)，
完整规则见[用户自定义内容规范](../skills/oi-workbench/specs/user-content.md)。

## 整场比赛

在面板的「比赛」页保存比赛计划后点击构建，或直接运行脚本：

```bash
python <技能目录>/generator/build_contest.py --contest 模拟赛 \
    --problems apple tree --out dist
```

产物包括完整样例压缩包、整卷 PDF、Lemon 评测数据，以及每题的 Hydro 与 HOJ 题目包。

- 需要其他 OJ 的题目包时加 `--also`，例如 `--also luogu uoj`。
- 没有安装 XeLaTeX 时加 `--skip-pdf`，否则构建会在 PDF 一步停止。面板与 MCP 工具没有这个选项，需要先安装 XeLaTeX。

连续剧情、故事题面与从描述文件生成比赛的用法，见[生成器说明](../skills/oi-workbench/generator/README.md)。
