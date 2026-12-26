# 用户自定义内容规范（User Content）

> 定义用户如何自行添加 **reference / knowledge-base**，以及技能如何使用这些内容。
> 实现方式：直接维护 `~/.algohone/` 下的目录与文件；题目/OJ/比赛的管理面由 DSH 原生面板承载，
> 见 `specs/native-panel.md`。

## 1. 目标

- 内置知识库 / 参考题随插件发布是**只读**的；
- 用户需要能自行维护自己的知识库速查卡与原创参考题，且不要求重启、不侵入插件安装目录；
- 自定义内容在与内置内容合并时**有明确优先级**：同名 `topic` 以用户卡为准；
  `level` 允许用户新增自定义层级。

## 2. 存储布局

默认数据根目录：`~/.algohone/`。如果存在 `~/.dsh-oi-workbench/` 或 `~/.oi-workbench/`（改名前的目录），一律改用它，本文其余路径同样替换，不要另建新目录。

```text
~/.algohone/
├── kb/                            # 用户知识库速查卡片
│   ├── level-1-basic/<topic>.md
│   ├── level-2-intermediate/<topic>.md
│   ├── level-3-expert/<topic>.md
│   └── <custom-level-slug>/<topic>.md
├── templates/                     # 「我的预设」，见 §5
│   ├── solution.cpp、solution.md、statement.md、requirements.md、contest.md
│   └── preset.json                # 计分、封面、难度等级与知识点范围中修改过的部分
├── presets/preset-<N>/            # 其他自建的预设，结构与 templates/ 相同
├── presets.json                   # 正在使用的预设
├── topics.json                    # 知识点的名称、别名、归类与自己添加的知识点
├── topic-groups.json              # 改过或自己添加的知识点大类与颜色
└── reference/                     # 用户参考题（与内置 reference/ 同构）
    ├── level-1-basic/<id>/{problem.md,spec.json,data,sample,std,brute.cpp,generator/}
    └── ...
```

### 层级目录名映射

| 层级 | 目录 |
|---|---|
| 入门级 | `level-1-basic` |
| 提高级 | `level-2-intermediate` |
| 专家级 | `level-3-expert` |
| 自定义 | 小写 ASCII slug（非 `[0-9A-Za-z_-]` 替换为 `-`；空则回退 `custom`） |

文件名/目录名建议按安全化规则书写：`\\ / : * ? " < > |` 与空白替换为 `-`。

## 3. 知识库卡片（kb）

### 3.1 卡片格式（frontmatter）

模板见 `templates/kb-card.md`。字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| `topic` | 是 | 主题名（唯一；同名以用户卡为准） |
| `level` | 是 | 层级（见映射表，可自定义） |
| `summary` | 是 | 一句话概述 |
| `difficulty` | 否 | 0–10 整数 |
| `tags` | 否 | 列表 |
| `pitfalls` | 否 | 多行易错点 |

frontmatter 支持：`key: value`、`key: [a, b]`、`key:` + `- item` 列表、
`key: |` 多行块。技能按轻量解析规则读取，非 YAML 全集，请按模板格式书写。

### 3.2 增删改查（直接维护文件）

| 操作 | 做法 |
|---|---|
| 新增 | 按 `templates/kb-card.md` 写卡片，保存为 `kb/<level>/<topic>.md` |
| 查看/搜索 | 用编辑器打开，或让技能在会话中读取 `kb/` 与内置 `knowledge-base/` |
| 修改 | 直接编辑卡片文件；改 `level` 时把文件移动到对应层级目录 |
| 删除 | 删除 `kb/<level>/<topic>.md` |
| 校验 | 对照 §3.1 字段与模板自查；frontmatter 不按模板书写时技能读不到该卡片 |

### 3.3 合并规则（技能使用侧）

「锁定知识点」（SKILL.md 第 1 步 / `knowledge-base/workflow.md`）：
1. 先读内置速查表（`knowledge-base/level-*.md`）；
2. 再叠加用户层卡片（会话内列出/检索 `~/.algohone/kb/`，命中后读取卡片全文）；
3. **同名 `topic` 用户卡优先**；用户卡可新增知识点或自定义层级；
4. 超纲检查：同时对照内置速查表，用户自定义层级内容仍按目标级别上限约束。

## 4. 用户参考题（ref）

- 结构完全沿用内置 `reference/` 标准：`problem.md`、`spec.json`、`data/`（≥1 对 in/out）、
  `sample/`、`std/std.cpp` 必选；题目目录内的 `brute.cpp` 与 `generator/` 下的生成器脚本建议。
- 增删改查：直接维护 `~/.algohone/reference/...`：

