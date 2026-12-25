# Tutorial

This tutorial walks through the full workflow with the built-in example problem: check your environment, view progress, verify, package, and rehearse publishing.
It takes about ten minutes and does not change anything on any judge. If you have not installed AlgoHone yet, see [Installation and updates](installation.md).

`algohone` is this project's command. If it is not installed globally, use `npx @muyangplus/algohone` instead.

## 1. Check your environment

```bash
algohone doctor
```

This actually runs Python, g++, and a static build once, and suggests a fix for anything that does not work. XeLaTeX is only used for the contest PDF, so you can continue without it.

## 2. Prepare a problem

Create a directory for your problems. This is the **workbench root**, and you run all later commands from it. Copy the example problem into it:

```bash
mkdir my-problems && cd my-problems
cp -r <skill-dir>/examples/demo demo
```

`<skill-dir>` is where `skills/algohone` is on your computer, see [Where the skill directory is](installation.md#where-the-skill-directory-is).

To set a new problem right away, open an agent session in this directory and describe the level, topic, and number of tests. See the [authoring guide](authoring.md#ask-an-agent-to-set-a-problem) for how to phrase it.
You can also [create a problem](panel.md#create-a-problem) in the panel without AI.

## 3. View progress

```bash
algohone status
```

```text
demo  ■■■■□□ 4/6  待完成：题解、打包
```

The six stages are statement, model solution, data, samples, editorial, and packaging. The output above says that the editorial (题解) and packaging (打包) are still to do (待完成).
Progress only means that the files exist. Later checks decide whether they are correct.

## 4. Check and verify

First check that all files are present, and that the statement, configuration, and data agree:

```bash
algohone check demo
```

The example problem has no editorial, so you will see one reminder that `solution/solution.md` is missing. Reminders do not affect the following steps.

Then run all solutions to confirm that the model solution gets full marks and the wrong solutions do not:

```bash
python <skill-dir>/generator/verify_solutions.py demo
```

If the last line is `[result] 4 份解法全部符合预期` (all 4 solutions behave as expected), verification passed. See [Checking and judging](checking.md) for what each check means.

## 5. Package

```bash
algohone build demo
```

`demo.zip` (Hydro) and `demo-hoj.zip` (HOJ) appear in the current directory. For other judges, use `--target`, for example `--target luogu`.
See [Supported judges](publishing.md#supported-judges).

## 6. Use the panel

You can do all of the steps above with buttons in the management panel:

```bash
algohone panel
```

The first time you open the panel in a directory without problems, it shows the [guide](panel.md#guide). Here you already have `demo`, so the Overview (总览) tab only mentions it once.

Open the Problems (题目) tab and select `demo`. "Next step" (下一步) tells you what to do next. In DeepSeek Harness, click "算砚" in the sidebar.

## 7. Rehearse publishing

If you have your own Hydro or HOJ, add a connection in the OJ tab, then open Publish (发布) for the problem and click Dry run (预演).
A dry run only lists the planned operations. Nothing is published until you confirm.
The first time, choose to hide the problem from contestants, and check it on the website after publishing.

## What to do next

| What you want to do | Document |
|---|---|
| Set your own problem | [Authoring guide](authoring.md) |
| Choose the scoring, code template, and authoring requirements | [Template presets and topics](presets.md) |
| Organize a contest | [Contests](contests.md) |
| Publish to a judge | [Packaging and publishing](publishing.md) |
| Fix an error | [FAQ](faq.md) |
