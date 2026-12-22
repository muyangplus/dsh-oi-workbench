# 管理面板规范

> 适用：DeepSeek Harness >= 0.1.5-rc.3 的 Web GUI，以及 `oiwb panel` 启动的独立面板，两者是同一个面板。
> 面板是外壳，能力全部来自本技能目录下的 `generator/`、`tools/`、`hydro-bridge/`、`hoj-bridge/` 与 `syncoj-bridge/` 脚本。

## 1. 入口与结构

- 安装插件并重启 DSH 后，Web GUI 侧边栏出现「OI 工作台」，点击打开原生主面板。
- 没有 DSH 时运行 `oiwb panel [--root <目录>] [--port <端口>] [--no-open]`，在浏览器中打开。
- 七个标签页：总览 / 题目 / OJ / 比赛 / 环境 / 更新 / 帮助。
- 题目与比赛操作只访问工作台 root（默认当前工作目录；DSH 用插件配置 `rootDir`，独立面板用 `--root` 指定）。
  root 之外只写两处固定位置：系统数据目录 `~/.oi-workbench/`，以及「环境」页接入 agent 时的技能目录与 MCP 配置。

| 标签页 | 展示 | 动作 |
|---|---|---|
| 总览 | 整体进度、各阶段完成情况、接下来要处理的题目、比赛、OJ 凭据与 agent 接入状态、工作台根目录与版本；`oi-workbench` 技能未注册时给出提示 | 打开题目、构建整场 |
| 题目 | 左侧列出 root 下所有含 `spec.json` 的题目目录与进度，右侧是所选题目的下一步、各阶段状态与命令输出 | 预览题面、检查、构建（Hydro、HOJ 与其他六种 OJ）、本地评测、一键验题、数据校验、自动对拍、打开目录、发布（先预演再确认） |
| OJ | Hydro/HOJ 连接档案列表、默认档案与凭据状态 | 新增/编辑/删除、设为默认、连接测试、填写凭据、登录检查 |
| 比赛 | 已保存的比赛计划（标题 + 题目列表） | 新增/编辑/删除、一键构建、在 OJ 上创建比赛 |
| 环境 | 各 agent 的技能与 MCP 接入状态、是否可更新 | 接入、更新、卸载，范围可选当前用户或当前工作台目录 |
| 更新 | 当前与最新版本、各版本的更新日志、最近一次更新 | 检查更新、安装更新、开关自动检查与自动安装、选择更新来源、GitHub 镜像与代理 |
| 帮助 | 环境要求、按钮与命令对照、安全边界 | 无 |

## 2. 题目发现规则

- 从 root 递归扫描，所有含 `spec.json` 的目录各算一道题；命中后不继续向下钻取。
- 每题返回相对 root 的斜杠路径、绝对路径与徽标：

| 徽标字段 | 含义 |
|---|---|
| `hasProblemMd` | 存在 `problem.md` |
| `hasSolution` | 存在 `solution/solution.md` |
| `hasStd` | 存在 `std/std.cpp` |
| `hasSpec` | 存在 `spec.json`（每道发现的题都有） |
| `caseCount` | `spec.cases` 声明的测试点数，缺失为 0 |
| `hasData` | `data/` 下至少有一个 `.in` |

- 每题另有 `stages`：按出题顺序列出题面、标程、数据、样例、题解、打包是否完成。数据要求输入输出成对且不少于声明的测试点数；
  打包要求目录旁的题目包不早于题面、配置与数据。面板的进度条与 `oiwb_status` 的进度条都由它生成。

## 3. Host HTTP API

前缀 `/oi-workbench/api`，响应统一为 JSON 信封：

```json
{ "ok": true, "value": { } }
```

失败时返回 `{ "ok": false, "error": "可读原因" }`，不返回堆栈。

### 3.1 GET /oi-workbench/api/state

返回 `WorkbenchState`：

