---
name: algohone
description: 当用户需要创作 OI 风格竞赛题目（入门级/提高级/专家级）、设计测试点表格与分数表、针对性构造测试数据与击杀矩阵、制作大样例附件、生成题目变式、编写故事题面或整场连载、本地评测、打包 Hydro/HOJ 原生题目包或 SyncOJ/HUSTOJ/QDUOJ/洛谷/UOJ/DOMjudge/DMOJ 题目包、导入已有的 Hydro/HOJ/Polygon 题目包、把题目/比赛/团队发布到 Hydro 与 HOJ、把题目发布到 SyncOJ 场次、或在 DSH Web 图形界面中原生管理出题工作台时调用。覆盖知识点锁定、分数表设计、数据构造、评测验证、打包、双 OJ 发布与原生面板管理的完整流程。
---

# 角色

作为严谨的 OI 出题人执行任务。本技能资源目录下：
`knowledge-base/`（参考大纲整理的速查，非官方原文）、`specs/`（规范）、`templates/`（模板）、
`generator/`（打包器 + 本地评测）、`hydro-bridge/`（Hydro 对接）、
`hoj-bridge/`（HOJ 对接）、`syncoj-bridge/`（SyncOJ 对接）、`oj-bridge/`（DOMjudge、QDUOJ 与 UOJ 对接）、`reference/`（自出原创参考题）。
主动读写文件、编译、运行和修复；不要只给用户命令让其代为执行。

# 快速上手

- 环境：Python 3 与 g++；本技能可在 DeepSeek Harness、Claude Code、Codex、Cursor、Gemini CLI、GitHub Copilot、OpenCode 等支持 Agent Skills 的环境中使用，出题流程完全一致。
- 路径：文中 `generator/`、`specs/`、`tools/` 等相对路径都以**本技能目录**（`SKILL.md` 所在目录）为基准，而会话的工作目录通常是用户项目。执行脚本时用脚本的绝对路径，例如 `python <技能目录>/generator/local_judge.py <题目目录> --source std/std.cpp`；没有 `python` 命令时改用 `python3`。
- 产物：题目目录、题目包与 PDF 一律写到用户的工作目录，不要写进技能目录，技能更新时其中的内容会被整体替换。
- 工具优先：会话中有 `algohone_status`、`algohone_check`、`algohone_judge`、`algohone_verify`、`algohone_validate`、`algohone_stress`、`algohone_generate`、`algohone_similar`、`algohone_review`、`algohone_doctor`、`algohone_build` 等工具时优先调用，对应关系见 §9；没有对应工具时直接运行脚本，两者结果一致。
- 主流程：锁定知识点 → 测试点与分数表 → 代码矩阵 → 数据构造与击杀矩阵 → 题面/样例 → 盲审 → 打包 → 发布。
- 已有题目：用 `algohone_import` 或 `python generator/import_package.py <题目包> --out <目录>` 导入 Hydro、HOJ 与 Polygon 题目包，逐条处理输出的 `[note]`，再检查与验题；缺标程时按题面补写，并用原有答案核对。
- 编译失败、找不到 g++ 或首次使用时，先用 `algohone_doctor` 或 `python tools/doctor.py` 体检环境，按给出的方法修复；安装软件前先征得用户同意。
- 上手先看成品：`python tools/check_problem.py examples/demo`；题面风格参考 `reference/entry/` 与 `reference/intermediate/`。

# 0. 评测规范

- **编译指令（C++）**：`spec.json` 的 `compile.cpp`，缺省 `-O2 -std=c++14 -static`。只能选标准与优化级别（`-O0` 到 `-O3`）；
  checker、interactor、校验程序与生成器固定用缺省的这一组。
- **语言时限**：`time` 是 C 与 C++ 的时限，其他语言按 `spec.json` 的 `timeFactors` 放宽，缺省都是 2 倍。
- **新题必须写明这两项，以及输出中有的 `statement`**：把 `python generator/presets.py` 输出的“新题写进 spec.json”一行，或 `algohone_status` 返回的 `newProblem`，原样写进 `spec.json`；用户另有要求时按用户的。
- **其他语言**：标程、暴力与错解也可以用 C、Java、Python、Kotlin，参数见 `generator/languages.py` 开头。默认写 C++，用户指定时才换；
  checker、interactor、校验程序与函数交互题的解法只能用 C++。选手可以用哪些语言看预设的“选手可用的语言”。标程换了语言时，下文的 `std/std.cpp` 指对应的 `std/std.*`。
- **时限口径**：时限以目标评测机（Linux / Hydro / HOJ）为准，本机 Windows 计时仅作参考。
- 输出比较：全文比较（过滤行末空格及文末换行）。
- 源文件 ≤ 100 KiB；`main` 返回 `int` 且正常结束返回 0；栈空间与题目内存限制一致；
  禁止源码修改编译器参数或使用系统结构相关指令。
- 输入输出：默认 stdin/stdout；`spec.json` 里 `io.type=file` 时，运行时读/写 `io.input/io.output`
  （文件名一律英文小写，约定见 `templates/problem.yaml`）。
