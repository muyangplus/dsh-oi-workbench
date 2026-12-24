# SyncOJ 对接（syncoj-bridge/）

本文说明怎样用脚本把题目以 SyncOJ 原生格式发布到一个场次。脚本只使用 Python 标准库。

- `syncoj_api.py`：对外接口客户端
- `publish_problem.py`：令牌检查、场次列表、预演与发布

## 准备

1. SyncOJ 要提供对外接口：`/healthz` 的返回中有 `integration_api`。
   SyncOJ 0.6.0 没有，从它的下一个版本开始提供。
2. 在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」→「签发」中填写名称、场次和有效期。令牌只显示一次。

SyncOJ 默认使用 HTTP，令牌以明文传输。只在可信的内网中使用，并给令牌限定场次、设置较短的有效期。

## 使用

地址用管理端口（默认 8000），公开端口上没有这些接口。

```bash
export SYNCOJ_TOKEN='syncoj_……'

# 检查令牌，列出场次
python syncoj-bridge/publish_problem.py --base http://192.168.1.10:8000 --check-login
python syncoj-bridge/publish_problem.py --base http://192.168.1.10:8000 --list-contests

# 预演，确认后去掉 --dry-run；多道题会合成一个包
python syncoj-bridge/publish_problem.py --base http://192.168.1.10:8000 \
    --contest 3 --problem-dir apple pear --dry-run
```

## 会停下来的情况

| 情况 | 处理 |
|---|---|
| 场次中已有同名题目 | 需要 `--allow-overwrite`。覆盖会替换数据与评测设置 |
| 场次正在进行 | 需要 `--allow-running`。封榜以及处于开考与结束时间之间也算进行中 |
| 服务器没有对外接口 | 升级 SyncOJ，或在后台手动导入题目包 |

发布时会重新取一次预览，所以预演之后才出现的同名题目或开赛也会拦下。
一次发布的题目全部写入，或全部不写入。

SyncOJ 不保存题面、样例与附件，请另行分发。
