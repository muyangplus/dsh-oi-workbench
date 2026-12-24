# Claude Code 内置面板

在 Claude Code 中输入 `/algohone-panel`，在对话旁显示题目进度与下一步，并运行检查、评测与打包。
由 `algohone install --agent claude` 安装到 `~/.claude/skills/algohone-panel/`，不含技能，不会与 `algohone` 技能重名。

面板只负责显示。数据与操作都来自 `algohone status`、`check`、`judge` 与 `build` 命令，复杂操作打开完整的管理面板。

开发时直接加载本目录，需要较新的 Claude Code（2.1.355 可用，2.1.310 不行，安装后的面板没有这个限制）：

```bash
claude --plugin-dir panels/claude
```
