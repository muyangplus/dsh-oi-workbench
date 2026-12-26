# Template presets and topics

This page explains how template presets set the defaults for new problems and contests, and how to manage topics and difficulty.

## Template presets

A preset contains the scoring method, templates, and authoring requirements. It only affects new problems and contests. Switching or editing a preset never changes existing problems.

Three presets are built in, one for each contest series. They are read-only, so copy one to change it:

| | NOI | XCPC | IOI |
|---|---|---|---|
| Scoring | Per test, with partial scores | Only if all tests pass | Per subtask |
| Contest rule | `oi` | `acm` | `ioi` |
| I/O | Files | Standard input and output | Standard input and output |
| Languages | C++ | C++, C, Java, Kotlin, Python | C++ |
| C++ options | C++14, `-O2` | C++20, `-O2` | C++20, `-O2` |
| Time limit of other languages | Java, Kotlin, and Python get 2 times the C++ limit | Same as C++ | Same as C++ |
| Default limits | 1 second, 512 MB | 1 second, 512 MB | 1 second, 512 MB |
| Contest length | 4 hours | 5 hours | 5 hours |
| Statement | Test table, special properties, and large samples | Overall data ranges only, no large samples | Subtask table, no large samples |
| Editorial | Seven sections | No partial-score section | Partial scores by subtask |
| Topics | All | Without file I/O | Without what the official syllabus excludes or puts outside its focus |
| Cover | File names, limits, and tests | Problem number, title, and limits | Problem number, title, and limits |

At the real IOI, contestants implement functions. Most judges do not support such problems, so the IOI preset uses standard input and output. Tell the agent if you need function-style problems.

There is also "My preset" (我的预设), which is based on NOI and is used by default. In the Templates (模板) tab of the panel you can switch, copy, rename, and delete presets, and edit the items below.
Items you have not changed follow the built-in preset that the copy came from:

