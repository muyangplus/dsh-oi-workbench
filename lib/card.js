(function(){let e={hydro:`Hydro`,hoj:`HOJ`,syncoj:`SyncOJ`,hustoj:`HUSTOJ`,qduoj:`QDUOJ`,luogu:`洛谷`,uoj:`UOJ`,domjudge:`DOMjudge`,dmoj:`DMOJ`};function t(e){let t=/^(.+?) {2}([■□]+) \d+\/\d+ {2}(?:已完成|待完成：(.+))$/.exec(e);if(t!==null)return{name:t[1],done:[...t[2]].map(e=>e===`■`),pending:t[3]?.split(`、`)??[]}}function n(e){let[t=``,...n]=e.split(`
`),r=[],i=[],a=[],o;for(let e of n){let t=/^\s*\[subtask (\d+)\] (\S+) \+(\d+)/.exec(e),n=/^\s*\[\d+\] (.+?): ([A-Z]+)(?: \+\d+)? \((.*?)\)?$/.exec(e),s=/^\s*\[(error|warn|note)\] (.+)$/.exec(e);t===null?n===null?s!==null&&a.push({level:s[1],text:s[2]}):r.push({name:n[1],verdict:n[2],detail:n[3]}):i.push(`子任务 ${t[1]}：${t[2]}，${t[3]} 分`),o=/^\[result\] (\d+\/\d+)/.exec(e)?.[1]??o}let s=new Intl.Collator(`en`,{numeric:!0});return r.sort((e,t)=>s.compare(e.name,t.name)),{message:t,log:n.join(`
`).trim(),...o===void 0?{}:{score:o},cases:r,subtasks:i,notes:a,truncated:n.some(e=>e.startsWith(`…（已省略前 `))}}let r={algohone_check:`检查`,algohone_judge:`评测`,algohone_build:`打包`},i=/* @__PURE__ */ new Map,a={},o=``,s,c,l=!1,u=!1,d=!1,f=``,p=``,m=!1,h=!1,g=0,_=/* @__PURE__ */ new Map;function v(e){window.parent.postMessage({jsonrpc:`2.0`,...e},`*`)}function y(e,t){let n=++g;return new Promise((r,i)=>{_.set(n,{resolve:r,reject:i}),v({id:n,method:e,params:t})})}window.addEventListener(`message`,e=>{if(e.source!==window.parent)return;let t=e.data;if(typeof t!=`object`||!t)return;if(t.method===void 0){let e=_.get(t.id);_.delete(t.id),t.error===void 0?e?.resolve(t.result??{}):e?.reject(Error(t.error.message??`客户端拒绝了请求`));return}let n=t.params??{};t.method===`ui/notifications/tool-input`?a=n.arguments??{}:t.method===`ui/notifications/tool-result`?w(n):t.method===`ui/notifications/tool-cancelled`?(d=!0,p=`操作已取消`,M()):t.method===`ui/notifications/host-context-changed`?b(n):t.id!==void 0&&(t.method===`ping`||t.method===`ui/resource-teardown`?v({id:t.id,result:{}}):v({id:t.id,error:{code:-32601,message:`Method not found`}}))});function b(e){let t=document.documentElement;(e.theme===`light`||e.theme===`dark`)&&(t.style.colorScheme=e.theme);let n=e.styles?.variables;for(let[e,r]of Object.entries(n??{}))e.startsWith(`--`)&&r!==void 0&&t.style.setProperty(e,r);let r=e.toolInfo?.tool?.name;r!==void 0&&(o=r)}function x(e){return(e.content??[]).map(e=>e.text??``).join(`
`)}function S(e){let t=i.get(e);return t===void 0&&i.set(e,t={dir:e,source:``,target:`both`}),t}function C(e,r){let i={report:n(x(r)),failed:r.isError===!0};e.outcome=i;let a=r._meta?.progress;return typeof a==`string`&&(e.progress=t(a)),i}function w(e){if(d=!0,p=``,typeof a.dir==`string`){let t=S(a.dir);typeof a.source==`string`&&(t.source=a.source),typeof a.target==`string`&&(t.target=a.target),s=t.dir,C(t,e)}else{u=!0;try{if(e.isError)throw Error(x(e));let n=JSON.parse(x(e));for(let{dir:e,progress:r}of n.problems)S(e).progress=t(r);n.problems.length===1&&(s=n.problems[0].dir),f=[n.root,...n.contests.length>0?[`${n.contests.length} 场比赛计划`]:[],...n.update===void 0?[]:[n.update]].join(` · `)}catch(e){p=e instanceof Error?e.message:String(e)}}M()}async function T(e,t){if(c!==void 0)return;c={dir:t.dir,action:e},M();let i={dir:t.dir,...e===`algohone_judge`?t.source===``?{}:{source:t.source}:e===`algohone_build`?{target:t.target}:{}};try{let{report:n}=C(t,await y(`tools/call`,{name:e,arguments:i}));h&&y(`ui/update-model-context`,{content:[{type:`text`,text:`用户在卡片中对题目 ${t.dir} 执行了${r[e]}：${n.message}`}]}).catch(()=>void 0)}catch(i){t.outcome={report:n(`${r[e]}没有完成：${i instanceof Error?i.message:String(i)}`),failed:!0}}c=void 0,M()}function E(e,t,...n){let r=document.createElement(e);return t!==``&&(r.className=t),r.append(...n.filter(e=>e!==void 0)),r}function D(e,t,n,r=`btn`){let i=E(`button`,r,e);return i.type=`button`,i.dataset.key=t,i.addEventListener(`click`,n),i}function O({done:e,pending:t}){let n=E(`span`,`bar`,...e.map(e=>E(`i`,e?`on`:``)));return n.setAttribute(`aria-hidden`,`true`),E(`span`,`progress`,n,E(`span`,`count`,`${e.length-t.length}/${e.length}`),E(`span`,`muted`,t.length===0?`已完成`:`下一步：${t[0]}`))}function k({report:e,failed:t}){let n=e.cases.filter(e=>e.verdict!==`AC`),r=e.score!==void 0&&n.length>0,i=E(`div`,`outcome`,E(`p`,`message ${t?`bad`:r?`warn`:`good`}`,e.message));if(e.cases.length>0){let t=e.cases.map(e=>{let t=E(`span`,e.verdict===`AC`?`cell ok`:`cell no`,e.name.replace(/\.in$/,``));return t.title=`${e.name} ${e.verdict} ${e.detail}`,t});if(i.append(E(`p`,`muted`,`${e.cases.length} 个测试点，通过 ${e.cases.length-n.length} 个${e.truncated?`（输出过长，只显示后面一部分）`:``}`),E(`div`,`cells`,...t)),n.length>0){let e=n.length-10;i.append(E(`ul`,`list`,...n.slice(0,10).map(e=>E(`li`,``,E(`b`,``,`${e.name} ${e.verdict}`),` ${e.detail}`)),e>0?E(`li`,`muted`,`另有 ${e} 个，见完整输出`):void 0))}}e.subtasks.length>0&&i.append(E(`ul`,`list`,...e.subtasks.map(e=>E(`li`,``,e))));let a=e.score===void 0?e.notes:[];return a.length>0&&i.append(E(`ul`,`list`,...a.map(({level:e,text:t})=>E(`li`,``,E(`b`,e,{error:`错误`,warn:`警告`,note:`注意`}[e]),` ${t}`)))),e.log!==``&&i.append(E(`details`,``,E(`summary`,``,`完整输出`),E(`pre`,``,e.log))),i}function A(t){let n=c?.dir===t.dir?c.action:void 0,i=E(`div`,`detail`);if(m){let a=e=>{let i=D(n===e?`正在${r[e]}…`:r[e],`${e}:${t.dir}`,()=>void T(e,t));return i.disabled=c!==void 0,i},o=a(`algohone_judge`);o.title=`评测${t.source===``?`标程`:` ${t.source}`}`;let s=E(`select`,``,...Object.entries({both:`Hydro 与 HOJ`,...e}).map(([e,t])=>{let n=E(`option`,``,t);return n.value=e,n}));s.value=t.target,s.disabled=c!==void 0,s.dataset.key=`target:${t.dir}`,s.setAttribute(`aria-label`,`打包的目标 OJ`),s.addEventListener(`change`,()=>{t.target=s.value}),i.append(E(`div`,`actions`,a(`algohone_check`),o,E(`span`,`group`,s,a(`algohone_build`)))),t.source!==``&&i.append(E(`p`,`muted`,`评测的源码：${t.source}`))}return t.outcome!==void 0&&n===void 0&&i.append(k(t.outcome)),i}function j(){let e=[...i.values()].sort((e,t)=>Number(e.progress?.pending.length===0)-Number(t.progress?.pending.length===0)),t=(l?e:e.slice(0,6)).map(e=>{let t=e.dir===s,n=D(``,`row:${e.dir}`,()=>{s=t?void 0:e.dir,M()},`row`);return n.setAttribute(`aria-expanded`,String(t)),n.append(E(`span`,`name`,e.dir),e.progress===void 0?``:O(e.progress)),E(`div`,t?`item open`:`item`,n,t?A(e):void 0)});return e.length>6&&t.push(E(`div`,`more`,D(l?`收起`:`显示全部 ${e.length} 道题`,`more`,()=>{l=!l,M()},`link`))),t}function M(){let e=document.activeElement?.dataset?.key,t=E(`main`,``);if(p!==``&&t.append(E(`p`,`message bad`,p)),!d)t.append(E(`p`,`muted`,o===`algohone_judge`?`正在评测…`:o===`algohone_build`?`正在打包…`:`正在读取…`));else if(u)i.size>0?t.append(...j()):p===``&&t.append(E(`p`,`muted`,`工作台里还没有题目。含有 spec.json 的目录会显示在这里。`));else if(s!==void 0){let e=S(s);t.append(E(`div`,`title`,E(`span`,`name`,e.dir),e.progress===void 0?void 0:O(e.progress)),A(e))}f!==``&&t.append(E(`p`,`footer`,f)),document.body.replaceChildren(t),e!==void 0&&document.querySelector(`[data-key="${CSS.escape(e)}"]`)?.focus()}let N=document.createElement(`style`);N.textContent=`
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
`,document.head.append(N),M();let P=0;new ResizeObserver(()=>{let e=Math.ceil(document.body.getBoundingClientRect().height);e!==P&&(P=e,v({method:`ui/notifications/size-changed`,params:{width:document.documentElement.clientWidth,height:e}}))}).observe(document.body),y(`ui/initialize`,{protocolVersion:`2026-01-26`,appInfo:{name:`algohone-card`,version:`1`},appCapabilities:{availableDisplayModes:[`inline`]}}).then(e=>{let t=e.hostCapabilities??{};m=t.serverTools!==void 0,h=t.updateModelContext!==void 0,b(e.hostContext??{}),v({method:`ui/notifications/initialized`,params:{}}),M()},e=>{d=!0,p=`卡片无法连接到客户端：${e.message}`,M()})})();