# 算砚 AlgoHone

*A workbench for competitive programming problem setters*

算砚 AlgoHone，算法竞赛出题工作台：帮助你和 AI agent 一起完成从选知识点到发布题目的整个出题流程。

- **出题**：锁定知识点，设计测试点与分数表，编写题面、标程和数据，并用错误解法检验数据强度。
- **评测**：在本机逐点运行标程或任意源码，支持 testlib checker 与交互题。
- **导入**：把已有的 Hydro、HOJ 或 Polygon 题目包转成题目目录，继续修改、评测和重新打包。
- **打包**：生成 Hydro、HOJ、SyncOJ、HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge、DMOJ 的题目包。
- **发布**：把题目发布到你自己的 Hydro 或 HOJ，创建比赛，并管理团队。
- **整场比赛**：一次生成样例包、整卷 PDF、Lemon 数据和每题的题目包。

可用于 DeepSeek Harness、Claude Code、Codex、Cursor、Gemini CLI、GitHub Copilot 与 OpenCode，
也可以脱离 agent，单独使用管理面板或命令行脚本。

## 快速开始

**1. 安装**，按你使用的环境选一种：

| 环境 | 安装方式 |
|---|---|
| DeepSeek Harness | `dsh plugin --profile web add @muyangplus/algohone`，然后重启 |
| Claude Code | `/plugin marketplace add muyangplus/algohone`，再 `/plugin install algohone@algohone` |
| Gemini CLI | `gemini extensions install https://github.com/muyangplus/algohone` |
| Codex、Cursor、GitHub Copilot、OpenCode | `npx @muyangplus/algohone install --agent codex`，把 `codex` 换成 `cursor`、`copilot` 或 `opencode` |

**2. 出题**，在存放题目的目录里打开 agent 会话，直接描述需求：

> 使用 algohone 技能，帮我出两道入门组的题：一道贪心加堆，一道简单 DP。
> 每道 25 个测试点、2 个特殊性质档，附带大样例，最后打成 Hydro 包。

**3. 打开管理面板**，查看进度、评测、打包和发布。DeepSeek Harness 用户点击侧边栏的「算砚」，其他用户运行：

```bash
npx @muyangplus/algohone panel
```

## 运行环境

| 依赖 | 何时需要 |
|---|---|
| Python >= 3.10 | 必需。所有脚本只用标准库 |
| g++，支持 C++14 | 本地评测与验证数据 |
| Node.js >= 20 | `algohone` 命令、MCP 服务与独立面板。DeepSeek Harness 自身可能要求更高的版本 |
| DeepSeek Harness >= 0.1.5-rc.3，实际测试过的版本见[版本记录](version-records/VERSION.md#deepseek-harness-兼容范围) | 仅在 DeepSeek Harness 中使用时 |
| git >= 2.26 | 仅在面板中保存题目版本时 |
| XeLaTeX 与 Fandol 字体 | 仅在生成整卷 PDF 时，没有安装就跳过 |

## 文档

| 文档 | 内容 |
|---|---|
| [安装与更新](docs/installation.md) | 各环境的安装、更新、卸载与写入位置 |
| [出题指南](docs/authoring.md) | 出题流程、题目目录结构、自定义知识库、整场比赛 |
| [管理面板](docs/panel.md) | 七个标签页的用法与安全限制 |
| [打包与发布](docs/publishing.md) | 八种 OJ 的支持范围，发布到 Hydro 与 HOJ |
| [命令与工具参考](docs/reference.md) | `algohone` 命令、MCP 工具、环境变量、数据位置、脚本索引 |
| [常见问题](docs/faq.md) | 安装、评测、打包与发布中的常见报错 |
| [版本记录](version-records/README.md) | 当前版本、更新日志与路线图 |

## 已知限制

- Hydro（5.1.5、4.19.1）与 HOJ 的发布、核对和更新在本地搭建的实例上验证过，没有在线上的正式站点验收。两者的创建比赛也在本地实例上用选手账号验证过。
- SyncOJ 生成原生题目包，在它的后台导入，已在 0.6.0 的测试实例上验收；可以用访问令牌在面板内发布到选定的场次，
  需要 SyncOJ 0.6.0 之后的版本。
- HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge、DMOJ 只生成题目包，需要你自己导入。UOJ、QDUOJ、DOMjudge 与 DMOJ 在本地搭建的实例上验证过，HUSTOJ 与洛谷尚未验收。
- Cursor、Windows 与 macOS 没有实测。

首次发布到正式实例前，请先用一道隐藏题目试验，并到网页上核对。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)，第三方组件的说明见 [NOTICE.md](NOTICE.md)。