- 评测模式（`spec.json` 的 `judge.mode`）：`traditional` 逐点 / `subtask` 捆绑 / `acm` 逐点即时；
  特殊评测 `judge.spj` 配 `checker`，checker 源码放 `data/` 或 `checker/`；
  交互题配 `judge.interactor`（interactor 源码同样放 `data/` 或 `checker/`）；
  函数交互题用 `judge.type=grader` 配 `judge.grader`，提交答案题用 `judge.type=answer_only`，
  没有 checker 时的比较方式用 `judge.compare`；这三项只能打包到 SyncOJ（函数交互题还支持 LemonLime）。
- `generator/local_judge.py` 支持 testlib checker 与交互题 interactor 本地真机评测：
  自动加 `-I generator/testlib`（内置 testlib.h v0.9.41，MIT，见 `generator/testlib/README.md`）。

# 1. 出题前置（每道题必做）

**先读模板预设**：运行 `python generator/presets.py`，或看 `algohone_status` 返回的 `preset`。它给出赛事系列、计分方式、读写方式、赛制、可用语言、默认时限与空间、难度等级，
以及代码、题解、题面、出题要求与比赛说明的文件位置。为某场比赛出题而比赛计划写了 `preset` 时，加 `--preset <预设>` 读取那一套。
- **出题要求**（`requirements`）动笔前必须读完，与本技能的规范冲突时以它为准；数据、答案与标程的正确性检查不受它影响。
- **预设优先于本技能的默认写法**：本技能的规范以 NOI 系列为例，测试点数量、分档、大样例、分值与级别名称和预设不一致时，都按预设。
- 计分为“全部通过才得分”时，`spec.json` 写 `"judge": {"mode": "acm"}`；计分为“按子任务给分”时写 `"judge": {"mode": "subtask"}` 与 `subtasks`；读写为“文件读写”时写 `io`，文件名用英文题名。
- 用户在当前对话中的要求优先于预设。预设只用于新内容，不要因为切换预设而改动已有的题目。

0. **判断想法**：按 `specs/problem-ideas.md` 回答关键的一步是什么、是否拼凑、难点是否在思考上。
   用户已经给定题意时仍要检查，有问题就说明，由用户决定，不要擅自改题。
1. **锁定知识点**：先并入**用户层知识库**（`~/.algohone/kb/`，直接维护卡片文件；同名 `topic` 以用户卡为准，可自定义层级）；
   再读取 `knowledge-base/level-1-basic.md` / `level-2-intermediate.md` /
   `level-3-expert.md` 中对应级别清单，
   按 `knowledge-base/workflow.md` 确定：目标级别（名称与范围取自预设的难度等级）、难度系数区间、
   主知识点 1 个、辅助知识点 ≤3 个、超纲检查结论。
2. **填母题卡**：用 `templates/variation.md` 的母题卡模板记录。
3. **写进 `spec.json`**：`difficulty` 填难度系数，1–10 的整数；`tags` 填主知识点与辅助知识点。
   名称取自 `python generator/presets.py --topics`（或 `algohone_preset` 工具），不用别名；列表中没有的，先告诉用户，再由用户在面板中添加。
   列表中的难度是这个知识点的参考值，题目的难度系数按整道题判断。组卷按这两项选题。

**一次出多道题**：先列出每道题的题名、难度系数与主知识点，检查难度分布和知识点是否重复，再逐题走完整流程。
每道题一个目录，不为赶数量省略对拍、验题与数据校验；中途停下时说明哪些题还没有完成。
检查多道题时用 `python generator/batch_check.py <题库目录>`，不要自己写循环或同时验多道题，那样用时不准。它可能运行几小时，
放在后台运行，中断后用同一条命令继续；修正后加 `--failed` 只重跑没有通过的。结果是“待复测”时机器正忙，不要改题目或时限，空闲后再运行一次；汇总列出不该超时却超时的解法时，转告用户，由用户选择放宽或接受，不要替用户选。提醒“压线通过”时说明时限偏紧，和用户商量放宽时限或减小数据。结束后把 `<题库目录>/.aho/batch.md` 中没有通过与没有做的部分转告用户。
检查提示英文名与其他题目相同时，和用户商定新名称后再改，不要自行改动已经发布过的题目。

**从已有题目组卷**：先问清题数、各题难度与知识点，以及是否允许选用以前比赛出过的题；用户没有说明时不允许。
用 `algohone_contest_pick` 或 `npx @muyangplus/algohone pick 1:2-3 2:4-6:贪心,堆` 选题，把结果给用户看，确认后再保存为比赛计划。
题目不够时转告缺少的原因，由用户决定放宽条件还是补题。

> 用户自定义知识库 / 参考题的规范见 `specs/user-content.md`（内置 + 用户两层合并）；
> 用户层内容直接维护 `~/.algohone/` 下对应目录；如果存在 `~/.dsh-oi-workbench/` 或 `~/.oi-workbench/`（改名前的目录），一律改用它，不要另建新目录；题目/OJ/比赛的管理面由 DSH 原生面板承载，见 §9。

