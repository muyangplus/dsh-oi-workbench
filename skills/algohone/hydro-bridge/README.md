# Hydro 对接（hydro-bridge/）

本文说明怎样通过 Hydro 的 HTTP 接口管理题目、比赛与团队。

所有端点与字段均来自
Hydro 官方源码（`packages/hydrooj/src/handler/*.ts`、`packages/ui-default/components/upload.tsx`）。

## 端点速查（均带 `/d/{domain}/` 前缀，默认 system 域）

| 操作 | 方法与路径 | 关键字段 |
|---|---|---|
| 登录 | `POST /d/{domain}/login` | uname, password |
| 创建题目 | `POST /d/{domain}/problem/create` | title, content, pid?, hidden, difficulty, tag |
| 编辑题目 | `POST /d/{domain}/p/{pid}/edit` | 同上 |
| 导入题目包 | `POST /d/{domain}/problem/import/hydro` (multipart) | file, hidden? |
| 上传数据（zip 会去掉目录层级，数据须在 zip 根目录） | `POST /d/{domain}/p/{pid}/files` (multipart) | operation=upload_file, file, type=testdata |
| 题目数据列表 | `GET /d/{domain}/p/{pid}/files` | — |
| 取得文件下载地址 | `POST /d/{domain}/p/{pid}/files` (JSON) | operation=get_links, type, files |
| 删除文件 | `POST /d/{domain}/p/{pid}/files` (JSON) | operation=delete_files, type, files |
| 创建比赛 | `POST /d/{domain}/contest/create` | operation=update, beginAtDate, beginAtTime, duration, title, rule, pids |
| 编辑比赛 | `POST /d/{domain}/contest/{tid}/edit` | 同上 |
| 比赛加人 | `POST /d/{domain}/contest/{tid}/user` | operation=addUser, uids |
| 比赛移人 | `POST /d/{domain}/contest/{tid}/user` | operation=removeUser, uid |
| 比赛成绩表 | `GET /d/{domain}/contest/{tid}/scoreboard` | — |
| 逐点结果 | `GET /d/{domain}/record/{rid}` | — |
| 创建/更新团队 | `POST /d/{domain}/domain/group` | operation=update, name, uids |
| 删除团队 | `POST /d/{domain}/domain/group` | operation=del, name |
| 团队列表 | `GET /d/{domain}/domain/group` | — |

> 比赛 `rule` 取值（源码 model/contest.ts RULES）：`acm`、`oi`、`ioi`、`strictioi`、`homework`、`ledo`。
> OI 部分分比赛用 `rule=oi`。
> 请求体中的 `operation` 决定调用哪个 handler 方法（update/del/addUser/removeUser/uploadFile）。

## 文件

- `hydro_api.py` —— HydroClient 类（登录、题目、比赛、团队，纯标准库）
- `publish_problem.py` —— 发布题目目录或题目包 zip 到 Hydro（走官方导入接口，导入后取回内容核对）
- `update_problem.py` —— 列出已发布题目与本地的差异，确认后更新
- `list_ids.py` —— 列出已有的题目编号，用来给新题目排号
- `list_languages.py` —— 列出可以提交的语言，发布时用 `--languages` 指定本地语言对应哪些，格式见 `generator/oj_languages.py`
- `remote_problem.py` —— 取回、比较与更新的实现，供上面两个脚本使用
- `publish_contest.py` —— 创建比赛并加入已发布的题目
- `fetch_results.py` —— 取回比赛的每题得分与逐点结果，供 `generator/analyze_contest.py` 分析，输出不含选手信息
- `manage_contest.py` —— 建比赛/加选手/建团队（命令行，选项更多）

## 使用示例

```bash
# 凭据用环境变量提供；网页登录后也可以改用 HYDRO_COOKIE
export HYDRO_PASSWORD='你的密码'

# 只确认能否登录，不发布
python hydro-bridge/publish_problem.py --base https://hydro.example.com --user root --check-login

# 先预演，再发布；--hidden 导入为隐藏题目
python hydro-bridge/publish_problem.py --problem-dir examples/demo --base https://hydro.example.com --user root --hidden --dry-run
python hydro-bridge/publish_problem.py --problem-dir examples/demo --base https://hydro.example.com --user root --hidden

# 列出线上题目与本地的差异；确认后加 --apply --expect <确认码> 更新
python hydro-bridge/update_problem.py --problem-dir examples/demo --base https://hydro.example.com --user root

# 建 OI 比赛并加入已发布的题目；先预演，确认后去掉 --dry-run
python hydro-bridge/publish_contest.py --base https://hydro.example.com --user root \
  --title "OI 模拟赛" --start 2026-03-01T08:30 --duration 3.5 --rule oi --pids T1 T2 T3 --dry-run

# 需要计入 rating、封榜等选项时
python hydro-bridge/manage_contest.py contest-create --base https://hydro.example.com --user root \
  --title "OI 模拟赛" --date 2026-03-01 --time 08:30 --duration 3.5 --rule oi --pids T1,T2,T3 --rated

# 加选手
python hydro-bridge/manage_contest.py contest-add-users --base ... --user ... \
  --tid <比赛id> --uids 2,3,4

# 建团队
python hydro-bridge/manage_contest.py group-update --base ... --user ... \
  --name "高一集训队" --uids 2,3,4
```

## 安全提示

- **不要在命令行明文写密码**（会进 shell 历史）；脚本读取环境变量 `HYDRO_PASSWORD` 或 `HYDRO_COOKIE`（网页登录后复制 Cookie）。
- 编号已存在时脚本会停止：Hydro 的导入接口遇到重复编号会静默改用自动编号，造成重复题目。
- 登录接口有速率限制（60 秒 30 次 / 每账号 5 次），批量操作请串行。
- 编辑题目时 Hydro 会清空没有提交的字段（编号、标签、难度、隐藏状态），`edit_problem` 要传入全部字段的当前值。
- 表单里重复的字段超过 20 个时，Hydro 收不到列表，成批的文件名要用 JSON 提交。
- Hydro 5 之前的版本只导入放在一层目录中的题目，并忽略表单里的 `hidden`，所以脚本会包一层目录，并把 `hidden` 写进 `problem.yaml`。
- 正式导入后请到网页核对 checker 与题面渲染。

## 与本工作台的关系

`generator/build_package.py` 生成的 zip 直接用 `publish_problem.py` 发布；
题目包格式细节见 `generator/README.md` 与 `templates/problem.yaml`。
