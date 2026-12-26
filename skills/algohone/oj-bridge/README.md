# DOMjudge、QDUOJ 与 UOJ 对接（oj-bridge/）

本文说明怎样用脚本在 DOMjudge、QDUOJ 与 UOJ 社区版上发布、核对、更新题目和创建比赛。脚本只使用 Python 标准库。

- `publish_problem.py`：登录检查、预演与发布
- `update_problem.py`：核对线上题目，确认后更新
- `list_ids.py`：列出已有的题目编号，用来给新题目排号
- `list_languages.py`：列出 QDUOJ 上可以提交的语言，发布时用 `--languages` 指定本地语言对应哪些，格式见 `generator/oj_languages.py`。DOMjudge 与 UOJ 不能随题目写入允许的语言
- `publish_contest.py`：用已经发布的题目创建比赛
- `remote_problem.py`：取回线上题目并与本地比较，供前两个脚本使用
- `domjudge_api.py`、`qduoj_api.py`、`uoj_api.py`：各 OJ 的客户端
- `oj_session.py`：共用的 HTTP 会话，不跟随跳转

## 使用

密码只用环境变量提供：`DOMJUDGE_PASSWORD`、`QDUOJ_PASSWORD` 或 `UOJ_PASSWORD`。
也可以改用网页登录后的 Cookie：`DOMJUDGE_COOKIE`、`QDUOJ_COOKIE` 或 `UOJ_COOKIE`，这时不需要 `--user`。DOMjudge 的 Cookie 约半小时不用就会失效。

```bash
export QDUOJ_PASSWORD='你的密码'

# 只检查能否登录并管理题目
python oj-bridge/publish_problem.py --oj qduoj --base https://oj.example.com --user 账号 --check-login

# 预演，确认后去掉 --dry-run
python oj-bridge/publish_problem.py --oj qduoj --base https://oj.example.com --user 账号 \
    --problem-dir apple --hidden --dry-run

# 核对线上题目，列出差异并给出确认码；确认后加 --apply --expect <确认码>
python oj-bridge/update_problem.py --oj qduoj --base https://oj.example.com --user 账号 --problem-dir apple

# 创建比赛，确认后去掉 --dry-run
python oj-bridge/publish_contest.py --oj qduoj --base https://oj.example.com --user 账号 \
    --title 模拟赛 --start 2026-03-01T08:30 --duration 3.5 --rule oi --pids T1 T2 T3 --dry-run
```

编号默认取 `spec.json` 的 `pid`，可以用 `--problem-id` 另外指定。编号已存在时发布会停止，不会覆盖。
更新保留编号与可见性，先把线上内容备份到 `~/.algohone/backups`，已有提交不会自动重测。
创建比赛前会查找全部题目，有一道找不到就不创建。开始时间按运行脚本的电脑的时区理解。

## 各 OJ 的差异

| | DOMjudge | QDUOJ | UOJ 社区版 |
|---|---|---|---|
| 使用的接口 | 公开的 API v4，取回题目时用网页上的导出 | 后台网页的接口 | 网页表单，没有接口 |
| 账号 | admin 角色 | 能管理题目的管理员 | 超级管理员 |
| 编号 | 由你指定 | 由你指定 | 由 UOJ 分配，只在核对与更新时填写 |
| `--hidden` | 不需要，加入比赛前参赛队看不到 | 有效 | 有效 |
| 核对的内容 | 标题、时限、内存、题面、checker 与全部数据 | 标题、时限、内存、题面、样例、标签、分值与全部数据 | 标题、标签、题面、评测配置与数据。网页只显示每个文件的开头，较大的文件靠写在 `problem.conf` 中的摘要核对 |
| 备份的内容 | 完整的题目包 | 题目设置与全部数据 | 标题、题面与评测配置，没有测试数据 |
| 比赛赛制 | `acm` | `oi`、`acm`，要与题目相同 | `oi`、`ioi` |
| 比赛创建后 | 开始前一小时起参赛队可见 | 对选手隐藏 | 立即出现在比赛列表，不计 rating |
| 比赛中的题目 | 就是题库中的题目，更新会立即影响比赛 | 是副本，更新原题不会改动 | 就是题库中的题目，按编号从小到大排列 |
| 附件 | 随包上传 | 需要另行提供 | 需要另行提供 |

题目包本身的限制见 `generator/README.md` 中的「其他 OJ」一节。

## 失败时怎样处理

| 情况 | 处理 |
|---|---|
| QDUOJ 账号开启了两步验证 | 改用网页登录后的 Cookie |
| UOJ 提示没有接受某一批数据 | 数据会分成约 1.8 MB 的几批上传；单个文件更大时，需要调大服务器 `php.ini` 的 `upload_max_filesize` 与 `post_max_size` |
| UOJ 提示已经新建了某个编号，但内容不完整 | 那道题是隐藏的。处理好原因后，用 `update_problem.py --problem-id <编号>` 继续 |
| 提示比赛已创建，但题目没有全部加入 | 按错误信息中的地址到网页补齐，不要直接重试，否则会多出一场比赛 |
| 提示请求可能已经生效 | 先到 OJ 网页核对，再决定是否重试 |

在本地搭建的 DOMjudge 9.0.3、QDUOJ（2021 年的镜像）与 UOJ 社区版（2019 年的镜像）上验证过。
改版的 UOJ 登录页、编辑页或比赛页不同时，脚本会停止。
