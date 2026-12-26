# Command and tool reference

This page lists the `algohone` commands, MCP tools, environment variables, data locations, and scripts. For the fields of the problem configuration file, see [`spec.json` fields](spec.md).

## The `algohone` command

If it is not installed globally, use `npx @muyangplus/algohone` instead of `algohone`.
`aho` is short for `algohone` and available after a global installation. Both do the same.

| Command | Purpose |
|---|---|
| `algohone panel [--root <directory>] [--port <port>] [--no-open]` | Open the management panel |
| `algohone mcp [--root <directory>]` | Run the MCP server, started by the agent |
| `algohone install --agent <name>` | Connect an agent: install the skill and register the MCP server, plus the built-in panel for OpenCode |
| `algohone uninstall --agent <name>` | Disconnect an agent |
| `algohone update [--project <directory>]` | Update to the latest version and show the changelog |
| `algohone config [<name> <value>]` | View or change the settings for [updates](#update-settings), [retesting](checking.md#retesting-after-a-timeout), [timeouts](checking.md#how-timeouts-are-decided), and [batch checks](checking.md#batch-checking) |
| `algohone list [--project <directory>]` | Show what is connected |
| `algohone status [--root <directory>] [--json]` | Show the progress and next step of each problem |
| `algohone check <problem> [--json]` | Check whether a problem is complete |
| `algohone judge <problem> [--source <source>] [--json]` | Judge locally, the model solution by default |
| `algohone batch [<directory>…] [--steps <steps>] [--jobs <N>] [--rerun\|--failed]` | [Check a whole library](checking.md#batch-checking). Can be interrupted and resumed, and `--help` shows all options |
| `algohone blind export\|save\|summary [<directory>…]` | [Batch blind review](checking.md#batch-blind-review): export statements, save reports, and print a summary. `--help` shows all options |
| `algohone build <problem> [--target <judge>] [--json]` | Package a problem, for Hydro and HOJ by default |
| `algohone import <package> [--root <directory>] [--json]` | [Import](authoring.md#import-existing-problems) a Hydro, HOJ, or Polygon package, creating a new directory for each problem |
| `algohone pick <criterion>… [--repeat] [--save <contest-title>] [--root <directory>] [--json]` | [Pick problems by criteria](contests.md#pick-problems-by-criteria), and optionally save them as a contest plan |
| `algohone similar <problem> [--json]` | Check whether the text for duplicate search is safe to share, and list the websites. Works offline, see [Duplicate search](checking.md#duplicate-search) |
| `algohone review <problem> [--json]` | Show the latest review result, see [Problem review](checking.md#problem-review) |
| `algohone inbox wait [--agent <name>] [--timeout <seconds>] [--json]` | Wait for an [instruction from the panel](panel.md#send-instructions-to-an-agent), print it, and exit. Waits up to 110 minutes by default |
| `algohone inbox done <id> [--summary <result>] [--failed]` | Report the result of an instruction |
| `algohone propose <JSON file> [--root <directory>] [--json]` | Hand in suggested changes, with the same content as the parameters of `algohone_propose`. They are written only after you [confirm](panel.md#confirm-suggestions-from-an-agent) them in the panel |
| `algohone doctor [--json]` | Check the environment: Python, g++, static builds, testlib, other solution languages, and XeLaTeX, with suggested fixes |
| `algohone speed [--share] [--json]` | [Compare the speed of your computer](checking.md#comparing-the-speed-of-your-computer) with the reference machine, and suggest a factor for timeouts. `--share` prints only one line, to [send to someone else](checking.md#measuring-on-another-machine) |
| `algohone series [<series>] [--dry-run] [--json]` | View or choose the [contest series](presets.md#contest-series): `noi`, `xcpc`, `ioi`, `custom`. `--dry-run` only lists the defaults that would change |
| `algohone preset [use\|copy\|rename\|delete <preset> [<name>]] [--json]` | View, switch, copy, rename, or delete [template presets](presets.md#template-presets) |
| `algohone template [<template> [<file>\|none]] [--json]` | View, set, or restore a template of the preset in use: `code`, `editorial`, `statement`, `requirements`, `misleading`, `contest` |
| `algohone --help`, `algohone --version` | Show usage and version |

Agent names are `claude`, `codex`, `cursor`, `gemini`, `copilot`, `opencode`, and `dsh`. Separate several with commas. `all` means all of them except `dsh`.
`dsh` is DeepSeek Harness. Its plugin is installed with its own command, so `--project`, `--skill-only`, and `--link` are not supported. See [Installation and updating](installation.md#deepseek-harness).

| Option | Commands | Purpose |
|---|---|---|
| `--project <directory>` | `install`, `uninstall`, `update`, `list` | Apply only to this project. By default it applies to the current user |
| `--dry-run` | `install`, `uninstall` | Only show what would be done |
| `--skill-only` | `install` | Install only the skill, without the MCP server or built-in panel |
| `--force` | `install` | Overwrite content of unknown origin with the same name |
| `--link` | `install` | Link to the current installation instead of copying it, for development |
| `--check` | `update` | Only check and show the changelog, without installing |
| `--local` | `update` | Update connected environments to the version now running, without network access |

### Update settings

| Name | Values | Default |
|---|---|---|
| `check-update` | `on`, `off`: check for updates once a day | `on` |
| `auto-update` | `on`, `off`: install a new version automatically when found, asking first if a panel is open. Has no effect if checking is off | `on` |
| `update-channel` | `stable` (stable versions only), `beta` (beta versions too) | `stable` |
| `update-source` | `auto` (use the fastest), `npm`, `github` | `auto` |
| `update-mirror` | Mirror of the chosen source: `auto` (use the fastest), `direct`, the code of a mirror (such as `registry.npmmirror.com` or `gh-proxy.com`, as listed in the Updates tab), or the address of a mirror starting with `https://`. For `npm` also `npm-config` (your npm configuration) | `auto` |
| `update-proxy` | Proxy address starting with `http://`, `https://`, or `socks5://`. `none` uses your npm configuration and environment variables | `none` |

Set the source first, then the mirror. Changing the source resets the mirror to `auto`. The forms used by 0.7.0 and earlier, `update-source npmmirror`, `update-source npm-config`, and `update-source <npm registry address>`, still work and mean the source `npm` with that mirror.

A custom GitHub mirror must work by putting the full GitHub address after the mirror address, for example `https://<mirror>/https://github.com/…`.

Mirror and proxy addresses cannot contain an account or password. Put registries that need a login in your npm configuration, and proxies that need a login in the environment variable `HTTPS_PROXY`.

`retest` and `retest-times` are not about updates, see [retesting after a timeout](checking.md#retesting-after-a-timeout). For `limit-factor` and `standard-ms`, see [how timeouts are decided](checking.md#how-timeouts-are-decided). For `on-timeout` and `wide-factor`, see [unexpected timeouts](checking.md#unexpected-timeouts). For `batch-jobs`, see [batch checking](checking.md#batch-checking).

## MCP tools

| Tool | Purpose |
|---|---|
| `algohone_status` | Root, version, problems and progress, contest plans, and judge connections |
| `algohone_check` | Check whether a problem is complete, whether the statement, configuration, and data agree, whether check results are outdated, and whether another problem in the library has the same English name |
| `algohone_judge` | Judge locally on every test. Compiles and runs the given source |
| `algohone_verify` | Verify solutions: run the model, brute-force, and all wrong solutions, compare results and scores with what is expected, and look for counterexamples for wrong solutions that score too high |
| `algohone_validate` | Check all inputs with the problem's validator, and list variables that never reach their minimum or maximum |
| `algohone_stress` | Stress test with small random inputs and save counterexamples. Compiles and runs programs in the problem |
| `algohone_generate` | Regenerate all inputs with the generator and the answers with the model solution. Compiles and runs programs in the problem |
| `algohone_similar` | Check whether the text for duplicate search is safe to share, and list the websites. Works offline and submits nothing |
| `algohone_review` | Problem review, optional: get the review requirements, and save and view results. Does not change the problem |
| `algohone_doctor` | Check the environment and suggest fixes. Installs nothing |
| `algohone_build` | Package a problem, for Hydro and HOJ by default |
| `algohone_import` | Turn a Hydro, HOJ, or Polygon package into problem directories without overwriting existing ones |
| `algohone_preset` | View a [template preset](presets.md#template-presets) and the topics available for new problems. Changes nothing |
| `algohone_contest_pick` | Pick from existing problems by number, difficulty, and topic. Saves nothing |
| `algohone_contest_save` | Create or overwrite a contest plan |
| `algohone_contest_build` | Build the deliverables of a contest |
| `algohone_contest_solutions` | Merge the editorials of a contest into one document |
| `algohone_inbox` | Receive an [instruction from the panel](panel.md#send-instructions-to-an-agent), waiting if there is none |
| `algohone_inbox_done` | Report the result of an instruction, shown in the panel |
| `algohone_propose` | Hand in suggested changes, currently for the difficulty and topics of problems and for tags that are not in the topic list. Only saves the suggestions, which are written after you [confirm](panel.md#confirm-suggestions-from-an-agent) them in the panel |
| `algohone_oj_test` | Test whether a judge's address can be reached, without sending credentials |

- `algohone_status`, `algohone_check`, `algohone_judge`, and `algohone_build` can show an [interactive card](panel.md#cards-in-the-conversation) in the conversation. Clients without card support only get text.
- DeepSeek Harness only has `algohone_status`, `algohone_inbox_done`, and `algohone_propose`. Use the panel or scripts for everything else.
- There is no tool for publishing or updating online problems. Confirm these in the panel, or explicitly ask the agent to run a script.
- The root is taken from `--root` or `AHO_ROOT`, then the project directory declared by the agent, then the current directory.

## Environment variables

| Variable | Purpose |
|---|---|
| `AHO_ROOT` | Workbench root, same as `--root` |
| `AHO_PYTHON` | Python interpreter used by `algohone` |
| `AHO_SOLUTION_PYTHON` | Interpreter that runs Python solutions, `pypy3` preferred by default, see [Solution languages](checking.md#solution-languages) |
| `AHO_HOME` | System data directory, `~/.algohone` by default. An existing data directory from an old version is still used |
| `AHO_NO_UPDATE` | Set to 1 to turn off background checks and automatic updates |
| `AHO_IGNORE_BUSY` | Set to 1 to ignore whether [the computer is busy](checking.md#when-the-computer-is-busy) and not to convert times to the standard environment |
| `AHO_NATIVE` | Set to 0 to turn off the C++ acceleration core. Judging and stress testing give the same results, only more slowly |
| `HYDRO_PASSWORD`, `HYDRO_COOKIE` | Credentials for publishing to Hydro |
| `HOJ_PASSWORD`, `HOJ_TOKEN` | Credentials for publishing to HOJ |
| `SYNCOJ_TOKEN` | Access token for publishing to SyncOJ |
| `SYNCOJ_PASSWORD` | Password of a SyncOJ administrator, only used by the panel to issue an access token |
| `DOMJUDGE_PASSWORD`, `QDUOJ_PASSWORD`, `UOJ_PASSWORD` | Passwords for publishing to DOMjudge, QDUOJ, and UOJ |
| `DOMJUDGE_COOKIE`, `QDUOJ_COOKIE`, `UOJ_COOKIE` | The same, with the cookie from a browser login |

## Data locations

| Location | Contents |
|---|---|
| `~/.algohone/oj.json` | Judge connections, with credential names only |
| `~/.algohone/contests.json` | Contest plans |
| `~/.algohone/analysis/` | Latest post-contest analysis of each contest plan, without contestant information |
| `~/.algohone/scores/` | Individual scores and the name table for [multi-contest analysis](contests.md#multi-contest-analysis). Exists only after you turn it on, readable only by the current user |
| `~/.algohone/backups/` | Online content backed up before updating published problems, never cleaned automatically |
| `~/.algohone/inbox/`, `inbox.json` | [Instructions sent to agents](panel.md#send-instructions-to-an-agent) from the panel and their results, readable only by the current user and removed seven days after they are done, and whether to ask before sending |
| `~/.algohone/proposals/` | Suggested changes from agents that you have not [confirmed](panel.md#confirm-suggestions-from-an-agent) yet, readable only by the current user |
| `~/.algohone/update.json` | Update settings |
| `~/.algohone/cache/running/` | Open panels and running tasks, used before an update to decide whether to ask or wait |
| `~/.algohone/retest.json`, `benchmark.json` | Settings for [retesting](checking.md#retesting-after-a-timeout) and [timeouts](checking.md#how-timeouts-are-decided), including the standard environment |
| `~/.algohone/panel.json`, `guide.json` | Where batch operations and topic groups are shown, how many problems run at once; whether the [guide](panel.md#guide) was shown, and the latest speed comparison |
| `~/.algohone/cache/` | Compiled checkers, interactors, validators, and acceleration core, and the latest update check. Can be deleted at any time |
| `~/.algohone/templates/`, `presets/`, `presets.json` | [Template presets](presets.md#template-presets): "My preset", other presets you created, and which one is in use |
| `~/.algohone/machines.json` | [Reference machines](checking.md#reference-machine) you added |
| `~/.algohone/topics.json` | Names, aliases, and groups of [topics](presets.md#topics-and-difficulty), and topics you added |
| `~/.algohone/topic-groups.json` | [Topic groups](presets.md#topics-and-difficulty) and colors you changed or added |
| `~/.algohone/kb/`, `reference/` | Custom knowledge base and reference problems |
| `~/.algohone/app/` | Copy of the program used by user-level connections, replaced as a whole when updating |

`AHO_HOME` changes the location of connections, contest plans, templates, and the program copy.

## Scripts

The scripts are in the [skill directory](installation.md#where-the-skill-directory-is). They use only the Python standard library, and all accept `--help`.

| Script | Purpose |
|---|---|
| `tools/check_problem.py` | Check whether a problem directory is complete, whether the statement, configuration, and data agree, whether check results are outdated, and whether another problem in the library has the same English name |
| `tools/check_solution.py` | [Check the editorial](checking.md#check-the-editorial) and write the reference code |
| `generator/check_state.py` | See whether verification, data validation, and stress testing results are outdated |
| `generator/statement_parts.py` | List the parts of a statement and check misleading sample explanations. Does not change `problem.md` |
| `tools/doctor.py` | Check the environment |
| `generator/find_similar.py` | Check whether the text for duplicate search is safe to share |
| `generator/review_problem.py` | Get the requirements of a problem review, and save and view results |
| `generator/presets.py` | View template presets and the topics available for new problems |
| `generator/local_judge.py` | Judge locally |
| `generator/verify_solutions.py` | Verify solutions |
| `generator/blind_batch.py` | Batch blind review: export the statements of many problems, save the reports, and summarize |
| `generator/batch_check.py` | Validate, verify, stress test, and check a whole library, optionally regenerating data, and print a summary table |
| `generator/benchmark.py` | Show and set [how timeouts are decided](checking.md#how-timeouts-are-decided), and measure the speed of your computer |
| `generator/net_route.py` | Test whether an address can be reached and whether through a proxy, without sending credentials |
| `generator/speed_check.py` | [Compare the speed of your computer](checking.md#comparing-the-speed-of-your-computer), without suggestions |
| `generator/make_data.py` | Regenerate all test data, or only recompute the answers |
| `generator/validate_data.py` | Validate the format and ranges of test data |
| `generator/stress_test.py` | Stress test with small random inputs and save counterexamples |
| `generator/validate_spj.py` | Verify checkers and interactors |
| `generator/check_statement_style.py` | Check the writing rules for statements |
| `generator/blind_review.py` | Check for phrases that lack context |
| `generator/build_package.py`, `verify_package.py` | Hydro packages |
| `generator/build_hoj_package.py`, `verify_hoj_package.py` | HOJ packages |
| `generator/build_oj_package.py`, `verify_oj_package.py` | SyncOJ, HUSTOJ, QDUOJ, Luogu, UOJ, DOMjudge, and DMOJ packages |
| `generator/import_package.py` | Import Hydro, HOJ, and Polygon packages |
| `generator/package_samples.py` | Package the full samples and update the references in the statement |
| `generator/build_statement_pdf.py` | Contest PDF, needs XeLaTeX |
| `generator/export_lemon.py` | Lemon judging data |
| `generator/merge_solutions.py` | Merge editorials in contest order. The PDF needs XeLaTeX |
| `generator/build_contest.py`, `generate_contest.py` | Whole contests |
| `generator/analyze_contest.py` | Post-contest analysis: mean, score distribution, discrimination, and pass rate of tests |
| `generator/story_card.py`, `story_continuity.py` | Story cards and checks for continuous stories |
| `generator/regenerate_reference.py`, `build_all_reference.py` | Generate the data of the built-in reference problems on your computer, and build and verify all of them |
| `hydro-bridge/publish_problem.py`, `update_problem.py`, `list_ids.py`, `list_languages.py`, `publish_contest.py`, `manage_contest.py` | Manage Hydro |
| `hydro-bridge/fetch_results.py`, `hoj-bridge/fetch_results.py` | Fetch contest results and results per test |
| `hoj-bridge/publish_problem.py`, `update_problem.py`, `list_ids.py`, `list_languages.py`, `publish_contest.py`, `manage_hoj.py` | Manage HOJ. All except `list_languages.py` and `manage_hoj.py` take `--gid` for a [team](publishing.md#publish-to-a-team) |
| `syncoj-bridge/publish_problem.py` | Publish to a SyncOJ session |
| `oj-bridge/publish_problem.py`, `update_problem.py`, `list_ids.py`, `list_languages.py`, `publish_contest.py` | Manage DOMjudge, QDUOJ, and UOJ |

For options and examples, see the [generator notes](../../skills/algohone/generator/README.md),
[Hydro integration](../../skills/algohone/hydro-bridge/README.md), [HOJ integration](../../skills/algohone/hoj-bridge/README.md),
[SyncOJ integration](../../skills/algohone/syncoj-bridge/README.md), and
[DOMjudge, QDUOJ, and UOJ integration](../../skills/algohone/oj-bridge/README.md) (all in Chinese).
