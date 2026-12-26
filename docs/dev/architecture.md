# 架构

本文说明系统由哪些部分组成、源码在哪里，以及修改时要遵守的约束。

## 组成

出题系统是主体，技能、MCP 服务与管理面板是它的三个入口：

```mermaid
flowchart LR
  agent([agent]) --> skill[技能 SKILL.md]
  agent --> mcp[MCP 服务]
  browser([浏览器]) --> panel[独立面板]
  dsh([DeepSeek Harness]) --> plugin[插件与侧边栏面板]
  mcp --> service[WorkbenchService]
  panel --> service
  plugin --> service
  skill --> scripts[Python 脚本]
  service --> scripts
  scripts --> oj[(Hydro / HOJ / SyncOJ / DOMjudge / QDUOJ / UOJ)]
```

- `WorkbenchService` 负责扫描题目、限制路径、保存比赛计划与 OJ 档案，并以固定参数调用 Python 脚本。
- 出题、打包、评测与发布的逻辑都在 Python 脚本中。面板与 MCP 不重复实现，结果与手工运行一致。
- `generator/native_core.cpp` 只负责启动程序、限制时间与内存、比较大输出，由 `runner.py` 编译和调用。判定规则留在 Python 中，
  没有内核时用 `run_limited.py` 完成同样的工作；改动其中一个时，另一个也要改，由 `tools/test_oj_packages.py` 核对两者一致。
- 技能负责流程与规范。没有 MCP 工具时，agent 按技能直接运行脚本。

## 源码位置

| 位置 | 内容 |
|---|---|
| `src/index.ts`、`src/skill.ts` | DeepSeek Harness 插件：注册接口、技能与 `algohone_status` |
| `src/cli.ts` | `algohone` 命令 |
| `src/mcp.ts` | MCP 服务，并提供对话内卡片的页面 |
| `src/client/card.ts`、`card-styles.ts` | 对话内卡片，在客户端的沙盒中运行，直接实现 MCP Apps 的 postMessage 协议 |
| `src/card-report.ts` | 从工具的文本结果中取出卡片要显示的内容 |
| `src/server.ts` | 独立面板的本机 HTTP 服务与访问控制 |
| `src/api/contract.ts` | 面板与宿主共用的接口类型 |
| `src/api/service.ts`、`routes.ts` | 系统主体与 HTTP 路由 |
| `src/api/command.ts` | 运行内置脚本：查找 Python、取回输出与超时处理 |
| `src/api/statement.ts` | 题面与模板的渲染，内容按不可信处理 |
| `src/vendor/highlight.ts`、`src/client/code.tsx` | 代码高亮，以及面板中显示与编辑代码的组件。配色在 `styles.ts` 的 `CODE_PALETTES` 中，选择保存在数据目录的 `appearance.json` |
| `src/api/files.ts` | 列出并读取题目目录中的文件，供面板查看，只读 |
| `src/api/desktop.ts` | 打开浏览器与目录，处理 WSL |
| `src/api/git.ts` | 用 git 保存、退回与推送题目的版本，检查远程仓库是否公开 |
| `src/api/environments.ts` | 把技能与 MCP 接入各 agent |
| `src/api/harness.ts` | 用 `dsh plugin` 命令为 DeepSeek Harness 安装、更新与移除插件 |
| `src/api/update.ts` | 检查与安装新版本，更新设置 |
| `src/api/update-source.ts` | 更新来源：npm、GitHub 与它们的镜像，下载安装包并校验 npm 签名 |
| `src/api/lines.ts` | 镜像清单的读取与选用，测速，经代理访问网络 |
| `src/api/credentials.ts`、`progress.ts` | 凭据读取与出题进度 |
| `src/api/flow.ts`、`src/client/flow.ts` | 验题结果是否过期、发布到过哪里，以及面板的「下一步」 |
| `src/api/create.ts`、`filter.ts`、`batch.ts` | 新建题目、题目列表的搜索与筛选、批量操作 |
| `src/api/inbox.ts` | 面板发送给 agent 的指令，用数据目录中的文件在各进程之间传递 |
| `src/api/proposals.ts`、`src/client/proposals.tsx` | agent 提交的修改建议：保存、核对与确认。增加一种建议时，在前者写格式，在 `service.ts` 写检查与写入，在后者写标题与修改表单 |
| `src/api/presets.ts`、`pick.ts` | 模板预设与知识点，按条件选题 |
| `src/api/scores.ts`、`multi.ts` | 每个人的成绩与用户名对照，多场分析的统计 |
| `src/api/judging.ts`、`retest.ts` | 判断超时与重测的设置，与 `generator/` 中的脚本读同一份文件 |
| `src/api/guide.ts`、`speed.ts`、`machines.ts` | 引导的状态、测速结果的建议、参考环境 |
| `src/api/login-text.ts` | 从粘贴的内容中识别 OJ 登录状态 |
| `src/api/legacy.ts` | 识别改名前留下的目录、配置与环境变量 |
| `panels/claude/` | Claude Code 内置面板，不需要构建，安装时写入版本号与程序位置 |
| `src/client/` | 面板界面，侧边栏与独立网页共用。`panel.tsx` 是外壳与状态，各标签页各有一个文件，共用的函数在 `shared.ts` |
| `src/opencode/` | OpenCode 终端界面的面板插件，通过 `algohone` 命令取得数据，不引用其他模块 |
| `skills/algohone/` | 技能、规范、模板、知识库与 Python 脚本 |
| `scripts/` | 构建、验收与发布脚本 |
| `tools/` | 代码质量检查与打包测试 |
| `.claude-plugin/`、`gemini-extension.json` | Claude Code 与 Gemini CLI 的清单 |
| `cordis.patch.yml` | DeepSeek Harness 的插件注册 |