| 字段 | 类型 | 含义 |
|---|---|---|
| `root` | string | 工作台根目录绝对路径 |
| `version` | string | 插件版本 |
| `skill` | string | 技能 id，固定为 `oi-workbench` |
| `skillRegistered` | boolean | 会话技能目录中是否已注册该技能 |
| `problems` | ProblemEntry[] | 题目列表，字段见 §2 |
| `oj` | OjConfig | OJ 配置：`profiles` 与 `activeProfileId` |
| `credentials` | 对象 | 以凭据名为键：`configured` 与来源 `source`，不含值 |
| `contests` | ContestEntry[] | 比赛计划：`id`、`title`、`problems`、`updatedAt` |
| `host` | `dsh` / `standalone` | 面板由谁提供 |
| `environments` | EnvironmentEntry[] | 各 agent 在各范围内的 `skill` 与 `mcp` 状态；`panel` 是内置面板的状态，只有支持它的环境才有；`native` 是通过 agent 自带插件或扩展安装的版本 |
| `update` | UpdateState | 更新设置 `settings`、最新版本 `latest`、更新日志 `notes`、是否等待重启 `restart`、最近一次更新 `last` 等，只读本地记录，不联网 |

### 3.2 GET /oi-workbench/api/problems

返回 `{ root, problems }`，`problems` 为 §2 的题目列表。

### 3.3 GET /oi-workbench/api/publish

返回正在进行或最近一次的发布任务，没有则为 `null`：`problem`、`target`、`status`（`running` / `ok` / `failed`）、
`step`、`steps`、`message`，结束后带 `command`。

### 3.4 GET /oi-workbench/api/statement?dir=<题目目录>

把该题的 `problem.md` 渲染为 HTML，返回 `html` 与 `warnings`（无法识别的公式、没有显示的图片）。
没有 `problem.md`、文件超过 1 MB 或目录越界时返回 400。公式的样式与字体由 `/oi-workbench/api/katex/` 下的固定文件提供。

### 3.5 GET /oi-workbench/api/verify

返回各题正在进行或最近一次的验题：`problem`、`status`（`running` / `ok` / `failed`）、`step`、`steps`、`message`，
结束后带 `report`（各解法的预期、得分、逐点结果与不符合预期的原因）。只保存在内存中。

### 3.6 POST /oi-workbench/api/action

请求体是一个动作对象，用 `kind` 判别：