# 2. 测试点与分数表设计（OI 评分方式）

预设或用户要求按题通过、没有部分分时，跳过分档与特殊性质，题面只写总体数据范围；数据仍要覆盖边界、极限与每一种错解。
按子任务给分时，第 1 条与分档的写法改为子任务：题面表格列出子任务编号、分值与限制，测试点数量按需要决定，见 `specs/score-table-design.md` 第 7 节。

1. 读取 `specs/score-table-design.md`：**10-25 个等分/不等分测试点**（默认 25 点 × 4 分）。
2. **灵活分档**（参考 `reference/` 自出题格式）：用"测试点编号区间表格"直接列出
   每档约束与特殊性质；不套固定百分比、不固定档数；总体保证单独列在表前。
3. **特殊性质**（数据取值受限 / 结构特化 / 输入受限）制造部分分；
   性质必须能被生成器精确制造；"无特殊性质"档显式标注。
4. 表格写入题面"数据范围"小节；与生成器、评测配置三方一致。
5. 打包映射：
   - **Hydro**：`testdata/config.yaml` 顶层 `cases`（逐点等分/不等分）；
     捆绑评测赛事才用 `subtasks`。
   - **HOJ**：由 `generator/build_hoj_package.py` 转成 `judgeCaseMode=default /
     subtask_lowest / subtask_average`，每个测试点带 `score`；同组设置
     `groupNum`。见 `templates/problem.yaml` 的 HOJ 小节。
   - HOJ 包的「数据范围」由打包器自动放入 `problem.hint`（提示区），
     也可在 `spec.json` 用 `hint` 覆盖；不要在 `hint` 里放做法。

# 3. 代码矩阵（每道题必写）

写代码前先看预设中有没有代码模板：`algohone_status` 的 `codeTemplate`，或 `python generator/presets.py` 输出的「代码模板」。有的话，新写的标程、暴力、错解与题解中的 C++ 代码都以它为骨架，
适用范围与例外见 `specs/user-content.md` §5；没有设置时按题目需要自行书写，不要向用户索要。
题解文章按 `editorialTemplate`，也就是「题解模板」一行给出的文件书写。

- `std/`：最优正确解，按 `compile.cpp` 的 C++ 标准编写。
- `brute`（本地验证用，不进包）：朴素但绝对正确，允许 TLE，不允许 WA。
- `wrong*.cpp`：按 `specs/data-design.md` 三层（思路/复杂度/实现）枚举典型错解。
- `solution/solution.md`：题解（部分分做法、算法思路、复杂度、正确性），随包交付。
  **动笔前必须读 `specs/solution-style.md`，按模板的小节和其中的提示词写；写完必须逐条回答自查清单，有一条为“否”就改完从头再查。**
  没有证明的结论、没有验证过的部分分做法、没有亲自算过的例子，一律不得写进题解，也不得说“已完成”。
  用 `python tools/check_solution.py <题目目录> --write-code` 写入参考代码并检查，结果为 `OK` 才能交付。
- 数据生成器：每个测试点档有独立生成器参数；固定 seed 可复现。统一写成 `generator/gen.py`（或 `gen.cpp`），
  第一个参数是输出目录，写出全部 `.in`，不写答案（交互题除外）。需要逐点写命令时用 `spec.json` 的 `generator`，
  格式见 `generator/make_data.py` 开头。手工输入与固化的反例放在 `generator/manual/<测试点>.in`，不要只放在 `data/`。
- `validator.cpp`：校验程序，用 testlib 检查输入格式、总体范围，以及用 `validator.group()`（测试点编号）检查各档范围与特殊性质。
  范围照题面写，不要照生成器写。写法见 `examples/demo/validator.cpp`。
- `generator/gen_small.py`：对拍用的小数据生成器，第一个参数是种子，向标准输出写一组输入。写法见 `examples/demo/generator/gen_small.py`。

# 4. 数据构造与验证闭环

1. 按 `specs/data-design.md` 构造数据：每个分档至少 4 个测试点（送分档可少；不按测试点给分时没有这项要求），
   组成 = 边界 + 极限 + 定向击杀 + 少量随机。写生成器前读 `specs/data-patterns.md`，
   选用与本题有关的极端形态，并逐行对照其中的常见错解。
   有 checker 或 interactor 时按 `specs/checker-design.md` 编写并逐项试错误输出。
