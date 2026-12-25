# 文档规范

本文规定项目文档放在哪里、怎么写、怎么检查。题面的书写要求另见
[题面风格规范](../../skills/algohone/specs/statement-style.md)。

## 放在哪里

每项内容只在一个地方详细说明，其他地方用链接指过去。

| 位置 | 读者 | 内容 |
|---|---|---|
| `README.md` | 第一次接触项目的人 | 用途、快速开始、运行环境、文档入口、已知限制 |
| `docs/` | 使用者 | 按任务划分的使用说明 |
| `docs/en/` | 使用者 | 英文版：首页与 `docs/` 中的使用说明，见[英文文档](#英文文档) |
| `docs/images/` | 所有人 | 界面截图，说明与截图要求见其中的 `README.md` |
| `DEVELOPMENT.md` | 开发者 | 日常开发：准备、验收、提交与版本规则 |
| `docs/dev/` | 开发者 | 架构、发布流程、经验记录、本规范 |
| `version-records/` | 所有人 | 版本号、更新日志、路线图 |
| `skills/algohone/` 中的 `SKILL.md`、`specs/`、`knowledge-base/`、`templates/` | agent | 出题流程与规范。修改会改变 agent 的行为，需要按功能改动对待 |
| `skills/algohone/*/README.md` | agent 与使用者 | 对应目录中脚本的详细参数 |

- 面向使用者的文档不能链接 `DEVELOPMENT.md` 与 `docs/dev/`，使用者不需要它们。`docs/contributing.md` 除外。
- 新增文档时，在所在目录的 `README.md` 中登记；`docs/` 中的文档同时加入仓库首页的列表。
- `skills/algohone/` 会单独安装，其中的文档不能链接技能目录以外的文件。
- `docs/` 下的文件名使用小写英文，单词之间用连字符。

## 每类文档的结构

| 类型 | 例子 | 结构 |
|---|---|---|
| 教程 | `getting-started.md` | 按编号的步骤，从头做到尾，每一步给出命令与预期结果 |
| 指南 | `authoring.md`、`publishing.md` | 按要完成的事情分节，先写操作，再写注意事项 |
| 参考 | `reference.md`、`spec.md` | 用表格列全，不讲过程 |
| 问答 | `faq.md` | 标题是现象或报错原文，下面写原因与处理 |

一份文档超过约 200 行，或同时讲两件不相关的事时，拆成两份。

## 怎么写

- 每份文档只有一个一级标题，标题下用一两句话说明本文讲什么，以「本文」或「本目录」开头。
- 标题逐级增加，不跳级。
- 只写当前版本的行为。改动经过写进更新日志，不写进使用说明。
- 没有验证过的内容要明确说明，不写成已经可用。
- 一句话只说一件事。一条列表超过两句时，考虑拆开。
- 能用短词就不用长词，不写“一键”“强大”“完整”这类形容；「一键验题」是功能名，保留。
- 命令、路径、字段名与取值使用反引号。界面上的文字使用「」，引用原话使用“”。
- 中文与英文、数字、行内代码之间留一个空格。中文句子使用全角标点。
- 代码块标注语言，没有语言的写 `text`。
- 命令示例默认使用 Bash 与正斜杠路径，PowerShell 写法不同时另外说明。
- 示例中不出现真实的地址、账号、密码、Token 或本机路径。
- 不写硬件型号，也不写内部批次编号。

## 用词

面向使用者的文档统一使用[术语表](../glossary.md)中的名称。下表是容易混用的词：

| 使用 | 不使用 |
|---|---|
| 错误解法 | 错解、错误程序。提示词与程序输出中可以用「错解」 |
| 暴力解法 | 暴力程序、朴素解 |
| 题目包 | 题包 |
| 默认 | 缺省 |
| 账号、登录 | 帐号、登陆 |
| 怎样 | 如何 |
| DeepSeek Harness | DSH。第一次出现后也写全称 |

## 英文文档

中文是主版本，`docs/en/` 中的文件与 `docs/` 同名，`docs/en/README.md` 译自仓库首页，兼作英文目录。

- 改动使用说明时，同时更新英文的对应章节，再运行 `python tools/docs_en.py --update <文档>` 登记。
- 来不及更新时可以先提交。`ci_quality.py` 会提醒哪些章节落后，不会失败，在下次发布前补上。
- 没有更新英文时不要登记，否则提醒会消失。
- 标题的层级、命令与字段名和中文保持一致，`python tools/docs_en.py` 会比较。
- 界面只有中文，提到按钮与标签页时写成「英文 (中文)」，例如 Dry run (预演)。
- `skills/algohone/` 中的内容不翻译，链接时注明 (Chinese)。
- 名称使用[英文术语表](../en/glossary.md)中的写法。

## 更新日志

- 每个版本一个文件：`version-records/changelog/v<版本>.md`。
- 分类依次为 `Added`、`Changed`、`Fixed`、`Security`，需要时加「限制」与「未验证」。
- 用中文，一条写一个改动，从使用者能感受到的变化写起。
- 已发布版本的日志不改写，只修正事实错误。

## 什么时候更新

| 改动 | 需要更新 |
|---|---|
| 任何使用说明 | `docs/en/` 中的对应章节 |
| 命令、选项、环境变量、MCP 工具、脚本 | `docs/reference.md` |
| `spec.json` 的字段 | `docs/spec.md`、`skills/algohone/templates/problem.yaml` |
| 检查、验题与数据工具 | `docs/checking.md`、`skills/algohone/generator/README.md` |
| 组卷、整场构建、赛后分析与多场分析 | `docs/contests.md` |
| 模板预设与知识点 | `docs/presets.md` |
| 新的名称 | `docs/glossary.md` |
| 安装方式、支持的 agent | `README.md`、`docs/installation.md` |
| 面板界面或接口 | `docs/panel.md`、`docs/images/` 中的截图、`skills/algohone/specs/native-panel.md` |
| 支持的 OJ 或打包行为 | `docs/publishing.md`、`skills/algohone/generator/README.md` |
| 运行环境要求 | `README.md`、`version-records/VERSION.md` |
| 反馈方式、外部 PR 的处理方式 | `docs/contributing.md`、`.github/` 中的 issue 与 PR 模板 |
| 目录结构、构建或发布方式 | `DEVELOPMENT.md`、`docs/dev/` |

## 怎么检查

```bash
python tools/ci_quality.py
python skills/algohone/generator/blind_review.py --release
python tools/docs_en.py
```

第一条命令中的 `docs` 一项会检查：

- 相对链接与标题锚点有效，使用者文档没有链接仅供开发的文档，技能中的文档没有链接技能目录以外的文件；
- `docs/` 中的文档都已登记；
- 使用说明、开发文档与各目录的 `README.md`：只有一个一级标题，下面有说明，标题不跳级，代码块标注语言，没有使用上表中不使用的词；
- 全部 MCP 工具、环境变量、`algohone` 命令与可以直接运行的脚本，都写进了 `docs/reference.md`。

第二条命令检查脱离上下文的表述，第三条列出落后于中文的英文章节。语句是否通顺、内容是否属实，需要人工核对：按文档把命令实际运行一遍，再与界面对照。