## 构建产物

`lib/` 由 `npm run build:all` 生成并提交到仓库，因为插件市场与扩展直接从仓库安装。不要手工修改。

| 产物 | 来源 | 用途 |
|---|---|---|
| `lib/*.js`、`lib/api/` | `tsc` | 插件宿主、命令与 MCP 服务 |
| `lib/client.js` | `tsdown` | DeepSeek Harness 侧边栏面板，不内置 React |
| `lib/panel.js` | `tsdown` | 独立面板，内置 React |
| `lib/card.js` | `tsdown` | 对话内卡片，由 MCP 服务写进页面 |
| `lib/opencode/tui.tsx` | 复制 | OpenCode 面板插件，由 OpenCode 直接加载源码 |
| `lib/vendor/mcp-sdk.js` | `tsdown` | 打包后的 MCP SDK |
| `lib/vendor/markdown.js` | `tsdown` | 打包后的 markdown-it 与 KaTeX，用于题面预览 |
| `lib/vendor/katex/` | `scripts/copy-katex.mjs` | KaTeX 的样式与 woff2 字体 |
| `lib/THIRD_PARTY_LICENSES.txt` | `third_party_licenses.mjs` | 内置第三方代码的许可证 |

## 约束

- 安装时不拉取第三方 npm 依赖，需要的库打包进 `lib/`。
- `lib/client.js` 只能引用 DeepSeek Harness 网页端已提供的模块，清单见 `tsdown.config.ts` 中的 `CLIENT_EXTERNALS`。
- 仓库根目录不能有 `bin/` 目录，否则 claude.ai 会拒绝安装插件。命令入口是 `lib/cli.js`。
- 除 Claude Code 外，各 agent 共用 `.agents/skills/`，避免出现多份同名技能。
- 发布题目只能由用户在面板中确认，或明确要求执行脚本。MCP 服务不提供发布工具。
- 更新一律经 npm 命令进行，不自行下载或解压。后台更新不能向 MCP 的标准输出写内容。
- 从 git 检出目录运行时不自动更新。
- 更新会替换程序文件，已经启动的进程仍是旧程序。面板打开时（`src/api/running.ts` 中的登记）后台不能直接安装，由面板询问并在更新后重启；有任务运行时不安装。
- 会运行较久的新操作要在 `running.ts` 登记。`WorkbenchService.act`、批量操作与发布已经登记。
- 接入 agent 时只修改自己写入的内容，无法安全解析的配置文件不改动。

面板接口、字段与安全边界的完整定义见[面板规范](../../skills/algohone/specs/native-panel.md)。
