# 发布流程

本文说明怎样发布测试版与正式版。发布需要用户明确提出，合并 PR 不会发布。

## 分支

| 分支 | 用途 | 规则 |
|---|---|---|
| `dev` | 日常开发，所有 PR 都提到这里 | CI 通过后合并 |
| `main` | 已发布的内容 | 只接收从 `dev` 来的 PR，用 merge commit 合并 |

`main` 是默认分支。Claude Code 插件市场、Gemini CLI 扩展与 `github:` 安装方式直接取它的内容，因此没有发布的改动不能进入 `main`。

## 发布前检查

- [ ] `dev` 上的 CI 通过，它包含[全部本地验收](../../DEVELOPMENT.md#验收)与更新演练。
- [ ] `python tools/docs_en.py` 没有列出落后的英文章节。来不及补时不影响发布。
- [ ] 版本号一致，并且更新日志与[版本记录](../../version-records/README.md)已更新。
- [ ] 更新日志如实写明没有验证的部分。

## 发布测试版

在 GitHub 的 Actions 中选择 `release`，点击 Run workflow，分支选 `dev`，`channel` 选 `beta`。也可以用命令：

```bash
gh workflow run release.yml --ref dev -f channel=beta
```

版本号自动加上 `-beta.<时间>` 后缀。开启了测试版通道的用户会自动收到它。

## 发布正式版

1. 确认测试版已经发布，并且检查通过。
2. 创建从 `dev` 到 `main` 的 PR，CI 通过后用 merge commit 合并，不要用 squash，否则两个分支的历史会分开。
3. 合并后立即发布，分支选 `main`，`channel` 选 `stable`：

   ```bash
   gh workflow run release.yml --ref main -f channel=stable
   ```

4. 确认 npm 正式版、GitHub Release 与标签 `v<版本>` 已生成，并且 Release 带有 `algohone-update.tgz` 与 `algohone-<版本>.tgz` 两个附件，
   说明是该版本的更新日志。npm 发布后通常要几分钟才能查到新版本。
5. 在 `dev` 的 [VERSION.md](../../version-records/VERSION.md) 中更新最近一次发布，并把该版本的状态改为已发布。

标签已经存在时，流程会拒绝再次发布同一个版本。

## 发布流程文件

流程写在 `.github/workflows/release.yml`。npm 的 trusted publishing 绑定了仓库与这个文件名，不使用 npm Token。
改名、改由其他工作流调用或移动仓库之前，要先在 npm 的包设置中修改 trusted publisher，否则发布会失败。

**更新演练**：`tools/update_drill.mjs` 让 npm 上最近两个正式版自动更新到待发布的代码，再让待发布的代码更新到更高的版本，
每次更新后检查命令、MCP 服务、面板与设置。任何一步失败都不会发布到 npm。演练只覆盖用 `algohone install` 接入的方式，
不包括 npm 全局安装与 DeepSeek Harness 插件，也不经过 GitHub 镜像。

**发布内容**：`tools/prepare_publish.mjs` 在发布时去掉 `package.json` 的 `devDependencies` 与 `scripts`，加入 `releaseNotes`，
即该版本更新日志的全文，供旧版本检查更新时显示。`src/`、`scripts/` 与开发文档不在 `files` 中，不会进入 npm 包。

**Release 附件**：以 GitHub 为更新来源的用户从 Release 附件更新，由 `tools/release_assets.mjs` 生成。

- 脚本等到 npm 上能查到新版本，再取回同一份安装包与 npm 的签名，最多等 20 分钟。
- 正式版附在标签 `v<版本>` 的 Release 上。测试版只保留一个标签为 `beta` 的预发布，每次整个替换。
- npm 更换签名公钥时脚本会报错，需要先更新 `src/api/update-source.ts` 中的 `NPM_KEYS`。

**镜像清单**：`lines.json` 是程序内置的镜像清单，与官网发布的是同一份，不要手工修改。每次发布前先运行 `npm run build:all`，
再运行 `node tools/update_lines.mjs` 换成最新的并提交；取不到时继续使用现有的一份，不影响发布。

**Release 说明**：正式版与测试版的说明都取自该版本的更新日志，由 `tools/release_notes.mjs` 生成。它接回手动折行的句子，
并把相对链接改为指向该版本的地址。预览用 `node tools/release_notes.mjs <版本>`。

## 处理外部 PR

对外的说明见[反馈与贡献](../contributing.md#pr-会怎样处理)。

1. 目标分支是 `main` 时，先改为 `dev`。
2. 先读完改动，再在本地运行其中的代码。对 `.github/`、`scripts/` 与 `tools/` 的改动要特别留意。
3. 通过后直接合并，GitHub 会保留作者信息。
4. 在待发布版本的更新日志中注明作者的 GitHub 用户名。

## 禁止事项

- 不直接推送 `main`，也不把 `dev` 以外的分支合入 `main`。
- 不提交 `package-lock.json`。
- 发现误提交的密码或 Token 时，立即停止发布，先撤销该凭据，再清理历史。仓库是公开的，推送过的内容应视为已经泄露。
