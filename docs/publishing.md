# 打包与发布

本文说明各 OJ 的支持范围，以及如何打包、导入和发布题目。文中的 `<技能目录>` 是 `skills/algohone` 的实际位置。

## 支持范围

| OJ | 打包 | 发布 |
|---|---|---|
| Hydro | 支持 | 面板或脚本 |
| HOJ | 支持 | 面板或脚本 |
| SyncOJ | 支持，原生格式 | 面板或脚本，也可以在 SyncOJ 后台手动导入 |
| HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge、DMOJ | 支持，有功能差异 | 在 OJ 网页上手动导入 |

后六种 OJ 对题面、分值、捆绑测试点、checker 与交互题的支持各不相同，
见[生成器说明中的对照表](../skills/algohone/generator/README.md#其他-ojbuild_oj_packagepy)。

Hydro 5.1.5、Hydro 4.19.1 与 HOJ 的发布、核对和更新已在本地搭建的实例上验证。
UOJ 社区版、QDUOJ、DOMjudge 9.0.3 与 DMOJ 评测机 4.1.0 的题目包也在本地导入并评测过，HUSTOJ 与洛谷还没有在真实实例上验收。
首次发布到自己的 OJ 时，请先用一道隐藏题目试验。

## 打包

在面板「题目」页选择目标 OJ 后点击构建，或运行脚本：

```bash
# Hydro
python <技能目录>/generator/build_package.py apple --out apple.zip
python <技能目录>/generator/verify_package.py apple.zip

# HOJ
python <技能目录>/generator/build_hoj_package.py apple --out apple-hoj.zip
python <技能目录>/generator/verify_hoj_package.py apple-hoj.zip

# 其他 OJ：syncoj、hustoj、qduoj、luogu、uoj、domjudge、dmoj
python <技能目录>/generator/build_oj_package.py apple --target luogu --out apple-luogu.zip
```

其他 OJ 的打包输出中：

- `[note]` 是导入后需要手动处理的事项，例如粘贴题面；
- `[error]` 表示目标 OJ 不能正确评测这道题，此时不会生成文件。

### SyncOJ

```bash
# 一道题
python <技能目录>/generator/build_oj_package.py apple --target syncoj --out apple-syncoj.zip

# 整场比赛合为一个包，按给出的顺序导入
python <技能目录>/generator/build_oj_package.py apple pear plum --target syncoj --out contest-syncoj.zip
```

发布方法见[发布到 SyncOJ](#发布到-syncoj)。也可以在 SyncOJ 后台的比赛中导入这个 zip，格式会自动识别。传统题需要 SyncOJ 0.2.0 或更高版本；
交互题、函数交互题、提交答案题与非默认的比较方式需要 0.5.0 或更高版本，打包时会给出提示。
各项设置的对应关系见[生成器说明](../skills/algohone/generator/README.md#syncoj)。

## 发布到 Hydro

凭据通过环境变量提供，不要写在命令行里：

```bash
export HYDRO_PASSWORD='你的密码'

# 只检查能否登录
python <技能目录>/hydro-bridge/publish_problem.py \
    --base https://hydro.example.com --user 账号 --check-login

# 先预演，确认后去掉 --dry-run
python <技能目录>/hydro-bridge/publish_problem.py --problem-dir apple \
    --base https://hydro.example.com --user 账号 --hidden --dry-run
```

PowerShell 中设置环境变量的写法是 `$env:HYDRO_PASSWORD = "你的密码"`。
也可以用网页登录后的 Cookie，变量名为 `HYDRO_COOKIE`。

题目编号已经存在时脚本会停止，不会覆盖已有题目。要修改已发布的题目，见[更新已发布的题目](#更新已发布的题目)。

## 发布到 HOJ

```bash
export HOJ_PASSWORD='你的密码'

python <技能目录>/hoj-bridge/publish_problem.py --problem-dir apple \
    --base https://hoj.example.com --user 账号 --dry-run
```

- 默认使用后台导入接口，需要 root 权限。
- 没有 root 权限时加 `--direct`，需要题目管理员或管理员权限。`--hidden` 只在这种方式下有效。
- 已有网页 Token 时，设置 `HOJ_TOKEN` 即可，不需要账号与密码。

## 更新已发布的题目

修改题面、设置或数据之后，可以直接更新 Hydro 与 HOJ 上的原题。在面板的「发布到 OJ」中：

1. 填写题目编号，留空时使用 `spec.json` 的 `pid`；
2. 点击「核对线上题目」，工作台取回线上内容并列出与本地的差异，这一步不改动线上；
3. 看过差异后点击「确认更新」。更新结束后会再核对一次。

也可以使用脚本，两个 OJ 的脚本同名，编号参数分别是 `--pid`（Hydro）与 `--problem-id`（HOJ）：

```bash
# 列出差异，最后给出确认码
python <技能目录>/hydro-bridge/update_problem.py --problem-dir apple \
    --base https://hydro.example.com --user 账号

# 确认后更新
python <技能目录>/hydro-bridge/update_problem.py --problem-dir apple \
    --base https://hydro.example.com --user 账号 --apply --expect <确认码>
```

- 确认码对应当时看到的差异。之后线上或本地又有改动时，更新会停止，需要重新核对。
- 编号、可见性、提交记录，以及只在网页上设置的内容（例如允许的语言、其他语言的题面）保持不变。
- 本地没有写的标签、难度等设置不参与比较，也不会被清空。
- 线上多出的测试数据，Hydro 默认保留，可以勾选删除（脚本用 `--delete-extra`）；HOJ 整套替换数据，一定会删除。
- 更新前，会被改动的线上内容备份到 `~/.algohone/backups`，不会自动清理。
- 已有的提交不会自动重测，需要时请在 OJ 上重测。
- 题目用在比赛中时会给出提醒，更新会立即影响比赛。

> 用 0.5.1 或更早版本发布到 Hydro 的题目，如果有 `sample/` 目录，样例会覆盖同名的测试点（通常是第 1、2 个）。
> 请用「核对线上题目」检查这些题目，再更新。Hydro 5 之前的版本还会忽略发布时的「对选手隐藏」，请到网页确认可见性。

## 创建比赛

在面板的「比赛」页创建比赛时，还没有从这里发布过的题目会列出来，预演后可以一次全部发布，发布时对选手隐藏。
中途有一道失败时会停下，已经发布的不受影响，处理后再次点击只发布剩下的。

题目发布之后，可以在同一页创建比赛，或直接运行脚本。Hydro 与 HOJ 各有一个同名脚本，参数相同：

```bash
# 先预演，确认后去掉 --dry-run
python <技能目录>/hydro-bridge/publish_contest.py \
    --base https://hydro.example.com --user 账号 \
    --title 模拟赛 --start 2026-03-01T08:30 --duration 3.5 --rule oi \
    --pids T1 T2 T3 --dry-run
```

- 有一道题在 OJ 上找不到时，不会创建比赛。
- 赛制：Hydro 支持 `oi`、`ioi`、`acm` 等，HOJ 支持 `oi` 与 `acm`。在面板中默认选中比赛所用[模板预设](authoring.md#模板预设)的赛制。
- 比赛说明：在面板中按预设的「比赛说明」填写，预演时可以看到全文；脚本用 `--content` 指定。
- 开始时间：Hydro 按账号设置的时区理解，HOJ 按运行脚本的电脑的时区理解。
- HOJ 比赛创建后默认对选手隐藏，核对后在后台打开。Hydro 比赛创建后会出现在比赛列表中。
- HOJ 会把加入比赛的题目改为「仅比赛」可见，原来公开的题目也不能再从题库打开。赛后要公开，请在后台修改。
- 加题中途失败时，已创建的比赛会留在 OJ 上，错误信息中有它的编号，请到网页补齐，不要直接重试。

## 发布到 SyncOJ

准备工作在 SyncOJ 后台进行：

1. 新建场次，SyncOJ 的题目属于一个场次；
2. 在「评测」→「题目」卡片 →「访问令牌」→「签发」中填写名称、场次与有效期。令牌只显示一次。

访问令牌从 SyncOJ 0.6.0 的下一个版本开始提供。服务器版本太旧时，发布会停止并提示升级，此时可以手动导入题目包。

然后在面板中：

1. 在「OJ」页新增 SyncOJ 连接，地址用管理端口（默认 8000），并填入访问令牌；
2. 在「题目」页发布一道题，或在「比赛」页发布整场，点击「读取场次」后选择目标场次；
3. 点击「预演」，核对题目标识、测试点数与总分，再确认发布。

场次中已有同名题目，或场次正在进行时，要分别勾选确认。覆盖会替换原来的数据与评测设置。

也可以使用脚本：

```bash
export SYNCOJ_TOKEN='syncoj_……'
python <技能目录>/syncoj-bridge/publish_problem.py --base http://192.168.1.10:8000 --list-contests
python <技能目录>/syncoj-bridge/publish_problem.py --base http://192.168.1.10:8000 \
    --contest 3 --problem-dir apple pear --dry-run
```

- 预演会上传题目包，SyncOJ 只暂存文件，不改动场次。
- 一次发布的题目全部写入，或全部不写入。
- SyncOJ 默认使用 HTTP，令牌以明文传输，只在可信的内网中使用，并给令牌限定场次与较短的有效期。
- SyncOJ 不保存题面、样例与附件，请另行分发。

## 赛后分析

比赛结束后，在面板「比赛」页选中比赛计划，在「赛后分析」中选择成绩来源并点击「开始分析」。
结果包括每题的平均分、中位数、标准差、得分分布与区分度，以及偏难、偏易或没有拉开差距的题目、测试点与子任务。

| OJ | 直接读取 | 导入成绩表格 |
|---|---|---|
| Hydro | 每题得分与逐点结果 | 比赛成绩表导出的 CSV，只有每题得分 |
| HOJ | 每题得分与逐点结果，题目需要公开测试点结果 | 比赛榜单导出的 xlsx，只有每题得分 |
| SyncOJ | 不支持，访问令牌不能读取成绩 | 「成绩」页导出的 CSV，只有每题得分 |
| 其他 | 不支持 | 按下面的格式整理成 CSV 或 xlsx |

直接读取时，凭据要有查看成绩与全部提交的权限。读取功能只用模拟服务测试过，尚未在真实的 Hydro 与 HOJ 上验收。

成绩表格的格式：

- 第一行是列名，每行一名选手，每题一列得分。没有提交的留空，不要写 0。
- 题目列的数量要与比赛计划一致。列名与题目编号或目录名相同时按名称对应，否则按比赛顺序对应。
- 需要逐点结果时，为每个测试点加一列，列名为 `<题目列名>#<序号>`，例如 `T1#1`，通过写 `1`，没有通过写 `0`。
- 旧版 `.xls` 请另存为 `.xlsx`。ACM 赛制的榜单没有得分，不能分析。

也可以使用脚本：

```bash
# 从 OJ 取回成绩；HOJ 使用 hoj-bridge 中的同名脚本
python <技能目录>/hydro-bridge/fetch_results.py --base https://hydro.example.com --user 账号 \
    --contest <比赛网址或 id> --out results.json

# 分析取回的成绩或成绩表格
python <技能目录>/generator/analyze_contest.py results.json --problems apple pear plum
```

- 区分度是这道题的得分与其他题总分的相关系数，越接近 1，越能区分水平不同的选手。
- 没有提交任何题目的选手不计入。参赛不足 10 人时只给出统计，不判断难易。
- 取回的 `results.json` 与面板保存的结果都不含选手姓名与账号。

## 管理比赛与团队

| OJ | 脚本 | 说明 |
|---|---|---|
| Hydro | `hydro-bridge/manage_contest.py` | 添加选手、管理团队，也可以创建带更多选项的比赛，见 [Hydro 对接](../skills/algohone/hydro-bridge/README.md) |
| HOJ | `hoj-bridge/manage_hoj.py` | 题目、比赛、训练、用户、团队、公告、标签与重判，见 [HOJ 对接](../skills/algohone/hoj-bridge/README.md) |

加 `--help` 查看子命令。

## 发布后核对

发布到 Hydro 与 HOJ 之后，工作台会自动取回题目，与本地比较题面、时限、内存、分值与全部测试数据，并显示可见性。
有不同时会列出，但不会自动修改。自动核对没有完成时，发布仍然有效，可以稍后点击「核对线上题目」。

自动核对不能代替下面的检查，请在 OJ 网页上确认：

- 题面、公式与样例显示正常；
- checker 与交互程序能够编译；
- 题目的隐藏状态符合预期；
- 用标程提交一次能得到满分。
