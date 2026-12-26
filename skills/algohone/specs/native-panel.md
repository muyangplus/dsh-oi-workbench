# 管理面板规范

> 适用：DeepSeek Harness >= 0.1.5-rc.3 的 Web GUI，以及 `algohone panel` 启动的独立面板，两者是同一个面板。
> 面板是外壳，能力全部来自本技能目录下的 `generator/`、`tools/`、`hydro-bridge/`、`hoj-bridge/`、`syncoj-bridge/` 与 `oj-bridge/` 脚本。

## 1. 入口与结构

- 安装插件并重启 DSH 后，Web GUI 侧边栏出现「算砚」，点击打开原生主面板。
- 没有 DSH 时运行 `algohone panel [--root <目录>] [--port <端口>] [--no-open]`，在浏览器中打开。
- 九个标签页：总览 / 题目 / OJ / 比赛 / 模板 / 版本 / 环境 / 更新 / 帮助。
- 题目与比赛操作只访问工作台 root（默认当前工作目录；DSH 用插件配置 `rootDir`，独立面板用 `--root` 指定）。
  root 之外只写两处固定位置：系统数据目录 `~/.algohone/`，以及「环境」页接入 agent 时的技能目录与 MCP 配置。

| 标签页 | 展示 | 动作 |
|---|---|---|
| 总览 | 整体进度、各阶段完成情况、接下来要处理的题目、比赛、OJ 凭据与 agent 接入状态、工作台根目录与版本；`algohone` 技能未注册时给出提示 | 打开题目、构建整场 |
| 题目 | 左侧列出 root 下所有含 `spec.json` 的题目目录与进度，右侧是所选题目的文件、下一步、各阶段状态与命令输出 | 查看文件与预览题面、检查、把指令发送给 agent 或复制提示词、构建（Hydro、HOJ 与其他七种 OJ）、本地评测、一键验题、数据校验、自动对拍、原题查重、打开目录、发布（先预演再确认） |
| OJ | Hydro/HOJ 连接档案列表、默认档案与凭据状态 | 新增/编辑/删除、设为默认、连接测试、登录（账号密码，或粘贴登录信息）、登录检查 |
| 比赛 | 已保存的比赛计划（标题 + 题目列表） | 新增/编辑/删除、选择模板预设与封面文字、按条件选题、一键构建、一次发布还没有发布的题目、导出合并的题解、在 OJ 上创建比赛、赛后分析、多场分析 |
| 模板 | 全部模板预设、每一项是否修改过、知识点与难度 | 使用、复制、重命名、删除预设，修改或恢复每一项；添加、改名、合并、停用知识点，调整难度等级 |
| 版本 | 工作台所在的 git 仓库、未保存的题目、未推送的版本数 | 创建仓库、保存全部题目、核对并推送；单题的保存与退回在「题目」页 |
| 环境 | 各 agent 的技能与 MCP 接入状态、是否可更新 | 接入、更新、卸载，范围可选当前用户或当前工作台目录；体检本机环境 |
| 更新 | 当前与最新版本、各版本的更新日志、最近一次更新 | 检查更新、安装更新、开关自动检查与自动安装、选择来源、镜像与代理 |
| 帮助 | 环境要求、按钮与命令对照、安全边界 | 无 |

## 2. 题目发现规则

- 从 root 递归扫描，所有含 `spec.json` 的目录各算一道题；命中后不继续向下钻取。
- 每题返回相对 root 的斜杠路径、绝对路径与徽标：

| 徽标字段 | 含义 |
|---|---|
| `hasProblemMd` | 存在 `problem.md` |
| `hasSolution` | 存在 `solution/solution.md` |
| `hasStd` | 存在 `std/std.cpp` 或其他语言的 `std/std.*` |
| `hasSpec` | 存在 `spec.json`（每道发现的题都有） |
| `caseCount` | `spec.cases` 声明的测试点数，缺失为 0 |
| `hasData` | `data/` 下至少有一个 `.in` |

- 每题另有 `stages`：按出题顺序列出题面、标程、数据、样例、题解、打包是否完成。数据要求输入输出成对且不少于声明的测试点数；
  打包要求目录旁的题目包不早于题面、配置与数据。`algohone_status` 的进度条由它生成。
- 面板新建题目时，把生成的模板的哈希记在 `.aho/scaffold.json`。内容与它相同的文件视为没有写，`hasProblemMd`、`hasSolution` 与 `hasStd` 为假。
- `verified`：最近一次验题的结论，`none`（没有记录）、`ok`、`failed` 或 `stale`（之后有改动），规则与 `check_state.py` 相同。
- `publications`：发布到过哪些 OJ 连接，每项含 `profileId`、`base`、`pid`、`at` 与 `stale`（之后本地有改动，或上次核对时不同）。
  记录在题目目录的 `.aho/published.json`，由面板的发布、更新与核对写入。连接已删除或换了地址的记录会忽略。
