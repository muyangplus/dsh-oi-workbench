# 打包与发布

本文说明各 OJ 的支持范围，以及怎样打包、发布和更新题目。创建比赛与赛后分析见[整场比赛](contests.md)。
命令中的 `apple` 是题目目录，`<技能目录>` 的位置见[技能目录在哪里](installation.md#技能目录在哪里)。

## 支持范围

| OJ | 打包 | 发布 |
|---|---|---|
| Hydro | 支持 | 面板或脚本 |
| HOJ | 支持 | 面板或脚本 |
| SyncOJ | 支持，原生格式 | 面板或脚本，也可以在 SyncOJ 后台手动导入 |
| DOMjudge、QDUOJ、UOJ 社区版 | 支持，有功能差异 | 面板或脚本，也可以在 OJ 网页上手动导入 |
| HUSTOJ、洛谷、DMOJ | 支持，有功能差异 | 在 OJ 网页上手动导入 |

除 Hydro 与 HOJ 外，各 OJ 对题面、分值、捆绑计分、checker 与交互题的支持各不相同，
见[生成器说明中的对照表](../skills/algohone/generator/README.md#其他-ojbuild_oj_packagepy)。

### 验证情况

| OJ | 在哪里验证过 |
|---|---|
| Hydro 5.1.5、4.19.1 与 HOJ | 发布、核对、更新与创建比赛，在本地搭建的实例上验证，没有在正式站点上验收 |
| HOJ 的团队 | 在团队内发布、核对、更新与创建比赛，在本地搭建的实例（2024 年 4 月版）上验证，没有提交代码评测 |
| SyncOJ | 题目包在 0.6.0 的测试实例上验收 |
| DOMjudge 9.0.3、QDUOJ、UOJ 社区版 | 发布、核对、更新与创建比赛，在本地搭建的实例上验证。QDUOJ 与 UOJ 分别是 2021 年与 2019 年的镜像，没有在正式站点上验收 |
| DMOJ 评测机 4.1.0 | 题目包在本地搭建的实例上评测 |
| HUSTOJ、洛谷 | 没有在真实实例上验收 |

首次发布到自己的 OJ 时，请先用一道对选手隐藏的题目试验，并到网页上核对。

## 打包

在面板「题目」页选择目标 OJ 后点击构建，或运行 `algohone build apple --target <OJ>`。也可以直接运行脚本，打包后再校验一次：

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

打包到其他 OJ 时，留意输出中的两种标记：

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

### 语言时限与编译选项

本地按 `spec.json` 的 [`timeFactors` 与 `compile.cpp`](spec.md#限制与读写) 评测，OJ 上不一定能写成一样，打包时会用 `[note]` 说明没有写入的部分：

| OJ | 各语言的时限 | C++ 标准与优化级别 |
|---|---|---|
| Hydro | 写入题目包 | 由选手提交时选择 |
| HOJ | 固定为 C 与 C++ 以外的语言给 2 倍时限与内存，不能修改 | C++14、17、20 配合 `-O0` 或 `-O2` 时，把对应的语言加进允许提交的语言 |
| SyncOJ | 只有 C 与 C++，没有差别 | 写入题目包 |
| HUSTOJ、DOMjudge | 由服务器的设置决定 | 由服务器的设置决定 |
| QDUOJ、洛谷、UOJ、DMOJ | 由 OJ 决定 | 由 OJ 或选手选择 |

HOJ 默认只允许名为 `C++` 的语言，它是不开优化的 C++14。需要 `-O2` 时，在 `languages` 中写 `["C++ With O2"]`，或在面板中给连接设置[语言映射](panel.md#语言映射)。

导出到 LemonLime 时按 `compile.cpp` 选择编译配置，例如「C++20 O2」。LemonLime 的编译器设置中要有同名的配置。

## 发布到 Hydro

在面板中发布 Hydro 与 HOJ 题目的步骤见[连接 OJ 并发布](panel.md#连接-oj-并发布)。下面是脚本用法。凭据通过环境变量提供，不要写在命令行里：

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

- 脚本默认使用后台导入接口，需要 root 权限。
- 没有 root 权限时加 `--direct`，需要题目管理员或管理员权限。`--hidden` 只在这种方式下有效。面板使用的就是这种方式。
- 已有网页 Token 时，设置 `HOJ_TOKEN` 即可，不需要账号与密码。

### 发布到团队

团队中的题目只有团队成员能看到，适合班级或校队使用。账号只要是团队管理员，不需要后台权限。

在面板中点击「读取团队」，再从「放在」中选择团队。也可以用脚本，团队 ID 是团队网址 `/group/` 后面的数字：

```bash
# 列出可以管理的团队
python <技能目录>/hoj-bridge/publish_problem.py --list-teams \
    --base https://hoj.example.com --user 账号

# 发布到团队，先预演，确认后去掉 --dry-run
python <技能目录>/hoj-bridge/publish_problem.py --problem-dir apple --direct --gid 1000 \
    --base https://hoj.example.com --user 账号 --dry-run
```

- HOJ 会在编号前面加上团队简称。简称是 `CLASS1` 时，`T1` 在网页上显示为 `CLASS1T1`。之后核对、更新与创建比赛时，两种写法都可以。
- 勾选「对选手隐藏」后，团队的普通成员也看不到题目。
- 同一道题可以同时发布在全站与团队中，工作台分别记录。
- 更新团队中别人创建的题目，需要团队的创建者或 HOJ 管理员来操作。
- 创建团队比赛见[整场比赛](contests.md#hoj-的团队比赛)。

## 发布到 SyncOJ

先在 SyncOJ 后台准备：

1. 新建场次，SyncOJ 的每道题都属于一个场次；
2. 在「评测」→「题目」卡片 →「访问令牌」→「签发」中填写名称、场次与有效期。令牌只显示一次。

访问令牌需要 SyncOJ 0.7.0 或更高版本。服务器版本太旧时，发布会停止并提示升级，此时可以手动导入题目包。

然后在面板中：

1. 在「OJ」页新增 SyncOJ 连接，地址用管理端口（默认 8000），并填入访问令牌，或用管理员账号密码登录，由工作台签发令牌；
2. 在「题目」页发布一道题，或在「比赛」页发布整场，点击「读取场次」后选择目标场次；
3. 点击「预演」，核对题目标识、测试点数与总分，再确认发布。

场次中已有同名题目，或场次正在进行时，要分别勾选确认。覆盖会替换原来的数据与评测设置。

也可以运行脚本：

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

## 发布到 DOMjudge、QDUOJ 或 UOJ

需要能管理题目的账号：

| OJ | 账号 | 发布后 |
|---|---|---|
| DOMjudge | 有 admin 角色 | 题目在题库中，加入比赛之前参赛队看不到 |
| QDUOJ | 管理员，并且能管理题目。开启两步验证的账号只能用 Cookie | 默认隐藏 |
| UOJ 社区版 | 超级管理员 | 默认隐藏，编号由 UOJ 分配 |

在面板中：

1. 在「OJ」页新增连接，填写首页地址，用账号密码登录，或粘贴登录信息，见[登录方式](panel.md#登录方式)；
2. 在「题目」页的「发布」中选择这个连接，点击「预演」，再确认发布。

要修改已经发布的题目，见[更新已发布的题目](#更新已发布的题目)；创建比赛见[整场比赛](contests.md#创建比赛)。

也可以运行脚本：

```bash
export DOMJUDGE_PASSWORD='你的密码'     # QDUOJ 用 QDUOJ_PASSWORD，UOJ 用 UOJ_PASSWORD
python <技能目录>/oj-bridge/publish_problem.py --oj domjudge \
    --base https://judge.example.com --user 账号 --problem-dir apple --dry-run
```

- 也可以用网页登录后的 Cookie，变量名为 `DOMJUDGE_COOKIE`、`QDUOJ_COOKIE` 或 `UOJ_COOKIE`，这时不需要 `--user`。
- QDUOJ 不支持带 checker、捆绑计分的题目与交互题，打包时会报错。DOMjudge 没有部分分。
- 分值、公式与附件的支持范围见[生成器说明](../skills/algohone/generator/README.md#其他-ojbuild_oj_packagepy)。
- 不支持读取这些 OJ 的成绩，请在 OJ 网页上导出。
- 各 OJ 的版本差异与失败时的处理见[对接说明](../skills/algohone/oj-bridge/README.md)。

## 发布后核对

发布到 SyncOJ 以外的 OJ 之后，工作台会自动取回题目，与本地比较题面、时限、内存、分值与全部测试数据，并显示可见性。
有不同时会列出，但不会自动修改。自动核对没有完成时，发布仍然有效，可以稍后点击「核对线上题目」。

自动核对不能代替人工检查，请在 OJ 网页上确认：

- 题面、公式与样例显示正常；
- checker 与交互程序能够编译；
- 题目的可见性符合预期；
- 用标程提交一次，能得到满分。

## 更新已发布的题目

修改题面、设置或数据之后，可以直接更新 OJ 上的原题，SyncOJ 除外。在面板的「发布到 OJ」中：

1. 从这里发布过的题目会使用当时的编号。其他题目填写编号，留空时使用 `spec.json` 的 `pid`，UOJ 必须填写；
2. HOJ 的团队题目，先在「放在」中选择团队，脚本用 `--gid`；
3. 点击「核对线上题目」，工作台取回线上内容并列出与本地的差异，这一步不改动线上；
4. 看过差异后点击「确认更新」。更新结束后会再核对一次。

也可以运行脚本。各 OJ 的脚本同名，编号参数在 Hydro 是 `--pid`，在其他 OJ 是 `--problem-id`；
DOMjudge、QDUOJ 与 UOJ 的脚本在 `oj-bridge/`，还要写明 `--oj`：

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
- 线上多出的测试数据，Hydro 默认保留，可以勾选删除（脚本用 `--delete-extra`）；其他 OJ 整套替换数据，一定会删除。
- 更新前，会被改动的线上内容备份到 `~/.algohone/backups`，不会自动清理。UOJ 不提供数据下载，备份中没有测试数据。
- DOMjudge 的题目已经在比赛中时，更新会立即影响比赛。QDUOJ 的比赛用的是题目的副本，更新原题不会改动副本。核对时都会提示。
- UOJ 的网页只显示每个数据文件的开头。工作台发布或更新时会在 `problem.conf` 中写入数据摘要 `algohone_sha256`，用来发现较大文件中的改动；
  从未由 0.7.0 及以后的版本发布或更新过的题目没有摘要，核对时会提示哪些文件只比较了开头。
- 已有的提交不会自动重测，需要时请在 OJ 上重测。
- 题目正用在比赛中时会给出提醒，因为更新会立即影响比赛。

> 用 0.5.1 或更早版本发布到 Hydro 的题目，如果有 `sample/` 目录，样例会覆盖同名的测试点（通常是第 1、2 个）。
> 请用「核对线上题目」检查这些题目，再更新。Hydro 5 之前的版本还会忽略发布时的「对选手隐藏」，请到网页确认可见性。

## 管理比赛与团队

| OJ | 脚本 | 说明 |
|---|---|---|
| Hydro | `hydro-bridge/manage_contest.py` | 添加选手、管理团队，也可以创建带更多选项的比赛，见 [Hydro 对接](../skills/algohone/hydro-bridge/README.md) |
| HOJ | `hoj-bridge/manage_hoj.py` | 题目、比赛、训练、用户、团队、公告、标签与重判，见 [HOJ 对接](../skills/algohone/hoj-bridge/README.md) |

加 `--help` 查看子命令。
