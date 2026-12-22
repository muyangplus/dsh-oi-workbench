# 安装与更新

本文说明如何在各个环境中安装、更新和卸载工作台。运行环境要求见[仓库首页](../README.md#运行环境)。

## 各环境提供的功能

| 环境 | 安装方式 | 技能 | MCP 工具 | 管理面板 |
|---|---|---|---|---|
| DeepSeek Harness | `dsh plugin add` | 有 | 只有 `oiwb_status` 会话工具 | 侧边栏 |
| Claude Code | 插件市场，或 `oiwb install` | 有 | 有 | `oiwb panel` |
| Gemini CLI | 扩展，或 `oiwb install` | 有 | 有 | `oiwb panel` |
| Codex、Cursor、GitHub Copilot、OpenCode | `oiwb install` | 有 | 有 | `oiwb panel` |

同一个环境只选一种安装方式，否则会出现两份同名技能。

文中的 `oiwb` 是本项目的命令行程序。没有全局安装时，用 `npx @muyangplus/oi-workbench` 代替。

## DeepSeek Harness

```bash
dsh plugin --profile web add @muyangplus/oi-workbench
```

也可以从 GitHub 安装：

```bash
dsh plugin --profile web add github:muyangplus/oi-workbench
```

安装后重启 DeepSeek Harness。侧边栏出现「OI 工作台」，会话中可以使用 `oi-workbench` 技能与 `oiwb_status` 工具。

插件配置有两项，都可以不填：

| 配置 | 含义 | 默认值 |
|---|---|---|
| `rootDir` | 存放题目的工作台根目录 | 启动 DeepSeek Harness 时的当前目录 |
| `python` | Python 解释器 | 自动查找 `python3` 与 `python` |

## Claude Code

```text
/plugin marketplace add muyangplus/oi-workbench
/plugin install oi-workbench@oi-workbench
```

不使用插件市场时，改用 `npx @muyangplus/oi-workbench install --agent claude`。

## Gemini CLI

```bash
gemini extensions install https://github.com/muyangplus/oi-workbench
```

不使用扩展时，改用 `npx @muyangplus/oi-workbench install --agent gemini`。

## Codex、Cursor、GitHub Copilot 与 OpenCode

对当前用户的所有项目生效：

```bash
npx @muyangplus/oi-workbench install --agent codex
```

只对一个项目生效，可以同时接入多个环境：

```bash
npx @muyangplus/oi-workbench install --agent cursor,copilot --project .
```

加 `--dry-run` 可以先查看将要写入的位置。全部选项见[命令与工具参考](reference.md#oiwb-命令)。

也可以在[管理面板](panel.md)的「环境」页点选接入。

## 其他工具

- 支持 Agent Skills 的工具：把 `skills/oi-workbench/` 整个目录放进它的技能目录。
- 支持 MCP 的工具：登记启动命令 `npx -y @muyangplus/oi-workbench mcp`。

## 写入位置

`oiwb install` 会写入技能目录和 MCP 配置。用户级位置相对用户主目录，项目级位置相对项目根目录。

| 环境 | 技能目录 | 用户级 MCP 配置 | 项目级 MCP 配置 |
|---|---|---|---|
| Claude Code | `.claude/skills/` | 由 `claude mcp` 命令管理 | `.mcp.json` |
| Codex | `.agents/skills/` | `.codex/config.toml` | `.codex/config.toml` |
| Cursor | `.agents/skills/` | `.cursor/mcp.json` | `.cursor/mcp.json` |
| Gemini CLI | `.agents/skills/` | `.gemini/settings.json` | `.gemini/settings.json` |
| GitHub Copilot | `.agents/skills/` | `.copilot/mcp-config.json` | `.mcp.json` |
| OpenCode | `.agents/skills/` | `.config/opencode/opencode.json` | `opencode.json` |

- 除 Claude Code 外，各环境共用一份技能。为其中一个接入后，其余几个也能看到技能，但 MCP 服务需要各自接入。
- 用户级接入会把程序复制到 `~/.oi-workbench/app/`，MCP 服务从那里启动，不需要联网。
- 项目级接入写入固定版本的 `npx` 命令，不含本机路径，可以随仓库提交。
- 只更新或删除由本工具写入的内容。遇到来源不明的同名内容时停止，除非加 `--force`。

## 更新

| 安装方式 | 更新方法 |
|---|---|
| `oiwb install`，用户级 | `npx @muyangplus/oi-workbench@latest update` |
| `oiwb install`，项目级 | `npx @muyangplus/oi-workbench@latest update --project .` |
| DeepSeek Harness、Claude Code、Gemini CLI 自带的机制 | 用该环境自己的插件或扩展更新功能 |

更新会整体替换技能目录，请不要把自己的内容放在里面。自定义知识库与参考题应放在 `~/.oi-workbench/`，
见[出题指南](authoring.md#自定义知识库与参考题)。

## 从 dsh-oi-workbench 迁移

0.4.1 及更早的版本名为 `dsh-oi-workbench`。`oiwb` 命令、`oi-workbench` 技能与工具名称都没有变，
旧的 npm 包停留在 0.4.1。按原来的安装方式选择一种：

**`oiwb install`**：运行一次更新，技能、程序副本与 MCP 配置会一起换成新版本。项目级接入加 `--project <目录>`。

```bash
npx @muyangplus/oi-workbench@latest update
```

如果全局安装过旧包，先运行 `npm uninstall -g @muyangplus/dsh-oi-workbench`。

**DeepSeek Harness**：先移除旧插件，再安装新插件，然后重启。两者不能同时安装。

```bash
dsh plugin --profile web remove @muyangplus/dsh-oi-workbench
dsh plugin --profile web add @muyangplus/oi-workbench
```

如果在 profile 的 `cordis.patch.yml` 中设置过 `rootDir` 或 `python`，把那一项的 `id` 从 `dsh-oi-workbench` 改为 `oi-workbench`。
不改时 DeepSeek Harness 会忽略这项设置，并在启动时提示找不到该项。

**Claude Code 插件市场**：移除旧市场会同时卸载其中的插件，再重新添加。

```text
/plugin marketplace remove dsh-oi-workbench
/plugin marketplace add muyangplus/oi-workbench
/plugin install oi-workbench@oi-workbench
```

**Gemini CLI 扩展**：扩展名没有变，重新安装一次即可。

```bash
gemini extensions uninstall oi-workbench
gemini extensions install https://github.com/muyangplus/oi-workbench
```

自定义知识库、参考题、比赛计划与 OJ 档案不需要搬动：已有 `~/.dsh-oi-workbench/` 时会继续使用它。
想改用新目录时，先退出正在使用工作台的程序，把它重命名为 `~/.oi-workbench/`，再运行一次上面的 `update`。

## 查看状态与卸载

```bash
npx @muyangplus/oi-workbench list
npx @muyangplus/oi-workbench uninstall --agent codex
```

项目级的接入需要加 `--project <目录>`。仍有其他环境在用的共用技能会保留。
卸载不会删除自定义知识库、参考题、比赛计划与 OJ 档案。