- 面板的进度条是前五个阶段加上验题与发布。打包不是发布的前提，不计入。

## 3. Host HTTP API

前缀 `/algohone/api`，响应统一为 JSON 信封：

```json
{ "ok": true, "value": { } }
```

失败时返回 `{ "ok": false, "error": "可读原因" }`，不返回堆栈。

### 3.1 GET /algohone/api/state

返回 `WorkbenchState`：

| 字段 | 类型 | 含义 |
|---|---|---|
| `root` | string | 工作台根目录绝对路径 |
| `version` | string | 插件版本 |
| `skill` | string | 技能 id，固定为 `algohone` |
| `skillRegistered` | boolean | 会话技能目录中是否已注册该技能 |
| `problems` | ProblemEntry[] | 题目列表，字段见 §2 |
| `oj` | OjConfig | OJ 配置：`profiles` 与 `activeProfileId` |
| `credentials` | 对象 | 以档案 `id` 为键：`configured`、来源 `source` 与是否在面板中登录 `signedIn`，不含值 |
| `contests` | ContestEntry[] | 比赛计划：`id`、`title`、`problems`、`updatedAt`，可选 `preset`、`subtitle`、`level`、`time` |
| `presets` | 对象 | `current` 是正在使用的预设，`list` 是全部预设：`id`、`name`、`builtin`、`base`、`changed`（修改过的项目）、`rules`、`cover`、`levels`。完整内容用 §3.11 读取 |
| `host` | `dsh` / `standalone` | 面板由谁提供 |
| `environments` | EnvironmentEntry[] | 各 agent 在各范围内的 `skill` 与 `mcp` 状态；`panel` 是内置面板的状态，只有支持它的环境才有；`native` 是通过 agent 自带插件或扩展安装的版本。`agent` 为 `dsh` 的一项是 DeepSeek Harness，只有插件状态 `plugin`、所在的 `profile` 与手动安装的命令 `command` |
| `update` | PanelUpdate | 更新设置 `settings`、最新版本 `latest`、更新日志 `notes`、是否等待重启 `restart`、最近一次更新 `last`、是否该弹窗询问 `ask`、正在运行的任务 `tasks`、面板能否自己重启 `restartable` 等，只读本地记录，不联网。单独读取用 `GET /update` |
| `retest` | 对象 | 超时后的重测设置：`enabled`、`times` |
| `judging` | 对象 | 判断超时的设置：`limitFactor`，`onTimeout`（不该超时的解法超时后怎么办，`strict`、`wide` 或 `accept`），`wideFactor`（`wide` 时放宽到的倍数），`standardMs`（没有标准环境时为 `null`），`standardOutdated`（以前填写的用时来自旧版基准程序，需要重新填写时为 `true`） |

### 3.2 GET /algohone/api/problems

返回 `{ root, problems }`，`problems` 为 §2 的题目列表。

### 3.3 GET /algohone/api/publish

返回正在进行或最近一次的发布任务，没有则为 `null`：`problem`、`update`（更新已发布的题目时为真）、`target`、`status`（`running` / `ok` / `failed`）、
`step`、`steps`、`message`，结束后带 `command`。

### 3.4 GET /algohone/api/statement?dir=<题目目录>

把该题的 `problem.md` 渲染为 HTML，返回 `html` 与 `warnings`（无法识别的公式、没有显示的图片）。
没有 `problem.md`、文件超过 1 MB 或目录越界时返回 400。公式的样式与字体由 `/algohone/api/katex/` 下的固定文件提供。

### 3.5 GET /algohone/api/verify

返回各题正在进行或最近一次的验题：`problem`、`status`（`running` / `ok` / `failed`）、`step`、`steps`、`message`，
结束后带 `report`（各解法的预期、得分、逐点结果与不符合预期的原因）。这里只有本次启动以来的任务，保存的结果见 §3.8。

### 3.6 GET /algohone/api/analysis?id=<比赛计划 id>

返回该比赛正在进行或最近一次的赛后分析，没有则为 `null`：`contest`、`status`（`running` / `ok` / `failed`）、`message`，
以及最近一次成功的 `last`：来源 `source`、时间 `at` 与 `report`（总分与各题的统计、测试点与子任务通过率、结论）。
结果保存在系统数据目录的 `analysis/` 中，不含选手信息。

### 3.7 GET /algohone/api/scores

返回多场分析用的数据：`contests`（每场的来源、日期、题目与每人的得分率）、`people`（学生与各来源的用户名）、`sources`、`suggestions`（可能是同一人的）。
数据保存在系统数据目录的 `scores/` 中，目录权限为 0700，文件为 0600，另有内容为 `*` 的 `.gitignore`。
其中有姓名与用户名，因此只供面板使用，不提供对应的 MCP 工具，运行日志与提示信息也不写出姓名与用户名。

### GET /algohone/api/inbox

