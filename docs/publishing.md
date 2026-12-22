# 打包与发布

本文说明各 OJ 的支持范围，以及如何打包、导入和发布题目。文中的 `<技能目录>` 是 `skills/oi-workbench` 的实际位置。

## 支持范围

| OJ | 打包 | 发布 |
|---|---|---|
| Hydro | 支持 | 面板或脚本 |
| HOJ | 支持 | 面板或脚本 |
| SyncOJ | 支持，原生格式 | 在 SyncOJ 后台手动导入 |
| HUSTOJ、QDUOJ、洛谷、UOJ、DOMjudge、DMOJ | 支持，有功能差异 | 在 OJ 网页上手动导入 |

后六种 OJ 对题面、分值、捆绑测试点、checker 与交互题的支持各不相同，
见[生成器说明中的对照表](../skills/oi-workbench/generator/README.md#其他-ojbuild_oj_packagepy)。

除 SyncOJ 外，目前还没有在真实的 OJ 实例上验收，首次使用请先用一道隐藏题目试验。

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

在 SyncOJ 后台的比赛中导入这个 zip，格式会自动识别。传统题需要 SyncOJ 0.2.0 或更高版本；
交互题、函数交互题、提交答案题与非默认的比较方式需要 0.5.0 或更高版本，打包时会给出提示。
各项设置的对应关系见[生成器说明](../skills/oi-workbench/generator/README.md#syncoj)。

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

题目编号已经存在时脚本会停止，不会覆盖已有题目。

## 发布到 HOJ

```bash
export HOJ_PASSWORD='你的密码'

python <技能目录>/hoj-bridge/publish_problem.py --problem-dir apple \
    --base https://hoj.example.com --user 账号 --dry-run
```

- 默认使用后台导入接口，需要 root 权限。
- 没有 root 权限时加 `--direct`，需要题目管理员或管理员权限。`--hidden` 只在这种方式下有效。
- 已有网页 Token 时，设置 `HOJ_TOKEN` 即可，不需要账号与密码。

## 管理比赛与团队

| OJ | 脚本 | 说明 |
|---|---|---|
| Hydro | `hydro-bridge/manage_contest.py` | 创建比赛、添加选手、管理团队，见 [Hydro 对接](../skills/oi-workbench/hydro-bridge/README.md) |
| HOJ | `hoj-bridge/manage_hoj.py` | 题目、比赛、训练、用户、团队、公告、标签与重判，见 [HOJ 对接](../skills/oi-workbench/hoj-bridge/README.md) |

加 `--help` 查看子命令。

## 发布后核对

在 OJ 网页上确认：

- 题面、公式与样例显示正常；
- 测试点数量、分值、时限与内存正确；
- checker、交互程序与文件读写设置正确；
- 题目的隐藏状态符合预期；
- 用标程提交一次能得到满分。