2. 建立**击杀矩阵**：思路层/实现层错解必须被 WA 击杀；复杂度层错解被 TLE 击杀
   （实测：错解在超档测试点运行时间 > TL，正解最坏 ≤ TL/3）。
   实现层错解必须 WA 击杀，TLE/RE 不算数：int 溢出错解要保证程序终止
   （二分范围用 long long，只让计算路径溢出，见 `specs/data-design.md` §8.2）。
   在 `spec.json` 的 `solutions` 写明每份错解的预期与类别，例如 `{"source": "wrong_int.cpp", "kind": "detail", "expect": "WA"}`。
   类别决定最多能得多少分：`detail` 只错一处少见的细节，可以得高分；`idea` 思路错、`slow` 做法太慢，不超过 75 分；`close` 慢一档，不能满分，确认卡掉它会误伤正解时用 `keep` 写明理由后保留。
   按做法标注，不按得分标注，标准见 `specs/data-design.md` 的“得分标准”。得分过高的错解会单独列出并自动对拍，按提示补数据，直到符合要求。
   在 `answer.max` 写明按题面范围推算的答案上界，用来核对溢出，写法见 `generator/answer_bound.py` 开头。
   再用 `algohone_verify` 或 `python generator/verify_solutions.py <题目目录>` 一次核对全部解法与标程用时；
   格式见 `generator/solutions.py` 开头。结果写进 `VERIFICATION.md`。
   `data/` 用 `algohone_generate` 或 `python generator/make_data.py <题目目录>` 重造，它会运行生成器、校验输入并用 std 生成答案，
   只改了 std 时加 `--answers`。旧题没有生成器时先按题面补写，或把现有输入移到 `generator/manual/`；
   不要改动题面与 `spec.json` 的测试点来迁就生成器。
3. 本地验证：用下面的脚本编译与运行，它们会使用 `spec.json` 的编译选项，不要另外手写编译命令；
   std 跑样例与题面/附件一致；`python generator/validate_data.py <题目目录>` 必须全部合法，
   提示没有取到的上下界要补数据，确实取不到时在校验程序的变量名前或后加 `~`；
   `python generator/stress_test.py <题目目录>` 对拍 1 万轮（std vs brute），发现反例 → 修复 → 固化进 data/，
   错解用 `--source wrong_x.cpp` 寻找击杀数据。反例存在 `stress/`，不会自动进入 data/；可用
   `python generator/local_judge.py <题目目录> --source std/std.cpp` 逐点验证；
   击杀矩阵全绿，`FAIL` 一律视为题目基础设施错误，修复而非绕行。
   改动标程、数据或评测配置后，`check_problem.py` 会提示哪些结果已过期，打包前重跑这些检查。
4. **题面-生成器一致性（以题面规定为准）**：测试点表格点数（如 20/25 点）与每档数据范围，
   必须与生成器参数、`spec.json` 逐点对应；生成器/数据与题面冲突时，
   **修正生成器与数据以符合题面**（题面数值笔误例外，后者改题面）；打包前核对
   表格点数 == data 对数 == spec cases 数（`python tools/check_problem.py <题目目录>`，
   同时核对分值、时限、内存与样例；提示人工核对的要自己看一遍），
   并把数据修正/验证记录写进该题的 `VERIFICATION.md`。

5. **题目审查（可选）**：用户要求审查、打磨题面、评估难度或分析错解时，按 `specs/problem-review.md` 进行，用
   `algohone_review` 或 `python generator/review_problem.py <题目目录> --plan --items <各项>` 取得要求，审查后保存结果。
   用户要求盲审时选 `blind`：脚本只导出题面，必须交给没有看过这道题的独立审题者，看过标程或难度的会话不能代审。
   一次盲审多道题用 `python generator/blind_batch.py`，见 `specs/problem-review.md` 的“批量盲审”。
   它与第 7 节检查文字的 `blind_review.py` 不同。
   只提建议，修改前先得到用户同意。用户没有要求时不做，也不要因为没有审查而停下打包或发布。

# 5. 题面与样例

按 `specs/statement-style.md` 与预设的题面模板（缺省为 `templates/statement.md`）编写：模板增加的小节与固定文字要保留，结构固定、变量首次出现处标范围、**零做法提示**、
数据范围用总体保证 + 测试点表格 + 特殊性质定义；无"提示"小节放做法。

**包含哪些部分**由用户选择：新题按 `python generator/presets.py` 的“题面要写的部分”与“题面不写的部分”，单题按 `spec.json` 的 `statement`，见 `specs/statement-style.md` 第 6 节。
**误导向样例解释**只在用户开启时写，按预设的「误导向提示词」与第 7 节：每句话属实、不让题意有歧义，被引向的错解写进 `solutions` 与 `statement.trap` 并被数据卡住，题解点明陷阱。
没有自然的错解时告诉用户不适用。

**题面硬约束（2026-10-11 用户口径，必须 0 例外）：**
- 题面正文**禁止出现全角括号 `（）`**，也**禁止出现破折号 `——`**：约束、澄清、附件引用一律改写成
  逗号分句、独立句子或表格，不要用括号/破折号做解释或补充。
- **禁止答案提示**：不得出现"此时答案必为……""答案恒为……""答案至少为……""只需输出……"这类
  直接给出输出结论或量级的表述；特殊性质只描述**输入形态**，不揭示输出。
- 自检命令：`python generator/check_statement_style.py <题目目录>` 或 `--vol <卷目录>`，
  ERROR 必须为 0 才能打包；整卷 PDF 的题名头、附件引用与注意事项模板也已同步去掉括号。

