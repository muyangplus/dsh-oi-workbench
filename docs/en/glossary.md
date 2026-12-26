# Glossary

This page explains names used throughout the documentation and the panel. The Chinese term shown in the panel is in parentheses.

## Problems

| Name | Meaning |
|---|---|
| Workbench root (工作台根目录) | The directory that holds all your problems. The panel and commands only handle problems inside it |
| Problem directory (题目目录) | A directory with a `spec.json`, one per problem, see [Problem directory](authoring.md#problem-directory) |
| Package (题目包) | A zip built for a particular judge, see [Packaging](publishing.md#packaging) |
| Blind review (盲审) | A reviewer who has never seen the problem gets only the statement, solves and evaluates it independently, and the result is compared afterwards, see [Checking and judging](checking.md#blind-review) |
| Attachment (附件) | A file for contestants to download, stored in `additional_file/` |
| Large sample (大样例) | A larger sample that is not shown in the statement but provided as an attachment |
| Reference problem (参考题) | A complete problem that the agent consults as a model. Eight are built in, and you can [add your own](authoring.md#custom-knowledge-base-and-reference-problems) |
| Knowledge base (知识库) | Topic cards organized by level, used to decide what a problem covers and whether it goes beyond the level |

## Code and data

| Name | Meaning |
|---|---|
| Model solution (标程) | A correct solution within the time limit, stored in `std/`. The answers are generated with it |
| Brute-force solution (暴力解法) | A solution that is certainly correct but slow. Its file name starts with `brute`, and it is used for stress testing |
| Wrong solution (错误解法, 错解) | A solution that is deliberately wrong or slow. Its file name starts with `wrong`, and it is used to measure how strong the data is |
| Generator (生成器) | A program that generates test inputs, see [Regenerate data](checking.md#regenerate-data) |
| Validator (校验程序) | A program that checks whether inputs follow the format and ranges, namely `validator.cpp` |
| checker | A program that decides whether an output is correct, for problems with more than one valid answer |
| interactor | A program that talks to the contestant's program, for interactive problems |
| Stress testing (对拍) | Comparing the output of two solutions on many small random inputs to find a counterexample |
| Kill matrix (击杀矩阵) | Which tests each wrong solution fails on. A wrong solution that does not get full marks is said to be caught or killed |
| Verification (验题) | Running all solutions and comparing them with the expected results, see [Verify solutions](checking.md#verify-solutions) |
| Batch checking (批量检查) | Validating, verifying, stress testing, and checking a whole problem set in turn, see [Batch checking](checking.md#batch-checking) |
| To be retested (待复测) | A result that could not be decided while the computer was busy and needs another run when it is idle, see [When the computer is busy](checking.md#when-the-computer-is-busy) |
| Standard environment (标准环境) | The official judge machine you set. Once set, timeouts are decided by converted times, see [How timeouts are decided](checking.md#how-timeouts-are-decided) |
| Reference machine (参考环境) | A machine used only to compare the speed of your computer. It does not decide timeouts, see [Reference machine](checking.md#reference-machine) |

## Scoring

| Name | Meaning |
|---|---|
| Per-test scoring (逐点计分) | Each test is scored separately |
| Subtask scoring (捆绑计分) | Tests are divided into subtasks, and by default a subtask scores only if all its tests pass |
| Subtask (子任务) | A group of tests in subtask scoring, written as `subtasks` in `spec.json` |
| Special property (特殊性质) | An extra condition that holds only for some tests, so that contestants can earn partial scores |

## Publishing and contests

| Name | Meaning |
|---|---|
| Connection (连接) | The address and account of a judge, managed in the OJ tab of the panel. It contains no password |
| Credential name (凭据名) | The name of the environment variable that holds a password, cookie, or token, for example `HYDRO_PASSWORD` |
| Dry run (预演) | Lists the planned operations without changing problems or contests on the judge. In scripts it is `--dry-run` |
| Compare (核对) | Fetch the online problem and compare it with the local one, see [Check after publishing](publishing.md#check-after-publishing) |
| Contest plan (比赛计划) | A contest saved in the panel, with the order of problems and the text on the paper, see [Contests](contests.md) |
| Team (团队) | A group of HOJ users that can have problems and contests open only to its members, see [Publish to a team](publishing.md#publish-to-a-team) |
| Session (场次) | What SyncOJ calls a contest |
| Template preset (模板预设) | A set of defaults for new problems and contests, see [Template presets](presets.md) |
| Contest series (赛事系列) | NOI series, ICPC / CCPC, IOI, or custom. It decides the defaults of the template presets, see [Contest series](presets.md#contest-series) |