返回发送给 agent 的指令：`confirm`（发送前是否确认）、`listeners`（正在等待的 agent）、`items`（最近的在前，状态为 `waiting`、`running`、`done` 或 `failed`）。
数据在系统数据目录的 `inbox/` 中，面板、MCP 服务与 `algohone inbox` 命令通过它交接。状态快照中的 `inbox` 内容相同。

状态快照中的 `proposals` 是 agent 提交、等待确认的修改建议：`id`、`kind`、`agent`、`note`、`at` 与 `items`，每条有 `key`、`title`、`before`、`after`、`details`（一起改动的其他内容）、`reason` 与 `data`。
数据在系统数据目录的 `proposals/` 中，目录权限为 0700，文件为 0600。确认前不改动任何题目。

### 3.7 POST /algohone/api/action

请求体是一个动作对象，用 `kind` 判别：

| kind | 参数 | 行为 | 等价命令 |
|---|---|---|---|
| `problem-create` | `dir`、`title`、`type`：`traditional`、`spj` 或 `interactive`、`difficulty`（可省略）、`tags`、`timeMs`、`memoryMb` | 按正在使用的预设新建题目目录、`spec.json`、题面与题解模板、标程骨架，题目名在 `id`。目录已存在、在另一道题之内或超过四层时拒绝 | 无 |
| `check` | `dir` | 检查完整性、题面与配置及数据的一致性、检查结果是否过期，以及根目录中有没有英文名相同的题目 | `python tools/check_problem.py <dir> --root <根目录>` |
| `build` | `dir`、`target`：`both`（Hydro 与 HOJ）或单个 OJ | 打题目包 | `python generator/build_package.py` / `build_hoj_package.py` / `build_oj_package.py --target <OJ>` |
| `judge` | `dir`、`source`、`timeLimitMs`（省略时用 `spec.json` 的 `time`） | 本地逐点评测 | `python generator/local_judge.py <dir> --source <source> --time <ms>` |
| `verify` | `dir`、`onTimeout`（可省略：`source`、`rule`、`remember`，为一份解法选择意外超时的处理方式，`rule` 为 `default` 时清除，`remember` 为真时改为默认） | 运行全部解法，核对预期结果与得分上限，为得分过高的错解寻找反例，同一时间只进行一次，进度用 §3.5 查询 | `python generator/verify_solutions.py <dir>` |
| `validate` | `dir` | 用题目的 `validator.cpp` 校验全部输入；没有校验程序时只提示 | `python generator/validate_data.py <dir>` |
| `stress` | `dir`、`source`（省略时为标程）、`rounds`（省略时为 10000） | 随机小数据对拍，反例保存到 `stress/`；被测程序不是标程时，找到反例也算成功 | `python generator/stress_test.py <dir> [--source <source>] [--rounds <n>]` |
| `generate` | `dir`、`answersOnly`（缺省为假） | 用生成器重造全部输入并用标程生成答案；有变化的旧文件备份到 `data-backup/`，失败时不改动 `data/` | `python generator/make_data.py <dir> [--answers]` |
| `similar` | `dir`、`text`（省略时读取已有的 `similar.txt`） | 保存并检查查重文字是否脱敏，结果在 `similar`。不联网，由使用者自己提交 | `python generator/find_similar.py <dir>` |
| `review` | `dir`，以及 `items`（审查项的数组）或 `report`（审查报告），两者都省略时读取上次的结果 | 取得审查要求、保存或读取审查结果，结果在 `review`。`items` 含 `blind` 时把题面导出到临时目录，位置在 `command.stdout`。不改动题目 | `python generator/review_problem.py <dir>` |
| `doctor` | 无 | 实际运行出题需要的程序，列出不能用的项与修复方法 | `python tools/doctor.py` |
| `statement-save` | `dir`、`hide`、`misleading` | 选择题面显示哪些部分、样例解释是否误导向，写进 `spec.json` 的 `statement`，不改 `problem.md` | 无 |
| `preset-use`、`preset-delete` | `id` | 切换正在使用的预设；删除自建的预设，用过它的比赛改为跟随正在使用的预设 | `algohone preset use/delete <预设>` |
| `inbox-send` | `label`、`text`，可选 `about`、`to`、`direct` | 把指令放进队列等 agent 取走；`direct` 表示面板自己送进宿主的对话 | 无 |
| `inbox-remove`、`inbox-confirm` | `id`；`confirm` | 撤回指令或移除记录；发送前是否确认 | 无 |
| `proposal-apply` | `id`、`items`（每条的 `key`、`before`、`after`、`details`，取自用户看到的内容） | 写入确认过的建议；内容与用户看到的不同时，那一条不写入 | 无 |
| `proposal-edit`、`proposal-dismiss` | `id`；`key` 与 `data`；`keys`（省略时为全部） | 修改一条建议，不写入；不采纳 | 无 |
| `preset-copy`、`preset-rename` | `id`、`name` | 复制或改名。内置预设只能复制 | `algohone preset copy/rename <预设> <名称>` |
| `preset-save` | `id`、`item`、`value` | 修改一项，`value` 为 `null` 或空白时恢复默认。`item` 是 `rules`、`parts`、`cover`、`levels` 或文字模板 `code`、`editorial`、`statement`、`requirements`、`misleading`、`contest`。`rules` 中没有给出的字段保持不变。代码模板按预设的 C++ 标准检查能否编译，不通过也会保存。各项的用法见 `specs/user-content.md` §5 | `algohone template <模板> <文件 或 none>` |
| `topic-save` | `preset`、`topic`（省略时新增）、`name`、`aliases`、`difficulty`、`included`、`retag` | 修改知识点。名称与别名对所有预设生效，难度与是否收录只对 `preset` 生效；改名后旧名成为别名。`retag` 是要一起改标签的题目目录 | 无 |
| `topic-merge` | `from`、`into`、`retag` | 把几个知识点并入一个，原来的名称都成为别名 | 无 |
| `topics-include` | `preset`、`topics`、`included` | 批量启用或停用知识点。内置预设拒绝修改 | 无 |
| `topic-delete` | `topic` | 删除自己添加的知识点，题目标签不变 | 无 |
| `open` | `dir` | 打开目录 | 系统文件管理器 |
| `oj-save` | `profile` | 新增或更新连接档案 | 写入 OJ 配置 |
| `oj-delete` | `id` | 删除连接档案 | 写入 OJ 配置 |
| `oj-set-active` | `id` | 设为默认档案 | 写入 OJ 配置 |
| `oj-test` | `id` | 对档案 `base` 做 HTTP 可达性探测 | 不启动登录：用 `net_route.py` 走与登录相同的线路，只回显状态码、耗时与线路，不发送凭据 |
| `oj-languages` | `id` | 读取 OJ 上可以提交的语言，写入档案的 `languages.online`；第一次读取时给出初始映射，之后去掉已经没有的语言。只用于 Hydro、HOJ 与 QDUOJ，不改动线上 | `list_languages.py` |
| `oj-languages-save` | `id`、`choice` | 保存语言映射：`submit` 是允许提交的本地语言，`ids` 是每种本地语言在 OJ 上的编号；`choice` 为 `null` 时停用。`oj-save` 不改动映射，换了网址或类型时清除 | 写入 OJ 配置 |
| `oj-login` | `id` | 用凭据登录并确认权限，不改动 OJ | `publish_problem.py --check-login` |
| `oj-sign-in` | `id`、`password`、`remember` | 用档案的 `user` 与密码登录，只保留取得的登录状态；`remember` 为真时另由操作系统保管密码，见 §4 | 设置同名环境变量 |
| `oj-credential-set` | `id`、`value`、`token` | 保存凭据；`token` 为真时 `value` 是从浏览器复制的内容，从中识别 Cookie 或 Token，见 §4 | 设置同名环境变量 |
| `oj-exposed-clear` | 无 | 清除未加密钥匙串中记住的密码，见 §4 | 无 |
| `oj-credential-clear` | `id` | 清除登录状态与已保存的凭据 | 无 |
| `oj-teams` | `id` | 列出当前账号可以管理的团队，结果在 `teams`。目前只有 HOJ | `hoj-bridge/publish_problem.py --list-teams` |
| `publish` | `dir`、`profileId`、`team`、`pid`、`hidden`、`dryRun` | 检查题目后发布；`hidden` 与 `dryRun` 缺省为真。实际发布在后台进行，用 §3.3 查询 | `publish_problem.py --problem-dir <dir> [--dry-run]` |
| `oj-next-ids` | `profileId`、`team`、`dirs` | 给新题目编排编号，结果在 `nextIds`。连接已登录时读取 OJ 上已有的编号（缓存一分钟），不改动线上。连接有 `idRule` 时按规则编排，否则先用 `spec.json` 的 `pid`，其余接着线上的编号。团队中的编号不含团队简称。不用于 UOJ 与 SyncOJ | `list_ids.py` |
| `oj-compare` | `dir`、`profileId`、`team`、`pid` | 检查题目后取回 OJ 上的同一道题（SyncOJ 除外）并比较，结果在 `comparison`，不改动线上 | `update_problem.py --problem-dir <dir>` |
| `oj-update` | `dir`、`profileId`、`team`、`pid`、`expect`、`deleteExtra` | 用本地内容更新线上题目。`expect` 是 `comparison.fingerprint`，线上或本地有变化时拒绝更新；更新前备份到 `backups/`。在后台进行，用 §3.3 查询 | `update_problem.py --problem-dir <dir> --apply --expect <确认码> [--delete-extra]` |
| `syncoj-contests` | `id` | 列出访问令牌可用的未归档场次，结果在 `contests` | `syncoj-bridge/publish_problem.py --list-contests` |
| `syncoj-publish` | `profileId`、`contestId`、`dir` 或 `plan`、`ident`、`overwrite`、`running`、`dryRun` | 把一道题或比赛计划中的全部题目导入 SyncOJ 场次。`dryRun` 缺省为真，会上传题目包取得预览，结果在 `preview`，不改动场次。覆盖同名题目与修改进行中的场次分别需要 `overwrite` 与 `running` | `syncoj-bridge/publish_problem.py --contest <场次> --problem-dir <题目>... [--dry-run]` |
| `contest-save` | `contest`（`id`/`title`/`problems`，可选 `preset`/`subtitle`/`level`/`time`） | 保存比赛计划。没有给出的可选项保持不变，空字符串清除 | 写入比赛配置 |
| `contest-pick` | `groups`（每组 `count`、`min`、`max`、`tags`，或用难度等级名称 `level` 代替范围）、`repeat`、`id`、`preset`（取难度等级的预设） | 按条件随机选题，结果在 `picked`，不保存。`repeat` 缺省为假，不选其他比赛计划中已有的题；`id` 是正在编辑的计划，它自己的题目不算用过。题目不够时 `ok` 为假，仍返回已选到的题 | 只读取题目与比赛配置 |
| `contest-delete` | `id` | 删除比赛计划，以及它的赛后分析与每个人的成绩 | 写入比赛配置 |
| `contest-build` | `id` | 按比赛采用的预设与封面文字构建交付物 | `python generator/build_contest.py --contest <title> --problems <列表> --out dist/<id>` |
| `contest-solutions` | `id` | 按比赛顺序合并各题题解，缺题解等提醒写在 `message` 中 | `python generator/merge_solutions.py --contest <title> --problems <列表> --out dist/<id>` |
| `contest-publish` | `id`、`profileId`、`team`、`start`、`durationHours`、`rule`、`pids`、`dryRun` | 用已发布的题目在 OJ 上创建比赛；`pids` 缺省取各题发布时的编号，没有记录时取 `spec.json` 的 `pid`（UOJ 除外），`dryRun` 缺省为真。比赛说明由预设的 `contest` 模板填写，预演时显示。实际创建在后台进行，用 §3.3 查询 | `publish_contest.py --title <标题> --start <时间> --duration <小时> --rule <赛制> --pids <编号> [--dry-run]` |
| `contest-analyze` | `id`，以及 `table`（`name` 与 Base64 的 `data`）或 `profileId` 加 `contest`（比赛网址或 id） | 分析成绩表格，或从 Hydro、HOJ 读取成绩后分析，不修改 OJ；进度与结果用 §3.6 查询。给出 `keep`（表格可带 `source` 与 `account`）时另外保存每个人的成绩，缺省不保存 | `fetch_results.py --contest <比赛> --out <文件>`，`python generator/analyze_contest.py <文件> --problems <列表>` |
| `scores-delete` | `id`（可选） | 删除一场的成绩；没有 `id` 时删除全部成绩与对照表 | 无 |
| `scores-date` | `id`、`date` | 修改一场比赛的日期 | 无 |
| `people-rename`、`people-split` | `id`（`people-rename` 另有 `name`） | 修改姓名，或把一人的各个用户名拆开 | 无 |
| `people-merge`、`people-distinct` | `ids` | 合并为同一人，或记下不是同一人 | 无 |
| `people-import` | `text` | 用 CSV 更新对照表 | 无 |
| `env-install` | `agent`、`scope=user/project` | 接入或更新一个 agent | `algohone install --agent <agent>` |
| `env-uninstall` | `agent`、`scope` | 断开一个 agent | `algohone uninstall --agent <agent>` |
| `git-init` | 无 | 把 root 变成 git 仓库，并写入缺少的 `.gitignore` 与 `.gitattributes` | `git init` |
| `git-save` | `dir`，或 `dirs`（多道题），都省略时为全部题目、`message`、`data`（缺省为假）、`ignored` | 保存版本：已保存过的文件与没有被忽略的新文件。新的测试数据只在 `data` 为真，或以前保存过且没有被忽略时包含。`data` 为真而数据被 `.gitignore` 忽略时，要用 `ignored` 给出用户确认过的数量，实际更多时拒绝；拒绝超过 100 MB 的文件 | `git add`、`git commit --only` |
| `git-restore` | `dir`、`version` | 自动保存当前内容，再把题目退回到该版本并保存 | `git checkout <version> -- <dir>` |
| `git-push` | `accept`、`ignored` | 省略 `accept` 时不推送，返回 `push`；`accept` 是用户确认过的 `push.visibility`，重新检查后仓库公开或无法确认且与它不同时拒绝；被忽略的文件多于 `ignored`（缺省 0）时也拒绝 | `git push` |
| `git-remote` | `url`、`confirm` | 省略 `confirm` 时只检查，返回 `remote`；`confirm` 为真时更换推送到的远程仓库，`url` 为空时停用。拒绝带账号或密码的地址 | `git remote set-url`、`git remote remove` |
| `git-move` | `path` | 只把版本记录搬到题库以外的 `path`，为空时搬回 `.git`；记录读不到时改为重新指定位置 | `git init --separate-git-dir <path>` |
| `git-copy` | `path` | 设置每次保存后另存的一份并立即同步，为空时停止 | `git push <path>` |
| `git-relocate` | `path` | 把题目与版本复制到新的根目录，原目录保留 | 复制整个目录 |
| `update-check` | 无 | 检查更新并取得更新日志 | `algohone update --check` |
| `update-install` | 无 | 安装检查到的新版本；有任务运行时拒绝 | `algohone update` |
| `update-restart` | 无 | 用装好的新版本重启独立面板，端口与令牌不变；在 DeepSeek Harness 中拒绝 | 无 |
| `update-later` | 无 | 当前的更新推迟一天再询问 | 无 |
| `update-settings` | `settings`：`check`、`auto`、`source`、`proxy` 中的若干项 | 修改更新设置 | `algohone config` |
| `problems-edit` | `dirs`、`difficulty`、`add`、`remove`、`dryRun` | 修改多道题的难度与知识点，改动前后的内容在 `edits`。`dryRun` 缺省为真 | 写入 `spec.json` |
| `blind-export` | `dirs` | 导出多道题的盲审题面 | `algohone blind export` |
| `batch-check` | `dirs`、`steps`、`rerun`、`onTimeout` | 批量检查，`onTimeout` 为上次意外超时的解法一起选择处理方式，`steps` 含 `data` 时重造数据。在后台进行，用 §3.12 查询，下同 | `python generator/batch_check.py <dir>...` |
| `batch-build` | `dirs`、`target` | 批量打包 | 逐题同 `build` |
| `batch-publish-plan` | `dirs`、`profileId`、`team` | 逐题核对，列出要新建与更新的题目，不改动 OJ | 逐题同 `publish` 预演与 `oj-compare` |
| `batch-publish` | `profileId`、`team`、`items`（每项 `dir`、`pid`、`expect`） | 按核对过的名单发布，带 `expect` 的更新线上题目 | 逐题同 `publish` 与 `oj-update` |
| `batch-contest-build` | `ids` | 批量构建比赛 | 逐场同 `contest-build` |
| `batch-stop` | 无 | 停止正在进行的批量任务，保留已经完成的结果 | 无 |
| `batch-view` | `view`：`bar` 或 `page` | 批量操作显示在底部还是右侧，默认 `bar` | 无 |
| `batch-jobs` | `jobs`：1 到 256，`null` 表示处理器核数 | 批量检查最多同时处理几道题 | `algohone config batch-jobs` |
| `retest-save` | `settings`：`enabled`、`times`（1 到 100）中的若干项 | 超时后是否自动重测，适用于这台电脑上的全部题目 | `algohone config retest` |
| `judging-save` | `settings`：`limitFactor`（1 到 10）、`onTimeout`、`wideFactor`（1 到 10）、`standardMs`（100 到 60000，`null` 表示清除）中的若干项 | 怎样判断超时，适用于这台电脑上的全部题目 | `algohone config limit-factor`、`on-timeout`、`wide-factor`、`standard-ms` |
| `speed-check` | 无 | 比对这台电脑与内置标准环境的速度，返回 `speed`：`ratio`（慢几倍）、`low`、`high`、`parts` 与 `busy`；结果保存在数据目录的 `guide.json` | `algohone speed` |
| `guide-done` | 无 | 记下引导已经走完或跳过，之后打开面板时不自动显示 | 无 |

