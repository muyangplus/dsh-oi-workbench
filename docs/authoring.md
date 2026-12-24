# 出题指南

本文说明怎样让 agent 出题、题目目录由哪些文件组成、怎样导入已有题目，以及怎样使用自己的知识库。
第一次使用时，建议先跟着[入门教程](getting-started.md)走一遍。

## 让 agent 出题

在存放题目的目录里打开会话，描述需求。写清楚下面几项，结果会更接近你的预期：

- 级别与知识点，例如入门级、贪心加堆；
- 测试点数量与特殊性质，例如 25 个测试点、2 个特殊性质档；
- 是否需要背景故事和大样例附件；
- 目标 OJ。

例如：

> 使用 algohone 技能出一道入门级的题，考察贪心加堆，25 个测试点，2 个特殊性质档，附带大样例，打成 Hydro 包。

每次都一样的要求，例如测试点数量和代码风格，可以写进[模板预设](presets.md)，不用反复说明。

agent 按 [SKILL.md](../skills/algohone/SKILL.md) 的流程工作：

1. **锁定知识点**：先判断想法是否值得做，再确定级别、一个主知识点和最多三个辅助知识点，检查是否超纲。
2. **设计测试点与分数表**：划分数据规模与特殊性质。
3. **编写代码**：标程、暴力解法和若干典型错误解法。
4. **构造数据**：用暴力解法对拍，并确认每种错误解法都会在某些测试点上失败。这份对应关系称为击杀矩阵。
5. **编写题面、样例与题解**：题面不透露做法，大样例放进附件。题解按[写作标准](../skills/algohone/specs/solution-style.md)编写。
6. **盲审**：找出题面中脱离上下文、读者看不懂的表述。
7. **打包与发布**：生成目标 OJ 的题目包，发布只在你要求时进行，见[打包与发布](publishing.md)。

每完成一个阶段，会话中会显示一次进度，例如 `apple  ■■■■□□ 4/6  待完成：题解、打包`。
进度只表示对应的文件已经存在，不表示评测和数据检验已经通过，请另外[检查与评测](checking.md)。

## 题目目录

每道题是一个含 `spec.json` 的目录：

```text
apple/
├── spec.json            # 题目配置，必需
├── problem.md           # 题面，必需
├── std/std.cpp          # 标程，必需
├── data/                # 测试数据 1.in、1.out ……，必需
├── checker/             # checker 与 interactor 的源码，也可以放在 data/
├── sample/              # 题面样例 1.in、1.out ……
├── solution/solution.md # 题解
├── brute.cpp            # 暴力解法，用于对拍
├── wrong_*.cpp          # 典型错误解法
├── validator.cpp        # 校验程序，检查输入的格式与范围
├── generator/           # gen.py 生成数据，gen_small.py 用于对拍，manual/ 放手工编写的输入
├── similar.txt          # 原题查重用的抽象题意
├── stress/              # 对拍找到的反例，自动生成
├── .oiwb/               # 最近一次检查的结果与发布记录，自动生成
├── data-backup/         # 重造数据时换下的旧文件，自动生成
├── additional_file/     # 附件，例如大样例压缩包
└── VERIFICATION.md      # 验证记录
```

完整的例子见示例题 [examples/demo](../skills/algohone/examples/demo/)
和八道[原创参考题](../skills/algohone/reference/README.md)。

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

分值不写时按 100 分平均分配。难度、文件读写、计分方式、checker 与交互题等设置，见 [`spec.json` 字段](spec.md)。

## 导入已有题目

Hydro、HOJ 与 Polygon 的题目包（zip）可以转成题目目录，继续修改、评测和重新打包。三种方式结果相同：

- 在管理面板的「题目」页点击「导入题目包」；
- 在工作台根目录运行 `algohone import <题目包>`；
- 在 agent 会话中直接要求导入。

格式自动识别。一个包可以含多道题，每道题新建一个目录，目录名取自题目编号。
已有同名目录时不会覆盖，这道题会报告失败。导入时不会运行包里的任何程序。

| 来源 | 怎样取得题目包 | 注意 |
|---|---|---|
| Hydro | 在题库中选中题目后导出 | 通常不含标程，需要补上 `std/std.cpp` |
| HOJ | 在后台的题目管理中导出 | 同上 |
| Polygon | 在 Packages 页构建并下载 full 包 | standard 包不含生成的数据，不能导入；TeX 题面自动转换成 Markdown，请预览一遍 |

导入后先看提示，再[检查题目](checking.md)。提示同时保存在 `import/report.txt`，没有对应位置的文件保存在 `import/files/`，
确认后可以删除整个 `import/`。常见的调整有：

- 总分不是 100 时，按比例换算成满分 100 的整数分值；
- 各测试点的时限或内存不同时，取最大值；
- checker 或 interactor 不是用 testlib 编写时，需要改写后填到 `spec.json`；
- 函数交互题需要手动配置。

工作台不能评测的题目，例如远程评测题和客观题，不会导入，并说明原因。

## 自定义知识库与参考题

你可以添加自己的知识点卡片和参考题，agent 出题时会一并参考。它们存放在用户主目录，更新工作台时不受影响：

```text
~/.algohone/
├── kb/<层级>/<主题>.md           # 知识点卡片
└── reference/<层级>/<题目>/      # 参考题，结构与题目目录相同
```

内置层级的目录名是 `level-1-basic`、`level-2-intermediate`、`level-3-expert`，也可以新建自己的层级。
主题同名时，以你的卡片为准。卡片格式见[模板](../skills/algohone/templates/kb-card.md)，
完整规则见[用户自定义内容规范](../skills/algohone/specs/user-content.md)。
