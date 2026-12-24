/**
 * 对话内卡片的样式。优先使用客户端提供的主题变量（MCP Apps 规范中的标准名称），缺省值同时适配浅色与深色。
 *
 * @module @muyangplus/algohone/client/card-styles
 */
export const CARD_STYLES = `
:root {
  color-scheme: light dark;
  --text: var(--color-text-primary, light-dark(#1b2230, #e8ecf3));
  --text-2: var(--color-text-secondary, light-dark(#5a6577, #a3adbf));
  --border: var(--color-border-primary, light-dark(rgba(20, 30, 50, 0.18), rgba(200, 210, 230, 0.22)));
  --accent: light-dark(#2563eb, #6ea0ff);
  --good: light-dark(#13734a, #4fd096);
  --bad: light-dark(#b3263a, #ff8d9a);
  --warn: light-dark(#8a5a00, #e6b04f);
  --hover: color-mix(in srgb, var(--text) 7%, transparent);
  --mono: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
}
* { box-sizing: border-box; }
html, body { margin: 0; background: transparent; }
body {
  color: var(--text);
  font: 13px/1.55 var(--font-sans, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
}
main { display: flow-root; padding: 12px 14px; }
p, ul { margin: 0; }
button, select { font: inherit; color: inherit; }
:is(button, select, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.muted, .footer { color: var(--text-2); }
.footer { margin-top: 10px; padding: 0 8px; font-size: 12px; overflow-wrap: anywhere; }
.title, .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 16px; }
.name { font-weight: 600; overflow-wrap: anywhere; }
.row { width: 100%; padding: 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.row:hover { background: var(--hover); }
.item + .item { border-top: 1px solid var(--border); }
.item > .detail { padding: 0 8px 12px; }
.progress { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.count { font-variant-numeric: tabular-nums; }
.bar { display: inline-flex; gap: 2px; }
.bar i { width: 12px; height: 6px; border-radius: 2px; background: color-mix(in srgb, var(--text) 16%, transparent); }
.bar i.on { background: var(--accent); }
.detail { display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
.item > .detail { margin-top: 2px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.group { display: inline-flex; gap: 4px; }
.btn, select { height: 28px; padding: 0 11px; border: 1px solid var(--border); border-radius: 6px; background: transparent; white-space: nowrap; }
select { padding: 0 6px; }
select option { color: light-dark(#1b2230, #e8ecf3); background: light-dark(#ffffff, #1f2530); }
.btn { cursor: pointer; }
.btn:hover:not(:disabled) { background: var(--hover); }
:is(.btn, select):disabled { opacity: 0.5; cursor: default; }
.link { padding: 0; border: 0; background: none; color: var(--accent); cursor: pointer; }
.more { padding: 8px; }
.outcome { display: flex; flex-direction: column; gap: 6px; }
.message { font-weight: 600; overflow-wrap: anywhere; white-space: pre-wrap; }
.good { color: var(--good); }
.bad, b.error { color: var(--bad); }
.warn { color: var(--warn); }
.cells { display: flex; flex-wrap: wrap; gap: 4px; }
.cell { min-width: 26px; padding: 0 5px; border-radius: 4px; font-size: 12px; text-align: center; font-variant-numeric: tabular-nums; }
.cell.ok { color: var(--good); background: color-mix(in srgb, var(--good) 14%, transparent); }
.cell.no { color: var(--bad); background: color-mix(in srgb, var(--bad) 16%, transparent); font-weight: 600; text-decoration: underline; }
.list { padding: 0; list-style: none; }
.list li { overflow-wrap: anywhere; }
summary { width: fit-content; color: var(--text-2); cursor: pointer; }
pre { max-height: 240px; margin: 6px 0 0; padding: 8px 10px; overflow: auto; border-radius: 6px; background: var(--hover); font: 12px/1.5 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
`
