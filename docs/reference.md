# 命令与工具参考

本文列出 `algohone` 命令、MCP 工具、环境变量、数据位置与脚本，供查阅。题目配置文件的字段见 [`spec.json` 字段](spec.md)。

## `algohone` 命令

没有全局安装时，用 `npx @muyangplus/algohone` 代替 `algohone`。
`aho` 是 `algohone` 的缩写，全局安装后可用。两者功能相同。

| 命令 | 作用 |
|---|---|
| `algohone panel [--root <目录>] [--port <端口>] [--no-open]` | 打开管理面板 |
| `algohone mcp [--root <目录>]` | 运行 MCP 服务，由 agent 启动 |
| `algohone install --agent <名称>` | 接入 agent：安装技能并登记 MCP 服务，OpenCode 另外安装内置面板 |
| `algohone uninstall --agent <名称>` | 断开 agent |
| `algohone update [--project <目录>]` | 更新到最新版本，并显示更新日志 |
| `algohone config [<名称> <值>]` | 查看或修改设置：[更新](#更新设置)、[重测](checking.md#超时后重测)、[判断超时](checking.md#怎样判断超时)与[批量检查](checking.md#批量检查) |
| `algohone list [--project <目录>]` | 查看接入状态 |
| `algohone status [--root <目录>] [--json]` | 查看各题进度与下一步 |
| `algohone check <题目目录> [--json]` | 检查题目是否齐全 |
| `algohone judge <题目目录> [--source <源码>] [--json]` | 本地评测，默认评测标程 |
| `algohone batch [<目录>…] [--steps <步骤>] [--jobs <N>] [--rerun\|--failed]` | [批量检查](checking.md#批量检查)整个题库，可以中断后继续，`--help` 查看全部选项 |
| `algohone blind export\|save\|summary [<目录>…]` | [批量盲审](checking.md#批量盲审)：导出题面、保存报告并汇总，`--help` 查看全部选项 |
| `algohone build <题目目录> [--target <OJ>] [--json]` | 打包，默认打包 Hydro 与 HOJ |
| `algohone import <题目包> [--root <目录>] [--json]` | [导入](authoring.md#导入已有题目) Hydro、HOJ 或 Polygon 题目包，每道题新建一个目录 |
| `algohone pick <条件>… [--repeat] [--save <比赛标题>] [--root <目录>] [--json]` | [按条件选题](contests.md#按条件选题)组卷，可以保存为比赛计划 |
| `algohone similar <题目目录> [--json]` | 检查查重文字是否脱敏，列出查重网站，不联网，见[原题查重](checking.md#原题查重) |
| `algohone review <题目目录> [--json]` | 查看上次的审查结果，见[题目审查](checking.md#题目审查) |
| `algohone inbox wait [--agent <名称>] [--timeout <秒>] [--json]` | 等待[面板发送的指令](panel.md#把指令发送给-agent)，收到后输出并结束，默认最多等 110 分钟 |
| `algohone inbox done <编号> [--summary <结果>] [--failed]` | 报告一条指令的结果 |
| `algohone propose <JSON 文件> [--root <目录>] [--json]` | 提交修改建议，内容与 `algohone_propose` 的参数相同，在面板中[确认](panel.md#确认-agent-的建议)后才写入 |
| `algohone doctor [--json]` | 环境体检：检查 Python、g++、静态编译、testlib、其他解法语言与 XeLaTeX，并给出修复方法 |
| `algohone speed [--share] [--json]` | [比对这台电脑与参考环境的速度](checking.md#比对这台电脑的速度)，给出判断超时的倍数的建议；`--share` 只输出一行结果，[发给别人用来比对](checking.md#让别人代测) |
| `algohone series [<系列>] [--dry-run] [--json]` | 查看或选择[赛事系列](presets.md#赛事系列)：`noi`、`xcpc`、`ioi`、`custom`；`--dry-run` 只列出会改变的默认值 |
| `algohone preset [use\|copy\|rename\|delete <预设> [<名称>]] [--json]` | 查看、切换、复制、改名或删除[模板预设](presets.md#模板预设) |
| `algohone template [<模板> [<文件>\|none]] [--json]` | 查看、设置或恢复正在使用的预设中的一份模板：`code`、`editorial`、`statement`、`requirements`、`misleading`、`contest` |
| `algohone --help`、`algohone --version` | 查看用法与版本 |

agent 名称为 `claude`、`codex`、`cursor`、`gemini`、`copilot`、`opencode`、`dsh`，多个用逗号分隔。`all` 表示除 `dsh` 以外的全部。
`dsh` 是 DeepSeek Harness，通过它自己的命令安装插件，不支持 `--project`、`--skill-only` 与 `--link`，见[安装与更新](installation.md#deepseek-harness)。

| 选项 | 适用命令 | 作用 |
|---|---|---|
| `--project <目录>` | `install`、`uninstall`、`update`、`list` | 只对该项目生效，默认对当前用户生效 |
| `--dry-run` | `install`、`uninstall` | 只显示将要执行的操作 |
| `--skill-only` | `install` | 只安装技能，不登记 MCP 服务，也不安装内置面板 |
| `--force` | `install` | 覆盖来源不明的同名内容 |
| `--link` | `install` | 指向当前安装位置而不是复制，用于开发 |
| `--check` | `update` | 只检查并显示更新日志，不安装 |
| `--local` | `update` | 不联网，把已接入的环境更新到当前运行的版本 |

### 更新设置

| 名称 | 取值 | 默认 |
|---|---|---|
| `check-update` | `on`、`off`：每天检查一次更新 | `on` |
| `auto-update` | `on`、`off`：检查到新版本后自动安装，面板打开时先询问，关闭检查时不生效 | `on` |
| `update-channel` | `stable`（只收到正式版）、`beta`（同时收到测试版） | `stable` |
| `update-source` | `auto`（自动选择最快的）、`npm`、`github` | `auto` |
| `update-mirror` | 所选来源的镜像：`auto`（自动选择最快的）、`direct`（直连）、镜像代号（例如 `registry.npmmirror.com`、`gh-proxy.com`，以更新页列出的为准），或以 `https://` 开头的镜像地址。来源为 `npm` 时还可以是 `npm-config`（沿用 npm 配置） | `auto` |
| `update-proxy` | `http://`、`https://` 或 `socks5://` 代理地址，`none` 表示沿用 npm 配置与环境变量 | `none` |

先设置来源，再设置镜像；更换来源后镜像恢复为 `auto`。0.7.0 及更早的写法 `update-source npmmirror`、`update-source npm-config` 与 `update-source <npm 源地址>` 仍然可用，等同来源 `npm` 加对应的镜像。

自定义 GitHub 镜像的用法必须是把完整的 GitHub 地址接在镜像地址后面，例如 `https://镜像/https://github.com/…`。

镜像与代理地址都不能包含账号或密码。需要登录的源写在 npm 配置里，需要登录的代理写在环境变量 `HTTPS_PROXY` 里。

`retest` 与 `retest-times` 不属于更新，见[超时后重测](checking.md#超时后重测)。`limit-factor` 与 `standard-ms` 见[怎样判断超时](checking.md#怎样判断超时)，`on-timeout` 与 `wide-factor` 见[不该超时的解法超时](checking.md#不该超时的解法超时)，`batch-jobs` 见[批量检查](checking.md#批量检查)。

## MCP 工具

| 工具 | 作用 |
|---|---|
| `algohone_status` | 根目录、版本、题目与进度、比赛计划、OJ 档案 |
| `algohone_check` | 检查题目是否完整，题面、配置与数据是否一致，检查结果是否过期，题库中有没有英文名相同的题目 |
| `algohone_judge` | 本地逐点评测，会编译并运行指定源码 |
| `algohone_verify` | 一键验题：运行标程、暴力解法与全部错误解法，核对预期结果与得分，为得分过高的错误解法寻找反例 |
| `algohone_validate` | 用题目的校验程序检查全部输入，并列出没有取到上下界的变量 |
| `algohone_stress` | 用随机小数据对拍，保存反例；会编译并运行题目中的程序 |
| `algohone_generate` | 用生成器重造全部输入，再用标程生成答案；会编译并运行题目中的程序 |
| `algohone_similar` | 检查查重文字是否脱敏，列出查重网站，不联网、不提交 |
| `algohone_review` | 题目审查，可选：取得审查要求，保存与查看审查结果，不改动题目 |
| `algohone_doctor` | 环境体检，给出修复方法，不安装任何东西 |
| `algohone_build` | 打包题目，默认生成 Hydro 与 HOJ 两种 |
| `algohone_import` | 把 Hydro、HOJ 或 Polygon 题目包转成题目目录，不覆盖已有目录 |
| `algohone_preset` | 查看一套[模板预设](presets.md#模板预设)与新题可用的知识点，不修改 |
| `algohone_contest_pick` | 按题数、难度与知识点从已有题目中选题，不保存 |
| `algohone_contest_save` | 新建或覆盖比赛计划 |
| `algohone_contest_build` | 构建整场交付物 |
| `algohone_contest_solutions` | 把整场各题的题解合并成一份 |
| `algohone_inbox` | 接收[面板发送的指令](panel.md#把指令发送给-agent)，没有时等待 |
| `algohone_inbox_done` | 报告一条指令的结果，显示在面板中 |
| `algohone_propose` | 提交修改建议，目前用于题目的难度与知识点，以及列表里没有的标签；只保存建议，在面板中[确认](panel.md#确认-agent-的建议)后才写入 |
| `algohone_oj_test` | 测试 OJ 地址是否可达，不发送凭据 |

- `algohone_status`、`algohone_check`、`algohone_judge` 与 `algohone_build` 可以在对话中显示[交互卡片](panel.md#对话内卡片)，不支持卡片的客户端只收到文本结果。
- DeepSeek Harness 中只有 `algohone_status`、`algohone_inbox_done` 与 `algohone_propose`，其余操作使用面板或脚本。
- 没有发布与更新线上题目的工具，这些操作需要在面板中确认，或由你明确要求 agent 执行脚本。
- 根目录依次取自 `--root` 或 `AHO_ROOT`、agent 声明的项目目录、当前目录。

## 环境变量

| 变量 | 作用 |
|---|---|
| `AHO_ROOT` | 工作台根目录，等同 `--root` |
| `AHO_PYTHON` | `algohone` 使用的 Python 解释器 |
| `AHO_SOLUTION_PYTHON` | 运行 Python 解法的解释器，默认优先使用 `pypy3`，见[解法的语言](checking.md#解法的语言) |
| `AHO_HOME` | 系统数据目录，默认 `~/.algohone`；已有旧版本的数据目录时沿用它 |
| `AHO_NO_UPDATE` | 设为 1 时关闭后台的检查与自动更新 |
| `AHO_IGNORE_BUSY` | 设为 1 时不判断[机器是否正忙](checking.md#机器正忙时)，也不按标准环境换算 |
| `AHO_NATIVE` | 设为 0 时不使用 C++ 加速内核，评测与对拍的结论不变，只是较慢 |
| `HYDRO_PASSWORD`、`HYDRO_COOKIE` | 发布到 Hydro 的凭据 |
| `HOJ_PASSWORD`、`HOJ_TOKEN` | 发布到 HOJ 的凭据 |
| `SYNCOJ_TOKEN` | 发布到 SyncOJ 的访问令牌 |
| `SYNCOJ_PASSWORD` | SyncOJ 管理员的密码，只供面板签发访问令牌 |
| `DOMJUDGE_PASSWORD`、`QDUOJ_PASSWORD`、`UOJ_PASSWORD` | 发布到 DOMjudge、QDUOJ 与 UOJ 的密码 |
| `DOMJUDGE_COOKIE`、`QDUOJ_COOKIE`、`UOJ_COOKIE` | 同上，改用网页登录后的 Cookie |

## 数据位置

| 位置 | 内容 |
|---|---|
| `~/.algohone/oj.json` | OJ 连接档案，只记录凭据名 |
| `~/.algohone/contests.json` | 比赛计划 |
| `~/.algohone/analysis/` | 各比赛计划最近一次赛后分析的结果，不含选手信息 |
| `~/.algohone/scores/` | [多场分析](contests.md#多场分析)用的每个人的成绩与用户名对照表，主动开启后才有，只有当前用户能读取 |
| `~/.algohone/backups/` | 更新已发布的题目之前，备份的线上内容，不会自动清理 |
| `~/.algohone/inbox/`、`inbox.json` | 从面板[发送给 agent 的指令](panel.md#把指令发送给-agent)与结果，只有当前用户能读取，完成七天后清理；发送前是否确认 |
| `~/.algohone/proposals/` | agent 提交、还没有[确认](panel.md#确认-agent-的建议)的修改建议，只有当前用户能读取 |
| `~/.algohone/update.json` | 更新设置 |
| `~/.algohone/cache/running/` | 正在运行的面板与任务的登记，更新前用来判断是否需要询问或等待 |
| `~/.algohone/retest.json`、`benchmark.json` | [重测](checking.md#超时后重测)与[判断超时](checking.md#怎样判断超时)的设置，包括标准环境 |
| `~/.algohone/panel.json`、`guide.json` | 批量操作与知识点大类的显示位置，同时处理的题数；是否看过[引导](panel.md#引导)，最近一次测速的结果 |
| `~/.algohone/cache/` | checker、interactor、校验程序与加速内核的编译缓存、最近一次检查更新的结果，可以随时删除 |
| `~/.algohone/templates/`、`presets/`、`presets.json` | [模板预设](presets.md#模板预设)：「我的预设」、其他自建的预设、正在使用哪一套 |
| `~/.algohone/machines.json` | 添加的[参考环境](checking.md#参考环境) |
| `~/.algohone/topics.json` | [知识点](presets.md#知识点与难度)的名称、别名、归类与自己添加的知识点 |
| `~/.algohone/topic-groups.json` | 改过或自己添加的[知识点大类](presets.md#知识点与难度)与颜色 |
| `~/.algohone/kb/`、`reference/` | 自定义知识库与参考题 |
| `~/.algohone/app/` | 用户级接入使用的程序副本，更新时整体替换 |

`AHO_HOME` 会改变连接档案、比赛计划、模板与程序副本的位置。

## 脚本

脚本位于[技能目录](installation.md#技能目录在哪里)，只依赖 Python 标准库，均可加 `--help` 查看参数。

| 脚本 | 作用 |
|---|---|
| `tools/check_problem.py` | 检查题目目录是否完整，题面、配置与数据是否一致，检查结果是否过期，题库中有没有英文名相同的题目 |
| `tools/check_solution.py` | [检查题解](checking.md#检查题解)，写入参考代码 |
| `generator/check_state.py` | 查看验题、数据校验与对拍的结果是否过期 |
| `generator/statement_parts.py` | 列出题面的各部分，核对误导向样例解释；不改动 `problem.md` |
| `tools/doctor.py` | 环境体检 |
| `generator/find_similar.py` | 检查查重文字是否脱敏 |
| `generator/review_problem.py` | 取得题目审查的要求，保存与查看结果 |
| `generator/presets.py` | 查看模板预设与新题可用的知识点 |
| `generator/local_judge.py` | 本地评测 |
| `generator/verify_solutions.py` | 一键验题 |
| `generator/blind_batch.py` | 批量盲审：导出多道题的题面，保存报告并汇总 |
| `generator/batch_check.py` | 对整个题库做校验、验题、对拍与题目检查，也可以重造数据，最后给出汇总表 |
| `generator/benchmark.py` | 查看和设置[怎样判断超时](checking.md#怎样判断超时)，并测量本机速度 |
| `generator/net_route.py` | 测试能否连上一个地址，并说明经过代理还是直连，不发送凭据 |
| `generator/speed_check.py` | [比对这台电脑的速度](checking.md#比对这台电脑的速度)，不给出建议 |
| `generator/make_data.py` | 重造全部测试数据，或只重算答案 |
| `generator/validate_data.py` | 校验测试数据的格式与范围 |
| `generator/stress_test.py` | 随机小数据对拍，保存反例 |
| `generator/validate_spj.py` | 验证 checker 与 interactor |
| `generator/check_statement_style.py` | 检查题面书写要求 |
| `generator/blind_review.py` | 检查脱离上下文的表述 |
| `generator/build_package.py`、`verify_package.py` | Hydro 题目包 |
| `generator/build_hoj_package.py`、`verify_hoj_package.py` | HOJ 题目包 |
| `generator/build_oj_package.py`、`verify_oj_package.py` | SyncOJ、HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge 与 DMOJ 题目包 |
| `generator/import_package.py` | 导入 Hydro、HOJ 与 Polygon 题目包 |
| `generator/package_samples.py` | 打包完整样例并更新题面引用 |
| `generator/build_statement_pdf.py` | 整卷 PDF，需要 XeLaTeX |
| `generator/export_lemon.py` | Lemon 评测数据 |
| `generator/merge_solutions.py` | 按比赛顺序合并各题题解，PDF 需要 XeLaTeX |
| `generator/build_contest.py`、`generate_contest.py` | 整场比赛 |
| `generator/analyze_contest.py` | 赛后分析：平均分、得分分布、区分度与测试点通过率 |
| `generator/story_card.py`、`story_continuity.py` | 故事卡与连续剧情检查 |
| `generator/regenerate_reference.py`、`build_all_reference.py` | 在本机生成内置参考题的数据，构建并校验全部参考题 |
| `hydro-bridge/publish_problem.py`、`update_problem.py`、`list_ids.py`、`list_languages.py`、`publish_contest.py`、`manage_contest.py` | 管理 Hydro |
| `hydro-bridge/fetch_results.py`、`hoj-bridge/fetch_results.py` | 取回比赛成绩与逐点结果 |
| `hoj-bridge/publish_problem.py`、`update_problem.py`、`list_ids.py`、`list_languages.py`、`publish_contest.py`、`manage_hoj.py` | 管理 HOJ，除 `list_languages.py` 与 `manage_hoj.py` 外用 `--gid` 指定[团队](publishing.md#发布到团队) |
| `syncoj-bridge/publish_problem.py` | 发布到 SyncOJ 的场次 |
| `oj-bridge/publish_problem.py`、`update_problem.py`、`list_ids.py`、`list_languages.py`、`publish_contest.py` | 管理 DOMjudge、QDUOJ 与 UOJ |

参数说明与示例见[生成器说明](../skills/algohone/generator/README.md)、
[Hydro 对接](../skills/algohone/hydro-bridge/README.md)、[HOJ 对接](../skills/algohone/hoj-bridge/README.md)、
[SyncOJ 对接](../skills/algohone/syncoj-bridge/README.md)与
[DOMjudge、QDUOJ 与 UOJ 对接](../skills/algohone/oj-bridge/README.md)。