`team` 可选，内容为 `id` 与 `name`，表示在 HOJ 的这个团队中操作（脚本的 `--gid`），省略时为全站。

响应为 `ActionOutcome`：

| 字段 | 含义 |
|---|---|
| `ok` | 动作是否成功 |
| `message` | 面向用户的一行摘要 |
| `command` | 子进程结果，可选：`ok`、`exitCode`、`stdout`、`stderr`、`durationMs`、`argv` |
| `state` | 写操作后的 `WorkbenchState`；只读动作省略 |
| `job` | 实际发布时返回已启动的发布任务 |
| `batch` | 刚启动的批量任务，内容同 §3.12 |
| `edits` | `problems-edit` 的改动，每题一项：`name`、`before`、`after` |
| `picked` | `contest-pick` 的结果，每组一项：`problems`、缺少的题数 `missing`、差一点符合条件的题数 `skipped`（`used` / `unfinished` / `unrated` / `taken`） |
| `contests` | `syncoj-contests` 读到的场次 |
| `teams` | `oj-teams` 读到的团队，每项有 `id` 与 `name` 等 |
| `comparison` | `oj-compare` 的结果：`same`、`fingerprint`、`changes`（差异）、`extras`（线上多出的测试数据）、`facts`、`warnings` |
| `preview` | `syncoj-publish` 预演得到的导入计划，`reminders` 是检查题目时的提醒 |
| `push` | 推送前的核对结果：`remote`、`urls`、`branch`、`target`、`visibility`（`public` / `unknown` / `private` / `local`）、`versions`、`files`，以及其中被 `.gitignore` 忽略的文件数 `ignored` 与前几个 `ignoredFiles` |
| `remote` | 远程地址的检查结果：`url`、`visibility`、`content`（`new` 将创建 / `empty` / `related` 已有本机的版本 / `other` 别的内容 / `unreachable`）、`reason` |
| `similar` | 查重文字 `text`、是否通过 `ok`、`errors`、`warnings` 与查重网站 `sites` |
| `review` | 全部审查项 `items`：`key`、`label`、`hint`、是否默认选中 `default`，审查过的另有 `finishedAt`、`changed` 与 `result` |