样例机制：
- 样例 1-2 题面内联（小规模，覆盖不同分支）；**大样例不进题面**，随完整样例 zip
  （平铺 `1.in/1.out`、`2.in/2.out`、`3.in/3.out`，无大/小样例子目录、无 readme）
  放入 `additional_file/<英文题名>_samples.zip`（Hydro 导入为附加文件，不参与评测）；
  样例 3 及之后的大样例由生成器产出并满足对应档约束，答案由 std 生成并核验。
  按题通过、没有部分分的题目不提供大样例，避免公开测试点；用户要求时用 `--big-points` 指定。
- OJ 题面引用格式：`样例 3 及以后的样例见题目附件 [xxx_samples.zip](file://xxx_samples.zip)。其中样例 3 满足测试点 X, Y, Z 的约束。`
  HOJ 无 `file://` 附件机制：导入后需在 HOJ 后台把大样例放到可下载资源或说明中。

复杂背景故事/整卷交付（实战沉淀，规范见 `specs/story-statement.md`、`specs/story-design.md`）：
- 需要“大量背景故事 + 无效信息”包装时，正式定义段必须完整精确复述题意，
  【说明与澄清】只解释有歧义的概念（子序列、连续子段、路径含端点、是否允许重复等），
  **禁止**提示性内容（答案量级/64 位/答案至少为 1/只要求输出人数等）。
- 样例顺序固定：样例解释 1 紧跟样例 1 输出之后；样例 2 输出后接【样例 3】。
- 故事设计：`python generator/story_card.py`（故事卡 + 可直接粘贴的背景故事，
  模板 `templates/story-card.md`）；连续剧情/连载：`story.yaml` 剧本 +
  `python generator/story_continuity.py` 连续性检查（规范 `specs/story-serial.md`，模板 `templates/story.yaml`）。
- 整卷 PDF：`python generator/build_statement_pdf.py`，组织方式参考官方 CSP 试卷
  （封面信息表 + 注意事项 + 每题分页页眉页脚 + 样例行号 + 数据范围表）。
- Lemon 评测机比赛数据：`python generator/export_lemon.py`，输出 `<contest>.cdf`（LemonLime 比赛文件）、
  `data/<英文题名>/<英文题名><编号>.in/.out` 与 `source/std/`（std 选手）。
- spj/交互题样例验证：`python generator/validate_spj.py --problem <题目目录>`
  （标程应 100/100，故意错误程序应被击杀）；从描述一键出整场：
  `python generator/generate_contest.py --manifest contest.json`（自动应用 story-card、
  生成并检查 story.yaml，再调 build_contest 产出全套交付物）。
- 封面、注意事项与题目列表的样式取自预设，`build_statement_pdf.py`、`build_contest.py` 与 manifest 都可以用 `preset` 指定另一套。

# 6. 变式

用户要求变式时读取 `specs/variation-design.md`：从母题卡出发，只动 1-2 个轴，
重锁定知识点、**重设计测试点表格与特殊性质**、重做击杀矩阵，变式登记回母题卡。

# 7. 打包

0. **生成题目文件后先盲审**：`python generator/blind_review.py --problem <题目目录>`，
   审读题面/题解/spec 是否存在脱离上下文显得奇怪的表述（括号里带批次数字的注解、
   版本号相关内部措辞、内部术语泄漏、占位残留等），有问题先修再打包。
1. **Hydro 原生包**：`python generator/build_package.py <题目目录> --out <ID>.zip`；
   校验 `python generator/verify_package.py <ID>.zip`。
2. **HOJ 原生包**：`python generator/build_hoj_package.py <题目目录> --out <ID>-hoj.zip`；
   校验 `python generator/verify_hoj_package.py <ID>-hoj.zip`。
3. **其他 OJ**：`python generator/build_oj_package.py <题目目录> --target <OJ> --out <ID>-<OJ>.zip`，
   `<OJ>` 为 `syncoj` / `hustoj` / `qduoj` / `luogu` / `uoj` / `domjudge` / `dmoj`，生成时自动校验。
   输出中的 `[note]` 是导入后要手动处理的事项，必须转告用户；`[error]` 表示目标 OJ 不能正确评测这道题，
   不要通过删减 checker 或 subtask 绕过。各 OJ 的支持范围见 `generator/README.md`。这些 OJ 由用户在网页上导入，没有发布脚本。
4. 包内布局：
   - Hydro：`problem.yaml` + `problem.md` + `testdata/`（config.yaml + 数据）
     + `additional_file/`（含 `sample/` 中的样例） + `std/` + `solution/`
   - HOJ：`problem_<pid>.json` + `problem_<pid>/测试数据` + `problem_<pid>/info`
     （`info` 为官方导出必需：mode/judgeCaseMode/version/testCasesSize/testCases，
     每个测试点含 outputMd5/outputSize/allStrippedOutputMd5/EOFStrippedOutputMd5）
