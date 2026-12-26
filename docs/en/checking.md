# Checking and judging

This page explains how to check a problem: compare files and configuration, generate and validate data, stress test, verify solutions, and optionally review the problem and search for duplicates.

There are three ways with the same result: ask in an agent session, click a button in the Problems (题目) tab of the [panel](panel.md), or run the commands below.
In the commands, `apple` is a problem directory. For `<skill-dir>`, see [Where the skill directory is](installation.md#where-the-skill-directory-is).

## Available checks

| Check | Question it answers | When to run it |
|---|---|---|
| [Check a problem](#check-a-problem) | Are all files present, and do the statement, configuration, and data agree? | Any time |
| [Local judging](#local-judging) | How many points does a given program get? | After writing the model solution |
| [Validate data](#validate-data) | Do the inputs follow the format and ranges in the statement? | After generating data |
| [Stress testing](#stress-testing) | Is the model solution correct on small random inputs? | After writing the model and brute-force solutions |
| [Verify solutions](#verify-solutions) | Does the model solution get full marks, and are the wrong solutions caught? | After the data is complete, before publishing |
| [Batch checking](#batch-checking) | Which problems in the whole library still have issues? | With many problems, or after updating the tool |
| [Check the editorial](#check-the-editorial) | Do the structure and reference code of the editorial meet the standard? | After writing the editorial |
| [Problem review](#problem-review) | How could the statement, difficulty, and wrong solutions be improved? | Optional |
| [Duplicate search](#duplicate-search) | Are there similar public problems? | Optional, before publishing |

## Check a problem

```bash
python <skill-dir>/tools/check_problem.py apple
python <skill-dir>/generator/check_statement_style.py apple    # writing rules for statements
python <skill-dir>/generator/blind_review.py --problem apple   # phrases that lack context
```

Besides checking that all files are present, `check_problem.py` compares the statement, `spec.json`, and `data/`:

| What is compared | If it does not match |
|---|---|
| Tests in the configuration exist in `data/`, every input has an answer, and subtask dependencies exist | The check fails |
| The [answer bound](#answer-bound) you entered fits its type, and no answer exceeds it | The check fails |
| Scores add up to 100 | Reminder |
| Test numbers, scores, and subtasks in the statement's test table match the configuration | Reminder |
| Data and samples use Linux line endings, and inputs have no trailing spaces and end with a newline | Reminder |
| No other problem in the library has the same English name, ignoring case | Reminder |
| Time limit, memory limit, and I/O file names in the statement match the configuration, and inline samples match `sample/` | Reminder |

The test table is recognized if it is a Markdown table whose header contains 测试点 (test) or 子任务 (subtask). Numbers can be written as `1,2` or `3~5`.
If there is no such table or the numbers cannot be recognized, you are asked to compare by hand. The data range of each group is not checked here but by the [validator](#validate-data).

The English name means the directory name, and the file names when the problem uses file I/O. Problems with the same name cannot be in the same contest. Checks from the panel or an agent search the whole workbench root.
The script searches the current directory, or only sibling directories if the problem is not in the current directory. You can also set it with `--root <library>`.

`check_statement_style.py` also warns about vague constraints in Chinese statements, such as "some percentage of the data", "keep several decimal places", and "the data is random".

## Local judging

```bash
python <skill-dir>/generator/local_judge.py apple
python <skill-dir>/generator/local_judge.py apple --source wrong_int.cpp
```

This runs the model solution, or the source given by `--source`, on every test and shows results, times, and the score. testlib checkers and interactive problems are supported. Time and memory limits come from `spec.json`, see [`spec.json` fields](spec.md#limits-and-io).

The output starts with the C++ compiler options and the time limit of each language. If you set a limit with `--time`, every language uses it without any extra time.

The judging machine of the target judge decides the time limit, and local timing is only a reference. See [how timeouts are decided](#how-timeouts-are-decided). Memory limits are not checked on Windows.

### Solution languages

The language of model, brute-force, and wrong solutions is determined by the file extension. Compiler and runtime options follow ICPC contests:

| Language | Extension | Build and run | Needs |
|---|---|---|---|
| C++ | `.cpp` | `g++ -O2 -std=c++14 -static`, the standard and optimization level are [configurable](spec.md#compiler-options) | g++ |
| C | `.c` | `gcc -O2 -std=gnu11 -static` with `-lm` at the end, same optimization level as C++ | gcc |
| Java | `.java` | Built with `javac`, run with `java -XX:+UseSerialGC -Xss64m`, heap limit equal to the memory limit | JDK |
| Python | `.py` | Prefers `pypy3`, otherwise uses regular Python | PyPy, optional |
| Kotlin | `.kt` | Built with `kotlinc`, runtime options same as Java | Kotlin compiler and JDK |

- The model solution is `std/std.cpp` by default. If it does not exist, `std/std.c`, `std/std.java`, `std/std.py`, and `std/std.kt` are tried in that order.
- The file name of a Java source does not have to match the class name.
- `time` is the limit for C and C++. Java, Kotlin, and Python get 2 times that by default, including the startup time of the virtual machine. Change the factors with [`timeFactors`](spec.md#limits-and-io) in `spec.json`.
  Judges may use different factors, see [Language time limits and compiler options](publishing.md#language-time-limits-and-compiler-options). The memory limit is the same for all languages.
- Regular Python is usually much slower than PyPy. If the target judge uses regular Python, or a solution needs a library that PyPy lacks, set the environment variable `AHO_SOLUTION_PYTHON` to `python3`.
- Function-interaction problems only support C++ solutions. Checkers, interactors, and validators must be in C++, and data generators in C++ or Python.
- Run `algohone doctor` to see which languages your computer can use.

## Validate data

```bash
python <skill-dir>/generator/validate_data.py apple
```

If the problem has a `validator.cpp`, every input in `data/` and `sample/` is checked, and you are told which variables never reach their minimum or maximum.
A problem without a validator gets a reminder and can still be packaged. You can ask the agent to write one.

## Regenerate data

```bash
python <skill-dir>/generator/make_data.py apple             # regenerate all inputs and answers
python <skill-dir>/generator/make_data.py apple --dry-run   # only show which tests would change
python <skill-dir>/generator/make_data.py apple --answers   # recompute answers after changing only the model solution
```

This runs `generator/gen.py` to generate all inputs, validates them, and generates the answers with the model solution. If any step fails, `data/` is not changed.
Old files that changed are backed up to `data-backup/`, which git ignores and you can delete once you are sure. Samples and attachments are not touched, so update them separately if needed.

The first argument of the generator is the output directory. It must write all `.in` files and use a fixed random seed. If it has another name, there are several generators, or each test needs its own command,
describe that in `generator` in `spec.json`. The format is in the [generator notes](../../skills/algohone/generator/README.md#一键重造数据make_datapy) (Chinese).

If a problem has no generator, ask the agent to write one from the statement, or move the existing inputs to `generator/manual/`, where files are kept as they are.

## Stress testing

```bash
python <skill-dir>/generator/stress_test.py apple
python <skill-dir>/generator/stress_test.py apple --source wrong_int.cpp
```

The first command compares the model and brute-force solutions on small random inputs, 10,000 rounds by default and at most 2 minutes. The second looks for an input on which the wrong solution fails.
Counterexamples are saved in the problem's `stress/` and are not added to the tests automatically or committed by git. After confirming one, copy the input to `generator/manual/`, name it after its test, and update `spec.json`.

## Verify solutions

This runs the model solution, brute-force solutions, and all wrong solutions, lists the tests each one fails, and compares the outcome with what is expected:

```bash
python <skill-dir>/generator/verify_solutions.py apple
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../images/verify-counterexample-dark.png">
  <img src="../images/verify-counterexample-light.png" alt="Verification results: a wrong solution got full marks, with the counterexample that was found">
</picture>

Verifying in the panel (0.7.0): a wrong solution got full marks, and a counterexample was found.

Solutions are found by file name. For the languages you can use, see [Solution languages](#solution-languages):

| File | Expected by default |
|---|---|
| Source in `std/` | Model solution, AC on all tests |
| `brute*` | Brute-force solution, may get TLE or MLE but not WA or RE |
| `wrong*` | Wrong solution, gets WA, TLE, or MLE on at least one test but never RE |

We recommend writing the expected result of each wrong solution in `spec.json`, which reveals solutions that fail for another reason:

```json
"solutions": [
  { "source": "wrong_int.cpp", "kind": "detail", "expect": "WA" },
  { "source": "wrong_slow.cpp", "kind": "slow", "expect": "TLE", "score": 60 },
  { "source": "half.cpp", "role": "brute", "expect": ["AC", "TLE"], "score": [40, 60] }
]
```

- `expect` is one or more results. Any other result counts as a mismatch. If `AC` is not listed, at least one test must also give one of the listed results.
- `score` is the expected score and can be `[<min>, <max>]`. It is not checked if omitted. Scores depend on the speed of your computer, so use a range for solutions close to the time limit.
- `kind` is the kind of mistake and decides the maximum score, see the next section.
- `role` is `std`, `brute`, or `wrong`. Set it if the file name does not match the table above.

You get a reminder, not a failure, if the slowest test of the model solution takes more than a third of the time limit of its language (in converted time if a [standard environment](#how-timeouts-are-decided) is set), or if a wrong solution is only slightly slower than the limit.
Without a standard environment, the reminder shows the time measured on your computer. If your computer is slow, go by the time on the OJ.

For interactive problems, a contestant program that exits immediately is tried as well. The interactor should report a wrong answer. Crashing, hanging, or reporting that the problem is broken counts as a failure, see
[how to write an interactor](../../skills/algohone/specs/checker-design.md#3-interactor-的写法) (Chinese).

### Scores of wrong solutions

| `kind` | Meaning | Maximum score |
|---|---|---|
| `detail` | The approach is basically right, with one rare detail wrong | High scores allowed, but not full marks |
| `idea` | The idea is wrong | 75 |
| `slow` | The approach is too slow | 75 |
| `close` | The answers are right, and it is only one step slower than the intended solution | Not full marks, unless `keep` is given |

Exceeding the maximum counts as a mismatch. If a wrong solution without `kind` gets more than 75, or a brute-force solution gets full marks, you only get a reminder.

If catching a slightly slower solution would also hurt correct ones, you can keep it and give the reason in `keep`. Full marks are then allowed, and the reason is shown in the verification result. `keep` only works with `close`:

```json
{ "source": "wrong_log.cpp", "kind": "close", "keep": "Only one extra log factor; a tighter limit would hurt correct solutions with large constants" }
```

Solutions that score too high are listed separately. Those with a wrong idea or detail are stress tested against the model solution automatically, for at most 20 seconds each. Counterexamples are saved in `stress/`, and you add them to the tests after confirming them.
This requires a small-data generator, `generator/gen_small.py`. A solution that is too slow gives correct answers, so stress testing finds nothing. For it, enlarge the data ranges, add worst-case data, or tighten the time limit.

### Stopping early

Once a wrong solution has exceeded the time limit and the remaining tests cannot make its score too high, the remaining tests are skipped and the score is shown as "不超过 N 分" (at most N points).
A test that times out is [stopped](#how-timeouts-are-decided) at 1.2 times the limit, without measuring its actual time.
To run everything and measure actual times, pass `--full` to `verify_solutions.py`. You then also get a reminder if a wrong solution is less than 30% over that limit.

### Retesting after a timeout

Times vary, and the same code is sometimes just over the limit. A test that finishes after the limit but within 1.2 times the limit is run again, up to 10 times, and the first run within the limit counts. Tests that were [stopped](#how-timeouts-are-decided) are not run again.
If one test times out every time, the solution is really too slow, and the others are not run again.

- The result shows how many times a test was run again, and a reminder lists the tests that only just passed. It means the time limit is tight and the judge may report a timeout, so relax the limit or use smaller data.
- Verification only runs a test again if passing it decides whether the solution matches the expectation, as for the model solution. A wrong solution that is too slow is supposed to time out, so it is not run again and cannot pass by luck.
  A wrong solution that is expected to give wrong answers (WA) and already gave one is not run again either, if it meets the expectation whether those tests are right or wrong. The reminder says that they were not run again and gives the highest possible score.
- If the [computer is busy](#when-the-computer-is-busy), an uncertain timeout is marked "待复测" first. It is run again this way only if it still times out when the computer is idle.
- Both verification and [local judging](#local-judging) do this. It is on by default, and you can turn it off below the button of 「一键验题」 (verify) in the panel. The setting applies to all problems on this computer.
  Change the number of runs with a command:

```bash
algohone config retest off       # turn off; on turns it on
algohone config retest-times 5   # run again at most 5 times
```

### When the computer is busy

When other programs use the CPU, times are too long. Verdicts and scores are still kept, and only results that may affect the conclusion are marked "待复测" (to be retested):

- Tests that exceeded the time limit, unless they exceeded it by far. For example, a timeout of the model solution is retested, while a brute-force solution may time out anyway and is not.
- Tests where the model solution took more than a third of the time limit. Only the time is measured again.

Verification retests them once right away, and keeps them for later if the computer is still busy. Verify again when the computer is idle: if the problem has not changed, only these tests run. To run everything again, pass `--rerun` to `verify_solutions.py`.

If the computer is slower but steady, for example to save power or because it is hot, it does not count as busy. You are only told that it is slower than usual.

### How timeouts are decided

The rules are the same as on most judges, and apply to verification, batch checking, and local judging:

- A test times out when it takes longer than the time limit.
- A test that finishes after the limit but within 1.2 times the limit can be [run again](#retesting-after-a-timeout), and passes if one run stays within the limit.
- A test that is still running at 1.2 times the limit is stopped. It times out and is not run again.

You can change the factor. It only decides when a program is stopped and which tests are run again, and never extends the time limit.

The time limit is meant for the machine that judges officially, and your computer may be slower. Times are counted in one of two ways, and the result says which:

- **Without a standard environment**, the default: the time measured on your computer counts, so results may be too strict on a slow one.
- **With a standard environment**: local times are converted to times on that machine, and then the rules above apply. On a faster computer the limit is not tightened.

The standard environment is the machine that judges officially. Submit `<skill-dir>/generator/benchmark.cpp` to your judge, in a problem with no input and a 10-second limit, and enter the number of milliseconds it shows. When the benchmark program changes, a time you entered before is no longer used, and the panel and the results ask you to enter it again.
You can view, change, and clear it below the button of 「一键验题」 (verify) in the panel, where you can also view and copy the source of `benchmark.cpp`. You can also use commands:

```bash
algohone config limit-factor 1.5    # stop at 1.5 times the limit; tests that finish before that can be run again
algohone config standard-ms 1450    # set the standard environment
algohone config standard-ms none    # clear it
```

- The conversion is an estimate: how much slower one machine is depends on the program. If the time limit is tight, check again on the judge.
- For interactive problems, only the CPU time of the solution counts, not the time it waits for the interactor. Windows cannot measure this, so elapsed time is used there.

### Unexpected timeouts

A solution whose expected results do not include TLE can still time out, for example the model solution or a wrong solution that should only give wrong answers. Your computer may simply be slow, but a longer limit for everything would let solutions pass that are too slow. You can choose what such a timeout means:

| Setting | Meaning |
|---|---|
| `strict` | The same limit as for other solutions, and a timeout does not match the expectation. The default |
| `wide` | Only these solutions get 3 times the limit. You can change the factor |
| `accept` | The limit stays the same, and a timeout of a wrong or brute-force solution is only a warning. A timeout of the model solution still does not match |

- For a wrong solution that is expected to give wrong answers (WA), timeouts are only a warning, and you do not need to choose, if it already gave a wrong answer on another test and its score still meets the expected score and the maximum with every timeout counted as correct.
- Solutions that are expected to time out, and wrong solutions without `expect`, are not affected. You get a warning when a solution passes only because of the wider limit.
- After verification, choose 「放宽后重测」 (retest with a wider limit) or 「接受超时」 (accept the timeouts) next to a result in the panel. If the problem has not changed, only the tests that timed out run again. Tick 「以后都这样处理」 (always do this) to make it the default.
- Batch checking does not ask in between. When it is done, you can choose for all these problems together.
- A choice for one solution is kept in `.aho/timeouts.json` of the problem, applies to this computer only, and can be cleared.

Change the default below the button of 「一键验题」 (verify) in the panel, or with commands:

```bash
algohone config on-timeout wide     # strict, wide, or accept
algohone config wide-factor 2.5     # wide allows 2.5 times the limit
python <skill-dir>/generator/verify_solutions.py apple --on-timeout wrong_int.cpp=wide      # for one solution only; default clears it
algohone batch --steps verify --failed --on-timeout wide                               # for all solutions that timed out unexpectedly last time
```

With a standard environment, `wide` extends the converted limit by the same factor.

### Comparing the speed of your computer

AlgoHone contains the measurements of a standard environment, an ordinary cloud server. This command runs the same measurement on your computer and takes a few seconds:

```bash
algohone speed
```

- It compares integer arithmetic, memory access, sorting and STL, and reading and writing data, then takes the average. How much slower a computer is depends on the program, so the smallest and largest of the four are the approximate range.
- If model solutions take at most a third of the limit, they usually do not time out even on a computer that is two or three times slower, and nothing needs to change. From about 3 times slower, model solutions may time out as well. You are then advised to set a standard environment or to [give more time only to solutions that should not time out](#unexpected-timeouts).
- If your computer is more than half again as fast as the reference, solutions that are too slow may pass. Trust the result of your OJ.
- It only makes suggestions. It changes no settings and never decides timeouts. If you know the time on your judge, set your own [standard environment](#how-timeouts-are-decided) instead.
- The result is unreliable when the computer is busy. You then see only the reason, without a factor or advice. Measure again when it is idle.

#### Reference machine

The [guide](panel.md#guide) of the panel contains this step as well, and there you can choose the machine to compare with. The default depends on the [contest series](presets.md#contest-series):

| Option | Data |
|---|---|
| The national judge machines of recent and earlier years, and the Luogu judge | Estimates, derived from public processor benchmarks and clock speeds. The panel shows the range, the basis, and the source of the configuration |
| The IOI judge machine | Configuration only. The actual clock speed is not published, which is not enough for an estimate, so the built-in standard environment is used instead |
| The built-in standard environment | Measured. The default for ICPC / CCPC, which publish no judge model |
| Machines you added | Measured, see below |

The estimates do not account for memory and system differences and only serve suggestions.

#### Measuring on another machine

If someone has access to a machine, ask them to run this once and send you the line it prints:

```bash
npx @muyangplus/algohone speed --share
```

- It needs Python and g++ and takes a few seconds. The line contains only the times and the processor model, and nothing is sent over the network.
- If you can only submit code to a judge, run `<skill-dir>/generator/speed_check.cpp` in its online editor, without input. You can copy the source under Add a measured result (添加实测结果). It takes about two seconds and prints the same kind of line.
- In the step Speed of your computer (这台电脑的速度) of the guide, click Add a measured result (添加实测结果), enter a name, and paste the line. You can then choose it as the reference machine.

### Answer bound

The ranges in the statement may allow answers beyond 64-bit integers while the current data happens not to trigger this, and verification still passes. Write the largest answer that the statement allows in `spec.json`, and it will be caught:

```json
"answer": { "max": "2*10^5 * 10^9" }
```

- `max` can be an expression. Derive it from the ranges in the statement, not from the current data.
- If the model solution stores the answer in a type other than `long long`, add for example `"type": "__int128"`, or `big` for arbitrary precision.
- If the bound exceeds the type, or an answer exceeds the bound, both checking and verification fail. If answers may exceed `int` but no test has such an answer, you are reminded to add data.
- If the bound is at least 100 times the largest answer in the data, you are reminded to check it: the bound may be wrong, or the data may be too weak.
- Only final answers are checked. You need to judge for yourself whether intermediate values overflow.

## Batch checking

This validates the data, verifies the solutions, stress tests, and checks every problem in a library, and then prints a summary table:

```bash
algohone batch                               # all problems in the current directory
algohone batch advanced entry/apple          # only these directories
algohone batch --steps data,validate,verify  # regenerate data first, then validate and verify
python <skill-dir>/generator/batch_check.py  # without the algohone command
```

| Option | Purpose |
|---|---|
| `--steps <steps>` | Choose steps: `data` regenerates data, `validate` validates, `verify` verifies solutions, `stress` stress tests, `check` checks the problem. The last four run by default. `data` rewrites `data/`, so it runs only if you ask for it |
| `--jobs <N>` | Maximum number of problems handled at once, by default the number of processor cores. Lower it if you want to keep using the computer. You can choose it in the batch operations of the panel, or change the default with `algohone config batch-jobs <N>`; `none` restores it |
| `--rerun` | Run everything again without reusing earlier results |
| `--failed` | Run only problems that failed or need a retest last time. Those that passed are reused, even after updating the tool |
| `--full` | When verifying, run the remaining tests even if [the score is already decided](#stopping-early) |
| `--rounds <rounds>`, `--seconds <seconds>` | Rounds and maximum time of stress testing per problem, same defaults as running it alone |
| `--root <library>` | Where to look for duplicate names and save the summary |
| `--json <file>` | Write the full results to a file |

- **Timing**: solutions are always verified one problem at a time with nothing else running, so times are as reliable as when verifying a single problem. `--jobs` does not speed up verification.
- **Retests**: tests left over because [the computer was busy](#when-the-computer-is-busy) are retested once after all problems are verified. If it is still busy, run the same command again when it is idle, and only these tests run.
- **Interrupt and resume**: press Ctrl+C to interrupt, then run the same command again. Problems that passed and have not changed reuse their results, and those that failed run again.
  If you change a few problems and run it later, only those run again. After updating the tool, everything runs again.
- **Results**: the summary is saved in `.aho/batch.md` of the library, and the full output for each problem in `.aho/batch-<step>.log` of the problem.
  Times of the model solution are converted if a [standard environment](#how-timeouts-are-decided) is set. Wrong solutions that score too high and counterexamples are listed separately.
  Steps skipped because of a missing validator, brute-force solution, and so on are also listed and do not count as failures.
  Stress testing does not support interactive, function-interactive, and submit-answer problems. It is shown as "不适用" (not applicable) and the problem can still count as "全部通过" (all passed).
  Problems with an earlier failed or outdated result for a check that was not run this time are listed too, and do not count as "全部通过" (all passed).
- Stress testing takes the most time. With many problems, do a first pass with `--rounds 1000`, or run it separately at the end.

## Saved results and outdated reminders

The results of verification, data validation, and stress testing are saved in `.aho/` in the problem directory. If you then change the model solution, data, validator, or judging configuration, the results are outdated.
Checking the problem and the dry run before publishing remind you to run them again but do not block publishing. Changing only the title or tags, or regenerating identical data, does not count as a change.

- Checks that have never been run cause no reminder.
- For stress testing, only the result for the model solution and the default brute-force solution is saved, not searches for counterexamples with `--source`.
- `.aho/` is not committed to git and not included in packages. You can delete it at any time.

## Problem review

You can ask the agent to review a problem against a standard and suggest changes. Reviews are entirely optional and do not affect checking, packaging, or publishing. Choose any of the items below. The first three are selected by default:

| Item | Contents |
|---|---|
| Statement polish (题面打磨) | Ambiguities, missing constraints, hints at the approach, and awkward sentences, with rewritten text |
| Difficulty estimate (难度评估) | Estimated difficulty and expected scores, with reasons and a comparison with the current settings |
| Possible wrong solutions (可能的错解) | Mistakes contestants are likely to make, and whether the current data catches them |
| Problem selection (选题判断) | What the key step is, whether the problem feels pieced together, and where in a contest it fits |
| Partial scores (部分分) | Which approach each group rewards, and whether the groups separate contestants |
| Time limit and data ranges (时限与数据范围) | Whether the limit separates the intended solution from slightly worse ones, and whether anything overflows |
| Blind review (盲审) | An independent reviewer gets only the statement, and the report is then compared with the current difficulty, tags, and model solution, see [Blind review](#blind-review) |

1. In the problem details, open Verify (验题) and find Problem review (题目审查). Tick the items, copy the prompt, and paste it to the agent. You can also just say "review the difficulty and wrong solutions of this problem".
2. The agent saves the result, and you see it after refreshing the panel.
3. To make changes, tell the agent which suggestions to adopt, or use Copy edit prompt (复制修改提示词). The agent does not change the problem without your consent.

Whether each wrong solution is caught comes from the latest [verification](#verify-solutions). Mistakes not yet written as code are shown as "no code" (没有代码), and as "verify again" (需要重新验题) when the verification is outdated.
When the statement, model solution, or related configuration changes, the affected results are marked as outdated. Difficulty is an estimate. After a contest, compare it with the actual scores in the [post-contest analysis](contests.md#post-contest-analysis).

### Blind review

People and agents who wrote the model solution already know the approach, so they tend to underestimate the difficulty and overlook ambiguities. A blind review gives only the statement to a reviewer who has never seen the problem:

1. Tick Blind review (盲审) in Problem review and copy the prompt, or tell the agent "do a blind review of this problem".
2. The agent exports the statement to a temporary directory outside the problem directory. It contains only the statement, samples, images and attachments used in the statement, the time and memory limits, and instructions for the reviewer.
   Difficulty, tags, the model solution, the editorial, and the test data are left out, and comments in the statement are removed.
3. The reviewer solves the problem independently and writes down the approach, the difficulty, issues in the statement, and possible wrong solutions. The reviewer can be a subagent without the current conversation, a new session, or a person who has not seen the problem.
   If the agent cannot start another reviewer, it gives you a text to paste into a new session.
4. Only after the report is saved are the differences from the current difficulty and tags listed, and the agent compares the report with the model solution and existing wrong solutions. The result is shown in the panel.

You can also run the commands yourself:

```bash
python <skill-dir>/generator/review_problem.py apple --plan --items blind --out ../apple-blind
python <skill-dir>/generator/review_problem.py apple --save ../apple-blind/report.json
```

- Without `--out`, a new temporary directory is used. It contains an unpublished statement, so delete it after saving the report.
- The English name of a problem may give away the approach. Images and attachments are therefore renamed by number, and the name is replaced with `problem` in input and output file names, in paths inside zip files, and in the statement.
  A name that is a single word may also be ordinary text, so it is not replaced in running text and you are asked to check it. Check URLs and text inside images yourself.
- Only a report for the latest export can be saved. If the statement, time limit, or judging method changes after the export, the result is marked as outdated.
- Whether the reviewer can see other directories depends on the environment it runs in. The workbench cannot prevent it, nor confirm that the reviewer has never seen the problem.
- Blind review is unrelated to `blind_review.py`, which checks wording and does not evaluate the problem.

### Batch blind review

To review a whole library, tell the agent "do a blind review of this library", or run the commands yourself:

```bash
algohone blind export                # export the statements of all problems in the current directory, 5 per group
algohone blind save                  # save the reports returned so far and print a summary table, can be run repeatedly
algohone blind summary               # only print the summary table
```

1. **Export**: each group is one directory for one reviewer. The text to give them is in `prompts.md` in the export directory. Paste the part for each group into a new session.
   The order is shuffled and directories are only numbered. The table that maps numbers to problems is shown only to you.
2. **Save**: reads `report.json` from the export directory of each problem. Invalid reports are listed with the reason and do not affect other problems.
3. **Summary**: lists the estimated and current difficulty of every problem. It also lists separately the problems whose difficulty differs by 2 or more, that the reviewer could not fully solve, whose statement needs changes, whose tags differ,
   that are still waiting for a report, and whose result is outdated. The table is saved to `.aho/blind.md` in the library.

| Option | Effect |
|---|---|
| `export --out <directory>` | Where to export. It must be empty and outside the library. A new temporary directory by default |
| `export --group <N>` | Problems per reviewer, 5 by default |
| `export --redo` | Export everything again, after which earlier reports can no longer be saved. By default, problems with a result or waiting for a report are skipped |
| `save --from <directory>` | Search this directory for reports, when others sent them back or the export was moved. Reports are matched by their `id` |
| `--json <file>` | Write the summary to a file, for `save` and `summary` |

The summary compares only difficulty and tags. Whether an approach is correct and whether wrong solutions are caught still needs the agent to compare problem by problem.

## Duplicate search

Before publishing, you can look for similar public problems on duplicate-search websites. The statement is not public yet, so you submit only an abstract description, and you submit it yourself. The workbench sends nothing to these websites.

1. In the problem details, open Duplicate search (原题查重) and describe the problem in one to three sentences, or ask the agent to. State only what is given, what is asked, and the key constraints.
2. Click the button that checks whether the text is safe to share (检查是否脱敏). It cannot be submitted if it contains the title, problem ID, file names, or links, or shares 12 or more consecutive characters with the statement.
   Any remaining background story cannot be detected, so read it through yourself.
3. Tick the box to agree to make the text public, and click the website you want. The panel copies the text and opens the website, where you paste and search. Tick the box again for each website.

| Website | Notes |
|---|---|
| [CPRet](https://www.cpret.online/?lang=zh) | Covers more than ten judges, including Luogu, Codeforces, and AtCoder. The project states that it is for research and non-commercial use only |
| [Yuantiji (原题机)](https://yuantiji.ac/) | Covers about 250,000 problems. The page says it uses cloud models, so the text may be passed to third parties |

We found no privacy statement on either website, so treat submitted text as public. Open the original problems to judge whether yours is a duplicate. Finding nothing similar does not prove that the problem is new.

On the command line, write `similar.txt` in the problem directory first, and then run:

```bash
python <skill-dir>/generator/find_similar.py apple
```

## Check the editorial

The agent writes the editorial according to the [editorial template and writing standard](../../skills/algohone/specs/solution-style.md) (Chinese). The built-in template has seven sections:
summary, partial scores, key observations, solution, complexity, pitfalls, and reference code. Every observation needs a proof, and a self-review checklist must be answered item by item at the end.
Problems scored only when everything passes have no partial-score section. If you use your own template, its sections apply.

```bash
python <skill-dir>/tools/check_solution.py apple --write-code   # write the reference code and check
python <skill-dir>/tools/check_solution.py apple                # only check
```

It prints `OK` if there are no problems. It checks:

- the names and order of the sections, and that no placeholder is left;
- that the summary has two to four sentences, and that every group in the statement's table except the last has an approach and its complexity;
- that each observation is followed by a proof, the solution is divided into steps, time and space complexity are given, and there are at least two pitfalls;
- empty phrases, full-width parentheses, dashes, and links;
- that the reference code is identical to the model solution, and that the model solution uses the code template if one is set.

Whether proofs are correct, approaches earn their scores, and examples are computed correctly must be checked by a person. Checking a problem only gives a reminder if the editorial does not meet the standard, and packaging is not affected.
For an example, see the [editorial of the inversion-counting problem](../../skills/algohone/reference/intermediate/inversion-count/solution/solution.md) (Chinese).