### 3.8 GET /algohone/api/checks?dir=<题目目录>

返回该题保存在 `.aho/` 中的检查结果，没有运行过的不列出：`kind`（`verify` / `validate` / `stress`）、`ok`、`message`、
`finishedAt`、`changed`（之后改动过的文件，不为空表示已过期），`verify` 另带 `report`。目录越界时返回 400。

### 3.9 POST /algohone/api/import

请求体是题目包 zip 本身，`Content-Type` 必须是 `application/zip`，否则返回 415；超过 1 GB 返回 413。
等价命令为 `python generator/import_package.py <题目包> --out <root>`。响应为 `ActionOutcome`，另有 `imported`，
是新建的题目目录相对 root 的路径。上传的文件在处理后删除；`/action` 不接受导入。

### 3.10 GET /algohone/api/git

返回 root 所在 git 仓库的状态：`status`（`ready` / `none` / `unavailable`）、`top`、`branch`、`remote`、`outgoing`（未推送的版本数）、
`blocked`（不能保存的原因）、版本记录的目录 `records` 与是否搬动过 `moved`、另存的一份 `copy`（`path` 与 `status`）、读不到的记录目录 `lost`、
题库搬到的新目录 `successor`，以及每道题的 `changed`、`files`、`saved`、`data`、`generator`，以及 `data/` 中被忽略而没有保存的文件数 `ignored` 与前几个 `ignoredFiles`。它不包含在 §3.1 中，以免拖慢状态读取。

