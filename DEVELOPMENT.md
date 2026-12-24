# 开发指南

本文说明日常开发的准备、验收、提交与版本规则。日常开发在 `dev` 分支进行，
`main` 只放已发布的内容。想参与贡献时，先看[反馈与贡献](docs/contributing.md)。

| 需要了解 | 文档 |
|---|---|
| 系统组成与源码位置 | [架构](docs/dev/architecture.md) |
| 发布测试版与正式版 | [发布流程](docs/dev/release.md) |
| 遇到过的问题 | [经验记录](docs/dev/lessons.md) |
| 文档怎么写 | [文档规范](docs/dev/docs-style.md) |

## 准备

需要 Node.js >= 22.18（构建工具的要求，运行程序只需 20）、Python 3 与支持 C++14 的 g++。

```bash
npm install --no-package-lock
```

从仓库检出目录接入本机的 agent，修改后立即生效：

```bash
node lib/cli.js install --agent codex --link
```

## 验收

修改 `src/` 后先运行 `npm run build:all`，并把 `lib/` 的变化一起提交。

```bash
npm run check               # 只运行与改动有关的检查
npm run check -- --list     # 只列出会运行哪些
npm run check -- --all      # 全部运行，发布前必须使用
```

改动范围是与 `origin/dev` 的差异加上未提交的文件。对应关系写在 `scripts/check.mjs`，没有规则覆盖的文件会触发全部检查。
各项检查也可以单独运行：

| 命令 | 检查内容 |
|---|---|
| `npm run typecheck` | 类型检查 |
| `npm run test:system` | `algohone` 命令、MCP 服务、独立面板、OJ 发布与自动更新，发布与 npm 源使用模拟服务 |
| `npm run verify` | 平台版本要求、宿主导入、接口、技能与发布文件 |
| `npm run verify:boot` | 用 DeepSeek Harness 启动插件 |
| `python tools/ci_quality.py` | 版本一致性、题目配置、参考题，以及文档的链接、格式与完整性 |
| `python tools/test_oj_packages.py` | 各 OJ 与 LemonLime 的打包，会编译并运行 checker |
| `python tools/test_import.py` | Hydro、HOJ 与 Polygon 题目包的导入 |
| `python skills/algohone/generator/build_all_reference.py --build --out <临时目录>` | 构建并校验全部参考题 |
| `python skills/algohone/generator/blind_review.py --release` | 面向使用者的文本 |
| `node tools/update_drill.mjs` | 旧版本能自动更新到当前代码，当前代码能继续更新；需要访问 npm |

## 提交

- 提交信息与 PR 中不包含任何链接。
- 从 `dev` 新建分支，PR 提到 `dev`。提交信息与 PR 标题使用英文 ASCII。
- 仓库是公开的，不要提交没有公开的题目、内部地址与个人信息。
- 密码与 Token 只通过环境变量提供，不写进代码、配置、文档与提交信息。

完成一项功能时：

1. 本地验收全部通过，在说明中写明没有验证的部分。
2. 更新受影响的文档，写法与对应关系见[文档规范](docs/dev/docs-style.md#什么时候更新)。
3. 把改动写进待发布版本的更新日志。
4. 告诉用户完成了什么、改了哪些文件。发布由用户决定。

## 版本

- 版本号遵循 SemVer。**两次发布之间只升一次版本号**，后续改动并入同一份更新日志。
- 小修复只升修订号，新功能较多时升次版本号。用户指定版本号时，以用户为准。
- 以下位置的版本号必须一致，由 `tools/ci_quality.py` 检查：
  `package.json`、`.claude-plugin/plugin.json`、`gemini-extension.json`、
  `version-records/VERSION.md`，以及同名的更新日志文件。

发布后的第一项改动需要新建更新日志，并在 [VERSION.md](version-records/VERSION.md) 中登记新版本。
