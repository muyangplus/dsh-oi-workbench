# 文档目录

本文列出全部使用文档。第一次使用时，先按[仓库首页](../README.md#快速开始)安装，再跟着[入门教程](getting-started.md)走一遍。
English documentation: [docs/en/](en/README.md).

## 使用说明

按出题的先后顺序排列：

| 文档 | 内容 |
|---|---|
| [入门教程](getting-started.md) | 用示例题走一遍检查、验题、打包与预演发布 |
| [安装与更新](installation.md) | 各环境的安装、更新、迁移、卸载与写入位置 |
| [出题指南](authoring.md) | 让 agent 出题，题目目录，导入已有题目，自定义知识库 |
| [检查与评测](checking.md) | 检查、评测、校验、对拍、验题、题目审查与原题查重 |
| [模板预设与知识点](presets.md) | 计分方式、代码与题面模板、出题要求、知识点与难度 |
| [整场比赛](contests.md) | 选题、整卷 PDF 与题目包、创建比赛、赛后分析、多场分析 |
| [打包与发布](publishing.md) | 九种 OJ 的支持范围，发布、核对与更新题目 |
| [管理面板](panel.md) | 九个标签页、agent 内的精简面板与安全限制 |

## 查阅资料

| 文档 | 内容 |
|---|---|
| [命令与工具参考](reference.md) | `algohone` 命令、MCP 工具、环境变量、数据位置、脚本索引 |
| [`spec.json` 字段](spec.md) | 题目配置文件的全部常用字段 |
| [术语表](glossary.md) | 文档与面板中反复出现的名称 |
| [常见问题](faq.md) | 安装、评测、打包与发布中的常见报错 |
| [反馈与贡献](contributing.md) | 提交 bug、提出建议与参与修改 |

## 技能内的规范

下面的内容随技能分发。agent 出题时会读取，人工出题时也可以参考：

| 位置 | 内容 |
|---|---|
| [SKILL.md](../skills/algohone/SKILL.md) | 完整的出题工作流与硬性要求 |
| [specs/](../skills/algohone/specs/) | 选题、题面、分数表、数据构造、checker、题解、题目审查、故事题面、变式与面板接口 |
| [templates/](../skills/algohone/templates/) | 题面、题解、分数表、故事卡与知识库卡片等模板 |
| [knowledge-base/](../skills/algohone/knowledge-base/) | 入门级、提高级、专家级知识点速查 |
| [generator/](../skills/algohone/generator/README.md) | 打包、评测与整场构建脚本的详细参数 |
| [reference/](../skills/algohone/reference/README.md) | 八道原创参考题 |

## 版本

当前版本、更新日志与路线图见 [version-records/](../version-records/README.md)。