- `GET /algohone/api/git-versions?dir=<题目目录>`：这道题的历史版本，从新到旧，最多 100 个。
- `GET /algohone/api/git-diff?dir=<题目目录>&version=<版本>`：该版本的改动；省略 `version` 时为未保存的改动。

目录越界或仓库不可用时返回 400。

### 3.11 GET /algohone/api/preset?id=<预设>

返回一套预设的完整内容：§3.1 中的字段，加上 `texts`（各模板的 `path`、`text` 与示例 `example`）与 `topics`
（知识点的 `id`、`name`、`aliases`、`group`、`difficulty`、`included`、`custom`）。省略 `id` 时为正在使用的预设，没有这个预设时返回 400。

### 3.12 GET /algohone/api/batch

返回当前或最近一次批量任务，没有时为 `null`：`status`（`running` / `stopping` / `done` / `stopped` / `failed`）、`done`、`total` 与每道题的 `items`。
同一时间只有一个批量任务，进行时拒绝其他耗时的动作。只保存在内存中，面板服务退出后任务停止。

## 4. OJ 连接档案

- 档案字段：`id`、`kind`（`hydro`、`hoj`、`syncoj`、`domjudge`、`qduoj` 或 `uoj`）、`name`、`base`、`user`、`credentialEnv`。
- `credentialEnv` 是**凭据名**，与环境变量同名（例如 `HYDRO_PASSWORD`、`HOJ_TOKEN`），不是密码本身。
  填了 `user` 时它是密码；没填时是 Cookie 或 Token。SyncOJ 的总是访问令牌。Hydro 的非默认域写在 `base` 里：`https://hydro.example.com/d/<域>`。
