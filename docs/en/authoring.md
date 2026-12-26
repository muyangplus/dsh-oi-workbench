# Authoring guide

This guide explains how to ask an agent to set a problem, which files make up a problem directory, how to import existing problems, and how to use your own knowledge base.
If you are new here, follow the [tutorial](getting-started.md) first.

## Ask an agent to set a problem

Open a session in the directory where you keep your problems and describe what you want. The result will be closer to what you expect if you state:

- the level and topic, for example entry level, greedy with a heap;
- the number of tests and special properties, for example 25 tests and 2 special-property groups;
- whether you want a story and a large-sample attachment;
- the target judge.

For example:

> Use the algohone skill to set an entry-level problem on greedy with a heap, with 25 tests, 2 special-property groups, and large samples. Build a Hydro package.

Requirements that never change, such as the number of tests or your code style, can go into a [template preset](presets.md) so that you do not have to repeat them.

The agent follows the workflow in [SKILL.md](../../skills/algohone/SKILL.md) (Chinese):

1. **Fix the topic**: decide whether the idea is worth pursuing, then choose the level, one main topic, and up to three supporting topics, and check that nothing is beyond the level.
2. **Design the tests and score table**: divide the data ranges and special properties.
3. **Write the code**: a model solution, a brute-force solution, and several typical wrong solutions.
4. **Build the data**: stress test against the brute-force solution, and confirm that every wrong solution fails on some tests. This mapping is called the kill matrix.
5. **Write the statement, samples, and editorial**: the statement does not reveal the approach, and large samples go into attachments. The editorial follows the [writing standard](../../skills/algohone/specs/solution-style.md) (Chinese).
6. **Review the wording**: find phrases in the statement that readers cannot understand without extra context.
7. **Package and publish**: build a package for the target judge. Publishing happens only when you ask for it, see [Packaging and publishing](publishing.md).

After each stage, the session shows the progress once, for example `apple  ■■■■□□ 4/6  待完成：题解、打包`.
Progress only means that the files exist. It does not mean that judging and data checks have passed, so also [check and judge](checking.md) the problem.

