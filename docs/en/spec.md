# `spec.json` fields

This page lists all common fields of the problem configuration file `spec.json`. The panel and the agent fill in most of them for you. After editing by hand, [check the problem](checking.md).

## Basic information

| Field | Purpose | If omitted |
|---|---|---|
| `title` | Title | The name of the problem directory |
| `pid` | Problem ID, also used when publishing and updating | Hydro assigns one, HOJ uses `P1001` |
| `tags` | Topics, used to [pick problems by criteria](contests.md#pick-problems-by-criteria) and written to packages | No tags |
| `difficulty` | Difficulty, an integer from 1 to 10, used to pick problems and written to Hydro and HOJ packages | Not picked by difficulty |
| `hidden` | Whether the problem is hidden after importing the Hydro package | `false` |
| `auth` | Visibility on HOJ: `1` public, `2` private, `3` in contest | `1` |
| `examplesLimit` | How many samples from `sample/` go into the statement of packages for HOJ and others | `2` |
| `source` | Source of the problem, written to packages for HOJ and others | HOJ shows `AlgoHone` |

## Limits and I/O

| Field | Purpose | If omitted |
|---|---|---|
| `time` | Time limit per test for C and C++, for example `1000ms` or `1.5s`. Milliseconds if there is no unit | `1000ms` |
| `timeFactors` | How many times `time` other languages get, for example `{"java": 2, "kotlin": 2, "python": 3}`. Numbers from 1 to 10 | 2 for all three languages |
| `memory` | Memory limit, for example `256m` or `1g`. MB if there is no unit | `256m` |
| `stackLimit` | Stack size, written like `memory` | Same as the memory limit on HOJ, decided by the judge elsewhere |
| `io` | `{"type": "file", "input": "a.in", "output": "a.out"}` means file I/O | Standard input and output |
| `compile.cpp` | Compiler options for C++ solutions, for example `-O2 -std=c++20 -static`, see [below](#compiler-options) | `-O2 -std=c++14 -static` |
| `languages` | Languages allowed on HOJ, using HOJ's names. If the connection has a [language mapping](panel.md#language-mapping), names of local languages such as `C++` or `Java` are replaced using it | `["C++"]`, plus the C++ version that matches `compile.cpp` and the C, Java, or Python used by the model solution |

Time limits, factors, compiler options, and memory limits that cannot be recognized cause an error instead of falling back to the default. For file I/O on Hydro, the `.in` and `.out` files must have the same base name.

### Compiler options

`compile.cpp` lets you choose two things. Anything you leave out uses the default:

- the standard, for example `-std=c++14`, `-std=c++17`, or `-std=c++20`. Newer standards supported by your g++ also work;
- the optimization level: `-O0` (no optimization), `-O1`, `-O2`, or `-O3`. C solutions use the same level.

Local judging, verification, stress testing, data regeneration, and the contest PDF all use it. Local builds always add `-static`, and other options are only written to SyncOJ packages.
Checkers, interactors, validators, and data generators always use `-O2 -std=c++14 -static`.

New problems take their compiler options and time factors from the [template preset](presets.md). Once written to `spec.json`, they no longer change with the preset.

## Tests and scoring

Use either `cases` or `subtasks`. If you write neither, all tests in `data/` are used and 100 points are divided evenly.

**Per-test scoring** uses `cases`, and `score` may be omitted:

```json
"cases": [
  { "input": "1.in", "output": "1.out", "score": 40 },
  { "input": "2.in", "output": "2.out", "score": 60 }
]
```

**Subtask scoring** uses `subtasks`, whose scores add up to 100:

```json
"subtasks": [
  { "score": 30, "cases": [{ "input": "1.in", "output": "1.out" }] },
  { "score": 70, "if": [1], "cases": [{ "input": "2.in", "output": "2.out" }] }
]
```

| Field | Purpose |
|---|---|
| `subtasks[].type` | `min` scores only if the whole group passes (default), `sum` adds up the tests, `max` takes the highest score |
| `subtasks[].if` | Numbers of the subtasks this one depends on, starting from 1. This group is scored only after all of them pass |
| `judge.mode` | `traditional` for per-test scoring, `subtask` for subtask scoring, `acm` to score only if everything passes. If omitted, subtask scoring is used when there are `subtasks`, otherwise per-test scoring |

Judges differ in which scoring methods they support, see the [comparison table in the generator notes](../../skills/algohone/generator/README.md#其他-ojbuild_oj_packagepy) (Chinese).

## Special judging

Put the source of a checker, interactor, or grader in `data/` or `checker/`, and write only the file name in the field. Checkers and interactors are written with testlib.

| Problem type | How to write it | Can be packaged for |
|---|---|---|
| Custom checker | `"judge": { "spj": true, "checker": "checker.cpp" }` | All judges except QDUOJ |
| Interactive | `"judge": { "type": "interactive", "interactor": "interactor.cpp" }` | Hydro, HOJ, SyncOJ, DOMjudge, DMOJ |
| Function interaction | `"judge": { "type": "grader", "grader": "grader.cpp" }` | SyncOJ, LemonLime |
| Output only | `"judge": { "type": "answer_only" }` | SyncOJ |

Without a checker, `judge.compare` decides how output is compared. Values other than `both` can only be packaged for SyncOJ:

| Value | Comparison |
|---|---|
| `both` | Ignore trailing spaces on lines and blank lines at the end, default |
| `trailing_spaces` | Ignore only trailing spaces on lines |
| `trailing_newlines` | Ignore only blank lines at the end |
| `strict` | Compare byte by byte |

## Data and solutions

| Field | Purpose | If omitted |
|---|---|---|
| `generator` | How to generate the data, see the [generator notes](../../skills/algohone/generator/README.md#一键重造数据make_datapy) (Chinese) for the format | Uses `generator/gen.py` or `gen.cpp` |
| `answer` | Upper bound of the answer derived from the ranges in the statement, used to [check for overflow](checking.md#answer-bound), for example `{"max": "2*10^5 * 10^9"}` | Not checked, and checking the problem shows a reminder |
| `solutions` | Expected result and kind of each solution, see [Verify solutions](checking.md#verify-solutions) | Decided by file name |

## Statement

`statement` decides which parts contestants see. `problem.md` is not changed. The whole field may be omitted, and then everything is shown:

```json
"statement": { "hide": ["bigSamples", "Source"], "misleading": true, "trap": "wrong_greedy.cpp" }
```

| Field | Purpose |
|---|---|
| `statement.hide` | Parts to hide: `background`, `explanation` for sample explanations, `bigSamples` for large samples, `table` for the test table and special properties, `limits` for time and memory limits, `notes` for notes and hints, or the title of a section you added |
| `statement.misleading` | The sample explanations are [misleading](authoring.md#misleading-sample-explanations) |
| `statement.trap` | The wrong solution that the explanations lead to, which must be listed in `solutions` |

If large samples are hidden, packaging the samples does not add them automatically either. Attachments already in `additional_file/` are not deleted.

## HOJ-only fields

| Field | Purpose | If omitted |
|---|---|---|
| `hint` | The hint section of the problem | The data ranges and sample explanations in the statement, and any sections you added |
| `codeShare` | Allow sharing code | `true` |
| `openCaseResult` | Make the result of each test public, needed for post-contest analysis | `true` |
| `isRemoveEndBlank` | Ignore trailing spaces when comparing | `true` |

## Old forms

The forms on the left still work. Use the ones on the right for new problems:

| Old form | Current form |
|---|---|
| `"fileIO": { "input": "a.in", "output": "a.out" }` | `"io": { "type": "file", … }` |
| `"judge": { "type": "special" }` | `"judge": { "spj": true, … }` |
| `"type": "acm"` | `"judge": { "mode": "acm" }` |