- 在面板中登录后使用登录状态，忽略 `credentialEnv`。登录状态按档案的 `id`、`kind`、`base` 与 `user` 保存，改动其中一项或删除档案时清除。
  DOMjudge 的会话很快失效，所以改为把密码留在进程内存中。
- 用户勾选「记住密码」时，密码经 `password_vault.py` 交给操作系统保管（DPAPI、macOS 钥匙串或 GNOME 钥匙串），名称与登录状态相同，一起清除。
  Linux 上保存前试写一个随机值，确认钥匙串文件已加密，否则拒绝保存。删除后核对条目确实消失，没有消失时报错并保留记录。
  `rememberProblem` 是不询问系统就能看出的障碍（没有 `secret-tool`，或默认钥匙串文件是明文），有值时面板禁用勾选并写明原因；为 `null` 时仍以保存时的检查为准。
  `exposedPasswords` 是未加密钥匙串中的密码数，`oj-exposed-clear` 清除它们。
  使用前确认登录仍有效，失效时用它重新登录；被 OJ 拒绝的密码只试一次，等用户重新登录。
- 档案的 `route` 为 `direct` 或 `proxy` 时固定线路，`proxy` 是代理地址，省略时使用系统代理。没有 `route` 时按环境变量与系统代理选择。
- 在 DSH 中，登录状态由它的凭据服务保存与读取。独立面板读取环境变量，在面板里填写的值只留在进程内存中。
  面板只能写入以 `HYDRO_`、`HOJ_`、`SYNCOJ_`、`DOMJUDGE_`、`QDUOJ_`、`UOJ_`、`AHO_` 开头的凭据名，避免覆盖模型密钥等无关凭据。
