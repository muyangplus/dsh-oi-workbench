# DOMjudge、QDUOJ 与 UOJ 对接（oj-bridge/）

本文说明怎样用脚本把题目发布到 DOMjudge、QDUOJ 或 UOJ 社区版。脚本只使用 Python 标准库。

- `publish_problem.py`：登录检查、预演、发布与覆盖
- `domjudge_api.py`、`qduoj_api.py`、`uoj_api.py`：各 OJ 的客户端
- `oj_session.py`：共用的 HTTP 会话，不跟随跳转

## 使用

密码只用环境变量提供：`DOMJUDGE_PASSWORD`、`QDUOJ_PASSWORD` 或 `UOJ_PASSWORD`。

```bash
export QDUOJ_PASSWORD='你的密码'

# 只检查能否登录并管理题目
python oj-bridge/publish_problem.py --oj qduoj --base https://oj.example.com --user 账号 --check-login

# 预演，确认后去掉 --dry-run
python oj-bridge/publish_problem.py --oj qduoj --base https://oj.example.com --user 账号 \
    --problem-dir apple --hidden --dry-run

# 覆盖已有题目；预演会登录，并显示将被覆盖的是哪一道
python oj-bridge/publish_problem.py --oj qduoj --base https://oj.example.com --user 账号 \
    --problem-dir apple --overwrite --dry-run
```

编号默认取 `spec.json` 的 `pid`，可以用 `--problem-id` 另外指定。编号已存在时脚本会停止，不会覆盖。
覆盖保留编号与可见性，不备份线上内容。

## 各 OJ 的差异

| | DOMjudge | QDUOJ | UOJ 社区版 |
|---|---|---|---|
| 使用的接口 | 公开的 API v4 | 后台网页的接口 | 网页表单，没有接口 |
| 账号 | admin 角色 | 能管理题目的管理员 | 超级管理员 |
| 编号 | 由你指定 | 由你指定 | 由 UOJ 分配，只在覆盖时填写 |
| `--hidden` | 不需要，加入比赛前参赛队看不到 | 有效 | 有效 |
| 发布后核对 | 题目在比赛中时核对标题、时限与数据组数 | 标题、时限、内存、可见性与全部数据 | 标题、题面、可见性与评测设置 |
| 附件 | 随包上传 | 需要另行提供 | 需要另行提供 |

题目包本身的限制见 `generator/README.md` 中的「其他 OJ」一节。

## 失败时怎样处理

| 情况 | 处理 |
|---|---|
| QDUOJ 账号开启了两步验证 | 换用没有开启的管理员账号 |
| UOJ 提示没有接受某一批数据 | 数据会分成约 1.8 MB 的几批上传；单个文件更大时，需要调大服务器 `php.ini` 的 `upload_max_filesize` 与 `post_max_size` |
| UOJ 提示已经新建了某个编号，但内容不完整 | 那道题是隐藏的。处理好原因后，加 `--overwrite --problem-id <编号>` 继续 |
| 提示请求可能已经生效 | 先到 OJ 网页核对，再决定是否重试 |

在本地搭建的 DOMjudge 9.0.3、QDUOJ（2021 年的镜像）与 UOJ 社区版（2019 年的镜像）上验证过。
改版的 UOJ 登录页或编辑页不同时，脚本会停止。
