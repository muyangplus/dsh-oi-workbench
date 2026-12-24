# 常见问题

本文按使用阶段列出常见的现象、原因与处理办法。没有找到答案时，先运行 `algohone doctor` 检查环境。

## 安装

### DeepSeek Harness 侧边栏没有「算砚」

先重启 DeepSeek Harness。仍然没有时，查看启动输出是否包含 `skipping profile bundle "@muyangplus/algohone"`，
或安装时是否提示 `is incompatible with dsh`。有其中一种说明 DeepSeek Harness 的版本不在插件支持的范围内，请把两者都更新到最新版本。
版本要求见[仓库首页](../README.md#运行环境)。

### 用 npm 安装时提示 `ERESOLVE`

插件 0.4.0 及更早的版本与 DeepSeek Harness 的预发布版装在同一目录时会出现，更新到最新版本即可。

### 检查更新失败

更新通过 npm 进行，需要能运行 `npm` 命令。使用 npm 12 时，0.6.0 及更早的版本检查不到更新，请[手动更新](installation.md#更新)一次。
面板的「更新」页会列出每个来源失败的原因。
网络不通时，可以换用 npmmirror，或选择 GitHub 并指定一个国内镜像，也可以填写网络代理。
失败不影响继续使用，工作台会在几小时后重试。

### 安装命令提示内容来源不明，没有做任何改动

目标位置已有同名技能或 MCP 服务，但不是由本工具写入的。确认可以覆盖后加 `--force`，或先手动移走原有内容。

### 安装命令提示配置文件不是标准 JSON

配置文件里可能有注释，工具不会改写这类文件。按提示手动加入 MCP 服务，或加 `--skill-only` 只安装技能。

### agent 提示无法确定工作台根目录

agent 是在用户主目录或磁盘根目录中启动的。请在存放题目的目录里启动会话，或给 MCP 服务设置环境变量 `OIWB_ROOT`。

## 评测

### 提示找不到 Python 或 g++

先运行 `algohone doctor`，或在面板的「环境」页点击「开始体检」。它会逐项实际运行一次，并给出适合当前系统的修复方法。

- `algohone` 命令会依次尝试常见的 Python 命令名，也可以用 `OIWB_PYTHON` 指定解释器。
- DeepSeek Harness 插件会自动查找 `python3` 与 `python`，也可以在插件配置的 `python` 中指定。
- g++ 需要自行安装，并能在终端中直接运行。

### 提示时间限制或内存限制无法识别

`time` 写成 `1000ms` 或 `1.5s`，`memory` 写成 `256m` 或 `1g`，见 [`spec.json` 字段](spec.md#限制与读写)。

### 错误解法也得了满分

说明数据没有卡住它。用 `stress_test.py --source <错误解法>` 寻找反例，再加入数据，见[自动对拍](checking.md#自动对拍)。

### 题目没有出现在题目列表中

题目目录必须包含 `spec.json`，并且位于工作台根目录下四层以内。隐藏目录与 `node_modules` 不会被扫描。

### 参考题没有 `data/` 目录

参考题的测试数据不随软件分发，运行 `python <技能目录>/generator/regenerate_reference.py` 可以在本机生成，需要 g++。

## 打包

### 整场构建没有生成 PDF，或在 PDF 一步失败

整卷 PDF 需要 XeLaTeX 与 Fandol 字体，没有安装时会跳过这一步。安装 TeX Live 可以同时得到两者。
不需要 PDF 时，用脚本构建并加 `--skip-pdf`。

### 打包其他 OJ 时出现 `[error]`

目标 OJ 不能正确评测这道题，例如 QDUOJ 不支持捆绑测试点。请换一个目标 OJ，不要为了通过打包而删除 checker 或捆绑设置。

## 发布

### 登录检查失败

- 档案填了账号时，凭据应当是密码；没填账号时，Hydro 用 Cookie，HOJ 用 Token。
- HOJ 的 Token 直接填写原值，前面不加 `Bearer`。同一账号在别处登录后，原来的 Token 会失效。
- Hydro 对登录次数有限制，连续失败后请稍等再试。
- SyncOJ 使用访问令牌，地址要填管理端口（默认 8000），见[发布到 SyncOJ](publishing.md#发布到-syncoj)。

### 重新打开独立面板后凭据丢失

独立面板只把凭据留在内存中。可以在启动面板前设置同名环境变量，这样每次都会自动读取。

### HOJ 提示没有权限导入题目

后台导入接口只允许 root 使用。其他管理员请给脚本加 `--direct`，面板已经使用这种方式。

### Hydro 提示题目编号已存在

脚本不会覆盖已有题目。要修改原题，见[更新已发布的题目](publishing.md#更新已发布的题目)；要另发一道，请修改 `spec.json` 的 `pid`。
