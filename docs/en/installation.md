# Installation and updates

This page explains how to install, update, and uninstall the workbench in each environment. For requirements, see the [home page](README.md#requirements).
After installing, you can follow the [tutorial](getting-started.md).

## What each environment provides

| Environment | How to install | Skill | MCP tools | Management panel |
|---|---|---|---|---|
| DeepSeek Harness | `dsh plugin add`, or `algohone install` | Yes | Only the `algohone_status`, `algohone_inbox_done`, and `algohone_propose` session tools | Sidebar |
| Claude Code | Plugin marketplace, or `algohone install` | Yes | Yes | `algohone panel`. With `algohone install`, also a [built-in panel](panel.md#claude-code-built-in-panel) |
| Gemini CLI | Extension, or `algohone install` | Yes | Yes | `algohone panel` |
| Codex, Cursor, GitHub Copilot, OpenCode | `algohone install` | Yes | Yes | `algohone panel` |

Use only one installation method per environment. Otherwise the skill appears twice under the same name.

`algohone` is this project's command-line program. If it is not installed globally, use `npx @muyangplus/algohone` instead.

## DeepSeek Harness

```bash
dsh plugin --profile web add @muyangplus/algohone
```

You can also install from GitHub:

```bash
dsh plugin --profile web add github:muyangplus/algohone
```

If you already use the standalone [panel](panel.md), you can select DeepSeek Harness in the Environments (环境) tab and click Connect (接入). Updating and uninstalling are there too.
This is the same as `npx @muyangplus/algohone install --agent dsh`. Both run the `dsh` command for you and need network access:

- By default the plugin goes into the `web` profile. If another profile already has it, that one is updated instead.
- If the `dsh` command cannot be found, nothing is changed and you get a command to run yourself.
- The desktop app's profile can only be managed by the `dsh` command that comes with the desktop app.

Restart DeepSeek Harness afterwards. "算砚" appears in the sidebar, and sessions can use the `algohone` skill and the `algohone_status` tool.

The plugin has two settings, both optional:

| Setting | Meaning | Default |
|---|---|---|
| `rootDir` | The workbench root, where problems are stored | The directory where DeepSeek Harness was started |
| `python` | Python interpreter | Looks for `python3` and `python` |

## Claude Code

```text
/plugin marketplace add muyangplus/algohone
/plugin install algohone@algohone
```

To install without the marketplace, use `npx @muyangplus/algohone install --agent claude`.
This also installs the [built-in panel](panel.md#claude-code-built-in-panel).

## Gemini CLI

```bash
gemini extensions install https://github.com/muyangplus/algohone
```

To install without the extension, use `npx @muyangplus/algohone install --agent gemini`.

## Codex, Cursor, GitHub Copilot, and OpenCode

For all projects of the current user:

```bash
npx @muyangplus/algohone install --agent codex
```

For a single project, optionally connecting several environments at once:

```bash
npx @muyangplus/algohone install --agent cursor,copilot --project .
```

Add `--dry-run` to see what would be written first. For all options, see the [command and tool reference](reference.md#the-algohone-command).

You can also connect environments in the Environments (环境) tab of the [panel](panel.md).

Verification and stress testing can take several minutes and are interrupted if the agent stops waiting for the tool. When connecting Codex, the tool timeout is set to 31 minutes.
Some users report that Cursor stops waiting after about 60 seconds and that this cannot be changed. In that case, verify in the panel, or have the agent run `verify_solutions.py` and `stress_test.py` directly.

## Other tools

- Tools that support Agent Skills: put the whole `skills/algohone/` directory into the tool's skill directory.
- Tools that support MCP: register the start command `npx -y @muyangplus/algohone mcp`.

## Where files are written

`algohone install` writes to the skill directory and the MCP configuration. User-level paths are relative to your home directory, and project-level paths to the project root.

| Environment | Skill directory | User-level MCP configuration | Project-level MCP configuration |
|---|---|---|---|
| Claude Code | `.claude/skills/` | Managed with the `claude mcp` command | `.mcp.json` |
| Codex | `.agents/skills/` | `.codex/config.toml` | `.codex/config.toml` |
| Cursor | `.agents/skills/` | `.cursor/mcp.json` | `.cursor/mcp.json` |
| Gemini CLI | `.agents/skills/` | `.gemini/settings.json` | `.gemini/settings.json` |
| GitHub Copilot | `.agents/skills/` | `.copilot/mcp-config.json` | `.mcp.json` |
| OpenCode | `.agents/skills/` | `.config/opencode/opencode.json` | `opencode.json` |

- The Claude Code built-in panel is written to `.claude/skills/algohone-panel/` at user level and contains no skill. It is not installed for project-level connections or with `--skill-only`.
- All environments except Claude Code share one copy of the skill. After connecting one of them, the others see the skill too, but each needs its own MCP connection.
- A user-level connection copies the program to `~/.algohone/app/`. The MCP server starts from there and needs no network.
- A project-level connection writes an `npx` command with a fixed version and no local paths, so it can be committed to the repository.
- For OpenCode, a built-in panel plugin is also written, to `.config/opencode/plugins/algohone/` at user level or `.opencode/plugins/algohone/` at project level.
  See [Management panel](panel.md#opencode-built-in-panel) for how to use it. It is not installed with `--skill-only`.
- Only content written by this tool is updated or deleted. If content with the same name has an unknown origin, the tool stops unless you add `--force`.

## Where the skill directory is

In the commands throughout these documents, `<skill-dir>` is where `skills/algohone` is installed:

| Installation method | Location |
|---|---|
| `algohone install`, Claude Code | `~/.claude/skills/algohone` |
| `algohone install`, other environments | `~/.agents/skills/algohone` |
| `algohone install --project <directory>` | `.claude/skills/algohone` or `.agents/skills/algohone` in that project |
| Downloaded or cloned repository | `skills/algohone` in the repository |
| Plugin marketplace, extension, or DeepSeek Harness plugin | Decided by the environment. Ask the agent "which directory is the algohone skill in?" |

If you connected with `algohone install`, `algohone list` shows the actual location.

## Updating

By default, the workbench checks for a new version once a day. If a panel is open, it asks first; otherwise the new version is installed in the background.
Checks run while the panel, the MCP server, or the DeepSeek Harness plugin is running. Version 0.4.3 and earlier do not have this feature and must be updated manually once.

| Installation method | Automatic updates | Manual update |
|---|---|---|
| `algohone install`, user level | Yes | `npx @muyangplus/algohone@latest update` |
| `algohone install`, project level | No, because the configuration is shared with the repository | `npx @muyangplus/algohone@latest update --project .` |
| Global npm installation | Yes, if you can write to the global directory | `npm install -g @muyangplus/algohone@latest` |
| DeepSeek Harness, from npm | Yes | `dsh plugin --profile web add @muyangplus/algohone@latest` |
| DeepSeek Harness, from GitHub | No | Install again with the original command |
| Claude Code plugin marketplace, Gemini CLI extension | Managed by the environment | Use the environment's own plugin or extension updates |

### Installing and restarting

| Situation | How the update happens |
|---|---|
| `algohone panel` is open | A window shows the changelog. Click Update and restart (更新并重启) to install; the panel then restarts and reloads by itself at the same address |
| The panel was opened in DeepSeek Harness | A window asks first as well. The plugin cannot restart DeepSeek Harness, so restart it yourself after the installation |
| No panel is open | The MCP server or the plugin installs it in the background, and new agent sessions use the new version |

- Restarting discards anything unsaved in the panel, so save it first.
- After you choose Later (稍后), the window does not come back for the same version for a day. You can still install it from the Updates (更新) tab at any time.
- Updates wait while a task such as judging, verification, a batch operation, or publishing is running in the panel, the MCP server, or the command line.
  Python scripts you run directly are not detected.
- After you run `algohone update` on the command line, open panels ask to be restarted.
- A panel started with `npx` is not replaced. The update covers the skills and MCP servers of connected agents.

In the Updates (更新) tab of the panel you can read the changelog, turn off automatic updates, and choose the source and mirror. There are also commands:

```bash
npx @muyangplus/algohone update --check
npx @muyangplus/algohone config auto-update off
npx @muyangplus/algohone config update-source github
npx @muyangplus/algohone config update-mirror gh-proxy.com
```

For all settings, see the [command and tool reference](reference.md#update-settings).

### Beta versions

By default you only get stable versions. Tick Receive beta versions (接收测试版) in the Updates (更新) tab, or run `config update-channel beta`, to get beta versions too. They may be unstable.
Once the matching stable version is released, you are moved to it automatically. If you opt out, the current version stays until a newer stable version is available.

### Update sources

The source is where the package was published, and the mirror is where it is downloaded from. Both are automatic by default: the fastest working route is used, and the next one is tried if a download fails.

| Download source | Mirror | Routes used |
|---|---|---|
| Automatic (default) | Nothing to choose | The fastest of npm, GitHub, and their mirrors. If none works, the registry in your npm configuration |
| npm, GitHub | Automatic (default) | The fastest of this source and its mirrors |
| npm, GitHub | Direct, one mirror, or a custom address | Only this route. If it does not work an error is shown, and it is not replaced automatically |
| npm | npm configuration | Only the registry in your npm configuration |

The author maintains the list of mirrors on their website. It is read when mirrors may be used, at most once every 6 hours. If it cannot be read, the last saved list or the one included in the program is used.
The list only decides where to download from. Mirrors are run by third parties unrelated to this project and may limit speed or stop working at any time.

To compare speeds, the first 256 KB of the package is downloaded. The result is kept for 24 hours and measured again after you change networks or a download fails.

Settings saved by 0.7.0 and earlier are converted automatically and keep the same download address. For example, the former source npmmirror is now the source npm with the mirror npmmirror.

**Package verification**: npm signs every published package, and the workbench includes the corresponding public key.

- When downloading from GitHub or a mirror, both the signature and the package must pass verification, or the installation is refused. A mirror cannot tamper with the package, but it may keep offering an old version.
- The same applies to the npm mirrors on the list. If a mirror does not provide the signature, the digest is compared with the official npm registry. If that cannot be reached either, the mirror is not used. With the automatic source, the signature in the GitHub assets is used instead.
- The changelog shown before installation comes from the mirror and is not covered by the signature. Rely on the one in the installed version.
- When downloading from the official npm registry or a registry you specified, the signature is verified if there is one, and a mismatch is refused. A self-hosted registry may not provide signatures. Then only the digest it gives is checked, and the Updates tab says so.

Updating replaces the whole skill directory, so do not keep your own files in it. Put a custom knowledge base and reference problems in `~/.algohone/`,
see the [authoring guide](authoring.md#custom-knowledge-base-and-reference-problems).

## Migrate from dsh-oi-workbench

Version 0.4.1 and earlier were named `dsh-oi-workbench` and had no automatic updates, so you need to migrate manually once. The command, skill, MCP server, tools, and environment variables all use the new name.
Your existing problems, settings, check results, and environment variables keep working unchanged. Follow the part that matches how you installed it:

**`algohone install`**: run an update once. The skill, program copy, built-in panel, and MCP configuration all switch to the new name and version. For a project-level connection, add `--project <directory>`.

```bash
npx @muyangplus/algohone@latest update
```

If you installed the old package globally, first run `npm uninstall -g @muyangplus/dsh-oi-workbench`.

**DeepSeek Harness**: remove the old plugin, install the new one, and restart. They cannot be installed together.

```bash
dsh plugin --profile web remove @muyangplus/dsh-oi-workbench
dsh plugin --profile web add @muyangplus/algohone
```

If you set `rootDir` or `python` in the profile's `cordis.patch.yml`, change the `id` of that entry from `dsh-oi-workbench` to `algohone`.
Otherwise DeepSeek Harness ignores the setting and reports at startup that the entry cannot be found.

**Claude Code plugin marketplace**: removing the old marketplace also uninstalls its plugins. Then add the new one.

```text
/plugin marketplace remove dsh-oi-workbench
/plugin marketplace add muyangplus/algohone
/plugin install algohone@algohone
```

**Gemini CLI extension**: find the name of the old extension with `gemini extensions list`, uninstall it, and install the new one.

```bash
gemini extensions uninstall <old-extension-name>
gemini extensions install https://github.com/muyangplus/algohone
```

You do not need to move your custom knowledge base, reference problems, contest plans, or judge connections. If a data directory from an old version exists (for example `~/.dsh-oi-workbench/`), it is still used.
To switch to the new directory, quit all programs that use the workbench, rename the old one to `~/.algohone/`, and run the `update` above once more.

## Check status and uninstall

```bash
npx @muyangplus/algohone list
npx @muyangplus/algohone uninstall --agent codex
```

For a project-level connection, add `--project <directory>`. A shared skill still used by another environment is kept.
Uninstalling does not delete your custom knowledge base, reference problems, contest plans, or judge connections.
