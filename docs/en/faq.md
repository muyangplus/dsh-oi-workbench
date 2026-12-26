# FAQ

This page lists common symptoms, causes, and solutions by stage. If you do not find an answer, run `algohone doctor` first to check your environment.
If that does not help, [report a bug](contributing.md#reporting-a-bug).

## Installation

### "算砚" is missing from the DeepSeek Harness sidebar

Restart DeepSeek Harness first. If it is still missing, look for `skipping profile bundle "@muyangplus/algohone"` in the startup output,
or `is incompatible with dsh` in the installation output. Either one means that your DeepSeek Harness version is outside the range the plugin supports, so update both to the latest version.
For version requirements, see the [home page](README.md#requirements).

### npm reports `ERESOLVE` during installation

This happens when plugin version 0.4.0 or earlier is installed in the same directory as a prerelease of DeepSeek Harness. Update to the latest version.

### Checking for updates fails

Updates go through npm, so the `npm` command must work. With npm 12, version 0.6.0 and earlier cannot find updates, so [update manually](installation.md#updating) once.
The Updates (更新) tab of the panel shows why each source failed.
If the network is the problem, choose the source npm with the mirror npmmirror, choose GitHub with a mirror, or set a network proxy.
A failure does not stop you from using the workbench, which tries again a few hours later.

### The install command says the content is of unknown origin and changes nothing

A skill or MCP server with the same name already exists and was not written by this tool. If it is safe to overwrite, add `--force`, or move the existing content away first.

### The install command says a configuration file is not standard JSON

The file may contain comments, and the tool does not rewrite such files. Add the MCP server by hand as instructed, or use `--skill-only` to install only the skill.

### The agent says it cannot determine the workbench root

The agent was started in your home directory or at the root of a disk. Start the session in the directory where you keep your problems, or set the environment variable `AHO_ROOT` for the MCP server.

## Judging

### Python or g++ is not found

Run `algohone doctor`, or click Start check (开始体检) in the Environments (环境) tab of the panel. It actually runs each tool and suggests fixes for your system.

- The `algohone` command tries the common names of the Python command. You can also set the interpreter with `AHO_PYTHON`.
- The DeepSeek Harness plugin looks for `python3` and `python`. You can also set `python` in the plugin configuration.
- You need to install g++ yourself, and it must run directly in a terminal.

### The time or memory limit is not recognized

Write `time` as `1000ms` or `1.5s`, and `memory` as `256m` or `1g`, see [`spec.json` fields](spec.md#limits-and-io).

### A wrong solution gets full marks

The data did not catch it. [Verification](checking.md#scores-of-wrong-solutions) searches for a counterexample automatically, and you add it to the data after confirming it.
A solution that is correct but slow has no counterexample. For it, enlarge the data ranges, add worst-case data, or tighten the time limit.

### A problem does not appear in the problem list

The problem directory must contain `spec.json` and be at most four levels below the workbench root. Hidden directories and `node_modules` are not scanned.

### A reference problem has no `data/` directory

Test data of the reference problems is not distributed with the software. Run `python <skill-dir>/generator/regenerate_reference.py` to generate it on your computer. This needs g++.

## Packaging

### Building a contest produces no PDF, or fails at the PDF step

The contest PDF needs XeLaTeX and the Fandol fonts, and this step is skipped if they are not installed. TeX Live provides both.
If you do not need the PDF, build with the script and add `--skip-pdf`.

### `[error]` appears when packaging for another judge

The target judge cannot judge this problem correctly. For example, QDUOJ does not support subtasks. Choose another judge rather than removing the checker or the subtasks just to get a package.

## Publishing

### The login check fails

- Logins expire, on HOJ after one day. When you are told so, log in again in the OJ tab. For how long each judge keeps a login, see [Login methods](panel.md#login-methods).
- With an environment variable, the value must be the password if the connection has a user name, and a cookie or token if it has none.
- When you provide the HOJ token in an environment variable, use it as it is, without `Bearer` in front. Logging out on the website invalidates the old token.
- Hydro limits login attempts, so wait a while after repeated failures.
- The address of SyncOJ must use the admin port (8000 by default), see [Publish to SyncOJ](publishing.md#publish-to-syncoj).

### Connecting to a judge times out

The message says whether the connection went through a proxy (经过代理) or directly (直连). The connection test, login, and publishing use the same route:
the environment variables `HTTP_PROXY`, `HTTPS_PROXY`, and `NO_PROXY` first, and otherwise the system proxy of Windows or macOS.

- A direct connection times out, but your browser needs a proxy to open the judge: turn on the system proxy, or change the [network route](panel.md#network-route) of the connection to a proxy.
- A connection through a proxy times out: check that the proxy is running. If a judge on your local network needs no proxy, change the network route to a direct connection.
- SOCKS proxies and automatic configuration scripts (PAC) are not supported. Use the HTTP port of your proxy instead.

### You need to log in again after reopening the standalone panel

The standalone panel keeps logins only in memory. Select [Remember password](panel.md#remember-password) when you log in, and the panel logs in again by itself. You can also set an environment variable with the same name before starting the panel, and it is read automatically every time.

### HOJ says you have no permission to import problems

Only root can use the admin import API. Other administrators should add `--direct` to the script. The panel already works this way.

### HOJ says the account has no permission in the team

Creating problems and contests in a team requires a team administrator. Updating a problem created by someone else requires the team's owner or an HOJ administrator. Ask the team's owner to change your role, see [Publish to a team](publishing.md#publish-to-a-team).

### Hydro says the problem ID already exists

The script does not overwrite existing problems. To change the original, see [Update a published problem](publishing.md#update-a-published-problem). To publish a separate one, change `pid` in `spec.json`.