| kind | 参数 | 行为 | 等价命令 |
|---|---|---|---|
| `check` | `dir` | 题目完整性检查 | `python tools/check_problem.py <dir>` |
| `build` | `dir`、`target`：`both`（Hydro 与 HOJ）或单个 OJ | 打题目包 | `python generator/build_package.py` / `build_hoj_package.py` / `build_oj_package.py --target <OJ>` |
| `judge` | `dir`、`source`、`timeLimitMs`（省略时用 `spec.json` 的 `time`） | 本地逐点评测 | `python generator/local_judge.py <dir> --source <source> --time <ms>` |
| `verify` | `dir` | 运行全部解法并核对预期结果，同一时间只进行一次，进度用 §3.5 查询 | `python generator/verify_solutions.py <dir>` |
| `validate` | `dir` | 用题目的 `validator.cpp` 校验全部输入；没有校验程序时只提示 | `python generator/validate_data.py <dir>` |
| `stress` | `dir`、`source`（省略时为标程）、`rounds`（省略时为 10000） | 随机小数据对拍，反例保存到 `stress/`；被测程序不是标程时，找到反例也算成功 | `python generator/stress_test.py <dir> [--source <source>] [--rounds <n>]` |
| `open` | `dir` | 打开目录 | 系统文件管理器 |
| `oj-save` | `profile` | 新增或更新连接档案 | 写入 OJ 配置 |
| `oj-delete` | `id` | 删除连接档案 | 写入 OJ 配置 |
| `oj-set-active` | `id` | 设为默认档案 | 写入 OJ 配置 |
| `oj-test` | `id` | 对档案 `base` 做 HTTP 可达性探测 | 不启动登录：只回显状态码与耗时，不发送凭据 |
| `oj-login` | `id` | 用凭据登录并确认权限，不改动 OJ | `publish_problem.py --check-login` |
| `oj-credential-set` | `id`、`value` | 保存该档案引用的凭据，见 §4 | 设置同名环境变量 |
| `oj-credential-clear` | `id` | 清除已保存的凭据 | 无 |
| `publish` | `dir`、`profileId`、`pid`、`hidden`、`dryRun` | 检查题目后发布；`hidden` 与 `dryRun` 缺省为真。实际发布在后台进行，用 §3.3 查询 | `publish_problem.py --problem-dir <dir> [--dry-run]` |
| `syncoj-contests` | `id` | 列出访问令牌可用的未归档场次，结果在 `contests` | `syncoj-bridge/publish_problem.py --list-contests` |
| `syncoj-publish` | `profileId`、`contestId`、`dir` 或 `plan`、`ident`、`overwrite`、`running`、`dryRun` | 把一道题或比赛计划中的全部题目导入 SyncOJ 场次。`dryRun` 缺省为真，会上传题目包取得预览，结果在 `preview`，不改动场次。覆盖同名题目与修改进行中的场次分别需要 `overwrite` 与 `running` | `syncoj-bridge/publish_problem.py --contest <场次> --problem-dir <题目>... [--dry-run]` |
| `contest-save` | `contest`（`id`/`title`/`problems`） | 保存比赛计划 | 写入比赛配置 |
| `contest-delete` | `id` | 删除比赛计划 | 写入比赛配置 |
| `contest-build` | `id` | 一键构建比赛交付物 | `python generator/build_contest.py --contest <title> --problems <列表> --out dist/<id>` |
| `contest-publish` | `id`、`profileId`、`start`、`durationHours`、`rule`、`pids`、`dryRun` | 用已发布的题目在 OJ 上创建比赛；`pids` 缺省取各题 `spec.json` 的 `pid`，`dryRun` 缺省为真。实际创建在后台进行，用 §3.3 查询 | `publish_contest.py --title <标题> --start <时间> --duration <小时> --rule <赛制> --pids <编号> [--dry-run]` |
| `env-install` | `agent`、`scope=user/project` | 接入或更新一个 agent | `oiwb install --agent <agent>` |
| `env-uninstall` | `agent`、`scope` | 断开一个 agent | `oiwb uninstall --agent <agent>` |
| `update-check` | 无 | 检查更新并取得更新日志 | `oiwb update --check` |
| `update-install` | 无 | 安装检查到的新版本 | `oiwb update` |
| `update-settings` | `settings`：`check`、`auto`、`source`、`proxy` 中的若干项 | 修改更新设置 | `oiwb config` |

响应为 `ActionOutcome`：

| 字段 | 含义 |
|---|---|
| `ok` | 动作是否成功 |
| `message` | 面向用户的一行摘要 |
| `command` | 子进程结果，可选：`ok`、`exitCode`、`stdout`、`stderr`、`durationMs`、`argv` |
| `state` | 写操作后的 `WorkbenchState`；只读动作省略 |
| `job` | 实际发布时返回已启动的发布任务 |
| `contests` | `syncoj-contests` 读到的场次 |
| `preview` | `syncoj-publish` 预演得到的导入计划 |

## 4. OJ 连接档案

- 档案字段：`id`、`kind`（`hydro`、`hoj` 或 `syncoj`）、`name`、`base`、`user`、`credentialEnv`。
- `credentialEnv` 是**凭据名**，与环境变量同名（例如 `HYDRO_PASSWORD`、`HOJ_TOKEN`），不是密码本身。
  填了 `user` 时凭据是密码；没填时 Hydro 为 Cookie，HOJ 为 Token。SyncOJ 只用访问令牌，`user` 总是空。Hydro 的非默认域写在 `base` 里：`https://hydro.example.com/d/<域>`。