| 操作 | 做法 |
|---|---|
| 新增 | 按上述结构准备题目目录，整体复制到 `reference/<level>/<id>/` |
| 查看 | 直接打开题目目录 |
| 删除 | 删除 `reference/<level>/<id>/` |
| 校验 | `python tools/check_problem.py <题目目录>`（工具在技能目录内，对任意题目目录可用） |

## 5. 模板预设

一套预设决定新题与新比赛的默认值。内置 `noi`、`xcpc` 与 `ioi` 只读，分别对应一个赛事系列，位于技能目录的 `presets/`；用户的「我的预设」（`mine`）总是存在，
其余由复制得到，编号为 `preset-N`。没有修改的项目沿用它复制自的内置预设。设置了环境变量 `AHO_HOME` 时位于该目录下。

| 文件 | 内容 |
|---|---|
| `solution.cpp` | 代码模板，规则见下文 |
| `solution.md` | 题解模板，用法见 `solution-style.md` 第 1 节 |
| `statement.md` | 题面模板。「题目描述」「输入格式」「输出格式」「数据范围」四个小节不能去掉或改名，打包器按它们拆分题面 |
| `requirements.md` | 出题要求，出题前必须读，与内置规范冲突时以它为准 |
| `misleading.md` | 误导向提示词，样例解释开启误导向时按它写，见 `statement-style.md` 第 7 节 |
| `contest.md` | 在 OJ 上创建比赛时的说明，可以使用 `{{比赛名称}}`、`{{题数}}`、`{{赛制}}`、`{{开始时间}}`、`{{结束时间}}`、`{{时长}}` |
| `preset.json` | 其余项目，只写修改过的：`base` 与 `custom`（赛事系列）、`rules`（含可用语言、默认限制与比赛时长）、`parts`（题面包含的部分）、`cover`、`levels`、`topics` |

- 读取用 `python generator/presets.py [--preset <预设>] [--topics] [--json]` 或 `algohone_status`、`algohone_preset`，不要自行拼路径。
- 修改在面板「模板」页或用 `algohone series`、`algohone preset`、`algohone template` 进行。agent 只在用户要求时修改。
- **知识点**：`topics.json` 保存用户对名称、别名与归类的修改和自己添加的知识点，`topic-groups.json` 保存大类的名称与颜色，所有预设共用；难度、是否收录与难度等级属于某一套预设。
  改名或合并后旧名成为别名，组卷两种写法都认得。题目的 `tags` 与 `difficulty` 不会自动改动。

### 代码模板

`templates/solution.cpp` 是用户自己的 C++ 骨架，规则如下。

**适用**：新写的 `std/`、暴力、错解，以及 `solution/solution.md` 中的完整 C++ 代码。保留模板的头文件、宏、函数划分、
缩进与括号风格，把解法写进模板留出的位置。已有的代码不因模板改写，除非用户要求。

**不适用**：校验程序、checker、interactor、数据生成器，以及没有 `main` 的函数交互题提交代码。

模板与题目要求冲突时以题目为准，只改冲突的部分：

- 题目没有多组数据时保持 `t = 1`，有多组数据时才读入 `t`；模板中没有用到的部分可以保留。
- 文件输入输出的题目，在 `main` 开头加 `freopen`。
- 模板把 `int` 定义为 `long long` 时：考察溢出的错解必须去掉这个宏，否则不会溢出；`scanf` 与 `printf` 要用 `%lld`；
  大数组按 8 字节计算内存，超出限制时把数组改用 `int32_t`。
- 模板关闭了流同步时，不要混用 `cin`/`cout` 与 `scanf`/`printf`。
- 交互题每次输出后都要刷新。模板把 `endl` 定义为 `'\n'` 时，它没有刷新作用，改用 `cout.flush()`。
- 模板不能按预设的 C++ 标准编译时，告诉用户原因，不要自行修改模板文件。

## 6. 安全与边界

- 用户层读写限定在 `~/.algohone/` 之内，不触碰插件安装目录；
- 不执行用户内容中的代码；密码/Token 不写入用户层；
- 用户层数据属于个人环境，**不进插件包**（如需随包发布，另行评估）。

## 7. 验收

- [ ] 用户层目录为空时技能正常运行；按模板新建卡片后技能可读到；
- [ ] 同名 topic 用户卡覆盖内置（锁定知识点优先用用户卡）；
- [ ] 删除用户层卡片不影响内置 `knowledge-base/`；
- [ ] frontmatter 不按模板书写时，该卡片不参与合并；
- [ ] 完整结构的 `reference/<level>/<id>/` 能通过 `tools/check_problem.py` 校验；
- [ ] 设置代码模板后，新写的标程以它为骨架，校验程序与生成器不受影响；
- [ ] 设置题解模板后，新写的题解保留它的全部标题与顺序；
- [ ] 切换预设后，新题按它的计分与读写方式编写，已有的题目不变；
- [ ] 全程无需重启。