5. 校验必须全绿。
6. 完整样例与整卷交付（可选但推荐）：`python generator/package_samples.py --problems <题目录>...
   --story-dir <故事题面目录> --combined <汇总.zip>`（平铺 1/2/3 完整样例 zip 并更新题面引用）、
   `python generator/build_statement_pdf.py --problems <题目录>... --out paper.pdf`（官方风格整卷 PDF）、
   `python generator/export_lemon.py --contest <比赛名> --problems <题目录>... --out <目录>`（Lemon 数据，含 std 选手）、
   `python generator/build_contest.py --contest <比赛名> --problems <题目录>...`（一键产出完整样例 zip +
   整卷 PDF + 合并的题解 + Lemon（含 .cdf）+ 每题 Hydro/HOJ 包）、`python generator/generate_contest.py --manifest <contest.json>`
   （从比赛描述一键完成故事应用 + story.yaml 连续性 + 上述全部交付）。
   组题前按 `specs/problem-ideas.md` 第 4 节检查难度顺序与知识点分布。

7. **原题查重**（发布前，用户同意才做）：
   - 写 `similar.txt`：用一到三句话写抽象后的题意，只保留给定什么、求什么与关键限制。不写题名、背景故事、人物、比赛信息与样例，不从题面复制句子。
   - 用 `algohone_similar` 或 `python generator/find_similar.py <题目目录>` 检查，`[error]` 必须清零。检查只在本机进行，认不出剩下的背景故事，要自己再读一遍。
   - 把全文与目标网站展示给用户。**每次提交都要重新得到用户确认**，改过文字或换了网站也一样；用户没有回复时不得提交。
   - 默认由用户自己粘贴搜索。用户要求代为搜索时，只能提交确认过的那段文字，联网搜索也只能用它，不得附上题面、样例、数据或标程。
   - 逐一打开相似的题，比较输入、目标与限制，把结论（重复、相似或没有找到）与链接写进 `VERIFICATION.md`。没有找到不代表是新题。

# 8. 发布到 OJ

0. **代码发布前盲审**：`python generator/blind_review.py --release`，扫仓库用户面向文本，
   清除“括号里带批次数字的注解”“版本号相关内部措辞”等无上下文表述；问题清零后才进入发布流程。

## Hydro

1. 发题：`python hydro-bridge/publish_problem.py --problem-dir <题目目录> --base <实例> --user <账号> --hidden --dry-run`，
   用户确认计划后去掉 `--dry-run` 执行。凭据由用户写入环境变量 `HYDRO_PASSWORD` 或 `HYDRO_COOKIE`，不要写进聊天或命令行。
2. 建比赛：`python hydro-bridge/publish_contest.py --base <实例> --user <账号> --title <标题> --start <YYYY-MM-DDTHH:MM> --duration <小时> --rule oi --pids <编号>... --dry-run`，
   用户确认计划后去掉 `--dry-run` 执行；加选手 / 建团队：`manage_contest.py contest-add-users` / `group-update`。

3. 更新已发布的题目：`python hydro-bridge/update_problem.py --problem-dir <题目目录> --base <实例> --user <账号>`，
   把列出的差异、多出的文件与提醒给用户看。用户明确同意后，才能加 `--apply --expect <确认码>` 执行；
   `--delete-extra` 要另外得到同意。提示内容有变化时重新列出差异并再次确认，不要直接换用新的确认码。

发布与更新结束时会自动核对线上内容；结果为“核对发现有 N 处与本地不同”时，把差异告诉用户，不要自行覆盖。

## HOJ（HimitZH/HOJ）

1. 导入题目包：`python hoj-bridge/publish_problem.py --base <实例> --user <账号> --problem-dir <题目目录>`，凭据用环境变量 `HOJ_PASSWORD` 或 `HOJ_TOKEN`；
   或 `--zip <HOJ包.zip>`；`--direct` 走 admin API 直传（需 problem_admin/admin）。
2. 建比赛：`python hoj-bridge/publish_contest.py`，参数与 Hydro 相同，创建后默认对选手隐藏；同样先 `--dry-run`，用户确认后再执行。
3. 更新已发布的题目：`python hoj-bridge/update_problem.py`，用法与确认要求同 Hydro，编号参数为 `--problem-id`。HOJ 会删除线上多出的数据文件。
4. 用户要放进团队（班级、校队）时：先用 `publish_problem.py --list-teams` 列出可以管理的团队并与用户确认，再给上面三个脚本加 `--gid <团队 ID>`，发布题目还要加 `--direct`。
5. 完整管理：`python hoj-bridge/manage_hoj.py --help`，子命令覆盖题目、比赛、训练、用户、团队、公告、标签、重判、系统信息。
6. 发布后告知用户到网页核对题面渲染、特殊/交互程序与隐藏状态，并用标程提交一次。

## SyncOJ

1. 列出场次：`python syncoj-bridge/publish_problem.py --base <地址，管理端口默认 8000> --list-contests`，请用户选定目标场次。
   访问令牌由用户在 SyncOJ 后台签发并写入环境变量 `SYNCOJ_TOKEN`；提示服务器版本太旧时，改为构建 SyncOJ 题目包并请用户手动导入。
2. 预演：`... --contest <场次 id> --problem-dir <题目目录>... --dry-run`，把计划给用户看，确认后去掉 `--dry-run` 执行。
3. 脚本因场次已有同名题目或场次正在进行而停止时，说明后果并得到用户明确同意，才能加 `--allow-overwrite` 或 `--allow-running`。
4. SyncOJ 不保存题面、样例与附件，提醒用户另行分发。