- 在 DSH 中，凭据由它的凭据服务保存与读取。独立面板读取环境变量，在面板里填写的值只留在进程内存中。
  面板只能写入以 `HYDRO_`、`HOJ_`、`SYNCOJ_`、`OIWB_` 开头的凭据名，避免覆盖模型密钥等无关凭据。
- 连接测试只对档案的 `base` 做 HTTP 可达性探测并回显状态码与耗时，**不发送凭据**；登录检查才会使用凭据。
- 凭据只经环境变量传给发布脚本，不出现在命令行、状态与日志中。

## 5. 错误与安全边界

- **路径限制**：所有 `dir` 与题目路径必须位于工作台 root 内；越界或不存在时直接报错，不执行命令。
- **题面预览**：题面按不可信内容处理。HTML 标签转为文字，只有 http 与 https 地址成为链接，图片只读取题目目录内的文件，不加载外部资源。
- **凭据**：档案只记录凭据名；系统自己的文件不保存明文，任何接口都不返回明文。
- **远程与批量**：面板的 OJ 操作等价于对应命令行，批量操作先用 `--dry-run` 验证。
- **子进程**：宿主以固定 argv 调用 Python 脚本，工作目录为 root；超时后终止并返回失败原因；
  输出在面板日志区显示，超过显示上限时截断，但保留退出码与 stderr 摘要。
- **DeepSeek Harness 面板的访问控制**：0.2.3 起由平台要求登录并校验 `Host`；更早的平台没有登录，插件只接受用 IP 地址或 localhost 访问的请求。
- **独立面板的访问控制**：只监听 `127.0.0.1`；首次打开用启动时随机生成的令牌换取会话 Cookie；校验 `Host`，写请求必须同源。
- **环境接入**：只更新或删除本系统写入的内容；来源不明的同名内容与无法解析的配置文件不改动。
- **自动更新**：默认开启，经 npm 从所选的源安装正式版，只更新本系统写入的内容、npm 全局安装与从 npm 安装的 DSH 插件；来源与代理地址不接受账号密码。
- **无隐式发布**：发布题目与创建比赛必须由用户在面板中先预演、再确认；题目与 HOJ 比赛默认对选手隐藏；同一时间只进行一次发布，完成后仍需到网页核对。
  MCP 服务不提供发布工具，也不能创建比赛。

## 6. 与命令行的等价关系

- 面板动作一律映射到 §3.6 表中的命令，产物、退出码与校验标准同手工执行完全一致。
- 面板不承载出题业务逻辑：知识点锁定、分数表、数据构造、击杀矩阵、盲审等仍按 SKILL.md 工作流执行。
- 面板不替代发布闸口：`blind_review.py` 与 `check_statement_style.py` 仍需在打包/发布前人工或技能内执行。

## 7. 人工验收清单

- [ ] 侧边栏出现「OI 工作台」，七个标签页可切换。
- [ ] 总览显示 root、插件版本、题目数与整体进度；skill 未注册时有提示。
- [ ] 至少一道题出现在题目页，检查与构建返回可读日志。
- [ ] 本地评测按指定时限跑通 std，输出逐点结果。
- [ ] 一键验题显示每份解法的逐点结果，不符合预期的解法标出原因。
- [ ] 保存 Hydro/HOJ 档案后刷新可见；连接测试对不可达实例给出可读原因（HTTP 状态码或网络错误）。
- [ ] 填写凭据后登录检查通过；发布先预演、再确认，进度逐步更新，题目在 OJ 上可见且默认隐藏。
- [ ] 比赛计划可保存，一键构建产物与 `build_contest.py` 一致。
- [ ] 档案与日志中不出现明文密码或 token。
