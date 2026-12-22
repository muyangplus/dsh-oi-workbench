# 命令与工具参考

本文列出 `oiwb` 命令、MCP 工具、环境变量、数据位置与脚本，供查阅。

## `oiwb` 命令

没有全局安装时，用 `npx @muyangplus/oi-workbench` 代替 `oiwb`。

| 命令 | 作用 |
|---|---|
| `oiwb panel [--root <目录>] [--port <端口>] [--no-open]` | 打开管理面板 |
| `oiwb mcp [--root <目录>]` | 运行 MCP 服务，由 agent 启动 |
| `oiwb install --agent <名称>` | 接入 agent：安装技能并登记 MCP 服务，OpenCode 另外安装内置面板 |
| `oiwb uninstall --agent <名称>` | 断开 agent |
| `oiwb update [--project <目录>]` | 更新到最新版本，并显示更新日志 |
| `oiwb config [<名称> <值>]` | 查看或修改[更新设置](#更新设置) |
| `oiwb list [--project <目录>]` | 查看接入状态 |
| `oiwb status [--root <目录>] [--json]` | 查看各题进度与下一步 |
| `oiwb check <题目目录> [--json]` | 检查题目是否齐全 |
| `oiwb judge <题目目录> [--source <源码>] [--json]` | 本地评测，默认评测 `std/std.cpp` |
| `oiwb build <题目目录> [--target <OJ>] [--json]` | 打包，默认打包 Hydro 与 HOJ |
| `oiwb --help`、`oiwb --version` | 查看用法与版本 |

agent 名称为 `claude`、`codex`、`cursor`、`gemini`、`copilot`、`opencode`，多个用逗号分隔，`all` 表示全部。

| 选项 | 适用命令 | 作用 |
|---|---|---|
| `--project <目录>` | `install`、`uninstall`、`update`、`list` | 只对该项目生效，缺省对当前用户生效 |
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
| `auto-update` | `on`、`off`：检查到新版本后自动安装，关闭检查时不生效 | `on` |
| `update-channel` | `stable`（只收到正式版）、`beta`（同时收到测试版） | `stable` |
| `update-source` | `auto`（依次尝试）、`npm-config`（沿用 npm 配置）、`npm`（官方源）、`npmmirror`、`github`，或以 `https://` 开头的 npm 源地址 | `auto` |
| `update-mirror` | 来源为 `github` 时的下载线路：`auto`（先直连再试镜像）、`direct`（直连）、`gh-proxy.com`、`github.ednovas.xyz`、`ghfast.top`，或以 `https://` 开头的镜像地址 | `auto` |
| `update-proxy` | `http://`、`https://` 或 `socks5://` 代理地址，`none` 表示沿用 npm 配置与环境变量 | `none` |

自定义镜像的用法必须是把完整的 GitHub 地址接在镜像地址后面，例如 `https://镜像/https://github.com/…`。

来源、镜像与代理地址都不能包含账号或密码。需要登录的源写在 npm 配置里，需要登录的代理写在环境变量 `HTTPS_PROXY` 里。

## MCP 工具

| 工具 | 作用 |
|---|---|
| `oiwb_status` | 根目录、版本、题目与进度、比赛计划、OJ 档案 |
| `oiwb_check` | 检查题目是否完整 |
| `oiwb_judge` | 本地逐点评测，会编译并运行指定源码 |
| `oiwb_verify` | 一键验题：运行标程、暴力与全部错解，核对每份解法的预期结果 |
| `oiwb_validate` | 用题目的校验程序检查全部输入，并列出没有取到上下界的变量 |
| `oiwb_stress` | 用随机小数据对拍，保存反例；会编译并运行题目中的程序 |
| `oiwb_build` | 打包题目，默认生成 Hydro 与 HOJ 两种 |
| `oiwb_contest_save` | 新建或覆盖比赛计划 |
| `oiwb_contest_build` | 构建整场交付物 |
| `oiwb_oj_test` | 测试 OJ 地址是否可达，不发送凭据 |

- `oiwb_status`、`oiwb_check`、`oiwb_judge` 与 `oiwb_build` 可以在对话中显示[交互卡片](panel.md#对话内卡片)，不支持卡片的客户端只收到文本结果。
- DeepSeek Harness 中只有 `oiwb_status`，其余操作使用面板或脚本。
- 没有发布工具，发布需要在面板中确认，或由你明确要求 agent 执行脚本。
- 根目录依次取自 `--root` 或 `OIWB_ROOT`、agent 声明的项目目录、当前目录。

## 环境变量

| 变量 | 作用 |
|---|---|
| `OIWB_ROOT` | 工作台根目录，等同 `--root` |
| `OIWB_PYTHON` | `oiwb` 使用的 Python 解释器 |
| `OIWB_HOME` | 系统数据目录，默认 `~/.oi-workbench`；已有 `~/.dsh-oi-workbench` 时沿用它 |
| `OIWB_NO_UPDATE` | 设为 1 时关闭后台的检查与自动更新 |
| `HYDRO_PASSWORD`、`HYDRO_COOKIE` | 发布到 Hydro 的凭据 |
| `HOJ_PASSWORD`、`HOJ_TOKEN` | 发布到 HOJ 的凭据 |

## 数据位置

| 位置 | 内容 |
|---|---|
| `~/.oi-workbench/oj.json` | OJ 连接档案，只记录凭据名 |
| `~/.oi-workbench/contests.json` | 比赛计划 |
| `~/.oi-workbench/update.json` | 更新设置 |
| `~/.oi-workbench/cache/` | checker、interactor 与校验程序的编译缓存、最近一次检查更新的结果，可以随时删除 |
| `~/.oi-workbench/kb/`、`reference/` | 自定义知识库与参考题 |
| `~/.oi-workbench/app/` | 用户级接入使用的程序副本，更新时整体替换 |

`OIWB_HOME` 会改变连接档案、比赛计划与程序副本的位置。

## 脚本

脚本位于 `skills/oi-workbench/`，只依赖 Python 标准库。除 `check_problem.py` 外，均可加 `--help` 查看参数。

| 脚本 | 作用 |
|---|---|
| `tools/check_problem.py` | 检查题目目录是否完整 |
| `generator/local_judge.py` | 本地评测 |
| `generator/verify_solutions.py` | 一键验题 |
| `generator/validate_data.py` | 校验测试数据的格式与范围 |
| `generator/stress_test.py` | 随机小数据对拍，保存反例 |
| `generator/validate_spj.py` | 验证 checker 与 interactor |
| `generator/check_statement_style.py` | 检查题面书写要求 |
| `generator/blind_review.py` | 检查脱离上下文的表述 |
| `generator/build_package.py`、`verify_package.py` | Hydro 题目包 |
| `generator/build_hoj_package.py`、`verify_hoj_package.py` | HOJ 题目包 |
| `generator/build_oj_package.py`、`verify_oj_package.py` | 其他六种 OJ 的题目包 |
| `generator/package_samples.py` | 打包完整样例并更新题面引用 |
| `generator/build_statement_pdf.py` | 整卷 PDF，需要 XeLaTeX |
| `generator/export_lemon.py` | Lemon 评测数据 |
| `generator/build_contest.py`、`generate_contest.py` | 整场比赛 |
| `generator/story_card.py`、`story_continuity.py` | 故事卡与连续剧情检查 |
| `hydro-bridge/publish_problem.py`、`publish_contest.py`、`manage_contest.py` | 管理 Hydro |
| `hoj-bridge/publish_problem.py`、`publish_contest.py`、`manage_hoj.py` | 管理 HOJ |
| `syncoj-bridge/publish_problem.py` | 发布到 SyncOJ 的场次 |

参数说明与示例见[生成器说明](../skills/oi-workbench/generator/README.md)、
[Hydro 对接](../skills/oi-workbench/hydro-bridge/README.md)、[HOJ 对接](../skills/oi-workbench/hoj-bridge/README.md)与
[SyncOJ 对接](../skills/oi-workbench/syncoj-bridge/README.md)。