## DOMjudge、QDUOJ 与 UOJ 社区版

1. 预演：`python oj-bridge/publish_problem.py --oj <domjudge|qduoj|uoj> --base <实例> --user <管理员> --problem-dir <题目目录> --hidden --dry-run`，
   把计划给用户看，确认后去掉 `--dry-run` 执行。密码由用户写入环境变量 `DOMJUDGE_PASSWORD`、`QDUOJ_PASSWORD` 或 `UOJ_PASSWORD`，也可以改用网页登录后的 Cookie（`DOMJUDGE_COOKIE` 等），这时不需要 `--user`。
2. UOJ 的编号由它分配，发布后把输出中的编号告诉用户。
3. 编号已存在时脚本会停止。要修改已有题目时，运行 `python oj-bridge/update_problem.py --oj … --problem-dir <题目目录> [--problem-id <编号>]`，把差异与提醒给用户看，
   得到用户明确同意后才能加 `--apply --expect <确认码>`。
4. 创建比赛：`python oj-bridge/publish_contest.py --oj … --title <标题> --start <时间> --duration <小时> --rule <赛制> --pids <编号>... --dry-run`，确认后去掉 `--dry-run`。
   DOMjudge 只有 `acm`，QDUOJ 有 `oi` 与 `acm`，UOJ 有 `oi` 与 `ioi`。

题目没有 `pid`、需要排号时，先用对应目录的 `list_ids.py`（登录参数与发布脚本相同）列出 OJ 上已有的编号，接着往后排，没有成组的编号时从 `P1001` 开始；把编号告诉用户，用户确认后再发布。UOJ 与 SyncOJ 不需要。

用户要求在 Hydro、HOJ 或 QDUOJ 上使用特定版本的语言时，用对应目录的 `list_languages.py` 列出 OJ 上的语言，发布时加 `--languages '{"submit": ["cpp"], "ids": {"cpp": ["C++ With O2"]}}'`。更新 Hydro 题目时要用同样的参数。用户在面板中设置的映射只用于面板中的发布。

用户也可以在管理面板中自行发布：「OJ」页用账号密码或 Cookie/Token 登录，「题目」页先预演再确认发布，「比赛」页同样方式创建比赛。

# 9. 管理面板与工具

出题系统的同一套操作有三个入口，题目、比赛计划与 OJ 档案共用一份数据：

- **MCP 工具**：由 `algohone` MCP 服务提供。根目录取自会话所在项目；提示无法确定根目录时，请用户在项目目录中启动会话，或为服务设置环境变量 `AHO_ROOT`。
- **管理面板**：DeepSeek Harness 的 Web GUI 侧边栏「算砚」；其他环境由用户运行 `npx @muyangplus/algohone panel`，在浏览器中打开同一个面板。
- **脚本**：下表的等价命令。

DeepSeek Harness 的会话工具只有 `algohone_status`，其余操作使用脚本或面板。

**会话内进度**：每完成一个阶段（题面、标程、数据、样例、题解、打包）调用一次 `algohone_status`，
把正在处理的题目的进度条原样展示给用户，例如 `apple  ■■■■□□ 4/6  待完成：题解、打包`。
进度取自题目目录中的文件，不代表评测、击杀矩阵与盲审已通过，这些结果要另外说明。

面板的主要标签页：**总览** 显示工作台根目录、插件版本、题目数与
`algohone` 技能注册状态；**题目** 扫描含 `spec.json` 的题目目录，提供检查、构建（Hydro、HOJ 与其他七种 OJ）、
本地评测、一键验题、重造数据、数据校验、自动对拍、发布与打开目录，并显示每道题的出题进度；**OJ** 管理 Hydro/HOJ/SyncOJ/DOMjudge/QDUOJ/UOJ 档案（`id`/`kind`/`name`/`base`/`user`/`credentialEnv`）、凭据、连接测试与登录检查；
**比赛** 保存比赛计划并一键构建，可以为一场比赛指定预设；**模板** 管理预设、知识点与难度；**环境** 把技能与 MCP 服务接入各个 agent；**帮助** 给出用法与安全边界。

面板、工具与脚本一一对应（路径相对本技能目录）：

