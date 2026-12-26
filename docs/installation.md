# 安装与更新

本文说明怎样在各个环境中安装、更新和卸载工作台。运行环境要求见[仓库首页](../README.md#运行环境)，
安装后可以跟着[入门教程](getting-started.md)走一遍流程。

## 各环境提供的功能

| 环境 | 安装方式 | 技能 | MCP 工具 | 管理面板 |
|---|---|---|---|---|
| DeepSeek Harness | `dsh plugin add`，或 `algohone install` | 有 | 只有 `algohone_status`、`algohone_inbox_done` 与 `algohone_propose` 会话工具 | 侧边栏 |
| Claude Code | 插件市场，或 `algohone install` | 有 | 有 | `algohone panel`；用 `algohone install` 接入时另有[内置面板](panel.md#claude-code-内置面板) |
| Gemini CLI | 扩展，或 `algohone install` | 有 | 有 | `algohone panel` |
| Codex、Cursor、GitHub Copilot、OpenCode | `algohone install` | 有 | 有 | `algohone panel` |

同一个环境只选一种安装方式，否则会出现两份同名技能。

文中的 `algohone` 是本项目的命令行程序。没有全局安装时，用 `npx @muyangplus/algohone` 代替。

## DeepSeek Harness

```bash
dsh plugin --profile web add @muyangplus/algohone
```

也可以从 GitHub 安装：

```bash
dsh plugin --profile web add github:muyangplus/algohone
```

已经在用独立的[管理面板](panel.md)时，可以在「环境」页选择 DeepSeek Harness 并点击「接入」，更新与卸载也在这里。
它与 `npx @muyangplus/algohone install --agent dsh` 相同，都是代为运行 `dsh` 命令，需要联网：

- 默认装到 `web` 这个 profile。其他 profile 已经装有本插件时，改为更新那一个。
- 找不到 `dsh` 命令时不做改动，并给出可以自己运行的命令。
- 桌面版的 profile 只能由桌面版自带的 `dsh` 命令管理。

安装后重启 DeepSeek Harness。侧边栏出现「算砚」，会话中可以使用 `algohone` 技能与 `algohone_status` 工具。

插件配置有两项，都可以不填：

| 配置 | 含义 | 默认值 |
|---|---|---|
| `rootDir` | 存放题目的工作台根目录 | 启动 DeepSeek Harness 时的当前目录 |
| `python` | Python 解释器 | 自动查找 `python3` 与 `python` |

## Claude Code

```text
/plugin marketplace add muyangplus/algohone
/plugin install algohone@algohone
```

不使用插件市场时，改用 `npx @muyangplus/algohone install --agent claude`。
这种方式还会安装[内置面板](panel.md#claude-code-内置面板)。

## Gemini CLI

```bash
gemini extensions install https://github.com/muyangplus/algohone
```

不使用扩展时，改用 `npx @muyangplus/algohone install --agent gemini`。

## Codex、Cursor、GitHub Copilot 与 OpenCode

对当前用户的所有项目生效：

```bash
npx @muyangplus/algohone install --agent codex
```

只对一个项目生效，可以同时接入多个环境：

```bash
npx @muyangplus/algohone install --agent cursor,copilot --project .
```

加 `--dry-run` 可以先查看将要写入的位置。全部选项见[命令与工具参考](reference.md#algohone-命令)。

也可以在[管理面板](panel.md)的「环境」页点选接入。

验题与对拍可能需要几分钟，超过 agent 等待工具的时间就会中断。接入 Codex 时会把工具时限设为 31 分钟。
有用户反映 Cursor 约 60 秒就停止等待，并且不能调整，这时请在面板中验题，或让 agent 直接运行 `verify_solutions.py` 与 `stress_test.py`。

## 其他工具

- 支持 Agent Skills 的工具：把 `skills/algohone/` 整个目录放进它的技能目录。
- 支持 MCP 的工具：登记启动命令 `npx -y @muyangplus/algohone mcp`。

## 写入位置

`algohone install` 会写入技能目录和 MCP 配置。用户级位置相对用户主目录，项目级位置相对项目根目录。

| 环境 | 技能目录 | 用户级 MCP 配置 | 项目级 MCP 配置 |
|---|---|---|---|
| Claude Code | `.claude/skills/` | 由 `claude mcp` 命令管理 | `.mcp.json` |
| Codex | `.agents/skills/` | `.codex/config.toml` | `.codex/config.toml` |
| Cursor | `.agents/skills/` | `.cursor/mcp.json` | `.cursor/mcp.json` |
| Gemini CLI | `.agents/skills/` | `.gemini/settings.json` | `.gemini/settings.json` |
| GitHub Copilot | `.agents/skills/` | `.copilot/mcp-config.json` | `.mcp.json` |
| OpenCode | `.agents/skills/` | `.config/opencode/opencode.json` | `opencode.json` |

- Claude Code 的内置面板写入用户级的 `.claude/skills/algohone-panel/`，其中没有技能。项目级接入与 `--skill-only` 不安装它。
- 除 Claude Code 外，各环境共用一份技能。为其中一个接入后，其余几个也能看到技能，但 MCP 服务需要各自接入。
- 用户级接入会把程序复制到 `~/.algohone/app/`，MCP 服务从那里启动，不需要联网。
- 项目级接入写入固定版本的 `npx` 命令，不含本机路径，可以随仓库提交。
- OpenCode 另外写入一个内置面板插件，用户级在 `.config/opencode/plugins/algohone/`，项目级在 `.opencode/plugins/algohone/`，
  用法见[管理面板](panel.md#opencode-内置面板)。加 `--skill-only` 时不安装。
- 只更新或删除由本工具写入的内容。遇到来源不明的同名内容时停止，除非加 `--force`。

## 技能目录在哪里

各文档的命令中，`<技能目录>` 指 `skills/algohone` 安装后的位置：

| 安装方式 | 位置 |
|---|---|
| `algohone install`，Claude Code | `~/.claude/skills/algohone` |
| `algohone install`，其他环境 | `~/.agents/skills/algohone` |
| `algohone install --project <目录>` | 该项目中的 `.claude/skills/algohone` 或 `.agents/skills/algohone` |
| 下载或克隆的仓库 | 仓库中的 `skills/algohone` |
| 插件市场、扩展或 DeepSeek Harness 插件 | 由该环境决定，可以直接问 agent「algohone 技能在哪个目录」 |

用 `algohone install` 接入时，`algohone list` 会列出实际位置。

## 更新

工作台默认每天检查一次新版本。面板打开时先弹窗询问，没有打开时在后台自动安装。
检查在面板、MCP 服务或 DeepSeek Harness 插件运行时进行。0.4.3 及更早的版本没有这项功能，需要先手动更新一次。

| 安装方式 | 自动更新 | 手动更新 |
|---|---|---|
| `algohone install`，用户级 | 有 | `npx @muyangplus/algohone@latest update` |
| `algohone install`，项目级 | 没有，配置会随仓库共享 | `npx @muyangplus/algohone@latest update --project .` |
| npm 全局安装 | 有，需要对全局目录有写权限 | `npm install -g @muyangplus/algohone@latest` |
| DeepSeek Harness，从 npm 安装 | 有 | `dsh plugin --profile web add @muyangplus/algohone@latest` |
| DeepSeek Harness，从 GitHub 安装 | 没有 | 用原来的命令重新安装 |
| Claude Code 插件市场、Gemini CLI 扩展 | 由该环境自己管理 | 用该环境自己的插件或扩展更新功能 |

### 安装与重启

| 情况 | 怎样更新 |
|---|---|
| `algohone panel` 打开着 | 弹窗显示更新日志，点击「更新并重启」后安装，面板随后自动重启并重新载入，地址不变 |
| DeepSeek Harness 中的面板打开过 | 同样先弹窗确认。插件不能重启 DeepSeek Harness，安装后需要自己重新启动它 |
| 没有打开面板 | 由 MCP 服务或插件在后台安装，新的 agent 会话使用新版本 |

- 重启会丢失面板中没有保存的内容，请先保存。
- 选择「稍后」后，同一个版本一天内不会再次弹窗，仍可以在「更新」页随时安装。
- 评测、验题、批量操作、发布等任务运行时不更新，等它们完成。任务可以在面板、MCP 服务或命令行中运行，
  直接运行的 Python 脚本不计算在内。
- 在命令行运行 `algohone update` 后，打开着的面板会提示重启。
- 用 `npx` 启动的面板不会被替换，更新的是已接入 agent 的技能与 MCP 服务。

在面板的「更新」页可以查看更新日志、关闭自动更新、选择来源与镜像。也可以使用命令：

```bash
npx @muyangplus/algohone update --check
npx @muyangplus/algohone config auto-update off
npx @muyangplus/algohone config update-source github
npx @muyangplus/algohone config update-mirror gh-proxy.com
```

全部设置见[命令与工具参考](reference.md#更新设置)。

### 测试版

默认只收到正式版。在「更新」页勾选「接收测试版」，或运行 `config update-channel beta`，会同时收到测试版，它可能不稳定。
对应的正式版发布后会自动换成正式版。取消后不会退回旧版本，会停在当前版本，直到有更新的正式版。

### 更新来源

来源是安装包发布的地方，镜像是从哪里下载。两项默认都是自动，在能用的线路中选最快的，下载失败时换下一条。

| 下载来源 | 镜像 | 使用的线路 |
|---|---|---|
| 自动（默认） | 不用选 | npm 与 GitHub 的直连和镜像中最快的，都不可用时再试 npm 配置的源 |
| npm、GitHub | 自动（默认） | 只在这个来源的直连和镜像中选最快的 |
| npm、GitHub | 直连、某个镜像或自定义地址 | 只用这一条，不可用时报错，不会自动更换 |
| npm | 沿用 npm 配置 | 只用 npm 配置的源 |

镜像清单由作者在官网统一维护，需要用到镜像时读取，最多每 6 小时读取一次；取不到时使用上次保存的或程序内置的一份。
清单只决定从哪里下载。镜像由第三方运营，与本项目无关，可能限速或随时失效。

测速时下载安装包开头的 256 KB，结果保留 24 小时，换了网络或下载失败时重新测速。

0.7.0 及更早的版本保存的设置会自动换成新的写法，下载地址不变。例如原来的来源 npmmirror，现在是来源 npm、镜像 npmmirror。

**安装包校验**：npm 官方会给每个发布的安装包签名，工作台内置了对应的公钥。

- 从 GitHub 或镜像下载时，签名与安装包必须都通过校验，否则拒绝安装。镜像不能篡改安装包，但可能迟迟不提供新版本。
- 从清单中的 npm 镜像下载时也一样。镜像没有提供签名时，直接向 npm 官方源核对；官方源也连不上时不使用这个镜像。来源为自动时，会改用 GitHub 附件中的签名。
- 更新日志在安装前显示时来自镜像，不在签名范围内，请以安装后的版本为准。
- 从 npm 官方或自己指定的 npm 源下载时，有签名就校验，不符则拒绝安装。自建源可能不提供签名，此时只核对它自己给出的摘要，「更新」页会注明。

更新会整体替换技能目录，请不要把自己的内容放在里面。自定义知识库与参考题应放在 `~/.algohone/`，
见[出题指南](authoring.md#自定义知识库与参考题)。

## 从 dsh-oi-workbench 迁移

0.4.1 及更早的版本名为 `dsh-oi-workbench`，没有自动更新，需要手动迁移一次。命令、技能、MCP 服务、工具与环境变量都改用新名，
以前的题目、设置、检查结果与环境变量不用改，仍然有效。按原来的安装方式选择一种：

**`algohone install`**：运行一次更新，技能、程序副本、内置面板与 MCP 配置会一起换成新名和新版本。项目级接入加 `--project <目录>`。

```bash
npx @muyangplus/algohone@latest update
```

如果全局安装过旧包，先运行 `npm uninstall -g @muyangplus/dsh-oi-workbench`。

**DeepSeek Harness**：先移除旧插件，再安装新插件，然后重启。两者不能同时安装。

```bash
dsh plugin --profile web remove @muyangplus/dsh-oi-workbench
dsh plugin --profile web add @muyangplus/algohone
```

如果在 profile 的 `cordis.patch.yml` 中设置过 `rootDir` 或 `python`，把那一项的 `id` 从 `dsh-oi-workbench` 改为 `algohone`。
不改时 DeepSeek Harness 会忽略这项设置，并在启动时提示找不到该项。

**Claude Code 插件市场**：移除旧市场会同时卸载其中的插件，再重新添加。

```text
/plugin marketplace remove dsh-oi-workbench
/plugin marketplace add muyangplus/algohone
/plugin install algohone@algohone
```

**Gemini CLI 扩展**：先用 `gemini extensions list` 查看旧扩展的名字，卸载后重新安装。

```bash
gemini extensions uninstall <旧扩展的名字>
gemini extensions install https://github.com/muyangplus/algohone
```

自定义知识库、参考题、比赛计划与 OJ 档案不需要搬动：已有旧版本的数据目录（例如 `~/.dsh-oi-workbench/`）时会继续使用它。
想改用新目录时，先退出正在使用工作台的程序，把它重命名为 `~/.algohone/`，再运行一次上面的 `update`。

## 查看状态与卸载

```bash
npx @muyangplus/algohone list
npx @muyangplus/algohone uninstall --agent codex
```

项目级的接入需要加 `--project <目录>`。仍有其他环境在用的共用技能会保留。
卸载不会删除自定义知识库、参考题、比赛计划与 OJ 档案。
