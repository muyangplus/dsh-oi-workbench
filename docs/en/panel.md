# Management panel

This page explains how to open the panel, how to use each tab, the compact panels inside agents, and security limits.
The panel's interface is in Chinese, so the label of each button or tab is given in parentheses. For the full definition of the API and fields, see the [panel specification](../../skills/algohone/specs/native-panel.md) (Chinese).

## Open the panel

- **DeepSeek Harness**: install the plugin, restart, and click "算砚" in the sidebar.
- **Other environments**: run the command below in the directory where you keep your problems. Your browser opens automatically.

  ```bash
  npx @muyangplus/algohone panel
  ```

  In WSL, the default Windows browser is opened. If no browser opens, use the full address printed in the terminal, which contains the access token for this run. Press Ctrl+C to stop.

Both ways open the same panel. It only manages problems inside the workbench root, which is the directory where it was started by default.
For the standalone panel, you can set it with `--root <directory>`. Problem directories can be at most four levels below the root.

## Tabs

| Tab | Purpose |
|---|---|
| Overview (总览) | Overall progress, problems that need attention, and the status of contests, judge connections, and agent environments |
| Problems (题目) | Search by name and topic, [filter](#filter-problems) by difficulty and topic, [create](#create-a-problem) or [import](authoring.md#import-existing-problems) problems, see progress and the next step, run checks, package, and publish |
| OJ | Manage connections to Hydro, HOJ, SyncOJ, DOMjudge, QDUOJ, and UOJ, log in, and test the connection |
| Contests (比赛) | Save contest plans, [pick problems by criteria](contests.md#pick-problems-by-criteria), build deliverables, export editorials, create contests, run the [post-contest analysis](contests.md#post-contest-analysis), and compare [several contests](contests.md#multi-contest-analysis) |
| Templates (模板) | Switch, copy, and edit [template presets](presets.md), and manage topics, their groups, and difficulty |
| Versions (版本) | [Save problem versions](#save-problem-versions) with git and push them to a remote repository |
| Environments (环境) | Connect the skill and MCP server to each agent, install the plugin for DeepSeek Harness, or update and uninstall them, and check the compilers on your computer |
| Updates (更新) | Check for and install new versions, read the changelog, and set automatic updates, the source, and the mirror |
| Help (帮助) | [Restart the guide](#guide), requirements, and which command each button corresponds to |

The [guide](#guide) appears when you open the panel for the first time.

- The navigation is on the left, with the refresh button at its bottom. In a narrow panel it shows only icons, whose names appear when you hover over them. In an even narrower one it moves to the top.
- The Problems, OJ, Contests, and Environments tabs have a list and a details view. In a very narrow panel the list comes first, and you can go back after opening an item.
- The panel refreshes when you switch back to its window.
- Command output appears in the details of the selected problem. Output of other operations appears at the bottom of the panel.

## Guide

The guide appears the first time you open the panel on a computer. It has four steps, and you can click Skip (跳过引导) at any time:

1. **Contest series**: choose NOI, ICPC / CCPC, IOI, or custom, and the [defaults of new problems and contests](presets.md#contest-series) follow it. Before you change to another series, you see which defaults would change.
2. **Check your environment**: same as `algohone doctor`. It actually runs Python, g++, and other programs, and suggests a fix for anything that does not work.
3. **Speed of your computer**: [compares it with a reference machine](checking.md#comparing-the-speed-of-your-computer). If the gap is large you get a suggestion, and settings change only when you click a button.
4. **Get started**: links to create a problem, connect an agent, connect a judge, and change the template preset. What is already set up shows its current value.

Click Restart the guide (重新引导) under Workbench (工作台) in Overview (总览), or in Help (帮助), to go through it again and measure the speed again. Your settings do not change unless you change an option.
If you already have problems, contests, or judge connections, the guide does not open by itself, and Overview only mentions it once.

## Filter problems

Each row of the problem list shows the English name, Chinese title, difficulty, and topics of a problem. The title comes from `title` in `spec.json`. Topics that do not fit are shown as a number such as `+2`. Hover over it to see their names.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/beta-problems-dark.png">
  <img src="../images/beta-problems-light.png" alt="Problem list and problem files, with the title, difficulty, topics, and progress of each problem">
</picture>

Problem list and details (0.8.0).

- The search box accepts English names, Chinese titles, topics, aliases, groups, and difficulty levels. Separate several words with spaces, and a problem must match all of them.
- Click Filter (筛选) to show difficulty levels and topic groups, each with its number of problems. After you choose a group, you can choose topics in it.
- If the open problem does not match, it stays on the right with a notice above it. Click Show all problems (显示全部题目) to clear all conditions.
- A problem must match both the difficulty and the topics. If you choose several levels, one is enough, and the same goes for topics.
- Difficulty and topics come from the problem's `spec.json`. Levels and colors are set in [Topics and difficulty](presets.md#topics-and-difficulty).

## Create a problem

In the Problems (题目) tab, click New problem (新建题目), fill in the form, and click New problem (新建题目) in the form. This step does not use AI.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/beta-new-problem-dark.png">
  <img src="../images/beta-new-problem-light.png" alt="Form for creating a problem">
</picture>

Creating a problem (0.8.0).

- The directory is relative to the workspace root and ends with the English name, for example `graph/last-metro`. Missing parent directories are created, up to four levels. An existing directory is never overwritten.
  The form warns about repeated names as you type. The same directory cannot be used. A name that a problem in another directory already has is allowed, but the two problems cannot be in the same contest.
- Search for topics by name, alias, or group, and choose with the arrow keys and Enter. Click a chosen topic to remove it. The list comes from the [template preset](presets.md) in use.
- The panel creates `spec.json`, a statement template, an editorial template, and a skeleton of the model solution from the template preset in use. A template that has not been edited does not count as done, so the progress still shows it as missing.
- For special judge and interactive problems, write `checker/checker.cpp` or `checker/interactor.cpp` yourself.
- Create and send to agent (新建并发送给 agent) also [sends an instruction](#send-instructions-to-an-agent) for writing the problem, including what you wrote under Ideas (想法).

## Send instructions to an agent

The panel can put instructions, such as completing files or reviewing a problem, into the agent conversation you already use. Replies and permission prompts stay in that conversation, and the panel only shows the status.

1. Make the agent start receiving, as shown in the table below.
2. Click Send to agent (发送给 agent) in the panel. A window shows the full instruction and who receives it. Confirm to send.
3. The status goes from waiting (待取走) to in progress (进行中), then done (已完成) or not done (没有完成). The last two come with the result written by the agent.

| Agent | How to start receiving | While waiting |
|---|---|---|
| DeepSeek Harness | Nothing to set up. Choose a conversation of the workbench directory when sending | The conversation is not affected |
| OpenCode 2 | Nothing to set up if the [built-in panel](#opencode-built-in-panel) is installed. Instructions go to the open session | The conversation is not affected |
| Claude Code | Say "开始接收算砚的指令" (start receiving AlgoHone instructions) once in the conversation. It runs a waiting command in the background | You can keep using the conversation |
| Codex, Copilot CLI, OpenCode 1 | Say "开始接收算砚的指令" once in the conversation | The conversation is occupied. Press Esc to stop |
| Cursor, Gemini CLI | Same as above, waiting at most 45 seconds at a time | The conversation is occupied and every wait uses quota, so send first and then ask it to fetch once |

- The agent must be opened in the workbench directory, or in a directory above or below it, and must be [connected](installation.md).
- You can also send when no agent is receiving, and the instruction waits to be fetched. You can withdraw it until then. After that, removing it only removes the record and does not stop the agent.
- If no instruction arrives, the agent stops waiting after about one hour, or about four hours for Claude Code. Say the sentence again when you need it.
- Tick "以后跳过确认，直接发送" (send without asking from now on) to turn the confirmation off. Turn it on again under Instructions for agents (发给 agent 的指令) in the Overview tab.
- If several agents are receiving, choose one in the confirmation window. With the confirmation off, DeepSeek Harness uses the most recent conversation, and otherwise the first agent to fetch the instruction gets it.
- Instructions are kept on this computer in `~/.algohone/inbox/`, not in the problem directory, and are removed seven days after they are done.
- If you cannot send, use Copy prompt (复制提示词) next to it and paste the text into the conversation.

### What you can hand to an agent

| Where | When the button appears | What the agent does |
|---|---|---|
| Next step (下一步) of a problem | Files are missing, or verification did not pass | Completes the files, or finds out why it did not pass |
| Problem files in Write (编写) | Only the editorial is missing | Writes the editorial |
| Duplicate search in Write (编写) | The abstract statement is still empty | Drafts and checks the text. Whether to submit it stays your decision |
| Data (数据) | The last validation or stress test did not pass | Finds the cause and fixes it |
| Command output | Checking, judging, regenerating data, packaging, or building a contest failed, a check of a problem or the environment has warnings, or an imported problem needs a closer look | Works through the output |
| Result of a batch operation | Some problems did not pass | Finds the cause of each |
| Edit difficulty and topics (改难度与知识点) in batch operations | Always | Judges the difficulty and topics of the selected problems and [hands in suggestions](#confirm-suggestions-from-an-agent) |
| Topics and difficulty (知识点与难度) | Problems have [tags that are not in the list](presets.md#topics-and-difficulty) | Judge whether to merge, add, or only change the problems, and [hand in suggestions](#confirm-suggestions-from-an-agent) |
| Multi-contest analysis | Some problems have no topics | Judge the difficulty and topics and hand in suggestions |
| Post-contest analysis | It found something | Suggests changes to the problems. Only the findings are sent, without names or scores of contestants |

Except for completing missing files and drafting the search text, every instruction asks the agent to list the planned changes first and to wait for your approval in the conversation.

### Confirm suggestions from an agent

For difficulty, topics, and tags that are not in the list, the agent hands in suggestions instead of changing the problems. While some are waiting, the top of the panel shows how many. Click Review suggestions (核对建议) to see them.

- Each suggestion lists the values before and after, and the reason. All are ticked at first. Click Edit (修改) to change one before you confirm it.
- They are written to `spec.json` and the topic list only after you click Confirm (确认写入). This step cannot be turned off. If a problem changed while you were looking, its suggestion is not written and you need to check it again.
- Suggestions you leave unticked stay, and you can close the window and come back. Click Reject all (全部不采纳) to drop the whole list.
- When a suggestion changes several problems, open Also changes (一起改动) to see how the tags of each one change.
- A new suggestion for the same problem or tag replaces the old one.
- Suggestions are kept on this computer in `~/.algohone/proposals/`, not in the problem directory.

## Problem details

Opening a problem shows [its files](#view-problem-files) first. The five steps after that follow the order of setting a problem. Each step shows its status. Click it to show its tools. What you have entered is kept when you switch:

| Step | Tools |
|---|---|
| Files (文件) | [View the statement, code, data, and other files](#view-problem-files) |
| Write (编写) | See which files are missing, [duplicate search](checking.md#duplicate-search) |
| Data (数据) | [Regenerate data](checking.md#regenerate-data), [validate data](checking.md#validate-data), [stress testing](checking.md#stress-testing) |
| Verify (验题) | [Verify solutions](checking.md#verify-solutions), [local judging](checking.md#local-judging), [problem review](checking.md#problem-review) |
| Publish (发布) | [Publish and update](#connect-a-judge-and-publish), [export packages](publishing.md#packaging) |
| Versions (版本) | [Save, view, and restore this problem](#save-problem-versions) |

The buttons next to the title are always available: [check the problem](checking.md#check-a-problem) (检查题目) and open the directory (打开目录).

"Next step" (下一步) at the top tells you what to do now. It is only a suggestion, and you can use the tools of other steps at any time:

| Next step | When it appears | What to do |
|---|---|---|
| Complete the files | The statement, model solution, data, or samples are missing | [Send it to an agent](#send-instructions-to-an-agent), or write them yourself |
| Verify | Never verified, failed, or changed since | Start verification directly |
| Publish | Verified but not published | Do a dry run and confirm. The package is built automatically, so you do not need to build it first |
| Update | Changed locally after publishing | Compare with the online problem, then confirm the update |

- An orange dot next to a step means that it has an outdated result, see [Saved results and outdated reminders](checking.md#saved-results-and-outdated-reminders). The dry run before publishing lists these reminders too, and you can still publish.
- Only one problem is verified at a time.
- Publishing records are kept in `.aho/` in the problem directory and only apply to this computer. A problem published from the command line or the website is recorded after you compare it with the online version once.
- Packages are generated next to the problem directory, and contest deliverables in `dist/<contest-id>/` under the root.
- Import package (导入题目包) accepts zip files up to 1 GB. Import larger ones with `algohone import`.
- Each contest plan keeps its latest post-contest analysis, which is deleted together with the plan. If you turn it on, individual scores are saved too, see [Where the data is stored](contests.md#where-the-data-is-stored).

## Batch operations

Tick the boxes in front of the titles in the Problems (题目) list, and a bar with operations appears at the bottom. Hold Shift and click to select a range. Select all (全选) only selects the problems that match the current filter.

| Operation | Description |
|---|---|
| Check (检查) | Validate data, verify solutions, stress test, and check problems. You can choose only some of these. It is the same as [batch checking](checking.md#batch-checking) on the command line |
| Edit difficulty and topics (改难度与知识点) | Search for topics to add or remove, or [let an agent judge](#confirm-suggestions-from-an-agent). Lists each problem before and after the change, then asks you to confirm |
| Add to contest (加入比赛) | Add to an existing contest plan or create a new one |
| Export (导出) | Generate packages for the chosen judge, or export statements for a [blind review](checking.md#blind-review) |
| Publish (发布到 OJ) | Compares each problem first, lists those to create and to update, then asks you to confirm |
| More (更多) | Save versions, regenerate data, and choose where batch operations are shown |

- Under More (更多) you can show batch operations on the right instead. Both layouts offer the same operations, and the panel remembers your choice.
- Batch checking and regenerating data use all processor cores by default. To keep using the computer meanwhile, choose a smaller number in 「最多同时处理」 (problems at once). Solutions are always verified one problem at a time, so that is not affected.
- A batch runs in the background, one problem after another, and only one batch runs at a time. You can switch to other tabs or stop it at any time. Finished results are kept.
- When a problem fails, the batch goes on with the next one, and at the end the failed problems are listed first with the reasons. Publishing stops after three failures in a row.
- Regenerating data rewrites `data/`, and updating overwrites online problems. Both list the problems first and only run after you confirm. Problems cannot be deleted in batches.
- In the Contests (比赛) tab you can build and delete several contest plans. In the Templates (模板) tab you can enable, disable, and merge several topics. Copy a built-in preset first to enable or disable its topics.

## View problem files

When you open a problem, the left side lists its files by statement, solutions, samples and data, generators and validators, and others. The right side shows the selected file, which is the statement at first.
Files can only be viewed here. After editing a file, click refresh.

- Directories such as `data/` and `sample/` are folded. Click one to open it. Missing files are marked in the list.
- Markdown files can be switched between Preview (预览) and Source (原文). Other files are shown as they are. Code is colored by language and follows the light or dark theme. Choose the colors at the top right: blue keywords (蓝色关键字, the default) or purple keywords (紫色关键字). The choice applies to all code in the panel.
- Only the beginning of a large file is shown: 1 MB for Markdown and 64 KB for others. Binary files, files starting with a dot, and symbolic links cannot be viewed here.

### Preview a statement

The preview of `problem.md` shows formulas, tables, samples, and images.
Above the preview, you can tick the [parts the statement contains](authoring.md#choose-what-a-statement-contains) and turn on [misleading sample explanations](authoring.md#misleading-sample-explanations).

- Formulas are rendered with KaTeX. Those that cannot be recognized are marked in red, with their number shown at the top.
- Images are read from the problem's `additional_file/` and the problem directory, up to 5 MB each. Images from external addresses are not loaded.
- HTML tags in the statement are shown as text, and comments are not shown. A judge may support some tags, so rely on the published page.

## Save problem versions

The panel records versions of each problem with git and needs git 2.26 or later. The first time, click Start recording versions (开始记录版本) in the Versions (版本) tab to create a repository in the workbench root.
If the root is already in a git repository, that one is used.

- **See changes**: "改 3" in the problem list means that 3 files have not been saved. See the changes under Versions (版本) in the problem details.
- **Save**: save one problem in its details, or save all problems as one version in the Versions tab. Only files in problem directories are committed, and anything else you have staged is not affected.
- **Restore**: click Restore (退回) on an earlier version in the problem details. The current content is saved first, so you can come back to it.
- **Push**: pushes to the remote repository set under Repository (仓库), using your computer's git login. Check the address and content first, then confirm. Remote content is never overwritten by force.

Test data is not saved by default, and problems with a generator can [regenerate it](checking.md#regenerate-data). Handwritten inputs go in `generator/manual/` and are saved with the problem.
For problems without a generator, tick Include test data (包含测试数据) or back it up separately. Data files that have been saved before are saved with the problem whenever they change. Source files in `data/`, such as a checker or interactor, are saved like any other file.

Files ignored by `.gitignore` do not count as changes, and neither saving all problems nor saving a batch commits them. When you tick Include test data, the ignored files are listed first and are committed only after you click again to confirm.
Ignored files in the versions are also listed before pushing, so that data committed by mistake does not reach the remote.
Files over 100 MB cannot be saved because GitHub does not accept them. `data-backup/`, `.aho/`, and build outputs are not saved.

Before pushing, the remote repository is accessed once without login information to see whether it is public. If it is public or this cannot be determined, you must tick a box before pushing.
This only shows whether it is visible without logging in, not who its members are.

### Change the remote repository

In the Versions tab, click Set (设置) or Change (更换) next to Remote repository (远程仓库) and enter an address. The panel first checks whether it can be reached, whether it is public, and whether it holds other content, and then asks you to confirm.
You can enter an HTTPS address, an SSH address, or the full path of a folder on this computer, which is created if it does not exist.

- An address with a username or password in it is not saved. Signing in is left to your computer's git.
- Only the setting on this computer changes, and the previous remote is not affected. Versions the new repository lacks count as not pushed again.
- After Stop using the remote (停用远程仓库), versions are saved only on this computer.

### Change where versions are kept

Click Change (更改) next to Location (位置) and choose one of three ways:

| Choice | Result | Note |
|---|---|---|
| Move only the version records (只搬版本记录) | Problems stay where they are and the history goes to another folder. Agents and git commands work as before | While that folder cannot be read, you cannot see the history or save. You can point to its new path, or move the records back |
| Keep a second copy (原位不动，另存一份) | Every version saved in the panel is also synced to another folder | Test data that was never saved is not included. Get everything back with `git clone <folder>` |
| Move the whole workbench (整个题库一起搬) | Problems and history are copied in full to a new directory | Reopen the panel and agents there. The old directory is kept for you to delete once you have checked the new one |

Everything is copied and verified first, and nothing changes if the copy is incomplete. The target must be a new or empty folder outside the workbench.
The location cannot be changed in the panel if the repository is in a parent directory of the workbench, or if it uses git worktrees or submodules.

### Branches and conflicts

The panel does not handle branches, merges, or conflicts. It stops and explains why, and you can ask the agent or use git directly.

## Connect a judge and publish

1. Add a connection in the OJ tab with the type, address, and [login method](#login-methods), and click Save and log in (保存并登录). If you add it while publishing a problem or contest, you return to that page after logging in.
2. If a connection is not logged in, you can also log in where you publish.
3. Select a problem in the Problems (题目) tab and open Publish (发布). Do a dry run, check the plan, and confirm.
4. To use an HOJ team, click Load teams (读取团队) and choose it under Place in (放在), see [Publish to a team](publishing.md#publish-to-a-team). This works for publishing problems, creating contests, and batch publishing.
5. After publishing to any judge except SyncOJ, the problem is compared automatically and the result appears in the output. Then confirm it on the judge's website, see [Check after publishing](publishing.md#check-after-publishing).
6. If you change the problem later, click Compare online problem (核对线上题目) to see the differences and confirm the update, see [Update a published problem](publishing.md#update-a-published-problem).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/publish-preview-dark.png">
  <img src="../images/publish-preview-light.png" alt="Publish step of a problem, with a dry run, publishing, and package export">
</picture>

Publishing a problem (0.7.0) with an example connection.

Write a Hydro domain other than the default in the address, for example `https://hydro.example.com/d/<domain>`.

### Language mapping

A judge may split one language into several versions, for example `C++` and `C++ With O2` on HOJ. Select a Hydro, HOJ, or QDUOJ connection in the OJ tab to set which of its languages stand for each local one:

1. After logging in, click Read languages (读取 OJ 上的语言). The first time, languages are matched by name and compile command. For C++, the version with C++14 and O2 is preferred.
2. Click a chosen language to remove it, and use Add (添加) to choose others. One local language can have several. Point at a language to see its compile command.
3. Check Allow submission (允许提交) for the languages contestants may use. Changes are saved immediately.

- The mapping is used when a new problem is published, also in contest and batch publishing. The dry run shows which languages will be allowed.
- The language of the model solution is always allowed. The dry run warns you if it has no counterpart, or if none matches the C++ standard of the problem.
- On Hydro, the time limit factors of Java, Kotlin, and Python are also written for the mapped languages.
- If an HOJ problem has [`languages`](spec.md#limits-and-io) in `spec.json`, the problem decides. Names of local languages in it, such as `C++`, are replaced using the mapping.
- Problems that are already published are not affected. Updates keep the languages set on the website.
- If the judge adds or removes languages, click Read again (重新读取). Languages that are gone are removed from the mapping. Publishing stops while the mapping still uses one.
- Without a mapping nothing changes: HOJ allows C++ and the language of the model solution, Hydro and QDUOJ allow everything.
- DOMjudge and UOJ do not take allowed languages with a problem, and SyncOJ only has C and C++, so they do not have this setting. Packages you export by hand do not use the mapping either.

### Problem IDs

The publish step fills in an ID for a new problem, and you can change it. Publishing a whole contest or a batch numbers the problems in order.

- By default, IDs continue the ones on the judge. The panel finds the largest group of IDs, for example P1001 to P1050, and the new problem gets P1051. Without such a group, IDs start at P1001.
- For a fixed rule, edit the connection and fill in 题目编号规则 (problem ID rule). `pid` in `spec.json` is then no longer used. Sample IDs are shown while you type.
- When counting, IDs that are taken are skipped, and gaps are filled first.
- Without a rule, a problem uses `pid` in `spec.json` if it has one. If that ID is already on the judge, the panel tells you, and you decide whether to compare that problem or use another ID.
- If the connection is not logged in or the IDs cannot be read, only IDs published from here are avoided. Publishing still checks for duplicates.
- In an HOJ team, IDs continue the ones in the team, not those of the whole site. The IDs shown leave out the short name of the team, which HOJ adds.

A rule is a first ID, such as `X1001`, or text with variables:

| Variable | Content |
|---|---|
| `{{编号}}` | A number counting from 1001. `{{编号:01}}` counts from 01 and keeps two digits |
| `{{英文名}}` | The directory name of the problem, such as `apple` |
| `{{目录}}` | The parent directory, such as `week1` for `week1/apple` |
| `{{难度}}` | `difficulty` in `spec.json`, rounded |

For example, `D{{难度}}X{{编号:01}}` gives D2X01, D2X02, and D3X01.

- Without `{{编号}}`, problems are not renamed automatically. If the ID already exists, the panel tells you and offers a free one, such as apple2.
- IDs use only letters, digits, `_`, and `-`, up to 32 characters. Hydro IDs start with a letter, and `-` and `_` are removed from variables. HOJ IDs are always upper case.
- A variable that is empty or contains other characters, such as Chinese, cannot be used. The panel names the problem before publishing.

UOJ assigns its own IDs, and SyncOJ IDs belong to a session, so neither is numbered automatically.

### Login methods

Every judge has two methods. Enter an account and password (账号密码), and the workbench logs in and keeps the login. Or choose 粘贴登录信息 (paste login) and paste what you copied from the browser, and the workbench finds the login in it.
By default the password is used once to log in and is not saved, except for DOMjudge. The panel can also remember it and log in again by itself, see [Remember password](#remember-password).

| Judge | After logging in with a password | Pasted login |
|---|---|---|
| Hydro | Keeps the cookie, valid for about 30 days | The cookie from a browser login |
| HOJ | Keeps the token, which expires after one day | The token in a request of the website. It is in the `Authorization` header, not in the cookie |
| SyncOJ | Uses an administrator account to issue an access token for all sessions, valid for 7 days. It is named 算砚面板 and can be revoked in SyncOJ | An [access token](publishing.md#publish-to-syncoj) |
| DOMjudge | Logins expire quickly, so the password stays in memory and is used to log in each time | The cookie from a browser login, which expires after about half an hour without use |
| QDUOJ | Keeps the cookie | The cookie from a browser login, the only method for accounts with two-factor authentication |
| UOJ Community | Keeps the cookie | The cookie from a browser login |

To paste a login:

1. Log in to the judge with your browser, press F12, open the Network tab of the developer tools, and reload the page.
2. Right-click any request to the judge and choose Copy as cURL. For HOJ, choose a request with `/api/` in its address.
3. Paste all of it into the panel.

You can also paste only the cookie, the token, all the request headers, or the cookie table of the developer tools. The workbench keeps only the login and drops the rest.
What you copy is as sensitive as a password, so do not share it.

A connection that is not logged in from the panel uses an environment variable. Its name is the credential name in the Advanced settings (高级设置), such as `HYDRO_PASSWORD` or `HOJ_TOKEN`, and is filled in by default.
If the connection uses an account and password, the variable holds the password, otherwise a cookie or token. For SyncOJ it can only be an access token.

### Remember password

Select 记住密码 (remember password) when you log in with an account and password, and the panel logs in again by itself after the login expires or the panel is reopened. It is off by default and chosen for each connection.
The operating system keeps the password:

| System | Where it is kept |
|---|---|
| Windows | Encrypted with DPAPI in `passwords.json` in the data directory of the workbench. Windows manages the key |
| macOS | The login keychain |
| Linux | The GNOME keyring. It needs `secret-tool` (package `libsecret-tools` on Debian and Ubuntu). The keyring must be encrypted |

- Someone who only has the files or a backup, or another user of the computer, cannot read the password directly. On Linux and macOS this is only as safe as the password of the keyring itself.
- On Linux, a default keyring with an empty password is a plain-text file, which is common in WSL. If the panel finds that the keyring is not encrypted, or that `secret-tool` is not installed, 记住密码 cannot be selected and the reason is shown.
  Otherwise this is checked when saving. If encryption cannot be confirmed, the password is not saved, and the login still works.
  To fix it, install `seahorse`, open Passwords and Keys, right-click the default keyring, choose Change Password, set a password that is not empty, and refresh the panel.
- Early betas of 0.9.0 did not check this. If the panel says that passwords are in an unencrypted keyring, click 清除这些密码 (clear these passwords). If the keyring file was ever backed up or synced, change the password on the judge as well.
- Malicious programs running as you, or anyone who can use your unlocked computer, can still use it.
- After the judge refuses the remembered password, it is not tried again until you log in.
- To delete it, click 重新登录 (log in again), then 清除登录状态与密码 (clear login and password). It is also deleted when you change the address or user name, paste a login instead, or delete the connection.
  If it cannot be deleted, for example because the keyring is locked, you get an error and can try again after unlocking it.

### Network route

When you edit a connection, choose how to reach the judge under 高级设置 (advanced settings):

- 自动 (automatic): uses the environment variables `HTTP_PROXY`, `HTTPS_PROXY`, and `NO_PROXY`, and otherwise the system proxy of Windows or macOS.
- 走代理 (proxy): always uses the HTTP proxy you enter, or the system proxy if you leave it empty.
- 直连 (direct): uses no proxy.

The connection test, login, publishing, and reading scores all follow this choice.

## Claude Code built-in panel

After connecting with `algohone install --agent claude`, type `/algohone-panel` in Claude Code. The problems in the current directory, their progress, and the next step are listed next to the conversation,
and the selected problem expands to show its stages, actions, and results. In a narrow window, the panel appears above the input box.

| Key | Action |
|---|---|
| `c`, `j`, `b` | Check, judge the model solution, or package the current problem. Press twice to package |
| `e` | Expand or collapse the output |
| `a` | List all problems or collapse the list |
| `r` | Refresh the progress. It also refreshes after each turn by Claude |
| `o` | Open the full panel in the browser. It stops when the session ends |
| Tab, up and down arrows, and Enter | Select a problem or button |
| Esc | Return to the input box |
| Ctrl+X, then Tab | Go from the input box back to the panel |
| Ctrl+X, then X | Close the panel |

- Requires Claude Code 2.1.287 or later, in the terminal or the Code tab of the Claude desktop app.
- According to the official documentation, this kind of panel is not supported when the Windows desktop app connects to WSL or SSH. Use `algohone panel` instead. The Linux desktop app installed in WSL is not affected.
- If another plugin's panel is open, Ctrl+X then Tab may go to that one. Type `/algohone-panel` again to return to this panel.
- This panel is not available if you installed through the plugin marketplace.

## OpenCode built-in panel

After connecting with `algohone install --agent opencode`, the OpenCode terminal interface shows the progress and next step of the problems in the current directory in the session sidebar, and updates it after the agent changes files.
Nothing is shown if the current directory has no problems.

- Click a problem name to switch to it. Click Check (检查), Judge (评测), or Package (打包) to run it, and click the result to see the full output.
- Click Open full panel (打开完整面板) to open the management panel in the browser. It quits together with OpenCode.
- If the window is narrow and the sidebar is hidden, type `/algohone-panel`, or press `Ctrl+P` and search for "算砚 AlgoHone".

Requires OpenCode 2.0.23 or later. Earlier versions do not show the panel, but the skill and MCP server still work. The desktop and web versions of OpenCode do not support this panel.
To hide it, add `"-algohone.panel"` to `plugins` in the OpenCode configuration.

## Cards in the conversation

In clients that support MCP Apps, a card appears in the conversation after the agent views progress or checks, judges, or packages a problem.
It shows the progress, the next step, and the result of each test, with buttons to check (检查), judge (评测), and package (打包). A button runs directly on your computer and calls the same tool as the agent.
If the client supports it, the result is passed to the agent with your next message. Publishing, contests, and judge settings remain in the management panel.

Connect the MCP server first as described in [Installation](installation.md). Nothing else needs to be installed.

| Client | How to use it |
|---|---|
| Cursor | No setup needed. If no card appears, update to 3.12 or later and expand the collapsed steps in the reply |
| GitHub Copilot in VS Code | An experimental VS Code feature that is off by default. Search for `chat.mcp.apps.enabled` in the settings and turn it on |
| Codex desktop app | Some versions do not show cards. You still get the text result |
| Codex command line | We found no documentation saying that cards are supported, so expect text only |

The card was tested with the official MCP Apps host component, not in the clients above. Other clients that support MCP Apps may show it too.
If you do not see a card, the tools still return text and work as usual.

## Security limits

- The standalone panel only listens on your own computer and cannot be reached from others.
- In DeepSeek Harness 0.2.2 and earlier, the panel API requires no login and only accepts access through an IP address or localhost. We recommend 0.2.3 or later.
- The workbench never saves plain-text passwords or logins in its own files. In DeepSeek Harness, its credential service stores logins. In the standalone panel they stay in memory, so after closing it you need to log in again or use environment variables. If you choose to remember a password, the operating system keeps it, see [Remember password](#remember-password).
- The panel can only write credential names that start with `HYDRO_`, `HOJ_`, `SYNCOJ_`, `DOMJUDGE_`, `QDUOJ_`, `UOJ_`, or `AHO_`.
- Pushing problem versions does not read or save your git account or token, and login information is removed from the repository address shown.
- Updating a published problem always requires comparing and then confirming, and the online content is backed up first.
- Publishing a problem and creating a contest always require a dry run and then confirmation, one at a time. Problems and HOJ contests are hidden from contestants by default. On Hydro, DOMjudge, and UOJ, contestants can see a contest right away or from a set time, see [what happens after creation](contests.md#create-the-contest).
