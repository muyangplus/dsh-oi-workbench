# HOJ 对接（hoj-bridge/）

本文说明怎样用脚本管理 [HimitZH/HOJ](https://github.com/HimitZH/HOJ) 上的题目、比赛、用户与团队。
脚本只使用 Python 标准库。

端点与字段来自仓库源码：
`hoj-springboot/DataBackup/src/main/java/top/hcode/hoj/controller/*.java`、
`hoj-springboot/api/src/main/java/top/hcode/hoj/pojo/*.java`、
`docs/docs/use/import-problem.md`。

## 文件

- `hoj_api.py` —— HojClient 类（登录、题目、比赛、训练、用户、团队、公告、标签、评测、系统）
- `publish_contest.py` —— 创建比赛并加入已发布的题目
- `publish_problem.py` —— 发布题目包（HOJ 原生 zip / Hydro zip / admin API 直传）
- `fetch_results.py` —— 取回比赛的每题得分与逐点结果，供 `generator/analyze_contest.py` 分析，输出不含选手信息。题目没有公开测试点结果时只有得分
- `update_problem.py` —— 列出已发布题目与本地的差异，确认后更新
- `list_ids.py` —— 列出已有的题目编号，用来给新题目排号；加 `--gid` 时只列出团队中的题目，不含团队简称
- `list_languages.py` —— 列出可以提交的语言，发布时用 `--languages` 指定本地语言对应哪些，格式见 `generator/oj_languages.py`
- `remote_problem.py` —— 取回、比较与更新的实现，供发布与更新脚本使用
- `team.py` —— 全站与团队的题目、比赛接口，供发布、更新与建比赛的脚本使用，不单独运行
- `manage_hoj.py` —— 命令行完整管理

## 能力清单

| 模块 | 操作 |
|---|---|
| 账号 | `login` / `logout` / dashboard |
| 题目 | list/get/add/update/delete/auth、测试数据上传/下载、导入 Hydro/HOJ zip、导出 zip、编译 checker 与 interactor、远程导入、重判 |
| 比赛 | list/get/create/update/delete/clone/visible、比赛题目增删/排序、比赛公告 |
| 训练 | list/get/create/update/delete/status、题目加入/移除 |
| 用户 | list/edit/delete/batch-insert/generate |
| 团队 | list/get/create/update/delete、成员列表/申请/增删 |
| 公告 | list/create/update/delete |
| 标签 | list/create/update/delete |
| 评测 | rejudge / rejudge-contest-problem / manual-judge / cancel-judge |
| 系统 | dashboard / service-info / judge-service-info |

## 快速开始

```bash
# 已经拿到网页 JWT 时（推荐：Authorization 头原值，裸 token 不加 Bearer）
export HOJ_TOKEN='<jwt>'

# 发布题目目录（自动生成 HOJ 包并经 /api/file/import-problem 导入，需 root）
python hoj-bridge/publish_problem.py --base https://oj.example.com --problem-dir examples/demo

# 只确认能否登录，不发布
python hoj-bridge/publish_problem.py --base https://oj.example.com --check-login

# 直接通过 admin API 创建（需要 problem_admin/admin）；加 --hidden 创建为私有题目
python hoj-bridge/publish_problem.py --base ... --problem-dir examples/demo --direct

# 覆盖题目展示 ID（整卷批量上传时连续编号）
python hoj-bridge/publish_problem.py --base ... --problem-dir ... --direct --problem-id X1241

# 列出线上题目与本地的差异；确认后加 --apply --expect <确认码> 更新
python hoj-bridge/update_problem.py --base ... --problem-dir examples/demo --problem-id X1241

# 列出可以管理的团队，再发布到团队（团队管理员即可，不需要后台权限）
python hoj-bridge/publish_problem.py --base ... --list-teams
python hoj-bridge/publish_problem.py --base ... --problem-dir examples/demo --direct --gid 1000

# 环境变量方式避免密码进入命令行历史
export HOJ_PASSWORD='你的密码'

# 题目列表
python hoj-bridge/manage_hoj.py problem-list --base ... --user root --limit 10

# 创建 OI 比赛并加入已发布的题目，默认对选手隐藏；先预演，确认后去掉 --dry-run
python hoj-bridge/publish_contest.py --base ... --user root --title "OI 模拟赛" \
  --start 2026-03-01T08:30 --duration 3.5 --rule oi --pids T1 T2 T3 --dry-run

# 只创建比赛，可以设置封榜等更多选项
python hoj-bridge/manage_hoj.py contest-create --base ... --user root \
  --title "OI 模拟赛" --type 1 --start-time "2025-11-01T08:30:00.000Z" \
  --end-time "2025-11-01T12:00:00.000Z" --duration-seconds 12600

# 批量导入用户
python hoj-bridge/manage_hoj.py user-batch-insert --base ... --user root --users-file users.csv

# 重判提交
python hoj-bridge/manage_hoj.py judge-rejudge --base ... --user root --submit-id 12345
```

## 两条发布通道怎么选

| 通道 | 接口 | 适用 |
|---|---|---|
| **HOJ 原生 zip（推荐）** | `POST /api/file/import-problem`（需 root） | 后端自动做 语言/标签/代码模板 名称→id、`author` 缺省、测试数据落盘；用 `build_hoj_package.py` 的 `--problem-id` 覆盖展示 ID |
| admin 直传 DTO | `POST /api/admin/problem` | 没有 `root` 权限，或需要精确控制字段时；面板用这个通道。接口只认 `codeTemplates` 的 `lid`（语言 id）且不补 `author`，`publish_problem.py --direct` 会自动换算和填写 |

> 注意：`api/admin/problem?pid=` 的 `pid` 是**数据库自增 id**，不是展示编号；
> 按展示编号查题先走 `api/admin/problem/get-problem-list`。
> 公开端点 `api/get-problem-detail` 在大实例上可能 20~30 s/次，批量核对请用 admin 端点。

## 团队

`publish_problem.py`（要加 `--direct`）、`update_problem.py` 与 `publish_contest.py` 用 `--gid <团队 ID>` 在团队中操作，不写时为全站。

- HOJ 新建与更新题目时都会在编号前加上团队简称，脚本会先去掉再提交，所以 `T1` 与 `CLASS1T1` 都可以写。
- 建题与建比赛需要团队管理员；更新别人创建的题目需要团队的创建者或 HOJ 管理员。
- 团队比赛可以加入本团队的题目与全站公开的题目，全站的隐藏题目不能加入。
- 团队管理员不能登录后台，`login()` 会改用普通登录接口。

## 安全提示

- **不要明文写密码**；优先 `--cookie` 或环境变量 `HOJ_PASSWORD`。
- HOJ `/api/file/import-problem` 仅 `root` 可用；非 root 请用 `--direct`。
- 批量管理先加 `--dry-run`。
- `PUT /api/admin/problem` 会删除没有提交的标签、语言与代码模板，并整套替换测试数据；`update_problem.py` 会带上线上的原值。
- `api/languages` 包含其他 OJ 的同名语言，只能使用 `oj` 为 `ME` 的。
- 导入后到网页核对：分数表、`judgeCaseMode`、`spj/interactive`、file IO、题面渲染。
