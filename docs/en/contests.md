# Contests

This page explains how to organize a contest: pick problems, build the deliverables, create the contest on a judge, and analyze the results.
For `<skill-dir>`, see [Where the skill directory is](installation.md#where-the-skill-directory-is).

Each contest corresponds to a **contest plan** in the panel. It records the order of problems, the text on the paper, and the [template preset](presets.md) used.
In the Contests (比赛) tab you can tick problems by hand or pick them by criteria, or you can tell the agent what you need.

## Pick problems by criteria

When creating or editing a contest, fill in one or more groups under Pick by criteria (按条件选题), each with a number of problems, a difficulty range, and topics. Click Pick (选题) to choose at random.
If you do not like the result, click the button for another batch (换一批), or remove some problems and tick others by hand. Then save.

- Difficulty and topics come from `difficulty` and `tags` in `spec.json`. You can also choose a difficulty level, and topics can be aliases, see [Topics and difficulty](presets.md#topics-and-difficulty).
- If a group lists several topics, matching one of them is enough.
- Only problems with a statement, model solution, and data are picked. A problem is never picked twice for the same contest.
- By default, problems in other contest plans are not picked. Tick Allow problems used in other contests (允许选其他比赛用过的题) to include them, though unused problems still come first.
- If there are not enough problems, you see how many are missing and why, for example because they have no difficulty or have been used.

Whether a problem has been used depends only on the contest plans saved in the panel and is judged by the path of the problem directory, so a moved or renamed problem counts as unused. For problems used elsewhere, you can add a plan for that contest.

On the command line:

```bash
algohone pick 1:2-3 2:4-6:greedy,heap 1:7-              # pick 1, 2, and 1 problems in order
algohone pick 4:-5 --repeat --save "Spring Training"    # allow used problems, save when there are enough
```

A criterion is written as `<count>:<difficulty>:<topics>`, and the last two parts are optional. Difficulty can be `3`, `2-5`, `4-` (4 or higher), or `-5` (5 or lower),
or the name of a difficulty level, for example `2:提高级`. Topics must be written as they appear in your tags or topic list, where the built-in names are Chinese.

## Build the contest

Save the contest plan in the Contests (比赛) tab and click build, or run the script directly:

```bash
python <skill-dir>/generator/build_contest.py --contest mock \
    --problems apple tree --out dist
```

The output includes archives of the full samples, the contest PDF, the merged editorials, Lemon judging data, and Hydro and HOJ packages for each problem. The panel puts them in `dist/<contest-id>/`.

- To build packages for other judges, add `--also`, for example `--also luogu uoj`.
- Without XeLaTeX, the contest PDF is skipped and you are told so.
- Set the subtitle, level, and exam time on the paper in the contest plan, or with `--subtitle`, `--level`, and `--time` in the script.
- Notices and the cover style come from the [template preset](presets.md#template-presets), which you select with `--preset` in the script.
- If the statement has no sample 3, `data/6` is used as a large sample and a reference to it is added to the statement. An existing sample 3 is kept as it is.

## Export merged editorials

Select a contest in the Contests (比赛) tab and click Export editorials (导出题解), or ask the agent to do it. The `solution/solution.md` files are merged in contest order
into `dist/<contest-id>/`:

- `<contest>-题解.md`, with local images copied to `<contest>-题解图片/` next to it;
- `<contest>-题解.pdf`, which needs XeLaTeX. Without it, only the Markdown file is generated.

Each problem becomes a chapter. Any sections are allowed, and headings are lowered to fit. A problem without an editorial keeps a chapter that says it is missing, and these problems are listed after exporting.
Nothing is exported if no problem has an editorial. If only editorials changed, you can export them without building the whole contest again.

For continuous stories, story statements, and building a contest from a description file, see the [generator notes](../../skills/algohone/generator/README.md) (Chinese).

## Create the contest

When you create a contest in the Contests (比赛) tab, problems not yet published from here are listed. After a dry run, you can publish them all at once, hidden from contestants.
If one fails, publishing stops there. Those already published are not affected, and after fixing the issue you click again to publish only the rest.

Once the problems are published, create the contest on the same page or run a script. Hydro and HOJ each have a script with the same name and options:

```bash
# Do a dry run first, then remove --dry-run
python <skill-dir>/hydro-bridge/publish_contest.py \
    --base https://hydro.example.com --user <account> \
    --title "Mock Contest" --start 2026-03-01T08:30 --duration 3.5 --rule oi \
    --pids T1 T2 T3 --dry-run
```

- If any problem cannot be found on the judge, the contest is not created.
- Rule: Hydro supports `oi`, `ioi`, `acm`, and others. HOJ supports `oi` and `acm`. In the panel, the rule of the contest's [template preset](presets.md#template-presets) is selected by default.
- Description: the panel fills in the preset's contest description (比赛说明), and the dry run shows the full text. In the script, use `--content`.
- Start time: Hydro uses the time zone set in the account, and HOJ uses the time zone of the computer running the script.
- A new HOJ contest is hidden from contestants, and you make it visible in the admin site after checking it. A new Hydro contest appears in the contest list.
- HOJ makes problems added to a contest visible only in contests, so problems that were public can no longer be opened from the problem set. To make them public after the contest, change them in the admin site.
- If adding problems fails halfway, the contest already created stays on the judge and the error message contains its ID. Add the missing problems on the website instead of retrying.

For DOMjudge, QDUOJ, and UOJ, the panel only publishes problems, and contests must be created in the judge's admin site.
SyncOJ calls a contest a session (场次). Create it in its admin site first, and then [publish the problems to it](publishing.md#publish-to-syncoj).
For adding contestants, managing teams, and more options, see [Manage contests and teams](publishing.md#manage-contests-and-teams).

## Post-contest analysis

After a contest, select its plan in the Contests (比赛) tab, choose where the results come from under Post-contest analysis (赛后分析), and click Start analysis (开始分析).
The result shows the mean, median, standard deviation, score distribution, and discrimination of each problem, and points out problems, tests, and subtasks that were too hard, too easy, or did not separate contestants.

| Judge | Read directly | Import a score sheet |
|---|---|---|
| Hydro | Score per problem and result per test | CSV exported from the scoreboard, score per problem only |
| HOJ | Score per problem and result per test, if test results are public for the problem | xlsx exported from the contest ranking, score per problem only |
| DOMjudge, QDUOJ, UOJ | Not supported | A sheet with one contestant per row and one score column per problem |
| SyncOJ | Not supported, access tokens cannot read results | CSV exported from the results (成绩) page, score per problem only |
| Others | Not supported | CSV or xlsx in the format below |

To read results directly, the credential needs permission to view results and all submissions. Reading has been tested only with mock services, not on a real Hydro or HOJ.

Format of the score sheet:

- The first row has the column names, followed by one contestant per row and one score column per problem. Leave a cell empty if nothing was submitted, do not write 0.
- The number of problem columns must match the contest plan. Columns are matched by name if they equal the problem ID or directory name, otherwise by contest order.
- For results per test, add a column for each test named `<problem-column>#<number>`, for example `T1#1`, with `1` for passed and `0` for failed.
- Save old `.xls` files as `.xlsx`. ACM rankings have no scores and cannot be analyzed.

On the command line:

```bash
# Fetch results from the judge; for HOJ use the script with the same name in hoj-bridge
python <skill-dir>/hydro-bridge/fetch_results.py --base https://hydro.example.com --user <account> \
    --contest <contest-url-or-id> --out results.json

# Analyze fetched results or a score sheet
python <skill-dir>/generator/analyze_contest.py results.json --problems apple pear plum
```

- Discrimination is the correlation between the score on this problem and the total score on the others. The closer to 1, the better the problem separates contestants of different strength.
- Contestants who submitted nothing are not counted. With fewer than 10 participants, only statistics are given, without judging difficulty.
- Neither the fetched `results.json` nor the results saved by the panel contain contestants' names or accounts.
