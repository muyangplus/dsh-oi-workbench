# 算砚 AlgoHone

*A workbench for competitive programming problem setters*

[![npm](https://img.shields.io/npm/v/%40muyangplus%2Falgohone)](https://www.npmjs.com/package/@muyangplus/algohone)
[![GitHub Release](https://img.shields.io/github/v/release/muyangplus/algohone)](https://github.com/muyangplus/algohone/releases)
[![CI](https://github.com/muyangplus/algohone/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/muyangplus/algohone/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/muyangplus/algohone)](https://github.com/muyangplus/algohone/blob/main/LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/muyangplus/algohone)](https://github.com/muyangplus/algohone/stargazers)

**简体中文** | [English](docs/en/README.md) | [项目主页](https://www.muyangplus.top/projects/algohone/)

算砚 AlgoHone，算法竞赛出题工作台：帮助你和 AI agent 一起完成从选知识点到发布题目的整个出题流程。

- **出题**：锁定知识点，设计测试点与分数表，编写题面、标程、数据与题解。
- **检验**：本地评测、随机对拍、校验数据，并用错误解法检验数据强度。支持 testlib checker 与交互题。
- **导入**：把已有的 Hydro、HOJ 或 Polygon 题目包转成题目目录，继续修改、评测和重新打包。
- **打包**：生成 Hydro、HOJ、SyncOJ、HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge 与 DMOJ 的题目包。
- **发布**：把题目发布到你自己的 Hydro、HOJ、SyncOJ、DOMjudge、QDUOJ 或 UOJ。除 SyncOJ 外，还可以核对并更新线上的题目、创建比赛。
- **办比赛**：按难度与知识点组卷，生成整卷 PDF、样例包与 Lemon 数据，在 Hydro、HOJ、DOMjudge、QDUOJ 与 UOJ 上创建比赛，分析一场或多场比赛的成绩，按薄弱点组下一场。
- **管理**：在面板中新建、筛选和批量处理题目，把指令发送给正在使用的 agent，用模板预设统一出题习惯，用 git 保存每道题的版本。

可用于 DeepSeek Harness、Claude Code、Codex、Cursor、Gemini CLI、GitHub Copilot 与 OpenCode，
也可以脱离 agent，单独使用管理面板或命令行脚本。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/muyangplus/algohone/dev/docs/images/verify-counterexample-dark.png">
  <img src="https://raw.githubusercontent.com/muyangplus/algohone/dev/docs/images/verify-counterexample-light.png" alt="一键验题的结果：一份错误解法得了满分，并列出找到的反例">
</picture>

一键验题：错误解法得分过高时提醒，并自动寻找能让它出错的反例。界面为 0.7.0，图中是示例题。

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

想先熟悉流程，可以跟着[入门教程](docs/getting-started.md)用示例题走一遍。

## 运行环境

| 依赖 | 何时需要 |
|---|---|
| Python >= 3.10 | 必需。所有脚本只用标准库 |
| g++，支持 C++14 | 本地评测与验证数据 |
| gcc、JDK、PyPy、Kotlin 编译器 | 仅在用对应语言写解法时，见[解法的语言](docs/checking.md#解法的语言) |
| Node.js >= 20 | `algohone` 命令、MCP 服务与独立面板。DeepSeek Harness 自身可能要求更高的版本 |
| DeepSeek Harness >= 0.1.5-rc.3，实际测试过的版本见[版本记录](version-records/VERSION.md#deepseek-harness-兼容范围) | 仅在 DeepSeek Harness 中使用时 |
| git >= 2.26 | 仅在面板中保存题目版本时 |
| XeLaTeX 与 Fandol 字体 | 仅在生成整卷 PDF 时，没有安装就跳过 |

## 文档

| 文档 | 内容 |
|---|---|
| [入门教程](docs/getting-started.md) | 用示例题走一遍检查、验题、打包与预演发布 |
| [安装与更新](docs/installation.md) | 各环境的安装、更新、迁移、卸载与写入位置 |
| [出题指南](docs/authoring.md) | 让 agent 出题，题目目录，导入已有题目，自定义知识库 |
| [检查与评测](docs/checking.md) | 检查、评测、校验、对拍、验题、题目审查与原题查重 |
| [模板预设与知识点](docs/presets.md) | 计分方式、代码与题面模板、出题要求、知识点与难度 |
| [整场比赛](docs/contests.md) | 选题、整卷 PDF 与题目包、创建比赛、赛后分析、多场分析 |
| [打包与发布](docs/publishing.md) | 九种 OJ 的支持范围，发布、核对与更新题目 |
| [管理面板](docs/panel.md) | 九个标签页、agent 内的精简面板与安全限制 |
| [命令与工具参考](docs/reference.md) | `algohone` 命令、MCP 工具、环境变量、数据位置、脚本索引 |
| [`spec.json` 字段](docs/spec.md) | 题目配置文件的全部常用字段 |
| [术语表](docs/glossary.md) | 文档与面板中反复出现的名称 |
| [常见问题](docs/faq.md) | 安装、评测、打包与发布中的常见报错 |
| [反馈与贡献](docs/contributing.md) | 提交 bug、提出建议与参与修改 |
| [版本记录](version-records/README.md) | 当前版本、更新日志与路线图 |

## 已知限制

- Hydro 与 HOJ 的发布、核对、更新与创建比赛只在本地搭建的实例上验证过，没有在正式站点上验收。
- SyncOJ 可以用访问令牌在面板内发布，需要 SyncOJ 0.7.0 或更高版本；更早的版本请在它的后台导入题目包。
- DOMjudge、QDUOJ 与 UOJ 社区版可以在面板内发布、核对、更新题目与创建比赛，不能读取成绩，也只在本地搭建的实例上验证过。
- HUSTOJ、洛谷与 DMOJ 只生成题目包，需要自己导入。HUSTOJ 与洛谷没有在真实实例上验收。
- Cursor、Windows 与 macOS 没有实测。

各 OJ 验证过的版本见[验证情况](docs/publishing.md#验证情况)。首次发布到正式站点前，请先用一道对选手隐藏的题目试验，并到网页上核对。

## 反馈与贡献

遇到问题或有建议时，请[新建 issue](https://github.com/muyangplus/algohone/issues/new/choose)。
需要附上哪些信息、怎样提交改动，见[反馈与贡献](docs/contributing.md)。

出题时帮上了忙的话，欢迎点个 Star。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)，第三方组件的说明见 [NOTICE.md](NOTICE.md)。