You can also [create a problem](panel.md#create-a-problem) in the panel. It generates the configuration, templates, and a skeleton of the model solution, which you then complete yourself or [send to an agent](panel.md#send-instructions-to-an-agent).

## Problem directory

Each problem is a directory that contains a `spec.json`:

```text
apple/
├── spec.json            # problem configuration, required
├── problem.md           # statement, required
├── std/std.cpp          # model solution, required, other languages allowed
├── data/                # tests 1.in, 1.out, ..., required
├── checker/             # checker and interactor sources, may also be in data/
├── sample/              # samples shown in the statement: 1.in, 1.out, ...
├── solution/solution.md # editorial
├── brute.cpp            # brute-force solution, used for stress testing
├── wrong_*.cpp          # typical wrong solutions
├── validator.cpp        # validator, checks input format and ranges
├── generator/           # gen.py makes the data, gen_small.py is for stress testing, manual/ holds handwritten inputs
├── similar.txt          # abstract description used for duplicate search
├── stress/              # counterexamples found by stress testing, generated
├── .aho/               # latest check results and publishing records, generated
├── data-backup/         # old files replaced when regenerating data, generated
├── additional_file/     # attachments, such as a large-sample archive
└── VERIFICATION.md      # verification notes
```

The model solution, brute-force solutions, and wrong solutions can be written in C++, C, Java, Python, or Kotlin, see [Solution languages](checking.md#solution-languages).

For complete examples, see the example problem [examples/demo](../../skills/algohone/examples/demo/)
and the eight [original reference problems](../../skills/algohone/reference/README.md).

### The `spec.json` file

```json
{
  "title": "Merging Fruit",
  "pid": "P1001",
  "tags": ["greedy", "heap"],
  "time": "1000ms",
  "memory": "256m",
  "cases": [
    { "input": "1.in", "output": "1.out", "score": 50 },
    { "input": "2.in", "output": "2.out", "score": 50 }
  ]
}
```

If scores are omitted, 100 points are divided evenly. For difficulty, file I/O, scoring, checkers, and interactive problems, see [`spec.json` fields](spec.md).

## Choose what a statement contains

The description, input format, output format, samples, and data ranges are always kept. You can choose the rest: background, sample explanations, large samples, the test table,
time and memory limits, notes and hints, and any sections you added.

- **Existing problems**: open the problem in the panel and tick the parts to include above the statement preview. The preview changes accordingly. Parts you clear are left out of the contest PDF and packages, but `problem.md` keeps the original text, so you can restore them at any time.
- **New problems**: choose under Parts of the statement (题面包含的部分) in a [template preset](presets.md). The choice changes when you switch presets.

The setting is saved in [`statement` in `spec.json`](spec.md#statement). If you change it for a published problem, you are reminded to update the judge.

### Misleading sample explanations

A sample explanation can follow a natural but wrong approach. For example, if a sample happens to fit some greedy strategy, it can be explained by the steps of that strategy. This is off by default, and you can turn it on in a preset or above the statement preview.
The switch does not rewrite an existing explanation. Give the agent the prompt shown in the panel. How the explanation is written is decided by the misleading prompt (误导向提示词) in the preset, which you can edit.

- Only the approach is misleading: every sentence is true, and the meaning of the problem stays unambiguous. If there is no natural wrong solution, the agent says that this does not apply.
- The wrong solution it leads to must be listed in `solutions` and entered in `statement.trap`. When you [check the problem](checking.md), the latest verification is used to see whether the data catches it. If it is not caught or has not been verified, you get a reminder.
- The editorial must point out this trap, or checking the editorial fails.
- Problem review and blind review do not report a misleading approach as an issue, but still check that the content is true. Scripts cannot tell whether sentences are true or ambiguous, so read the explanation yourself before publishing.

## Import existing problems

Hydro, HOJ, and Polygon packages (zip) can be turned into problem directories that you can edit, judge, and package again. The following give the same result:

- click Import package (导入题目包) in the Problems (题目) tab of the panel;
- run `algohone import <package>` in the workbench root;
- ask for it in an agent session.

The format is detected automatically. A package may contain several problems, and each gets a new directory named after its problem ID.
An existing directory with the same name is never overwritten, and that problem is reported as failed. Importing does not run any program in the package.

| Source | How to get the package | Notes |
|---|---|---|
| Hydro | Select problems in the problem set and export | Usually has no model solution, so you need to add one |
| HOJ | Export from problem management in the admin site | Same as above |
| Polygon | Build and download the full package on the Packages page | A standard package lacks the generated data and cannot be imported. TeX statements are converted to Markdown, so preview them |

After importing, read the notes first and then [check the problem](checking.md). The notes are also saved in `import/report.txt`, and files with no matching place are kept in `import/files/`.
You can delete the whole `import/` directory once you have gone through them. Common adjustments:

- if the total is not 100 points, scores are scaled to integers that add up to 100;
- if tests have different time or memory limits, the maximum is used;
- per-language time limits of Hydro problems are written to `timeFactors`, and a newer C++ standard used by a Polygon model solution is written to `compile.cpp`;
- a checker or interactor not written with testlib must be rewritten and then entered in `spec.json`;
- function-interaction problems must be configured manually.

Problems that the workbench cannot judge, such as remote-judge and multiple-choice problems, are not imported, and the reason is given.

## Custom knowledge base and reference problems

You can add your own topic cards and reference problems, and the agent will consult them too. They live in your home directory and are not affected by updates:

```text
~/.algohone/
├── kb/<level>/<topic>.md         # topic cards
└── reference/<level>/<problem>/  # reference problems, same layout as a problem directory
```

The built-in level directories are `level-1-basic`, `level-2-intermediate`, and `level-3-expert`. You can also create your own.
If a topic has the same name as a built-in one, your card is used. For the card format, see the [template](../../skills/algohone/templates/kb-card.md);
for the full rules, see the [user content specification](../../skills/algohone/specs/user-content.md) (both in Chinese).
