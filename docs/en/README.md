# AlgoHone

[![npm](https://img.shields.io/npm/v/%40muyangplus%2Falgohone)](https://www.npmjs.com/package/@muyangplus/algohone)
[![GitHub Release](https://img.shields.io/github/v/release/muyangplus/algohone)](https://github.com/muyangplus/algohone/releases)
[![CI](https://github.com/muyangplus/algohone/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/muyangplus/algohone/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/muyangplus/algohone)](https://github.com/muyangplus/algohone/blob/main/LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/muyangplus/algohone)](https://github.com/muyangplus/algohone/stargazers)

[简体中文](../../README.md) | **English** | [Project page (Chinese)](https://www.muyangplus.top/projects/algohone/)

AlgoHone (算砚) is a workbench for competitive programming problem setters. It helps you and an AI agent
take a problem all the way from choosing a topic to publishing it on a judge.

- **Set problems**: fix the topic, design the tests and score table, and write the statement, model solution, data, and editorial.
- **Verify**: judge locally, stress test, validate the data, and use wrong solutions to measure how strong the data is. testlib checkers and interactive problems are supported.
- **Import**: turn an existing Hydro, HOJ, or Polygon package into a problem directory that you can edit, judge, and package again.
- **Package**: build packages for Hydro, HOJ, SyncOJ, HUSTOJ, QDUOJ, Luogu, UOJ, DOMjudge, and DMOJ.
- **Publish**: publish problems to your own Hydro, HOJ, SyncOJ, DOMjudge, QDUOJ, or UOJ. On all of them except SyncOJ, you can also compare and update published problems and create contests.
- **Run contests**: pick problems by difficulty and topic, generate the contest PDF, sample archives, and Lemon data, create the contest on Hydro, HOJ, DOMjudge, QDUOJ, or UOJ, and analyze one or more contests to build the next one around weak topics.
- **Manage**: create, filter, and batch-process problems in the panel, send instructions to the agent you are using, keep your problem-setting habits in template presets, and save versions of each problem with git.

It works with DeepSeek Harness, Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, and OpenCode.
You can also use the management panel or the command-line scripts without an agent.

> The panel, the command output, and the agent's instructions are in Chinese. These pages give the Chinese label of each
> button or tab in parentheses. The statement checks and the built-in templates are also designed for Chinese statements.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/verify-counterexample-dark.png">
  <img src="../images/verify-counterexample-light.png" alt="Verification results: a wrong solution got full marks, with the counterexample that was found">
</picture>

Verifying all solutions of a problem: the panel warns when a wrong solution scores too high and searches for a counterexample. Version 0.7.0 with an example problem.

## Quick start

**1. Install** it in the environment you use:

| Environment | How to install |
|---|---|
| DeepSeek Harness | `dsh plugin --profile web add @muyangplus/algohone`, then restart |
| Claude Code | `/plugin marketplace add muyangplus/algohone`, then `/plugin install algohone@algohone` |
| Gemini CLI | `gemini extensions install https://github.com/muyangplus/algohone` |
| Codex, Cursor, GitHub Copilot, OpenCode | `npx @muyangplus/algohone install --agent codex`, replacing `codex` with `cursor`, `copilot`, or `opencode` as needed |

**2. Set a problem.** Open an agent session in the directory where you keep your problems, and describe what you want:

> Use the algohone skill to set two entry-level problems: one on greedy with a heap, and one on simple DP.
> Give each 25 tests and 2 special-property groups, include large samples, and build Hydro packages.

**3. Open the management panel** to follow progress, judge, package, and publish. In DeepSeek Harness, click "算砚" in the sidebar. Everywhere else, run:

```bash
npx @muyangplus/algohone panel
```

To learn the workflow first, follow the [tutorial](getting-started.md) with the example problem.

## Requirements

| Dependency | When you need it |
|---|---|
| Python >= 3.10 | Always. All scripts use only the standard library |
| g++ with C++14 support | To judge locally and verify data |
| gcc, JDK, PyPy, Kotlin compiler | Only if you write solutions in that language, see [Solution languages](checking.md#solution-languages) |
| Node.js >= 20 | For the `algohone` command, the MCP server, and the standalone panel. DeepSeek Harness itself may require a newer version |
| DeepSeek Harness >= 0.1.5-rc.3. The versions actually tested are in the [version records](../../version-records/VERSION.md#deepseek-harness-兼容范围) (Chinese) | Only when used in DeepSeek Harness |
| git >= 2.26 | Only to save problem versions in the panel |
| XeLaTeX and the Fandol fonts | Only to generate the contest PDF, which is skipped if they are missing |

## Documentation

| Document | Contents |
|---|---|
| [Tutorial](getting-started.md) | Check, verify, package, and rehearse publishing with the example problem |
| [Installation and updates](installation.md) | Installing, updating, migrating, and uninstalling in each environment, and where files are written |
| [Authoring guide](authoring.md) | Asking an agent to set problems, the problem directory, importing problems, and a custom knowledge base |
| [Checking and judging](checking.md) | Checks, judging, validation, stress testing, verification, problem review, and duplicate search |
| [Template presets and topics](presets.md) | Scoring, code and statement templates, authoring requirements, topics, and difficulty |
| [Contests](contests.md) | Picking problems, the contest PDF and packages, creating a contest, analyzing results, and comparing several contests |
| [Packaging and publishing](publishing.md) | What is supported on nine judges, and how to publish, compare, and update problems |
| [Management panel](panel.md) | The nine tabs, the compact panels inside agents, and security limits |
| [Command and tool reference](reference.md) | The `algohone` command, MCP tools, environment variables, data locations, and scripts |
| [`spec.json` fields](spec.md) | All common fields of the problem configuration file |
| [Glossary](glossary.md) | Names used throughout the documentation and the panel |
| [FAQ](faq.md) | Common errors in installation, judging, packaging, and publishing |
| [Feedback and contributing](contributing.md) | Reporting bugs, suggesting features, and contributing changes |

The Chinese documentation is the primary version. If the two differ, follow the Chinese one.
The following are available only in Chinese:

| Location | Contents |
|---|---|
| [SKILL.md](../../skills/algohone/SKILL.md) | The full workflow and hard requirements that the agent follows |
| [specs/](../../skills/algohone/specs/) | Standards for topics, statements, score tables, data, checkers, editorials, and reviews |
| [templates/](../../skills/algohone/templates/) | Templates for statements, editorials, score tables, and more |
| [knowledge-base/](../../skills/algohone/knowledge-base/) | Topic cards for the entry, intermediate, and expert levels |
| [generator/](../../skills/algohone/generator/README.md) | Detailed options of the packaging, judging, and contest scripts |
| [reference/](../../skills/algohone/reference/README.md) | Eight original reference problems |
| [version-records/](../../version-records/README.md) | Current version, changelogs, and roadmap |

## Known limitations

- Publishing, comparing, updating, and creating contests on Hydro and HOJ have been verified only on locally hosted instances, not on production sites.
- Publishing to SyncOJ from the panel uses an access token and requires SyncOJ 0.7.0 or later. With earlier versions, import the package in its admin site.
- On DOMjudge, QDUOJ, and UOJ Community Edition, the panel can publish, compare, and update problems and create contests, but cannot read results. This too was verified only on locally hosted instances.
- For HUSTOJ, Luogu, and DMOJ, only packages are generated and you import them yourself. HUSTOJ and Luogu packages have not been tested on a real instance.
- Cursor, Windows, and macOS have not been tested.

The versions verified for each judge are listed in [What has been verified](publishing.md#what-has-been-verified).
Before publishing to a production site for the first time, try it with a problem hidden from contestants and check the result on the website.

## Feedback and contributing

To report a problem or suggest a feature, [open an issue](https://github.com/muyangplus/algohone/issues/new/choose).
For what to include and how to contribute changes, see [Feedback and contributing](contributing.md).

If AlgoHone saves you time, a star is welcome.

## License

This project is licensed under the [Apache License 2.0](../../LICENSE). For third-party components, see [NOTICE.md](../../NOTICE.md).