- 连接测试只对档案的 `base` 做 HTTP 可达性探测并回显状态码与耗时，**不发送凭据**；登录检查才会使用凭据。
- 凭据只经环境变量传给发布脚本，不出现在命令行、状态与日志中。

## 5. 错误与安全边界

- **路径限制**：所有 `dir` 与题目路径必须位于工作台 root 内；越界或不存在时直接报错，不执行命令。
- **题面预览**：题面按不可信内容处理。HTML 标签转为文字，只有 http 与 https 地址成为链接，图片只读取题目目录内的文件，不加载外部资源。
- **原题查重**：宿主不向查重网站发送任何内容。文字通过检查、使用者勾选确认后，面板只复制文字并打开网站，每次确认只对一个网站有效。
- **凭据**：档案只记录凭据名；系统自己的文件不保存明文，任何接口都不返回明文。
- **远程与批量**：面板的 OJ 操作等价于对应命令行，批量操作先用 `--dry-run` 验证。
- **子进程**：宿主以固定 argv 调用 Python 脚本，工作目录为 root；超时后终止并返回失败原因；
  输出在面板日志区显示，超过显示上限时截断，但保留退出码与 stderr 摘要。
- **DeepSeek Harness 面板的访问控制**：0.2.3 起由平台要求登录并校验 `Host`；更早的平台没有登录，插件只接受用 IP 地址或 localhost 访问的请求。
- **独立面板的访问控制**：只监听 `127.0.0.1`；首次打开用启动时随机生成的令牌换取会话 Cookie；校验 `Host`，写请求必须同源。
- **环境接入**：只更新或删除本系统写入的内容；来源不明的同名内容与无法解析的配置文件不改动。
- **自动更新**：默认开启，经 npm 从所选的源安装正式版，只更新本系统写入的内容、npm 全局安装与从 npm 安装的 DSH 插件；来源与代理地址不接受账号密码。
- **无隐式覆盖**：更新已发布的题目必须由用户在面板中看过差异再确认。发布与更新之后自动核对，只报告差异，不自动修改。
- **无隐式发布**：发布题目与创建比赛必须由用户在面板中先预演、再确认；题目与 HOJ 比赛默认对选手隐藏；同一时间只进行一次发布，完成后仍需到网页核对。
  MCP 服务不提供发布工具，也不能创建比赛。

## 6. 与命令行的等价关系

- 面板动作一律映射到 §3.7 表与 §3.9 中的命令，产物、退出码与校验标准同手工执行完全一致。
- 面板不承载出题业务逻辑：知识点锁定、分数表、数据构造、击杀矩阵、盲审等仍按 SKILL.md 工作流执行。
- 面板不替代发布闸口：`blind_review.py` 与 `check_statement_style.py` 仍需在打包/发布前人工或技能内执行。

## 7. 人工验收清单

- [ ] 侧边栏出现「算砚」，九个标签页可切换。
- [ ] 总览显示 root、插件版本、题目数与整体进度；skill 未注册时有提示。
- [ ] 至少一道题出现在题目页，检查与构建返回可读日志。
- [ ] 新建题目后列表中出现这道题，进度全部未完成；修改题面后「题面」变为完成。
- [ ] 本地评测按指定时限跑通 std，输出逐点结果。
- [ ] 一键验题显示每份解法的逐点结果与用时，不符合预期的解法标出原因，得分过高的解法单独列出。
- [ ] 保存 Hydro/HOJ 档案后刷新可见；连接测试对不可达实例给出可读原因（HTTP 状态码或网络错误）。
- [ ] 填写凭据后登录检查通过；发布先预演、再确认，进度逐步更新，题目在 OJ 上可见且默认隐藏。
- [ ] 比赛计划可保存，一键构建产物与 `build_contest.py` 一致。
- [ ] 导入成绩表格后显示各题统计，重新打开面板后结果仍在。
- [ ] 档案与日志中不出现明文密码或 token。
