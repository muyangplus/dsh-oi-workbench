# 反馈与贡献

本文说明怎样提交 bug、提出建议，以及怎样参与修改 AlgoHone。提交内容用中文或英文都可以。

## 提交 bug

1. 更新到[最新版本](installation.md#更新)，确认问题仍然存在。
2. 查看[常见问题](faq.md)，并在 [issue 列表](https://github.com/muyangplus/algohone/issues?q=is%3Aissue)中搜索报错原文，已有相同的问题时在下面补充。
3. [新建 issue](https://github.com/muyangplus/algohone/issues/new/choose)，选择「提交 bug」并填写表单。一个 issue 只写一个问题。

下面的信息最有助于找到原因：

| 信息 | 怎样取得 |
|---|---|
| AlgoHone 的版本 | 运行 `algohone --version`，或查看面板的「更新」页 |
| 本机环境 | 运行 `algohone doctor`，复制全部输出；或在面板的「环境」页点击「开始体检」 |
| 使用方式 | 用的是哪个 agent、独立面板还是命令行，以及它的版本 |
| 重现步骤 | 从哪一步开始，运行了什么命令或点击了什么，预期与实际的结果分别是什么 |
| 报错原文 | 复制文字，不要只贴截图。界面显示错乱时再附上截图 |
| 最小的例子 | 与题目有关时，附上能重现问题的 `spec.json` 与文件，能用示例题重现更好 |
| OJ 的名称与版本 | 只在打包、导入或发布出错时需要 |

没有安装 `algohone` 命令时，把它换成 `npx @muyangplus/algohone`。

### 提交前去掉隐私内容

issue 是公开的，提交后所有人都能看到。请先检查文字、截图与附件，去掉：

- 密码、Token、Cookie，以及不想公开的 OJ 地址与账号；
- 本机路径中的用户名；
- 还没有公开的题面、数据与标程，可以换成一道结构相同的示例题。

凭据已经发出去时，请立即到对应的网站上修改或撤销。只删除 issue 中的文字不够，编辑历史仍然可以看到。

## 报告安全问题

例如凭据泄露，或打开别人的题目包就会执行其中的命令。不要新建 issue，
请用 GitHub 的[私下报告](https://github.com/muyangplus/algohone/security/advisories/new)，需要登录 GitHub。内容在公开之前只有你与维护者能看到。

写明受影响的版本、重现步骤与可能造成的后果。其中同样不要附上仍然有效的凭据。

## 提出建议

在[新建 issue](https://github.com/muyangplus/algohone/issues/new/choose) 时选择「功能建议」，写明你想完成什么、现在卡在哪一步。
希望支持新的 OJ 时，附上它的题目包格式说明或接口文档。

## 提交改动

错别字与小修正可以直接提交 PR。新增功能、改变已有行为或改动较大时，请先用 issue 说明想法，确认方向后再动手。

### 可以修改哪些内容

| 位置 | 内容 | 能否直接提交 PR |
|---|---|---|
| `docs/` | 使用说明 | 可以。中文是主版本，只会其中一种语言时改那一种，并在 PR 中说明 |
| `skills/algohone/` | 出题规范、知识点、模板、参考题，以及评测、打包与发布脚本 | 可以。`SKILL.md` 与 `specs/` 会改变 agent 的行为，请写明原因 |
| `src/` | 命令、MCP 服务与面板的源码 | 可以。改完运行 `npm run build:all`，把 `lib/` 的变化一起提交 |
| `scripts/`、`tools/` | 构建、检查与测试脚本 | 可以 |
| `lib/` | `src/` 的构建结果 | 不要直接修改，请改 `src/` |

版本号由维护者在发布时决定，请不要修改。源码的结构见[开发指南](../DEVELOPMENT.md)。

### 步骤

1. Fork 仓库，从 `dev` 新建分支。`main` 只放已发布的内容。
2. 完成修改。Python 脚本只用标准库，最低支持 Python 3.10。
3. 在仓库根目录运行检查，需要 Python 与 g++：

   ```bash
   python tools/ci_quality.py
   python tools/test_oj_packages.py
   python tools/test_import.py
   ```

   只改文档时，运行第一条就够了。改了 `src/` 时，还要运行 `npm install --no-package-lock` 与 `npm run check`，需要 Node.js 22.18 或更高版本。

4. 向 `dev` 提交 PR，写明改了什么、为什么改、怎样验证的，以及没有验证的部分。

新增的题目、题面与代码必须是你自己写的，或许可证允许在本项目中使用，并写明来源。不要提交从 OJ 复制的题面与数据。

### PR 会怎样处理

1. 自动检查通过后，维护者在 PR 中审查和讨论。
2. 通过后直接合并到 `dev`，提交记录中保留你的署名。
3. 改动随下一个版本发布，更新日志中注明你的 GitHub 用户名。

## 许可证

提交的内容按本项目的 [Apache License 2.0](../LICENSE) 发布。