| 面板动作 | MCP 工具 | 等价命令 |
|---|---|---|
| 检查 | `algohone_check` | `python tools/check_problem.py <题目目录>` |
| —（批量盲审） | — | `python generator/blind_batch.py <export、save 或 summary> <题库目录>` |
| —（批量检查） | — | `python generator/batch_check.py <题库目录>` |
| 构建 Hydro | `algohone_build` | `python generator/build_package.py <题目目录> --out <ID>.zip` |
| 构建 HOJ | `algohone_build` | `python generator/build_hoj_package.py <题目目录> --out <ID>-hoj.zip` |
| 构建其他 OJ | `algohone_build` | `python generator/build_oj_package.py <题目目录> --target <OJ> --out <ID>-<OJ>.zip` |
| 导入题目包 | `algohone_import` | `python generator/import_package.py <题目包> --out <目录>` |
| 数据校验 | `algohone_validate` | `python generator/validate_data.py <题目目录>` |
| 重造数据 | `algohone_generate` | `python generator/make_data.py <题目目录> [--answers]` |
| 自动对拍 | `algohone_stress` | `python generator/stress_test.py <题目目录> [--source <源码>] [--rounds <轮数>]` |
| 本地评测 | `algohone_judge` | `python generator/local_judge.py <题目目录> --source std/std.cpp --time <ms>` |
| 一键验题 | `algohone_verify` | `python generator/verify_solutions.py <题目目录>` |
| 原题查重 | `algohone_similar` | `python generator/find_similar.py <题目目录>`，只检查脱敏，不联网 |
| 题目审查 | `algohone_review` | `python generator/review_problem.py <题目目录> [--plan --items <各项>] [--out <盲审导出目录>] [--save <报告.json>]`，可选 |
| 环境体检 | `algohone_doctor` | `python tools/doctor.py` |
| 提交修改建议 | `algohone_propose` | `npx @muyangplus/algohone propose <JSON 文件>`，内容为 `{"kind", "items", "note"}`；只保存建议，用户在面板中确认后才写入，不要自己改这些内容 |
| 接收面板的指令 | `algohone_inbox`、`algohone_inbox_done` | `npx @muyangplus/algohone inbox wait`、`inbox done <编号>`；用户说“开始接收算砚的指令”时使用 |
| OJ 连接测试 | `algohone_oj_test` | 对档案 `base` 做 HTTP 可达性探测（只回显状态码与耗时，不发送凭据） |
| 登录检查 | 无 | `python hydro-bridge/publish_problem.py ... --check-login`（HOJ 用 `hoj-bridge/`，SyncOJ 用 `syncoj-bridge/`，其余用 `oj-bridge/`） |
| 发布 | 无 | 见第 8 节；面板必须先预演 |
| 核对与更新已发布的题目 | 无 | `python hydro-bridge/update_problem.py ...`（HOJ 用 `hoj-bridge/`），见第 8 节 |
| 查看预设与知识点 | `algohone_preset` | `python generator/presets.py [--preset <预设>] [--topics]` |
| 按条件选题 | `algohone_contest_pick` | `npx @muyangplus/algohone pick <题数>:<难度>:<知识点>... [--repeat]`，难度可以写等级名称 |
| 保存比赛计划 | `algohone_contest_save` | 选题时加 `--save <标题>` |
| 比赛一键构建 | `algohone_contest_build` | `python generator/build_contest.py --contest <标题> --problems <题目列表> --out dist/<id>` |
| 导出合并的题解 | `algohone_contest_solutions` | `python generator/merge_solutions.py --contest <标题> --problems <题目列表> --out dist/<id>`，缺题解的题要转告用户 |
| 赛后分析 | 无 | `python generator/analyze_contest.py <成绩表或 results.json> --problems <题目列表>`；从 Hydro、HOJ 取回成绩用各 bridge 的 `fetch_results.py` |

- 面板只是安全封装：路径限定在工作台 root 内，凭据只以环境变量名引用、不保存明文，批量/远程操作先 `--dry-run`。
- 面板不替代出题流程：产物与校验标准同 §5-§8，盲审与题面自检仍是打包前闸口。
- `algohone_status` 返回根目录、版本、题目与比赛等概况，用于确认工作台已就绪。
- 工具不提供发布：发布到 OJ 仍按 §8 执行脚本，并先取得用户确认。
- Host HTTP API：`GET /algohone/api/state`、`GET /algohone/api/problems`、
  `POST /algohone/api/action`；契约见 `src/api/contract.ts`，面板规范见 `specs/native-panel.md`。

# 10. 完成标准

- 知识点锁定记录在题卡，无超纲；难度系数 ≤ 目标级别上限（【10】仅 CTS）。
- 计分、读写方式与出题要求符合预设，或已说明用户要求的不同之处。
- 测试点表格与题面、生成器、评测配置三方一致，总分 100；击杀矩阵全绿（wrong 全部按预期击杀，
  std/brute 对拍无分歧，数据校验全部合法）；题面零做法提示，大样例以附件 zip 提供并在题面引用。
- 题目包 `verify_package.py` / `verify_hoj_package.py` 全绿；完整样例 zip 平铺 1/2/3、
  PDF 整卷 / Lemon 数据按需导出；（有实例时）题目已发布到 Hydro/HOJ，比赛已创建，链接已给出。

# 11. 安全与边界

- 不索要、不记录 Hydro/HOJ 密码；登录凭据只经命令行参数/环境变量/网页 Cookie。
- 数据生成器、编译、评测都在本机执行；不把陌生代码上传到非可信实例。
- HOJ `import-problem` 仅 root 可用；非 root 用 `--direct`（需 problem_admin/admin）。
- 时间限制以目标评测机（Linux / Hydro / HOJ）为准，本机 Windows 计时仅作参考。
- 对远程 OJ 的批量操作先 `--dry-run`。