| Item | Purpose |
|---|---|
| Rules and judging (赛制与评测) | Scoring, I/O, C++ standard, optimization level, time factors, and default limits for new problems, the languages contestants may use, and the contest rule and length selected by default when publishing a contest |
| Parts of the statement (题面包含的部分) | Whether new problems have a background, sample explanations, large samples, the test table, time and memory limits, and notes and hints, and whether sample explanations are [misleading](authoring.md#misleading-sample-explanations) |
| Code template (代码模板) | The skeleton for new C++ code written by the agent: model, brute-force, and wrong solutions, and code in editorials. Your headers, macros, and habits are kept |
| Editorial template (题解模板) | Sections, order, and fixed text of editorials. The notes in `{{ }}` are replaced with content |
| Statement template (题面模板) | Fixed text and extra sections of statements. The description (题目描述), input format (输入格式), output format (输出格式), and data ranges (数据范围) cannot be removed |
| Authoring requirements (出题要求) | Requirements that the agent must read first and that take priority over the built-in standards, such as the number of tests, how you group them, and the default time limit |
| Misleading prompt (误导向提示词) | How the agent writes sample explanations when misleading ones are turned on |
| Cover and notices (封面与注意事项) | Subtitle, level, and notices on the first page of the contest PDF |
| Contest description (比赛说明) | The description used when creating a contest on a judge. You can use `{{比赛名称}}` (contest name), `{{开始时间}}` (start time), and others |
| Topics and difficulty (知识点与难度) | See the [next section](#topics-and-difficulty) |

Markdown templates such as the editorial and statement open in Preview (预览). Switch to Source (原文) to edit, or to Two columns (两栏) to see the result while you type.
The preview includes unsaved changes and shades the fill-in notes in `{{ }}`. The code template has no preview; its editor shows syntax colors directly.

The languages are printed on the cover and told to the agent. They do not change which languages the judge accepts.

### Contest series

The contest series sets the defaults of everything above. Choose it in the [guide](panel.md#guide) of the panel, or with a command:

```bash
algohone series                  # view, * marks the one in use
algohone series xcpc --dry-run   # only list the defaults that would change
algohone series xcpc             # use the ICPC / CCPC defaults
```

- You can choose `noi`, `xcpc`, `ioi`, or `custom`. With `custom` the defaults stay as they are, and you change them one by one.
- Only the parts of the preset in use that you have not changed follow the series. If a built-in preset is in use, the matching one takes its place.
- Existing problems do not change. The cover, description, and default rule of contest plans without their own preset change with the series.
- It also decides the default [reference machine](checking.md#reference-machine) for measuring speed.

### Single contests and commands

A contest can use a different preset, chosen in its contest plan. This only affects its cover, description, default rule, and new problems set for it.
If the selected problems have partial scores but the preset scores only when all tests pass, the panel reminds you and does not change the problems.

On the command line, `algohone template` edits the preset in use:

```bash
algohone preset                               # list all presets, * marks the one in use
algohone preset copy xcpc campus              # copy a preset
algohone preset use campus                    # switch
algohone template code my-template.cpp        # set the code template
algohone template requirements my-rules.md    # set the authoring requirements
algohone template code none                   # restore the default
```

- The C++ standard can be 14, 17, 20, 23, or 26, and the optimization level can be `-O0` to `-O3`. If your g++ does not support the chosen standard, you are told after saving.
  They are written to the [`spec.json`](spec.md#compiler-options) of new problems and can be changed for each problem.
- When you save a code template, it is compiled with the preset's C++ standard. It is saved even if compilation fails, and the errors are shown.
- Validators, checkers, interactors, and data generators do not use the code template.
- If the code template conflicts with the problem, the agent changes only the conflicting part. For example, if the template has `#define int long long`, a wrong solution meant to show overflow leaves that line out.
- Presets do not affect the correctness checks for data, answers, and model solutions, or the dry run and confirmation before publishing.

## Topics and difficulty

Open Topics and difficulty (知识点与难度) of a preset in the Templates (模板) tab to add, rename, merge, or disable topics, give them aliases, move them between groups, and adjust their difficulty.

The list shows 20 topics per page, or 50 or 100 if you choose so:

- The search box takes a name, an alias, a group, or a difficulty level. The field beside it limits the list to topics available for new problems (新题可用), disabled ones (已停用), or your own (自己添加的).
- Click difficulty levels and groups to filter. The number after each is how many topics meet the other conditions. Click Difficulty (难度) or Problems (题数) in the table header to sort.
- Groups are on the left of the list by default, one at a time. Move groups to the top (大类放到上方) turns them into tags, so that you can choose several. The choice is kept for the next visit.
- Ticked topics stay ticked while you turn pages or filter, and can be enabled, disabled, or merged together.
- Manage groups (管理大类) and Adjust levels (调整等级) open their settings. The levels of built-in presets cannot be changed.

Tags that problems use but the list does not have are shown at the top. You can let an agent judge all of them; its suggestions are written only after you [confirm](panel.md#confirm-suggestions-from-an-agent) them. You can also click Settle (处理) and choose what to do. The tags of each problem before and after are shown before you confirm:

- Merge into a topic (并入已有知识点): the tag becomes an alias of the topic, and the problems use the name of the topic.
- Add as a new topic (添加为新知识点): enter a name, a group, and a difficulty. If the name differs from the tag, the tag becomes an alias.
- Change only the problems (只改题目): replace the tag with one or more topics from the list, or remove it. The list stays the same.

Rules for changes:

- Names, aliases, and groups are shared by all presets. After a rename or merge, the old name becomes an alias, so picking problems by either name works.
- Difficulty, whether a topic can be used for new problems, and the names and ranges of difficulty levels are separate for each preset.
- When you rename or merge a topic, the problems that use it are listed, and the ones you tick have their tags changed too. If a published problem's tags change, you are reminded to update the judge.
- The group of a topic decides the color of its tag in the problem list. You can add, rename, recolor, and delete groups, and choose the group of a topic when you edit it.
- Deleting a group keeps its topics. They return to the group they had before you moved them, or go to Other (其他) if that group is deleted too.
- Restore defaults (恢复默认) deletes the groups you added and restores the names, colors, and topics of the built-in ones. Topics you added are kept.
- A disabled topic cannot be used for new problems. Tags of existing problems stay the same, and you can still pick problems by it.
- The difficulty of a problem is always the number from 1 to 10 in `spec.json`, and adjusting a topic's difficulty does not change it. A level is only a name for a range of numbers, so picking problems uses the new range as soon as you change it.
