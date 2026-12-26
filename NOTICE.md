# NOTICE — 许可证与依赖说明

本项目采用 **Apache License 2.0**。本文件为通用声明，不代表任何官方标准。

## 许可证

- 项目代码、脚本、配置、模板、文档与参考题按 Apache License 2.0 授权。
- 完整许可证文本见 [LICENSE](LICENSE)。

## 依赖情况

- npm：安装本插件不会拉取第三方 npm 依赖。React、MCP SDK、markdown-it、KaTeX、highlight.js 及其依赖打包在
  `lib/client.js`、`lib/panel.js` 与 `lib/vendor/` 中，许可证原文见 `lib/THIRD_PARTY_LICENSES.txt`。
- Python 侧仅使用 Python 标准库，无第三方 Python 包。

## 说明

- 出题规范中的选题、题面、数据构造与评测程序部分参考了 [OI Wiki](https://oi-wiki.org/) 的出题、Testlib、Special Judge
  与常见错误等页面。OI Wiki 的内容按 CC BY-SA 4.0 与 SATA 协议发布；本项目只参考其中的经验，文字、表格与示例代码均为重新编写，没有收录原文。
- 本仓库不附带任何第三方官方比赛或官方标准内容。
- 分发时应保留第三方依赖自身的许可声明。
- 本 NOTICE 仅为项目层面的善意声明，不构成法律意见。
