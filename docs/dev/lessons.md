# 经验记录

本文记录发布、平台升级与本机环境中遇到过的问题，每条写明现象、原因与处理。
出题方面的经验见[技能内的经验沉淀](../../skills/algohone/docs/lessons-learned.md)。

## 发布

### 中文提交信息变成问号

- **原因**：PowerShell 等环境没有用 UTF-8 传递内容。
- **处理**：提交信息与 PR 标题使用英文 ASCII，调用 GitHub API 时用 UTF-8 编码。

### CI 中 `npm ci` 报 `EUSAGE`

- **原因**：仓库不提交 `package-lock.json`，而 `npm ci` 要求它存在。
- **处理**：使用 `npm install --no-package-lock --legacy-peer-deps`。

### `.npmignore` 中有指向不存在文件的规则

- **处理**：发布前删除没有匹配内容的规则，保留 `__pycache__/`、`node_modules/` 等通用规则。

## 参考题

### 数据与题面表格不一致

- **现象**：生成器只产出 10 个测试点，或忽略了规模参数，与题面的 20 到 25 个测试点不符。
- **处理**：以题面为准修正生成器与数据。`tools/ci_quality.py` 会核对题面表格、数据与 `spec.json` 三者的测试点数量。

## DeepSeek Harness 平台

### 升级后插件被跳过

- **现象**：启动输出包含 `skipping profile bundle "@muyangplus/algohone"`，技能与面板都没有出现。
- **原因**：0.2.1 起，平台会检查 `package.json` 中的 `dsh.engines.dsh`；没有这一项时，检查 `peerDependencies` 中所有 `@deepseek-ai/dsh*` 的版本范围。
- **处理**：声明 `dsh.engines.dsh`，`peerDependencies` 只保留 `@deepseek-ai/dsh` 与 `react`，并用 `npm run verify` 检查。
  不要用 `dsh plugin allow-version` 绕过，它不能解决兼容问题。

### 预发布版被 npm 判为依赖冲突

- **现象**：同一目录安装 `@deepseek-ai/dsh@0.3.0-rc.4` 与本插件 0.4.0 时，npm 报 `ERESOLVE`。
- **原因**：平台目前只发布预发布版。按 SemVer，`>=0.2.1-rc.2` 只接受 0.2.1 的预发布版，不接受 0.2.2-rc.5 或 0.3.0-rc.4。
  平台自己的检查放开了这条规则，npm 没有。
- **处理**：`peerDependencies` 中的 `@deepseek-ai/dsh` 写 `*`，版本要求只写在 `dsh.engines.dsh` 中。
  0.1.7 与 0.2.0 只检查 `peerDependencies`，写成具体范围会使平台拒绝安装。
- **维护**：实际测过新版本后，把它加入 `scripts/verify_plugin.mjs` 的 `TESTED_DSH` 与 `version-records/VERSION.md`。

### 旧平台不保护插件接口

- **现象**：0.2.2 及更早的平台不要求插件接口登录，也不检查 `Host`，恶意网站可以借 DNS 重绑定调用。
- **处理**：`src/index.ts` 用 `ctx.webServer.authorize` 是否存在判断平台有没有认证；没有时用 `requireAddressHost` 拒绝域名访问。

### 0.2.1 更换了客户端插件接口

- **旧接口**：`ctx.slots.register({ name, component })` 与 `@deepseek-ai/dsh-client-runtime`，已移除。
- **新接口**：在 `apply(ctx)` 中调用 `ctx.slots.inject(key, () => ctx.slots.register(options, ReactComponent))`。
  主面板使用 `main` 槽位，侧边栏入口使用 `sidebar.panellist`。
- **注意**：平台已提供的模块不要写进 `dsh.client.inject`，那里只填写插件依赖。

### 0.3.0 更换了 React 版本与路由认证

- **React**：客户端由平台提供 React 19，不能内置 React 18。类型与 `react` 的开发依赖使用 19，不使用 19 独有的接口，以保留对旧版本的支持。
- **路由**：`ctx.webServer.register` 注册的路由默认要求登录。插件接口保持默认值，不要声明 `anonymous`。
- **启动验收**：`verify:boot` 只组合插件需要的服务，因此用替身提供会话投影与登录。平台再增加依赖时，在 `scripts/verify_boot.mjs` 中补充。

## 本机环境

### `ssh github.com` 报 `Connection closed`

- **原因**：本机沙箱拦截了 22 端口。
- **处理**：SSH 改走 443 端口，主机名用 `ssh.github.com`。

### `npm install` 报 `EPERM`，无法写入 `node_modules/`

- **原因**：DeepSeek Harness 的文件沙箱保护依赖目录。
- **处理**：只对这一条命令申请临时豁免，完成后恢复沙箱。npm 缓存可以放在已忽略的 `.npm-cache/`。
