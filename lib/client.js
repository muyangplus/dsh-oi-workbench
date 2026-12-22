window.__ModuleLoader__.load({
	id: "@muyangplus/oi-workbench",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		// src/client/icons.tsx
		/** Shared drawing attributes for the 16px glyph grid. */
		const GLYPH = {
			viewBox: "0 0 16 16",
			fill: "none",
			stroke: "currentColor",
			strokeLinecap: "round",
			strokeLinejoin: "round",
			"aria-hidden": true
		};
		/** Shared drawing attributes for larger area glyphs (stat tiles). */
		const TILE_GLYPH = {
			...GLYPH,
			strokeWidth: 1.2
		};
		/**
		* The sidebar row glyph: a small terminal/box hybrid standing for the
		* problem-setting workbench.
		* @param props - the shell's icon share.
		* @returns the decorative workbench glyph.
		*/
		function WorkbenchIcon({ size, active }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				...GLYPH,
				"data-dsh-panel-entry": "oi-workbench",
				width: size,
				height: size,
				strokeWidth: active ? 1.55 : 1.3,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "1.9",
						y: "2.6",
						width: "12.2",
						height: "10.8",
						rx: "2.2"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.7 6.2 6.6 8l-1.9 1.8" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8.6 9.8h2.7" })
				]
			});
		}
		/** Wrap one small glyph body in the shared 16px SVG frame. */
		function Glyph({ size = 14, children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				...GLYPH,
				width: size,
				height: size,
				strokeWidth: "1.4",
				children
			});
		}
		/** Refresh / reload snapshot. */
		function RefreshIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M13.4 8a5.4 5.4 0 1 1-1.6-3.8" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M13.4 2.6v2.5h-2.5" })]
			});
		}
		/** Check / validate. */
		function CheckIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M3.2 8.4 6.4 11.6 12.8 4.6" })
			});
		}
		/** Package / build. */
		function BoxIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 1.9 14 5.2v6.2L8 14.7 2 11.4V5.2z" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2 5.2 8 8.5l6-3.3" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 8.5v6.2" })
				]
			});
		}
		/** Run / local judge. */
		function PlayIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.8 3.2 12.6 8l-7.8 4.8z" })
			});
		}
		/** Open the problem directory. */
		function FolderIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2 3.6h4l1.5 1.6h6.5v7.2H2z" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2 6.2h12" })]
			});
		}
		/** Add / create. */
		function PlusIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 3v10M3 8h10" })
			});
		}
		/** Delete. */
		function TrashIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2.8 4.7h10.4" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M6 4.7V3.1h4v1.6" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.2 4.7l.6 8.2h6.4l.6-8.2" })
				]
			});
		}
		/** OJ connection test. */
		function PlugIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M5.6 2.2v3.1M10.4 2.2v3.1" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M3.4 5.3h9.2v1.9a4.6 4.6 0 0 1-9.2 0z" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 12.1v1.9" })
				]
			});
		}
		/** Dismiss. */
		function CloseIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" })
			});
		}
		/** Terminal output / command log. */
		function TerminalIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "1.9",
						y: "2.6",
						width: "12.2",
						height: "10.8",
						rx: "1.8"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.4 6.2 6.4 8l-2 1.8" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8.2 9.8h3.2" })
				]
			});
		}
		/** Help / documentation. */
		function HelpIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "8",
						cy: "8",
						r: "6.1"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M6.2 6.1a1.85 1.85 0 1 1 2.7 1.65c-.55.32-.9.85-.9 1.6" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 11.9h.01" })
				]
			});
		}
		/** Contest / trophy. */
		function TrophyIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M5 2.6h6v3.3a3 3 0 0 1-6 0z" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M5 3.8H3.2v1.1a3 3 0 0 0 1.9 2.7M11 3.8h1.8v1.1a3 3 0 0 1-1.9 2.7" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 8.9v2.4M5.8 13.4h4.4" })
				]
			});
		}
		/** Stats tile glyph: grid of small panels. */
		function DashboardIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				...TILE_GLYPH,
				width: props.size ?? 16,
				height: props.size ?? 16,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2",
						y: "2",
						width: "5",
						height: "5",
						rx: "1.1"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "9",
						y: "2",
						width: "5",
						height: "5",
						rx: "1.1"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2",
						y: "9",
						width: "5",
						height: "5",
						rx: "1.1"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "9",
						y: "9",
						width: "5",
						height: "5",
						rx: "1.1"
					})
				]
			});
		}
		/** Stats tile glyph: problem list. */
		function ListIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				...TILE_GLYPH,
				width: props.size ?? 16,
				height: props.size ?? 16,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M3 4.5h2M6.5 4.5h6.5M3 8h2M6.5 8h6.5M3 11.5h2M6.5 11.5h6.5" })
			});
		}
		/** Return from a detail pane to its list. */
		function BackIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M9.8 3.4 5.2 8l4.6 4.6" })
			});
		}
		/** Overview. */
		function HomeIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2.6 7.4 8 2.9l5.4 4.5v5.7H2.6z" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M6.5 13.1V9.4h3v3.7" })]
			});
		}
		/** Publish to an OJ. */
		function UploadIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 10.6V2.8M4.8 6 8 2.8 11.2 6" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2.8 10.8v2.4h10.4v-2.4" })]
			});
		}
		/** Software update. */
		function DownloadIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 2.8v7.8M4.8 7.4 8 10.6l3.2-3.2" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2.8 13.2h10.4" })]
			});
		}
		/** Eye: preview. */
		function EyeIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M1.5 8S4 3.6 8 3.6 14.5 8 14.5 8 12 12.4 8 12.4 1.5 8 1.5 8z" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "8",
					cy: "8",
					r: "2"
				})]
			});
		}
		// src/api/contract.ts
		/** Online judges a problem package can be built for, in display order. */
		const PACKAGE_LABELS = {
			hydro: "Hydro",
			hoj: "HOJ",
			syncoj: "SyncOJ",
			hustoj: "HUSTOJ",
			qduoj: "QDUOJ",
			luogu: "洛谷",
			uoj: "UOJ",
			domjudge: "DOMjudge",
			dmoj: "DMOJ"
		};
		/** Display name of each OJ kind. */
		const OJ_LABELS = {
			hydro: "Hydro",
			hoj: "HOJ",
			syncoj: "SyncOJ"
		};
		/** Rules each kind of OJ can create a contest with. */
		const CONTEST_RULES = {
			hydro: [
				"oi",
				"ioi",
				"acm"
			],
			hoj: ["oi", "acm"],
			syncoj: []
		};
		// src/client/syncoj.tsx
		/**
		* SyncOJ part of the publish forms: pick a contest, preview the import, then
		* confirm. Overwriting problems and changing a running contest each need their
		* own confirmation.
		*
		* @module @muyangplus/oi-workbench/client/syncoj
		*/
		const STATUS_LABELS = {
			draft: "未开始",
			running: "进行中",
			frozen: "封榜",
			closed: "已结束",
			finished: "已结束"
		};
		/** Status of a contest, for the picker and the preview. */
		function contestNote(contest) {
			return STATUS_LABELS[contest.status] ?? contest.status;
		}
		/** Publish form of one SyncOJ connection. Mount it with a key that changes with the connection and the source. */
		function SyncojForm(props) {
			const { profile, source, disabled } = props;
			const [contests, setContests] = (0, react.useState)(null);
			const [contestId, setContestId] = (0, react.useState)(0);
			const [ident, setIdent] = (0, react.useState)("");
			const [preview, setPreview] = (0, react.useState)(null);
			const [overwrite, setOverwrite] = (0, react.useState)(false);
			const [running, setRunning] = (0, react.useState)(false);
			const single = "dir" in source;
			const target = single ? {
				dir: source.dir,
				ident: ident.trim()
			} : { plan: source.plan };
			const overwritten = (preview?.problems ?? []).filter((problem) => problem.exists).map((problem) => problem.ident);
			const isRunning = preview?.inProgress === true;
			const confirmed = preview !== null && (overwritten.length === 0 || overwrite) && (!isRunning || running);
			const locked = disabled || !props.configured;
			const forget = () => {
				setPreview(null);
				setOverwrite(false);
				setRunning(false);
			};
			const loadContests = () => {
				forget();
				props.run(`syncoj-contests:${profile.id}`, `读取场次 ${profile.name}`, {
					kind: "syncoj-contests",
					id: profile.id
				}, (outcome) => {
					if (outcome.contests === void 0) return;
					const found = outcome.contests;
					setContests(found);
					setContestId((current) => found.some((entry) => entry.id === current) ? current : 0);
				});
			};
			const startPreview = () => {
				forget();
				props.run(`syncoj-preview:${source.name}`, `预演发布 ${source.name}`, {
					kind: "syncoj-publish",
					profileId: profile.id,
					contestId,
					...target,
					dryRun: true
				}, (outcome) => setPreview(outcome.preview ?? null));
			};
			const publish = () => {
				forget();
				props.run(`syncoj-publish:${source.name}`, `发布 ${source.name}`, {
					kind: "syncoj-publish",
					profileId: profile.id,
					contestId,
					...target,
					overwrite,
					running,
					dryRun: false
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-fields",
					children: [
						props.children,
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "oiwb-field",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "场次" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								className: "oiwb-select",
								value: contestId,
								disabled: locked || contests === null,
								onChange: (event) => {
									setContestId(Number(event.target.value));
									forget();
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: 0,
									children: contests === null ? "先读取场次" : contests.length === 0 ? "还没有场次" : "请选择"
								}), (contests ?? []).map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: entry.id,
									children: [
										entry.name,
										"（",
										contestNote(entry),
										"）"
									]
								}, entry.id))]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: contests === null ? "oiwb-btn primary" : "oiwb-btn",
							disabled: locked,
							onClick: loadContests,
							children: contests === null ? "读取场次" : "刷新场次"
						}),
						single ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "oiwb-field",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "题目标识" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "oiwb-input",
								value: ident,
								disabled,
								onChange: (event) => {
									setIdent(event.target.value);
									forget();
								},
								placeholder: "使用题目目录名"
							})]
						}) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: contestId !== 0 && preview === null ? "oiwb-btn primary" : "oiwb-btn",
							disabled: locked || contestId === 0,
							onClick: startPreview,
							children: "预演"
						})
					]
				}),
				preview === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: "oiwb-hint",
						children: [
							"将写入场次「",
							preview.contest.name,
							"」（",
							isRunning ? "进行中" : contestNote(preview.contest),
							"）"
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: "oiwb-rows is-boxed",
						children: preview.problems.map((problem) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("strong", { children: [
								problem.ident,
								" ",
								problem.title
							] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "oiwb-hint",
								children: [
									problem.kind,
									...problem.timeMs === null ? [] : [`${problem.timeMs} ms`],
									...problem.memoryMb === null ? [] : [`${problem.memoryMb} MB`],
									`${problem.cases} 个测试点`,
									`${problem.score} 分`,
									...problem.warnings
								].join("，")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: problem.exists ? "oiwb-warn" : "oiwb-ok",
								children: problem.exists ? "覆盖" : "新建"
							})
						] }, problem.key))
					}),
					preview.notes.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint",
						children: preview.notes.join("；")
					}),
					overwritten.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-banner is-warn",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: overwrite,
							disabled,
							onChange: (event) => setOverwrite(event.target.checked)
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							"覆盖场次中已有的 ",
							overwritten.join("、"),
							"，原来的数据与评测设置会被替换"
						] })]
					}),
					isRunning ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-banner is-warn",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: running,
							disabled,
							onChange: (event) => setRunning(event.target.checked)
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "这个场次正在进行，仍要修改题目" })]
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-row",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn primary",
							disabled: locked || !confirmed,
							onClick: publish,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UploadIcon, { size: 13 }), "确认发布"]
						})
					})
				] }),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-hint",
					children: props.configured ? "先选场次并预演，再确认发布。预演会上传题目包供 SyncOJ 核对，不改动场次。" : "此连接还没有访问令牌，请先在「OJ」页填写。"
				})
			] });
		}
		// src/client/api.ts
		/** Prefix of every host route; mirrors `API_PREFIX` in the frozen contract. */
		const API_PREFIX = "/oi-workbench/api";
		/** Stylesheet of the formulas in a rendered statement. */
		const KATEX_STYLESHEET = `${API_PREFIX}/katex/katex.css`;
		/** Timeout for one state snapshot read. */
		const STATE_TIMEOUT_MS = 15e3;
		/** Timeout for one mutating action (the host may run a Python tool for it). */
		const ACTION_TIMEOUT_MS = 18e4;
		/** Judging and building take longer with large data; slightly above the limits of the host, which name the reason. */
		const LONG_ACTION_TIMEOUTS_MS = {
			judge: 66e4,
			validate: 66e4,
			stress: 66e4,
			build: 66e4,
			"syncoj-publish": 96e4,
			verify: 186e4,
			"contest-build": 186e4,
			"update-install": 9e5
		};
		/** Turn an unknown thrown value into one readable line. */
		function describeError(error) {
			if (error instanceof Error) {
				if (error.name === "AbortError") return "请求超时或已取消";
				return error.message || error.name;
			}
			return typeof error === "string" ? error : "未知网络错误";
		}
		function isRecord(value) {
			return typeof value === "object" && value !== null;
		}
		/**
		* Narrow one parsed response body to the wire envelope.
		* @param payload - parsed JSON value, or undefined when the body was empty.
		* @returns the narrowed envelope, or undefined when the body breaks the contract.
		*/
		function envelopeOf(payload) {
			if (!isRecord(payload) || typeof payload.ok !== "boolean") return void 0;
			if (payload.ok === false) return typeof payload.error === "string" ? {
				ok: false,
				error: payload.error
			} : void 0;
			if (!("value" in payload)) return void 0;
			return {
				ok: true,
				value: payload.value
			};
		}
		/** One fetch round-trip that never throws and normalizes every failure mode. */
		async function request(path, init, timeoutMs) {
			const controller = typeof AbortController === "function" ? new AbortController() : void 0;
			const timer = controller === void 0 ? void 0 : setTimeout(() => controller.abort(), timeoutMs);
			try {
				const response = await fetch(API_PREFIX + path, {
					cache: "no-store",
					headers: { accept: "application/json" },
					...init,
					...controller === void 0 ? {} : { signal: controller.signal }
				});
				const text = await response.text();
				let payload;
				try {
					payload = text.length > 0 ? JSON.parse(text) : void 0;
				} catch {
					payload = void 0;
				}
				const envelope = envelopeOf(payload);
				if (envelope === void 0) {
					const snippet = text.trim().slice(0, 240);
					const reason = snippet.length > 0 ? `：${snippet}` : "";
					return {
						ok: false,
						error: `宿主返回了无法识别的响应（HTTP ${response.status}）${reason}`
					};
				}
				if (!envelope.ok) return {
					ok: false,
					error: envelope.error
				};
				if (!response.ok) return {
					ok: false,
					error: `宿主返回 HTTP ${response.status} ${response.statusText}`.trim()
				};
				return {
					ok: true,
					value: envelope.value
				};
			} catch (error) {
				return {
					ok: false,
					error: describeError(error)
				};
			} finally {
				if (timer !== void 0) clearTimeout(timer);
			}
		}
		/**
		* Read the current workbench snapshot.
		* @returns the state, or a readable error string.
		*/
		function fetchState() {
			return request("/state", { method: "GET" }, STATE_TIMEOUT_MS);
		}
		/** Read the rendered statement of one problem. */
		function fetchStatement(dir) {
			return request(`/statement?dir=${encodeURIComponent(dir)}`, { method: "GET" }, STATE_TIMEOUT_MS);
		}
		/** Read the running or most recent publication. */
		function fetchPublishJob() {
			return request("/publish", { method: "GET" }, STATE_TIMEOUT_MS);
		}
		/** Read the running or most recent verification of each problem. */
		function fetchVerifyJobs() {
			return request("/verify", { method: "GET" }, STATE_TIMEOUT_MS);
		}
		/**
		* Ask the host to perform one action.
		* @param action - contract action payload.
		* @returns the outcome (which may itself carry `ok: false`), or a transport error.
		*/
		function runAction(action) {
			return request("/action", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(action)
			}, LONG_ACTION_TIMEOUTS_MS[action.kind] ?? ACTION_TIMEOUT_MS);
		}
		// src/client/data-tools.tsx
		/**
		* Test data tools of one problem: validation and stress testing.
		*
		* @module @muyangplus/oi-workbench/client/data-tools
		*/
		function DataTools(props) {
			const { problem, disabled } = props;
			const [source, setSource] = (0, react.useState)("");
			const [rounds, setRounds] = (0, react.useState)("");
			const [error, setError] = (0, react.useState)(null);
			const stress = () => {
				const count = rounds.trim() === "" ? void 0 : Number(rounds.trim());
				if (count !== void 0 && (!Number.isInteger(count) || count < 1 || count > 1e6)) {
					setError("轮数需为 1–1000000 之间的整数");
					return;
				}
				setError(null);
				const file = source.trim();
				props.run(`stress:${problem.path}`, `对拍 ${problem.name}`, {
					kind: "stress",
					dir: problem.path,
					...file === "" ? {} : { source: file },
					...count === void 0 ? {} : { rounds: count }
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-section",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "数据校验" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-row",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "oiwb-hint",
						children: "用 validator.cpp 检查每个输入的格式与范围，并提示没有取到的上下界。"
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "oiwb-btn",
						disabled,
						onClick: () => void props.run(`validate:${problem.path}`, `校验数据 ${problem.name}`, {
							kind: "validate",
							dir: problem.path
						}),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, { size: 13 }), "校验数据"]
					})]
				})]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "自动对拍" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-fields",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "与暴力比较的源码" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									value: source,
									onChange: (event) => setSource(event.target.value),
									placeholder: "标程；填错解可寻找击杀数据"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field is-short",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "轮数" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									inputMode: "numeric",
									value: rounds,
									onChange: (event) => setRounds(event.target.value),
									placeholder: "10000"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: stress,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlayIcon, { size: 13 }), "开始对拍"]
							})
						]
					}),
					error === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-form-error",
						children: error
					})
				]
			})] });
		}
		// src/client/layout.tsx
		/**
		* Shared layout pieces of the workbench panel: the list-and-detail split every
		* data tab uses, and the progress marks.
		*
		* @module @muyangplus/oi-workbench/client/layout
		*/
		/**
		* List on the left, the selected entry on the right. A narrow panel shows one
		* of the two at a time, so the split also remembers whether the detail is open.
		*/
		function SplitView(props) {
			const [opened, setOpened] = (0, react.useState)(props.startOpen === true);
			const open = opened || props.forceOpen === true;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: open ? "oiwb-split is-open" : "oiwb-split",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("aside", {
					className: "oiwb-list-pane",
					"aria-label": props.label,
					children: [props.top, props.items.length === 0 ? props.empty : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: "oiwb-items",
						children: props.items.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: item.key === props.selected ? "oiwb-item is-active" : "oiwb-item",
							"aria-current": item.key === props.selected ? "true" : void 0,
							onClick: () => {
								props.onSelect(item.key);
								setOpened(true);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "oiwb-item-line",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "oiwb-item-title",
									title: item.title,
									children: item.title
								}), item.meta === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "oiwb-item-meta",
									children: item.meta
								})]
							}), item.extra]
						}) }, item.key))
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-detail",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "oiwb-btn ghost oiwb-back",
						onClick: () => {
							setOpened(false);
							props.onBack?.();
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BackIcon, { size: 13 }), "返回列表"]
					}), props.children]
				})]
			});
		}
		/** Title block of a detail pane. */
		function DetailHead(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
				className: "oiwb-detail-head",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-detail-name",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: props.title }), props.note === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: props.note })]
				}), props.children === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "oiwb-row",
					children: props.children
				})]
			});
		}
		/** One segment per step, filled when done. */
		function Segments(props) {
			const done = props.steps.filter((step) => step.done).length;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "oiwb-segments",
				role: "progressbar",
				"aria-label": props.label,
				"aria-valuemin": 0,
				"aria-valuemax": props.steps.length,
				"aria-valuenow": done,
				children: props.steps.map((step) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: step.done ? "is-done" : void 0,
					title: `${step.label}：${step.done ? "已完成" : "未完成"}`
				}, step.label))
			});
		}
		/** Ring filled to `value / total`, with a short text inside. */
		function Ring(props) {
			const share = props.total === 0 ? 0 : props.value / props.total * 100;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "oiwb-ring",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
					viewBox: "0 0 40 40",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "20",
						cy: "20",
						r: "17"
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "20",
						cy: "20",
						r: "17",
						pathLength: 100,
						strokeDasharray: `${share} 100`,
						transform: "rotate(-90 20 20)"
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: props.text })]
			});
		}
		/** Status dot. */
		function Dot(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: `oiwb-dot is-${props.tone}`,
				"aria-hidden": "true"
			});
		}
		// src/client/statement.tsx
		/**
		* Statement preview of one problem. The host renders `problem.md` and returns
		* sanitized HTML; this component only loads and shows it.
		*
		* @module @muyangplus/oi-workbench/client/statement
		*/
		/** Reads the statement again whenever the panel state is refreshed. */
		function StatementPreview(props) {
			const { dir, state } = props;
			const [result, setResult] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				let current = true;
				fetchStatement(dir).then((next) => {
					if (current) setResult(next);
				});
				return () => {
					current = false;
				};
			}, [dir, state]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-section",
				"aria-label": "题面预览",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("link", {
					rel: "stylesheet",
					href: KATEX_STYLESHEET
				}), result === null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-hint",
					children: "正在读取题面…"
				}) : !result.ok ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-form-error",
					children: result.error
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					result.value.warnings.map((warning, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-form-error",
						children: warning
					}, index)),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-statement",
						dangerouslySetInnerHTML: { __html: result.value.html }
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint",
						children: "修改 problem.md 后点击刷新即可更新。各 OJ 的字体与间距会略有不同，发布后仍需到网页上核对。"
					})
				] })]
			});
		}
		// src/client/styles.ts
		/**
		* Panel styles. Every selector is scoped by the panel's own class prefix and
		* every color reads a `--dsw-*` theme token first, so light, dark and skinned
		* themes keep native contrast. No CSS-module build chain is involved.
		*
		* @module @muyangplus/oi-workbench/client/styles
		*/
		const STYLES = `
[data-dsh-oiwb-view] {
  --oiwb-border: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.24));
  --oiwb-border-strong: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  --oiwb-text: var(--dsw-alias-label-primary, #e8ecf3);
  --oiwb-text-2: var(--dsw-alias-label-secondary, #a3adbf);
  --oiwb-text-3: var(--dsw-alias-label-tertiary, #8590a4);
  /* The host's own primary color is black or white, so the accent takes its blue instead.
     Mixing in the text color keeps accent text readable on light and dark alike. */
  --oiwb-blue: var(--dsw-static-blue-500, #3b82f6);
  --oiwb-brand: color-mix(in srgb, var(--oiwb-blue) 72%, var(--oiwb-text));
  --oiwb-brand-fill: var(--dsw-static-blue-600, #2563eb);
  --oiwb-on-brand: #ffffff;
  --oiwb-danger: var(--dsw-alias-label-danger, #f27d8a);
  --oiwb-warning: var(--dsw-alias-label-warning, #e6a549);
  --oiwb-success: var(--dsw-alias-detail-success, #43c388);
  --oiwb-success-text: color-mix(in srgb, var(--oiwb-success) 72%, var(--oiwb-text));
  --oiwb-warning-text: color-mix(in srgb, var(--oiwb-warning) 72%, var(--oiwb-text));
  --oiwb-subtle: color-mix(in srgb, var(--oiwb-text) 4%, transparent);
  --oiwb-hover: color-mix(in srgb, var(--oiwb-text) 7%, transparent);
  --oiwb-track: color-mix(in srgb, var(--oiwb-text) 14%, transparent);
  --oiwb-selected: color-mix(in srgb, var(--oiwb-blue) 15%, transparent);
  --oiwb-input-bg: var(--dsw-specific-input-major, color-mix(in srgb, var(--oiwb-text) 3%, transparent));
  --oiwb-mono: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  --oiwb-font: var(--dsw-font-family, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--oiwb-text);
  font-family: var(--oiwb-font);
  font-size: 13.5px;
  line-height: 1.55;
  container-type: inline-size;
}
[data-dsh-oiwb-view] *,
[data-dsh-oiwb-view] *::before,
[data-dsh-oiwb-view] *::after {
  box-sizing: border-box;
}
[data-dsh-oiwb-view] :is(h1, h2, h3, p) {
  margin: 0;
}
[data-dsh-oiwb-view] code {
  font-family: var(--oiwb-mono);
  font-size: 12px;
}
[data-dsh-oiwb-view] svg {
  flex: none;
}
.oiwb-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* --- header ---------------------------------------------------------------- */
.oiwb-head {
  display: flex;
  align-items: center;
  gap: 18px;
  flex: none;
  height: 54px;
  padding: 0 16px 0 20px;
  border-bottom: 1px solid var(--oiwb-border);
}
.oiwb-title {
  flex: none;
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}
.oiwb-tabs {
  display: flex;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 4px 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.oiwb-tab {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: none;
  height: 34px;
  padding: 0 12px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--oiwb-text-2);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.oiwb-tab:hover {
  background: var(--oiwb-hover);
  color: var(--oiwb-text);
}
.oiwb-tab.is-active {
  background: var(--oiwb-selected);
  color: var(--oiwb-brand);
  font-weight: 600;
}
.oiwb-tab-count {
  font-size: 12px;
  font-weight: 400;
  opacity: 0.75;
}
.oiwb-tab-new {
  padding: 0 6px;
  border-radius: 8px;
  background: var(--oiwb-brand-fill);
  color: var(--oiwb-on-brand);
  font-size: 11px;
  font-weight: 600;
  line-height: 17px;
}

/* --- body ------------------------------------------------------------------ */
.oiwb-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
.oiwb-body > .oiwb-stack,
.oiwb-body > .oiwb-page,
.oiwb-body > .oiwb-placeholder {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 22px max(28px, (100% - 1180px) / 2) 32px;
}
.oiwb-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.oiwb-stack > * {
  flex: none;
}
.oiwb-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.oiwb-text {
  color: var(--oiwb-text-2);
}
.oiwb-hint {
  font-size: 12.5px;
  color: var(--oiwb-text-2);
}
.oiwb-ok {
  color: var(--oiwb-success-text);
}
.oiwb-warn {
  color: var(--oiwb-warning-text);
}

/* --- list and detail ------------------------------------------------------- */
.oiwb-split {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}
.oiwb-list-pane {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 312px;
  min-height: 0;
  border-right: 1px solid var(--oiwb-border);
  background: var(--oiwb-subtle);
}
.oiwb-list-top {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: none;
  padding: 14px 14px 8px;
}
.oiwb-filters {
  display: flex;
  gap: 2px;
}
.oiwb-filters button {
  appearance: none;
  height: 26px;
  padding: 0 9px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--oiwb-text-2);
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
}
.oiwb-filters button:hover {
  background: var(--oiwb-hover);
}
.oiwb-filters button.is-active {
  background: var(--oiwb-hover);
  color: var(--oiwb-text);
  font-weight: 600;
}
.oiwb-items {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 4px 10px 14px;
  overflow: auto;
  list-style: none;
}
.oiwb-item {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-bottom: 2px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.oiwb-item:hover {
  background: var(--oiwb-hover);
}
.oiwb-item.is-active {
  background: var(--oiwb-selected);
}
.oiwb-item-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}
.oiwb-item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oiwb-item-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: 12px;
  color: var(--oiwb-text-2);
}
.oiwb-item-note {
  margin-top: -5px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--oiwb-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oiwb-list-empty {
  padding: 18px 22px;
  color: var(--oiwb-text-2);
}
.oiwb-detail {
  display: flex;
  flex-direction: column;
  gap: 22px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: auto;
  padding: 24px 32px 32px;
}
.oiwb-detail > *,
.oiwb-workflow > * {
  flex: none;
  width: 100%;
  max-width: 1040px;
}
.oiwb-btn.oiwb-back {
  display: none;
}
.oiwb-detail-head {
  display: flex;
  align-items: flex-start;
  gap: 12px 16px;
  flex-wrap: wrap;
}
.oiwb-detail-name {
  flex: 1 1 200px;
  min-width: 0;
}
.oiwb-detail-name h2 {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.oiwb-detail-name p {
  margin-top: 2px;
  color: var(--oiwb-text-2);
  overflow-wrap: anywhere;
}
.oiwb-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.oiwb-section h3 {
  font-size: 14px;
  font-weight: 650;
}

/* --- progress marks -------------------------------------------------------- */
.oiwb-segments {
  display: flex;
  gap: 3px;
  width: 100%;
}
.oiwb-segments > span {
  flex: 1 1 0;
  height: 4px;
  border-radius: 2px;
  background: var(--oiwb-track);
}
.oiwb-segments > .is-done {
  background: var(--oiwb-success);
}
.oiwb-ring {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  font-size: 12px;
  font-weight: 650;
}
.oiwb-ring svg {
  position: absolute;
  inset: 0;
}
.oiwb-ring circle {
  fill: none;
  stroke: var(--oiwb-track);
  stroke-width: 4;
}
.oiwb-ring circle + circle {
  stroke: var(--oiwb-success);
}
.oiwb-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--oiwb-track);
}
.oiwb-dot.is-ok {
  background: var(--oiwb-success);
}
.oiwb-dot.is-warn {
  background: var(--oiwb-warning);
}
.oiwb-next {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--oiwb-selected);
}
.oiwb-next > div {
  flex: 1 1 220px;
  min-width: 0;
}
.oiwb-next h3 {
  font-size: 14px;
  font-weight: 650;
}
.oiwb-next p {
  color: var(--oiwb-text-2);
}
.oiwb-stages {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--oiwb-border);
  border-radius: 13px;
  list-style: none;
}
.oiwb-stages li {
  padding: 12px 14px;
  box-shadow: 1px 1px 0 var(--oiwb-border);
}
.oiwb-stages strong {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--oiwb-warning-text);
}
.oiwb-stages .is-done strong {
  color: var(--oiwb-text);
}
.oiwb-stages svg {
  color: var(--oiwb-success-text);
}
.oiwb-stages li > span {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--oiwb-text-2);
  overflow-wrap: anywhere;
}

/* --- verification ---------------------------------------------------------- */
.oiwb-verify {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  border: 1px solid var(--oiwb-border);
  border-radius: 13px;
  list-style: none;
}
.oiwb-verify > li {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}
.oiwb-verify > li + li {
  border-top: 1px solid var(--oiwb-border);
}
.oiwb-verify-head {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  flex-wrap: wrap;
  color: var(--oiwb-text-2);
}
.oiwb-verify-head strong {
  font-weight: 600;
  color: var(--oiwb-text);
  overflow-wrap: anywhere;
}
.oiwb-verify-state {
  margin-left: auto;
}
.oiwb-verify-state.is-ok {
  color: var(--oiwb-success-text);
}
.oiwb-verify-state.is-warn {
  color: var(--oiwb-warning-text);
}
.oiwb-verify-cases {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.oiwb-verify-cases li {
  position: relative;
  min-width: 26px;
  padding: 1px 6px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--oiwb-success) 16%, transparent);
  text-align: center;
}
.oiwb-verify-cases b {
  margin-left: 4px;
  font-weight: 650;
}
.oiwb-verify-cases .is-wa,
.oiwb-verify-cases .is-re {
  background: color-mix(in srgb, var(--oiwb-danger) 24%, transparent);
}
.oiwb-verify-cases .is-tle,
.oiwb-verify-cases .is-mle {
  background: color-mix(in srgb, var(--oiwb-warning) 26%, transparent);
}

/* --- overview -------------------------------------------------------------- */
.oiwb-hero {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 20px 24px;
  border-radius: 16px;
  background: var(--oiwb-brand-fill);
  color: var(--oiwb-on-brand);
}
.oiwb-hero > div {
  flex: 1 1 auto;
  min-width: 0;
}
.oiwb-hero h2 {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}
.oiwb-hero p {
  margin-top: 2px;
  opacity: 0.9;
}
.oiwb-hero .oiwb-ring {
  width: 72px;
  height: 72px;
  font-size: 16px;
}
.oiwb-hero .oiwb-ring circle {
  stroke: color-mix(in srgb, currentColor 28%, transparent);
}
.oiwb-hero .oiwb-ring circle + circle {
  stroke: currentColor;
}
.oiwb-hero .oiwb-btn,
.oiwb-hero .oiwb-btn:hover:not(:disabled) {
  border-color: transparent;
  background: var(--oiwb-on-brand);
  color: var(--oiwb-brand-fill);
  font-weight: 600;
}
.oiwb-overview {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.oiwb-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  align-items: start;
}
.oiwb-card,
.oiwb-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px 18px;
  border: 1px solid var(--oiwb-border);
  border-radius: 14px;
}
.oiwb-card-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 15px;
  font-weight: 650;
}
.oiwb-link {
  appearance: none;
  margin-left: auto;
  padding: 0;
  border: none;
  background: none;
  color: var(--oiwb-brand);
  font: inherit;
  font-size: 12.5px;
  font-weight: 400;
  cursor: pointer;
}
.oiwb-link:hover {
  text-decoration: underline;
}
.oiwb-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.oiwb-rows > li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 6px 0;
  border-top: 1px solid var(--oiwb-border);
}
.oiwb-rows > li:first-child {
  border-top: none;
}
.oiwb-rows > li > strong {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oiwb-rows > li > .oiwb-hint {
  flex: 1 1 auto;
  min-width: 0;
}
.oiwb-rows > li > .is-end {
  text-align: right;
  white-space: nowrap;
}
.oiwb-rows .oiwb-segments {
  flex: none;
  width: 120px;
}
.oiwb-rows.is-boxed {
  padding: 2px 16px;
  border: 1px solid var(--oiwb-border);
  border-radius: 13px;
}
.oiwb-bars {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
}
.oiwb-bars > div,
.oiwb-bars dd {
  display: flex;
  align-items: center;
  gap: 12px;
}
.oiwb-bars dt {
  flex: none;
  width: 2.4em;
}
.oiwb-bars dd {
  flex: 1 1 auto;
  margin: 0;
}
.oiwb-bar {
  flex: 1 1 auto;
  height: 8px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--oiwb-track);
}
.oiwb-bar > span {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--oiwb-success);
}
.oiwb-bar-value {
  flex: none;
  min-width: 2.6em;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--oiwb-text-2);
  text-align: right;
}
.oiwb-agents {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.oiwb-agents li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
}
.oiwb-kv {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 20px;
  margin: 0;
}
.oiwb-kv.is-roomy {
  gap: 12px 24px;
}
.oiwb-kv dt {
  color: var(--oiwb-text-2);
  white-space: nowrap;
}
.oiwb-kv dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}
.oiwb-code {
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--oiwb-hover);
  overflow-wrap: anywhere;
}
[data-dsh-oiwb-view] .oiwb-path {
  display: block;
  color: var(--oiwb-text-2);
}

/* --- controls -------------------------------------------------------------- */
.oiwb-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--oiwb-border-strong);
  border-radius: 9px;
  background: transparent;
  color: var(--oiwb-text);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
}
.oiwb-btn:hover:not(:disabled) {
  background: var(--oiwb-hover);
}
.oiwb-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.oiwb-btn.small {
  height: 28px;
  padding: 0 11px;
  font-size: 12.5px;
}
.oiwb-btn.primary {
  border-color: transparent;
  background: var(--oiwb-brand-fill);
  color: var(--oiwb-on-brand);
  font-weight: 600;
}
.oiwb-btn.primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--oiwb-brand-fill) 88%, #000000);
}
.oiwb-btn.ghost {
  border-color: transparent;
  color: var(--oiwb-text-2);
}
.oiwb-btn.ghost:hover:not(:disabled) {
  color: var(--oiwb-text);
}
.oiwb-btn.danger {
  color: var(--oiwb-danger);
}
.oiwb-btn.danger.is-confirm {
  border-color: var(--oiwb-danger);
  background: color-mix(in srgb, var(--oiwb-danger) 12%, transparent);
}
.oiwb-btn.icon {
  width: 32px;
  padding: 0;
  border-color: transparent;
  color: var(--oiwb-text-2);
}
.oiwb-input,
.oiwb-select {
  height: 32px;
  min-width: 0;
  padding: 0 10px;
  border: 1px solid var(--oiwb-border-strong);
  border-radius: 9px;
  background: var(--oiwb-input-bg);
  color: var(--oiwb-text);
  font: inherit;
  font-size: 13px;
}
.oiwb-select {
  appearance: none;
  padding-right: 30px;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%);
  background-position: right 15px center, right 10px center;
  background-size: 5px 5px;
  background-repeat: no-repeat;
  cursor: pointer;
}
.oiwb-select option {
  background: var(--dsw-alias-bg-base, Canvas);
  color: var(--oiwb-text);
}
[data-dsh-oiwb-view] :is(button, input, select, summary):focus-visible {
  outline: 2px solid var(--dsw-alias-monitor-focus-ring, var(--oiwb-brand));
  outline-offset: 1px;
}
.oiwb-tab:focus-visible {
  outline-offset: -2px !important;
}
.oiwb-input::placeholder {
  color: var(--oiwb-text-3);
}
.oiwb-input:disabled,
.oiwb-select:disabled {
  opacity: 0.6;
}
[data-dsh-oiwb-view] input[type="checkbox"] {
  flex: none;
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--oiwb-brand-fill);
}

/* --- forms ----------------------------------------------------------------- */
.oiwb-fields {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.oiwb-fields .oiwb-field {
  flex: 0 1 200px;
}
.oiwb-fields .oiwb-field.is-short {
  flex-basis: 110px;
}
.oiwb-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}
.oiwb-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.oiwb-field > span {
  font-size: 12.5px;
  color: var(--oiwb-text-2);
}
.oiwb-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  white-space: nowrap;
}
.oiwb-form-error {
  color: var(--oiwb-danger);
}
.oiwb-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.oiwb-picker {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--oiwb-border);
  border-radius: 10px;
}
.oiwb-pick {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 8px;
  border-radius: 7px;
  cursor: pointer;
}
.oiwb-pick:hover {
  background: var(--oiwb-hover);
}

/* --- banners / placeholders ------------------------------------------------ */
.oiwb-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 11px;
  background: var(--oiwb-selected);
}
.oiwb-banner.is-warn {
  background: color-mix(in srgb, var(--oiwb-warning) 14%, transparent);
}
.oiwb-banner.is-error {
  background: color-mix(in srgb, var(--oiwb-danger) 14%, transparent);
}
.oiwb-banner.is-top {
  flex: none;
  margin: 12px 20px;
}
.oiwb-banner > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.oiwb-banner .oiwb-btn {
  margin-left: auto;
}
.oiwb-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: min(420px, 100%);
  text-align: center;
  color: var(--oiwb-text-2);
}
.oiwb-placeholder h2 {
  font-size: 18px;
  font-weight: 650;
  color: var(--oiwb-text);
}
.oiwb-placeholder p {
  max-width: 60ch;
}
.oiwb-fatal {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 28px;
}
.oiwb-fatal h2 {
  font-size: 18px;
}
.oiwb-fatal-msg {
  font-family: var(--oiwb-mono);
  font-size: 12.5px;
  color: var(--oiwb-danger);
  overflow-wrap: anywhere;
}

/* --- command output -------------------------------------------------------- */
.oiwb-log {
  display: flex;
  flex-direction: column;
  flex: none;
  max-height: 42%;
  min-height: 0;
  border-top: 1px solid var(--oiwb-border);
  background: var(--oiwb-subtle);
}
.oiwb-detail > .oiwb-log {
  max-height: none;
  border: 1px solid var(--oiwb-border);
  border-radius: 13px;
}
.oiwb-log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  min-width: 0;
  padding: 8px 8px 8px 16px;
}
.oiwb-log-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oiwb-log-tone {
  flex: none;
  font-size: 12.5px;
  font-weight: 600;
}
.oiwb-log-tone.is-ok {
  color: var(--oiwb-success-text);
}
.oiwb-log-tone.is-error {
  color: var(--oiwb-danger);
}
.oiwb-log-tone.is-running {
  color: var(--oiwb-brand);
}
.oiwb-log-meta {
  flex: none;
  font-size: 12px;
  color: var(--oiwb-text-2);
}
.oiwb-log-actions {
  display: flex;
  align-items: center;
  flex: none;
  margin-left: auto;
}
.oiwb-log-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding: 0 16px 14px;
}
.oiwb-log-msg {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.oiwb-log-argv {
  color: var(--oiwb-text-2);
  overflow-wrap: anywhere;
}
.oiwb-log-label {
  font-size: 12px;
  color: var(--oiwb-text-2);
}
.oiwb-log-label.is-error {
  color: var(--oiwb-danger);
}
.oiwb-pre {
  max-height: 280px;
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  border-radius: 9px;
  background: var(--oiwb-hover);
  font-family: var(--oiwb-mono);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.oiwb-pre.is-error {
  color: var(--oiwb-danger);
}
.oiwb-running {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--oiwb-text-2);
}
.oiwb-progress {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.oiwb-progress-bar {
  width: 120px;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--oiwb-track);
}
.oiwb-progress-bar > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--oiwb-brand);
}
.oiwb-spinner {
  display: inline-block;
  flex: none;
  width: 13px;
  height: 13px;
  border: 2px solid var(--oiwb-track);
  border-top-color: var(--oiwb-brand);
  border-radius: 50%;
  animation: oiwb-spin 0.8s linear infinite;
}
@keyframes oiwb-spin {
  to { transform: rotate(360deg); }
}

/* --- text ------------------------------------------------------------------ */
.oiwb-notes + .oiwb-notes {
  margin-top: 8px;
}
.oiwb-notes > summary {
  cursor: pointer;
  font-weight: 600;
}
.oiwb-workflow {
  display: contents;
}
.oiwb-workflow[hidden] {
  display: none;
}
.oiwb-statement {
  contain: content;
  max-width: 820px;
  padding: 20px 26px;
  overflow-x: auto;
  border: 1px solid var(--oiwb-border);
  border-radius: 12px;
  font-size: 15px;
  line-height: 1.75;
  overflow-wrap: break-word;
}
.oiwb-statement > :first-child {
  margin-top: 0;
}
.oiwb-statement > :last-child {
  margin-bottom: 0;
}
.oiwb-statement h1 {
  margin: 0 0 16px;
  font-size: 22px;
}
.oiwb-statement h2 {
  margin: 24px 0 8px;
  font-size: 17px;
}
.oiwb-statement h3 {
  margin: 18px 0 6px;
  font-size: 15px;
}
.oiwb-statement p,
.oiwb-statement ul,
.oiwb-statement ol,
.oiwb-statement table,
.oiwb-statement blockquote {
  margin: 10px 0;
}
.oiwb-statement ul,
.oiwb-statement ol {
  padding-left: 26px;
}
.oiwb-statement blockquote {
  padding-left: 14px;
  border-left: 3px solid var(--oiwb-border-strong);
  color: var(--oiwb-text-2);
}
.oiwb-statement pre {
  margin: 10px 0;
  padding: 12px 14px;
  overflow-x: auto;
  border-radius: 9px;
  background: var(--oiwb-hover);
  line-height: 1.55;
}
.oiwb-statement code {
  font-family: var(--oiwb-mono);
  font-size: 13px;
}
.oiwb-statement :not(pre) > code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--oiwb-hover);
}
.oiwb-statement table {
  border-collapse: collapse;
}
.oiwb-statement th,
.oiwb-statement td {
  padding: 6px 12px;
  border: 1px solid var(--oiwb-border-strong);
}
.oiwb-statement th {
  background: var(--oiwb-subtle);
}
.oiwb-statement img {
  max-width: 100%;
}
.oiwb-statement a,
.oiwb-attachment {
  color: var(--oiwb-brand);
}
.oiwb-statement .katex-display {
  overflow: auto hidden;
}
.oiwb-markdown {
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
}
.oiwb-markdown h3 {
  margin: 12px 0 4px;
  font-size: 13px;
}
.oiwb-markdown p,
.oiwb-markdown ul,
.oiwb-markdown table {
  margin: 4px 0;
}
.oiwb-markdown ul {
  padding-left: 20px;
}
.oiwb-markdown table {
  border-collapse: collapse;
}
.oiwb-markdown th,
.oiwb-markdown td {
  padding: 3px 8px;
  border: 1px solid var(--oiwb-border);
  text-align: left;
}
.oiwb-list,
.oiwb-steps {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding-left: 20px;
  color: var(--oiwb-text-2);
}
.oiwb-steps strong {
  color: var(--oiwb-text);
}

/* --- narrower panels ------------------------------------------------------- */
@container (max-width: 940px) {
  .oiwb-tab > svg,
  .oiwb-tab-count {
    display: none;
  }
  .oiwb-list-pane {
    width: 264px;
  }
  .oiwb-detail {
    padding: 20px 22px 28px;
  }
  .oiwb-stages {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@container (max-width: 700px) {
  .oiwb-head {
    padding: 0 8px;
    gap: 4px;
  }
  .oiwb-title {
    display: none;
  }
  .oiwb-tab {
    padding: 0 10px;
  }
  .oiwb-body > .oiwb-stack,
  .oiwb-body > .oiwb-page {
    padding: 14px 14px 24px;
  }
  .oiwb-overview,
  .oiwb-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .oiwb-list-pane {
    flex: 1 1 auto;
    width: auto;
    border-right: none;
  }
  .oiwb-split.is-open > .oiwb-list-pane,
  .oiwb-split:not(.is-open) > .oiwb-detail {
    display: none;
  }
  .oiwb-detail {
    padding: 12px 14px 24px;
    gap: 18px;
  }
  .oiwb-btn.oiwb-back {
    display: inline-flex;
    align-self: flex-start;
    width: auto;
    margin: 0 0 -8px -10px;
  }
  .oiwb-fields .oiwb-field,
  .oiwb-fields .oiwb-field.is-short {
    flex: 1 1 100%;
  }
  .oiwb-hero {
    flex-wrap: wrap;
    gap: 14px 16px;
    padding: 16px;
  }
  .oiwb-hero > div {
    flex-basis: 180px;
  }
  .oiwb-hero h2 {
    font-size: 17px;
  }
  .oiwb-hero .oiwb-ring {
    width: 60px;
    height: 60px;
    font-size: 14px;
  }
  .oiwb-log {
    max-height: 50%;
  }
  .oiwb-log-meta {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .oiwb-spinner {
    animation-duration: 3s;
  }
}
`;
		// src/client/verify.tsx
		/**
		* One-click verification of a problem: run every solution, then show which test
		* cases each one fails and whether that matches the expectation.
		*
		* @module @muyangplus/oi-workbench/client/verify
		*/
		/** Pause between two reads of a running verification. */
		const POLL_MS = 1e3;
		const ROLE_LABELS = {
			std: "标程",
			brute: "暴力",
			wrong: "错解"
		};
		/** Button, progress and latest result. The host keeps the result, so it survives switching tabs. */
		function VerifySection(props) {
			const { name, path } = props.problem;
			const [job, setJob] = (0, react.useState)(null);
			const [started, setStarted] = (0, react.useState)(false);
			const active = started || job?.status === "running";
			(0, react.useEffect)(() => {
				let stopped = false;
				let timer;
				const read = async () => {
					const result = await fetchVerifyJobs();
					if (stopped) return;
					if (result.ok) setJob(result.value.find((entry) => entry.problem === name) ?? null);
					if (active) timer = setTimeout(() => void read(), POLL_MS);
				};
				read();
				return () => {
					stopped = true;
					clearTimeout(timer);
				};
			}, [name, active]);
			const start = () => {
				setStarted(true);
				props.run(`verify:${path}`, `一键验题 ${name}`, {
					kind: "verify",
					dir: path
				}).finally(() => setStarted(false));
			};
			const report = active ? void 0 : job?.report;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "一键验题" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-row",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn",
							disabled: props.disabled || active,
							onClick: start,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlayIcon, { size: 13 }), active ? "正在验题" : job === null ? "开始验题" : "重新验题"]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "oiwb-hint",
							"aria-live": "polite",
							children: active ? job?.status === "running" && job.steps > 0 ? `第 ${job.step} 份，共 ${job.steps} 份：${job.message}` : "准备评测" : job === null ? "运行标程、暴力与全部错解，核对每份解法的预期结果。" : `${job.message}${job.finishedAt === void 0 ? "" : `（${new Date(job.finishedAt).toLocaleString("zh-CN", { hour12: false })} 的结果）`}`
						})]
					}),
					report === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [report.warnings.map((text) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint oiwb-warn",
						children: text
					}, text)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: "oiwb-verify",
						children: report.solutions.map((solution) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SolutionResult, {
							solution,
							cases: report.cases
						}, solution.source))
					})] })
				]
			});
		}
		/** One solution: its summary, what is wrong with it, and one mark per test case. */
		function SolutionResult(props) {
			const { solution } = props;
			const passed = solution.problems.length === 0;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-verify-head",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Dot, { tone: passed ? "ok" : "warn" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: solution.source }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: ROLE_LABELS[solution.role] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: ["预期 ", solution.expect.join(" / ")] }),
						solution.score === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [solution.score, " 分"] }),
						solution.maxMs === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							"最慢 ",
							Math.round(solution.maxMs),
							" ms"
						] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: passed ? "oiwb-verify-state is-ok" : "oiwb-verify-state is-warn",
							children: passed ? "符合预期" : "不符合预期"
						})
					]
				}),
				solution.problems.map((text) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-form-error",
					children: text
				}, text)),
				solution.warnings.map((text) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-hint oiwb-warn",
					children: text
				}, text)),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
					className: "oiwb-verify-cases",
					"aria-label": `${solution.source} 的各测试点结果`,
					children: props.cases.map((file) => {
						const result = solution.cases[file];
						if (result === void 0) return null;
						const label = file.replace(/\.in$/, "");
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: `is-${result.verdict.toLowerCase()}`,
							title: `${file}：${result.verdict}，${result.detail}`,
							children: [label, result.verdict === "AC" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "oiwb-sr",
								children: "AC"
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("b", { children: result.verdict })]
						}, file);
					})
				})
			] });
		}
		// src/client/panel.tsx
		/**
		* The OI workbench native main-column panel (React).
		*
		* The shell mounts this page as the keyed `main` occupant selected by the
		* sidebar row, so it owns only its content: the column geometry, the row
		* button and the active highlight stay with the shell. All copy is Chinese and
		* every failure — transport, host envelope, or a render crash — is shown inside
		* the panel, never thrown into the GUI boot path.
		*
		* @module @muyangplus/oi-workbench/client/panel
		*/
		/** Panel identity shared with the sidebar row key. */
		const WORKBENCH_PANEL_ID = "oi-workbench";
		/** Tab order shown in the page header. */
		const TABS = [
			{
				key: "overview",
				label: "总览",
				icon: HomeIcon
			},
			{
				key: "problems",
				label: "题目",
				icon: ListIcon
			},
			{
				key: "oj",
				label: "OJ",
				icon: PlugIcon
			},
			{
				key: "contests",
				label: "比赛",
				icon: TrophyIcon
			},
			{
				key: "environments",
				label: "环境",
				icon: DashboardIcon
			},
			{
				key: "update",
				label: "更新",
				icon: DownloadIcon
			},
			{
				key: "help",
				label: "帮助",
				icon: HelpIcon
			}
		];
		/** Pause between two reads of a running publication. */
		const PUBLISH_POLL_MS = 1e3;
		/** Log entry of one publication. */
		function publishLog(job) {
			return {
				title: `发布 ${job.problem} 到 ${job.target}`,
				tone: job.status === "failed" ? "error" : job.status,
				message: job.message,
				...job.contest === void 0 ? { problem: job.problem } : {},
				...job.command === void 0 ? {} : { command: job.command },
				...job.status === "running" ? { progress: {
					step: job.step,
					steps: job.steps
				} } : {}
			};
		}
		/** Human-readable text for any thrown value. */
		function toMessage(error) {
			if (error instanceof Error) return error.message || error.name;
			return String(error);
		}
		/** Format an ISO timestamp for display; invalid input is shown verbatim. */
		function formatTime(iso) {
			const date = new Date(iso);
			return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("zh-CN", { hour12: false });
		}
		/** `BuildTarget` → display label. */
		function targetLabel(target) {
			return target === "both" ? "Hydro 与 HOJ" : PACKAGE_LABELS[target];
		}
		/** Folder part and last part of a problem path. */
		function splitName(name) {
			const at = name.lastIndexOf("/");
			return {
				folder: at < 0 ? "根目录" : name.slice(0, at),
				title: name.slice(at + 1)
			};
		}
		/** Stages of a problem that are not done yet. */
		function missingStages(problem) {
			return problem.stages.filter((stage) => !stage.done).map((stage) => stage.label);
		}
		/** What to do next with a problem. A missing editorial does not hold up packaging or publishing. */
		function nextStep(problem) {
			const missing = missingStages(problem).filter((label) => label !== "题解");
			if (missing.length === 0) return "publish";
			return missing.length === 1 && missing[0] === "打包" ? "build" : "check";
		}
		/** Short status of a problem for lists. */
		function problemStatus(problem) {
			const missing = missingStages(problem);
			if (missing.length === 0) return "可发布";
			if (nextStep(problem) === "publish") return `可发布，缺${missing.join("、")}`;
			return `缺${missing.slice(0, 3).join("、")}${missing.length > 3 ? "等" : ""}`;
		}
		/** Render the workbench page with its own crash boundary. */
		function WorkbenchPanel() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PanelErrorBoundary, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Workbench, {}) });
		}
		/** One contained crash of the panel body: show it in place, keep the GUI alive. */
		var PanelErrorBoundary = class extends react.Component {
			state = { error: null };
			static getDerivedStateFromError(error) {
				return { error: toMessage(error) };
			}
			componentDidCatch(error, info) {
				console.error("[oi-workbench] 面板渲染失败", error, info.componentStack);
			}
			reset = () => {
				this.setState({ error: null });
			};
			render() {
				if (this.state.error !== null) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
					className: "oiwb",
					"data-dsh-oiwb-view": "",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("style", { children: STYLES }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-fatal",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: "面板渲染出错" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "oiwb-fatal-msg",
								children: this.state.error
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn primary",
								onClick: this.reset,
								children: "重试渲染"
							})
						]
					})]
				});
				return this.props.children;
			}
		};
		/** The workbench page state machine. */
		function Workbench() {
			const alive = (0, react.useRef)(true);
			(0, react.useEffect)(() => () => {
				alive.current = false;
			}, []);
			const [state, setState] = (0, react.useState)(null);
			const [loadError, setLoadError] = (0, react.useState)(null);
			const [loading, setLoading] = (0, react.useState)(true);
			const [tab, setTab] = (0, react.useState)("overview");
			const [busy, setBusy] = (0, react.useState)(null);
			const [log, setLog] = (0, react.useState)(null);
			const [problemName, setProblemName] = (0, react.useState)(null);
			const refresh = (0, react.useCallback)(async () => {
				setLoading(true);
				try {
					const result = await fetchState();
					if (!alive.current) return;
					if (result.ok) {
						setState(result.value);
						setLoadError(null);
					} else setLoadError(result.error);
				} catch (error) {
					if (alive.current) setLoadError(toMessage(error));
				} finally {
					if (alive.current) setLoading(false);
				}
			}, []);
			/** Follow a publication to its end; the host keeps running it even when the panel closes. */
			const follow = (0, react.useCallback)(async (first) => {
				let job = first;
				setBusy("publish");
				while (alive.current) {
					setLog(publishLog(job));
					if (job.status !== "running") break;
					await new Promise((resolve) => setTimeout(resolve, PUBLISH_POLL_MS));
					const result = await fetchPublishJob();
					if (result.ok && result.value !== null) job = result.value;
					else if (result.ok) job = {
						...job,
						status: "failed",
						message: "服务已重启，发布结果未知，请到 OJ 核对"
					};
				}
				if (alive.current) setBusy(null);
				return job.status === "ok";
			}, []);
			(0, react.useEffect)(() => {
				refresh();
				fetchPublishJob().then((result) => {
					if (alive.current && result.ok && result.value?.status === "running") follow(result.value);
				});
			}, [refresh, follow]);
			const run = (0, react.useCallback)(async (key, title, action, onOutcome) => {
				const problem = "dir" in action ? { problem: action.dir } : {};
				setBusy(key);
				setLog({
					title,
					tone: "running",
					...problem
				});
				try {
					const result = await runAction(action);
					if (!alive.current) return false;
					if (!result.ok) {
						setLog({
							title,
							tone: "error",
							message: result.error,
							...problem
						});
						return false;
					}
					const outcome = result.value;
					onOutcome?.(outcome);
					if (outcome.job !== void 0) return await follow(outcome.job);
					if (outcome.ok && (outcome.preview !== void 0 || outcome.contests !== void 0)) {
						setLog(null);
						return true;
					}
					setLog({
						title,
						tone: outcome.ok ? "ok" : "error",
						message: outcome.message,
						command: outcome.command,
						...problem
					});
					if (outcome.state !== void 0) {
						setState(outcome.state);
						setLoadError(null);
					} else if (action.kind === "build") refresh();
					return outcome.ok;
				} catch (error) {
					if (alive.current) setLog({
						title,
						tone: "error",
						message: toMessage(error),
						...problem
					});
					return false;
				} finally {
					if (alive.current) setBusy(null);
				}
			}, [follow, refresh]);
			const counts = (0, react.useMemo)(() => ({
				problems: state?.problems?.length ?? 0,
				oj: state?.oj?.profiles?.length ?? 0,
				contests: state?.contests?.length ?? 0,
				environments: new Set((state?.environments ?? []).filter(isConnected).map((entry) => entry.agent)).size
			}), [state]);
			const problems = state?.problems ?? [];
			const problem = problems.find((entry) => entry.name === problemName) ?? problems[0];
			const openProblem = (name) => {
				setProblemName(name);
				setTab("problems");
			};
			const inlineLog = tab === "problems" && problem !== void 0 && log?.problem !== void 0 && (log.problem === problem.path || log.problem === problem.name);
			const logPanel = log === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LogDrawer, {
				log,
				startExpanded: inlineLog || log.problem === void 0,
				onDismiss: () => setLog(null)
			}, `${inlineLog ? "inline" : "bottom"} ${log.problem ?? ""}`);
			let body;
			if (state === null) body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(StatePlaceholder, {
				loading,
				error: loadError,
				onRetry: () => void refresh()
			});
			else if (tab === "problems") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProblemsTab, {
				state,
				busy,
				run,
				problem,
				startOpen: problemName !== null,
				onSelect: setProblemName,
				onNavigate: setTab,
				output: inlineLog ? logPanel : null
			});
			else if (tab === "oj") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OjTab, {
				state,
				busy,
				run
			});
			else if (tab === "contests") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ContestsTab, {
				state,
				busy,
				run,
				onNavigate: setTab
			});
			else if (tab === "environments") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EnvironmentsTab, {
				state,
				busy,
				run
			});
			else if (tab === "update") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(UpdateTab, {
				state,
				busy,
				run
			});
			else if (tab === "help") body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(HelpTab, { state });
			else body = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OverviewTab, {
				state,
				busy,
				run,
				onNavigate: setTab,
				onOpenProblem: openProblem
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb",
				"data-dsh-oiwb-view": "",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("style", { children: STYLES }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
						className: "oiwb-head",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h1", {
								className: "oiwb-title",
								children: "OI 出题工作台"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("nav", {
								className: "oiwb-tabs",
								"aria-label": "OI 工作台导航",
								children: TABS.map((entry) => {
									const badge = state === null ? void 0 : tabBadge(entry.key, counts);
									const Icon = entry.icon;
									return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: entry.key === tab ? "oiwb-tab is-active" : "oiwb-tab",
										onClick: () => setTab(entry.key),
										"aria-current": entry.key === tab ? "page" : void 0,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Icon, { size: 14 }),
											entry.label,
											badge === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "oiwb-tab-count",
												children: badge
											}),
											entry.key === "update" && state?.update?.available ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "oiwb-tab-new",
												children: "新"
											}) : null
										]
									}, entry.key);
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn icon",
								title: "刷新",
								"aria-label": "刷新",
								onClick: () => void refresh(),
								disabled: loading,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIcon, { size: 15 })
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-body",
						children: [loadError !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "oiwb-banner is-error is-top",
							role: "alert",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: ["刷新失败：", loadError] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								onClick: () => void refresh(),
								children: "重试"
							})]
						}) : null, body]
					}),
					inlineLog ? null : logPanel
				]
			});
		}
		/** Tab badge for the data tabs. */
		function tabBadge(key, counts) {
			if (key === "problems") return counts.problems;
			if (key === "oj") return counts.oj;
			if (key === "contests") return counts.contests;
			if (key === "environments") return counts.environments;
		}
		/** First-load / hard-failure placeholder. */
		function StatePlaceholder(props) {
			if (props.loading) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-placeholder",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "oiwb-spinner" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: "正在读取工作台状态…" })]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-placeholder",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: props.error === null ? "无法读取工作台状态" : "读取工作台状态失败" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: props.error ?? "服务没有返回状态。请确认它仍在运行，且与面板版本一致。" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "oiwb-btn primary",
						onClick: props.onRetry,
						children: "重试"
					})
				]
			});
		}
		/** Overview tab: overall progress, what to do next, and the state of everything else. */
		function OverviewTab(props) {
			const { state } = props;
			const problems = state.problems ?? [];
			const ready = problems.filter((problem) => nextStep(problem) === "publish");
			const stages = problems.flatMap((problem) => problem.stages);
			const done = stages.filter((stage) => stage.done).length;
			const cases = problems.reduce((sum, problem) => sum + problem.badges.caseCount, 0);
			const queue = [...problems].sort((a, b) => missingStages(a).length - missingStages(b).length).slice(0, 5);
			const stageCounts = (problems[0]?.stages ?? []).map((stage, index) => ({
				label: stage.label,
				done: problems.filter((problem) => problem.stages[index]?.done).length
			}));
			const profiles = state.oj?.profiles ?? [];
			const agents = state.environments.filter((entry) => entry.scope === "user");
			const steps = {
				check: "去检查",
				build: "去构建",
				publish: "去发布"
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-stack",
				children: [
					state.update?.available || state.update?.restart ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-banner",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: state.update.restart ? `已更新到 v${state.version}，重新启动后生效。` : `有新版本 v${state.update.latest}。` }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn",
							onClick: () => props.onNavigate("update"),
							children: "查看更新日志"
						})]
					}) : null,
					state.host !== "dsh" || state.skillRegistered ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-banner is-warn",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							"skill 尚未注册：Agent 在对话中可能找不到 ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-code",
								children: "oi-workbench"
							}),
							"。 请确认插件已安装并重启 DSH Web。"
						] })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-hero",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Ring, {
								value: done,
								total: stages.length,
								text: `${stages.length === 0 ? 0 : Math.floor(done / stages.length * 100)}%`
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: problems.length === 0 ? "还没有题目" : ready.length === 0 ? `${problems.length} 道题正在制作` : ready.length === problems.length ? `${ready.length} 道题都可以发布` : `${ready.length} 道题可以发布，${problems.length - ready.length} 道还在制作` }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: problems.length === 0 ? "在工作台根目录下创建含 spec.json 的题目目录，或让 agent 出一道题。" : `共 ${problems.length} 道题目，${cases} 个测试点` })] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								onClick: () => props.onNavigate(problems.length === 0 ? "help" : "problems"),
								children: problems.length === 0 ? "使用帮助" : "查看题目"
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-overview",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "oiwb-stack",
							children: [
								queue.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
										className: "oiwb-card-title",
										children: "接下来"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
										className: "oiwb-rows",
										children: queue.map((problem) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
												title: problem.name,
												children: splitName(problem.name).title
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "oiwb-hint",
												children: problemStatus(problem)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "oiwb-btn small",
												onClick: () => props.onOpenProblem(problem.name),
												children: steps[nextStep(problem)]
											})
										] }, problem.name))
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("h2", {
										className: "oiwb-card-title",
										children: ["比赛", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "oiwb-link",
											onClick: () => props.onNavigate("contests"),
											children: "管理"
										})]
									}), state.contests.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: "oiwb-hint",
										children: "还没有比赛方案。可以把若干题目组合起来，一键构建整场。"
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
										className: "oiwb-rows",
										children: state.contests.map((contest) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
												title: contest.title,
												children: contest.title
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "oiwb-hint",
												children: contestStatus(contest, problems)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "oiwb-btn small",
												disabled: props.busy !== null,
												onClick: () => void props.run(`contest-build:${contest.id}`, `构建比赛 ${contest.title}`, {
													kind: "contest-build",
													id: contest.id
												}),
												children: "构建整场"
											})
										] }, contest.id))
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
										className: "oiwb-card-title",
										children: "工作台"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
										className: "oiwb-kv",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "根目录" }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
												className: "oiwb-code",
												children: state.root === "" ? "（未配置）" : state.root
											}) }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "版本" }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: ["v", state.version] }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "技能名" }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
												className: "oiwb-code",
												children: state.skill
											}) })
										]
									})]
								})
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "oiwb-stack",
							children: [
								stageCounts.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
										className: "oiwb-card-title",
										children: "各阶段完成情况"
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dl", {
										className: "oiwb-bars",
										children: stageCounts.map((stage) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: stage.label }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "oiwb-bar",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: { width: `${stage.done / problems.length * 100}%` } })
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
											className: "oiwb-bar-value",
											children: [
												stage.done,
												"/",
												problems.length
											]
										})] })] }, stage.label))
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("h2", {
										className: "oiwb-card-title",
										children: ["OJ 连接", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "oiwb-link",
											onClick: () => props.onNavigate("oj"),
											children: "管理"
										})]
									}), profiles.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: "oiwb-hint",
										children: "还没有 OJ 连接，添加后可以直接发布题目。"
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
										className: "oiwb-rows",
										children: profiles.map((profile) => {
											const configured = state.credentials[profile.credentialEnv]?.configured === true;
											return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Dot, { tone: configured ? "ok" : "warn" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
													title: profile.name,
													children: profile.name
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "oiwb-hint is-end",
													children: configured ? "凭据就绪" : "缺少凭据"
												})
											] }, profile.id);
										})
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
									className: "oiwb-card",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("h2", {
										className: "oiwb-card-title",
										children: ["agent 环境", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "oiwb-link",
											onClick: () => props.onNavigate("environments"),
											children: "管理"
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
										className: "oiwb-agents",
										children: agents.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
											title: environmentStatus(entry),
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Dot, { tone: environmentTone(entry) }),
												entry.label,
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "oiwb-sr",
													children: environmentStatus(entry)
												})
											]
										}, entry.agent))
									})]
								})
							]
						})]
					})
				]
			});
		}
		/** Problem count of a contest and how many of them are packaged. */
		function contestStatus(contest, problems) {
			const names = contest.problems ?? [];
			const packaged = names.filter((name) => {
				const problem = problems.find((entry) => entry.name === name);
				return problem !== void 0 && !missingStages(problem).includes("打包");
			}).length;
			return `${names.length} 道题，${packaged} 道已打包`;
		}
		/** Problems tab: searchable list on the left, the whole workflow of one problem on the right. */
		function ProblemsTab(props) {
			const problems = props.state.problems ?? [];
			const { problem } = props;
			const [query, setQuery] = (0, react.useState)("");
			const [filter, setFilter] = (0, react.useState)("all");
			const [targets, setTargets] = (0, react.useState)({});
			if (problem === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "oiwb-page",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-placeholder",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: "还没有发现题目包" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [
							"在工作台根目录下创建题目目录（含 ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-code",
								children: "spec.json"
							}),
							"）后点击右上角的刷新。"
						] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
							className: "oiwb-hint",
							children: ["当前根目录：", /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-code",
								children: props.state.root
							})]
						})
					]
				})
			});
			const ready = problems.filter((entry) => nextStep(entry) === "publish").length;
			const words = query.trim().toLowerCase();
			const shown = problems.filter((entry) => entry.name.toLowerCase().includes(words) && (filter === "all" || nextStep(entry) === "publish" === (filter === "ready")));
			const filters = [
				{
					key: "all",
					label: `全部 ${problems.length}`
				},
				{
					key: "wip",
					label: `制作中 ${problems.length - ready}`
				},
				{
					key: "ready",
					label: `可发布 ${ready}`
				}
			];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SplitView, {
				label: "题目列表",
				items: shown.map((entry) => ({
					key: entry.name,
					title: splitName(entry.name).title,
					meta: problemStatus(entry),
					extra: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Segments, {
						label: "出题进度",
						steps: entry.stages
					})
				})),
				selected: problem.name,
				onSelect: props.onSelect,
				startOpen: props.startOpen,
				top: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-list-top",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						className: "oiwb-input",
						type: "search",
						"aria-label": "搜索题目",
						placeholder: "搜索题目",
						value: query,
						onChange: (event) => setQuery(event.target.value)
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-filters",
						role: "group",
						"aria-label": "筛选题目",
						children: filters.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: entry.key === filter ? "is-active" : void 0,
							"aria-pressed": entry.key === filter,
							onClick: () => setFilter(entry.key),
							children: entry.label
						}, entry.key))
					})]
				}),
				empty: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-list-empty",
					children: "没有符合条件的题目"
				}),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProblemDetail, {
					state: props.state,
					problem,
					disabled: props.busy !== null,
					run: props.run,
					target: targets[problem.name] ?? "both",
					onTarget: (target) => setTargets((current) => ({
						...current,
						[problem.name]: target
					})),
					onNavigate: props.onNavigate,
					output: props.output
				}, problem.name)
			});
		}
		/** Where each authoring stage lives, shown under its name. */
		function stageNote(problem, stage) {
			if (stage.label === "数据") return `${problem.badges.caseCount} 个测试点`;
			if (stage.label === "打包") return stage.done ? "已是最新" : "未生成或已过期";
			return {
				题面: "problem.md",
				标程: "std/std.cpp",
				样例: "sample/",
				题解: "solution.md"
			}[stage.label] ?? "";
		}
		/** The workflow of one problem: next step, stages, build, judge, publish, output. */
		function ProblemDetail(props) {
			const { problem, disabled, target } = props;
			const publish = (0, react.useRef)(null);
			const [preview, setPreview] = (0, react.useState)(false);
			const { folder, title } = splitName(problem.name);
			const missing = missingStages(problem);
			const step = nextStep(problem);
			const check = () => {
				props.run(`check:${problem.path}`, `检查 ${problem.name}`, {
					kind: "check",
					dir: problem.path
				});
			};
			const build = () => {
				props.run(`build:${problem.path}`, `构建 ${problem.name}（${targetLabel(target)}）`, {
					kind: "build",
					dir: problem.path,
					target
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(DetailHead, {
					title,
					note: folder,
					children: [
						problem.badges.hasProblemMd ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn",
							onClick: () => setPreview(!preview),
							children: [preview ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ListIcon, { size: 13 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EyeIcon, { size: 13 }), preview ? "返回出题进度" : "预览题面"]
						}) : null,
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn",
							disabled,
							onClick: check,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, { size: 13 }), "检查"]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn",
							disabled,
							onClick: () => void props.run(`open:${problem.path}`, `打开目录 ${problem.name}`, {
								kind: "open",
								dir: problem.path
							}),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FolderIcon, { size: 13 }), "打开目录"]
						})
					]
				}),
				preview ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(StatementPreview, {
					dir: problem.path,
					state: props.state
				}) : null,
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-workflow",
					hidden: preview,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
							className: "oiwb-next",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Ring, {
									value: problem.stages.length - missing.length,
									total: problem.stages.length,
									text: `${problem.stages.length - missing.length}/${problem.stages.length}`
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: step === "publish" ? "下一步：发布到 OJ" : step === "build" ? "下一步：生成题目包" : `下一步：补齐${missing.filter((label) => label !== "题解" && label !== "打包").join("、")}` }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [step === "publish" ? "题目包已是最新，先预演核对，再确认发布。" : step === "build" ? "题面、标程、数据和样例都已就绪。" : "补齐后再检查一次，确认题目完整。", step !== "check" && missing.includes("题解") ? "题解还没有写，不影响这一步。" : ""] })] }),
								step === "publish" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn primary",
									onClick: () => publish.current?.scrollIntoView({
										block: "center",
										behavior: "smooth"
									}),
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UploadIcon, { size: 13 }), "去发布"]
								}) : step === "build" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn primary",
									disabled,
									onClick: build,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BoxIcon, { size: 13 }),
										"构建（",
										targetLabel(target),
										"）"
									]
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn primary",
									disabled,
									onClick: check,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, { size: 13 }), "检查"]
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
							className: "oiwb-stages",
							"aria-label": "出题阶段",
							children: problem.stages.map((stage) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
								className: stage.done ? "is-done" : void 0,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("strong", { children: [
									stage.done ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, { size: 13 }) : null,
									stage.label,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "oiwb-sr",
										children: stage.done ? "已完成" : "未完成"
									})
								] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: stageNote(problem, stage) })]
							}, stage.label))
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
							className: "oiwb-section",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "构建题目包" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "oiwb-fields",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: "oiwb-field",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "目标 OJ" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
										className: "oiwb-select",
										value: target,
										disabled,
										onChange: (event) => props.onTarget(event.target.value),
										children: ["both", ...Object.keys(PACKAGE_LABELS)].map((value) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value,
											children: targetLabel(value)
										}, value))
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn",
									disabled,
									onClick: build,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BoxIcon, { size: 13 }), "构建"]
								})]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(JudgeForm, {
							problem,
							disabled,
							run: props.run
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(VerifySection, {
							problem,
							disabled,
							run: props.run
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(DataTools, {
							problem,
							disabled,
							run: props.run
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
							className: "oiwb-section",
							ref: publish,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "发布到 OJ" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PublishForm, {
								state: props.state,
								problem,
								disabled,
								run: props.run,
								onNavigate: props.onNavigate
							})]
						})
					]
				}),
				props.output
			] });
		}
		/** Local judge form. */
		function JudgeForm(props) {
			const { problem } = props;
			const [source, setSource] = (0, react.useState)("std/std.cpp");
			const [limit, setLimit] = (0, react.useState)("");
			const [error, setError] = (0, react.useState)(null);
			const submit = () => {
				const file = source.trim();
				const timeLimitMs = limit.trim() === "" ? void 0 : Number(limit.trim());
				if (file === "") {
					setError("请填写评测源码路径（相对题目目录）");
					return;
				}
				if (timeLimitMs !== void 0 && (!Number.isInteger(timeLimitMs) || timeLimitMs < 1 || timeLimitMs > 6e5)) {
					setError("时限需为 1–600000 之间的整数（毫秒）");
					return;
				}
				setError(null);
				props.run(`judge:${problem.path}`, `本地评测 ${problem.name}`, {
					kind: "judge",
					dir: problem.path,
					source: file,
					...timeLimitMs === void 0 ? {} : { timeLimitMs }
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "本地评测" }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-fields",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "源码路径（相对题目目录）" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									value: source,
									onChange: (event) => setSource(event.target.value),
									placeholder: "std/std.cpp"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field is-short",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "时限（毫秒）" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									inputMode: "numeric",
									value: limit,
									onChange: (event) => setLimit(event.target.value),
									placeholder: "题目时限"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled: props.disabled,
								onClick: submit,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlayIcon, { size: 13 }), "开始评测"]
							})
						]
					}),
					error === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-form-error",
						children: error
					})
				]
			});
		}
		/** Connection picker shared by the publish forms. */
		function ProfilePicker(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: "oiwb-field",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "连接" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
					className: "oiwb-select",
					value: props.value,
					disabled: props.disabled,
					onChange: (event) => props.onChange(event.target.value),
					children: props.profiles.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
						value: entry.id,
						children: [
							entry.name || entry.id,
							"（",
							OJ_LABELS[entry.kind],
							"）"
						]
					}, entry.id))
				})]
			});
		}
		/** Publish form: the real run unlocks only after a dry run of the same settings. */
		function PublishForm(props) {
			const { problem, disabled } = props;
			const { profiles, activeProfileId } = props.state.oj;
			const [profileId, setProfileId] = (0, react.useState)(activeProfileId || (profiles[0]?.id ?? ""));
			const [pid, setPid] = (0, react.useState)("");
			const [hidden, setHidden] = (0, react.useState)(true);
			const [previewed, setPreviewed] = (0, react.useState)(false);
			const profile = profiles.find((entry) => entry.id === profileId);
			if (profile === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-row",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "oiwb-hint",
					children: "还没有可用的 OJ 连接。"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "oiwb-btn",
					onClick: () => props.onNavigate("oj"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新增连接"]
				})]
			});
			const configured = props.state.credentials[profile.credentialEnv]?.configured === true;
			const action = (dryRun) => ({
				kind: "publish",
				dir: problem.path,
				profileId: profile.id,
				pid: pid.trim(),
				hidden,
				dryRun
			});
			const picker = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProfilePicker, {
				profiles,
				value: profile.id,
				disabled,
				onChange: (id) => {
					setProfileId(id);
					setPreviewed(false);
				}
			});
			if (profile.kind === "syncoj") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SyncojForm, {
				profile,
				source: {
					dir: problem.path,
					name: problem.name
				},
				configured,
				disabled,
				run: props.run,
				children: picker
			}, `${profile.id} ${problem.path}`);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-fields",
				children: [
					picker,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-field",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "题目编号" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: "oiwb-input",
							value: pid,
							disabled,
							onChange: (event) => {
								setPid(event.target.value);
								setPreviewed(false);
							},
							placeholder: "使用 spec.json 中的 pid"
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-check",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: hidden,
							disabled,
							onChange: (event) => {
								setHidden(event.target.checked);
								setPreviewed(false);
							}
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "对选手隐藏" })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "oiwb-btn",
						disabled,
						onClick: () => void props.run(`publish-preview:${problem.path}`, `预演发布 ${problem.name}`, action(true)).then(setPreviewed),
						children: "预演"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: previewed ? "oiwb-btn primary" : "oiwb-btn",
						disabled: disabled || !previewed || !configured,
						onClick: () => {
							setPreviewed(false);
							props.run(`publish:${problem.path}`, `发布 ${problem.name}`, action(false));
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UploadIcon, { size: 13 }), "确认发布"]
					})
				]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "oiwb-hint",
				children: configured ? "先预演核对标题与编号，再确认发布。预演不会发送任何内容。" : "此连接还没有凭据：可以预演，发布前请在「OJ」页填写。"
			})] });
		}
		/** Every part of the system the agent can have. */
		function partsOf(entry) {
			return [
				entry.skill,
				entry.mcp,
				...entry.panel === void 0 ? [] : [entry.panel]
			];
		}
		/** Whether this system is already available to the agent through any route. */
		function isConnected(entry) {
			const installed = (part) => part.state === "current" || part.state === "outdated";
			return entry.native !== void 0 || partsOf(entry).some(installed);
		}
		/** Readable status of one installed half. */
		function partLabel(part) {
			if (part.state === "current") return "已安装";
			if (part.state === "outdated") return part.version === void 0 ? "可更新" : `可更新（v${part.version}）`;
			if (part.state === "foreign") return "同名内容来源不明";
			if (part.state === "unreadable") return "配置无法解析";
			return "未安装";
		}
		/** Whether every half, some, or none of the system is installed for the agent. */
		function environmentTone(entry) {
			if (entry.native !== void 0 || partsOf(entry).every((part) => part.state === "current")) return "ok";
			return partsOf(entry).every((part) => part.state === "absent") ? "off" : "warn";
		}
		/** Short status of one agent for lists. */
		function environmentStatus(entry) {
			const states = partsOf(entry).map((part) => part.state);
			if (states.includes("foreign") || states.includes("unreadable")) return "需要处理";
			if (states.includes("outdated")) return "可更新";
			if (environmentTone(entry) === "ok") return "已接入";
			return isConnected(entry) ? "部分接入" : "未接入";
		}
		/** Environments tab: connect the skill and the MCP server to each agent. */
		function EnvironmentsTab(props) {
			const [scope, setScope] = (0, react.useState)("user");
			const [agent, setAgent] = (0, react.useState)(null);
			const [pendingRemove, setPendingRemove] = (0, react.useState)(null);
			const disabled = props.busy !== null;
			const entries = props.state.environments.filter((entry) => entry.scope === scope);
			const hasProject = props.state.environments.some((entry) => entry.scope === "project");
			(0, react.useEffect)(() => {
				if (pendingRemove === null) return void 0;
				const timer = setTimeout(() => setPendingRemove(null), 5e3);
				return () => clearTimeout(timer);
			}, [pendingRemove]);
			const remove = (entry) => {
				if (pendingRemove !== entry.agent) {
					setPendingRemove(entry.agent);
					return;
				}
				setPendingRemove(null);
				props.run(`env:${entry.agent}`, `卸载 ${entry.label}`, {
					kind: "env-uninstall",
					agent: entry.agent,
					scope
				});
			};
			const entry = entries.find((candidate) => candidate.agent === agent) ?? entries[0];
			const parts = entry === void 0 ? [] : partsOf(entry);
			const installed = parts.some((part) => part.state === "current" || part.state === "outdated");
			const blocked = parts.filter((part) => part.state === "foreign" || part.state === "unreadable");
			const complete = parts.every((part) => part.state === "current");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SplitView, {
				label: "agent 列表",
				items: entries.map((candidate) => ({
					key: candidate.agent,
					title: candidate.label,
					meta: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Dot, { tone: environmentTone(candidate) }), environmentStatus(candidate)] })
				})),
				selected: entry?.agent,
				onSelect: (key) => {
					setAgent(key);
					setPendingRemove(null);
				},
				top: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "oiwb-list-top",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
						className: "oiwb-select",
						"aria-label": "安装范围",
						value: scope,
						disabled,
						onChange: (event) => {
							setScope(event.target.value === "project" ? "project" : "user");
							setPendingRemove(null);
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: "user",
							children: "当前用户的所有项目"
						}), hasProject ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: "project",
							children: "仅当前工作台目录"
						}) : null]
					})
				}),
				children: entry === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(DetailHead, {
						title: entry.label,
						note: environmentStatus(entry),
						children: [entry.native !== void 0 || complete ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn primary",
							disabled: disabled || blocked.length > 0,
							onClick: () => void props.run(`env:${entry.agent}`, `接入 ${entry.label}`, {
								kind: "env-install",
								agent: entry.agent,
								scope
							}),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlugIcon, { size: 13 }), parts.some((part) => part.state === "outdated") ? "更新" : "接入"]
						}), installed ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: pendingRemove === entry.agent ? "oiwb-btn danger is-confirm" : "oiwb-btn danger",
							disabled,
							onClick: () => remove(entry),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TrashIcon, { size: 13 }), pendingRemove === entry.agent ? "确认卸载" : "卸载"]
						}) : null]
					}),
					entry.native === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: "oiwb-text",
						children: ["已通过插件或扩展安装 v", entry.native]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
						className: "oiwb-kv is-roomy",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "技能" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [partLabel(entry.skill), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-path",
								children: entry.skill.path
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "MCP 服务" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [partLabel(entry.mcp), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-path",
								children: entry.mcp.path
							})] }),
							entry.panel === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "内置面板" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [partLabel(entry.panel), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-path",
								children: entry.panel.path
							})] })] })
						]
					}),
					blocked.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-banner is-warn",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [blocked.map((part) => part.path).join("、"), " 不是由本系统写入或无法解析，请手工处理后刷新。"] })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint",
						children: "技能提供出题流程，MCP 提供可直接调用的工具。安装后需要重新打开 agent 会话。"
					})
				] })
			});
		}
		/** Named update sources, in display order; any other value is a registry URL. */
		const UPDATE_SOURCE_LABELS = {
			auto: "自动选择",
			github: "GitHub",
			npm: "npm 官方源",
			npmmirror: "npmmirror 镜像源",
			"npm-config": "沿用 npm 配置"
		};
		/** Ways to reach GitHub, in display order; any other value is a mirror URL. */
		const GITHUB_MIRROR_LABELS = {
			auto: "自动选择（先直连，再试镜像）",
			direct: "直连 GitHub",
			"gh-proxy.com": "gh-proxy.com",
			"github.ednovas.xyz": "github.ednovas.xyz",
			"ghfast.top": "ghfast.top"
		};
		/** Self-update tab: status, release notes, and the source and proxy settings. */
		function UpdateTab(props) {
			const { update } = props.state;
			const disabled = props.busy !== null || update.active !== void 0;
			const save = (settings) => {
				props.run("update", "保存更新设置", {
					kind: "update-settings",
					settings
				});
			};
			const status = update.restart ? `已更新到 v${props.state.version}，重新启动后生效（正在运行 v${update.running}）` : update.available ? `有新版本 v${update.latest}` : update.latest === void 0 ? "还没有检查过更新" : "已是最新版本";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-stack",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: "oiwb-card-title",
								children: "版本"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
								className: "oiwb-kv",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "当前版本" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: ["v", props.state.version] }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "状态" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: update.active === void 0 ? status : update.active === "check" ? "正在检查更新…" : "正在安装更新…" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "上次检查" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: update.checkedAt === void 0 ? "无" : formatTime(update.checkedAt) }),
									update.via === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "来源" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [
										update.via,
										"（",
										update.verified === true ? "已通过 npm 官方签名校验" : "该来源没有提供 npm 官方签名",
										"）"
									] })] })
								]
							}),
							update.error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "oiwb-form-error",
								children: update.error
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "oiwb-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn",
									disabled,
									onClick: () => void props.run("update", "检查更新", { kind: "update-check" }),
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIcon, { size: 13 }), "检查更新"]
								}), update.installable ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "oiwb-btn primary",
									disabled,
									onClick: () => void props.run("update", `更新到 v${update.latest}`, { kind: "update-install" }),
									children: ["更新到 v", update.latest]
								}) : null]
							}),
							update.manual.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "oiwb-hint",
								children: "以下部分不能从这里更新，请在终端运行："
							}), update.manual.map((command) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-code",
								children: command
							}) }, command))] })
						]
					}),
					update.notes.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: "oiwb-card-title",
							children: "新版本的更新日志"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReleaseNotes, { notes: update.notes })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UpdateSource, {
						settings: update.settings,
						disabled,
						onSave: save
					}, `${update.settings.source} ${update.settings.mirror} ${update.settings.proxy}`),
					update.last === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: "oiwb-card-title",
								children: "最近一次更新"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								className: "oiwb-hint",
								children: [
									"v",
									update.last.from,
									" → v",
									update.last.to,
									"，",
									formatTime(update.last.at)
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReleaseNotes, { notes: update.last.notes })
						]
					})
				]
			});
		}
		/** A select of named values, with a text field for any other value. */
		function NamedOrUrl(props) {
			const [custom, setCustom] = (0, react.useState)(!Object.hasOwn(props.names, props.value));
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: "oiwb-field",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: props.label }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
					className: "oiwb-select",
					value: custom ? "custom" : props.value,
					disabled: props.disabled,
					onChange: (event) => {
						const other = event.target.value === "custom";
						setCustom(other);
						props.onChange(other ? "" : event.target.value);
					},
					children: [Object.entries(props.names).map(([key, label]) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
						value: key,
						children: label
					}, key)), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
						value: "custom",
						children: "自定义"
					})]
				})]
			}), custom ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: "oiwb-field",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: props.urlLabel }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
					className: "oiwb-input",
					value: props.value,
					disabled: props.disabled,
					placeholder: props.placeholder,
					onChange: (event) => props.onChange(event.target.value)
				})]
			}) : null] });
		}
		/** Settings card: switches apply at once, the source, mirror, and proxy after saving. */
		function UpdateSource(props) {
			const { settings, disabled } = props;
			const [source, setSource] = (0, react.useState)(settings.source);
			const [mirror, setMirror] = (0, react.useState)(settings.mirror);
			const [proxy, setProxy] = (0, react.useState)(settings.proxy);
			const changed = source.trim() !== settings.source || mirror.trim() !== settings.mirror || proxy.trim() !== settings.proxy;
			const incomplete = source.trim() === "" || source === "github" && mirror.trim() === "";
			const hint = source === "github" ? "镜像由第三方运营，可能随时失效。安装包必须通过 npm 官方签名校验才会安装。" : source === "auto" ? "依次尝试 npm 配置的源、npm 官方源、npmmirror 与 GitHub，不使用第三方 GitHub 镜像。" : "安装包来自所选的源，请只选择可信的源。";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-form",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						className: "oiwb-card-title",
						children: "更新设置"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-row",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-check",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: settings.check,
									disabled,
									onChange: (event) => props.onSave({ check: event.target.checked })
								}), "每天检查更新"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-check",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: settings.check && settings.auto,
									disabled: disabled || !settings.check,
									onChange: (event) => props.onSave({ auto: event.target.checked })
								}), "自动安装新版本"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-check",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: settings.channel === "beta",
									disabled,
									onChange: (event) => props.onSave({ channel: event.target.checked ? "beta" : "stable" })
								}), "接收测试版"]
							})
						]
					}),
					settings.channel === "beta" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint",
						children: "测试版可能不稳定。取消后不会退回旧版本，会停在当前版本，直到有更新的正式版。"
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-form-grid",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(NamedOrUrl, {
							label: "更新来源",
							urlLabel: "npm 源地址",
							placeholder: "https://npm.example.com/",
							names: UPDATE_SOURCE_LABELS,
							value: source,
							disabled,
							onChange: setSource
						}), source === "github" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NamedOrUrl, {
							label: "下载线路",
							urlLabel: "镜像地址",
							placeholder: "https://mirror.example.com/",
							names: GITHUB_MIRROR_LABELS,
							value: mirror,
							disabled,
							onChange: setMirror
						}) : null]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "oiwb-hint",
						children: hint
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
						className: "oiwb-notes",
						open: settings.proxy !== "",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", { children: "网络代理" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "oiwb-field",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "代理地址" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "oiwb-input",
								value: proxy,
								disabled,
								placeholder: "例如 http://127.0.0.1:7890，留空则沿用 npm 配置与环境变量",
								onChange: (event) => setProxy(event.target.value)
							})]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-form-actions",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn primary",
							disabled: disabled || incomplete || !changed,
							onClick: () => props.onSave({
								source,
								proxy,
								...mirror.trim() === "" ? {} : { mirror }
							}),
							children: "保存更新设置"
						})
					})
				]
			});
		}
		/** Chinese names of the changelog sections. */
		const CHANGE_KINDS = {
			Added: "新增",
			Changed: "变更",
			Fixed: "修复",
			Performance: "性能",
			Removed: "移除",
			Deprecated: "弃用",
			Security: "安全"
		};
		/** How many entries each kind of change has, such as `新增 3 · 修复 1`. */
		function changeCounts(text) {
			return text.split(/^## /m).slice(1).flatMap((section) => {
				const kind = CHANGE_KINDS[/^\w+/.exec(section)?.[0] ?? ""];
				const count = section.match(/^[-*] /gm)?.length ?? 0;
				return kind === void 0 || count === 0 ? [] : [`${kind} ${count}`];
			}).join(" · ");
		}
		/** Release notes of several versions; only the newest starts expanded. */
		function ReleaseNotes(props) {
			if (props.notes.length === 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "oiwb-hint",
				children: "没有取得更新日志。"
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: props.notes.map((note, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
				className: "oiwb-notes",
				open: index === 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", { children: [
					"v",
					note.version,
					" ",
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "oiwb-hint",
						children: changeCounts(note.text)
					})
				] }), note.text.trim() === "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-hint",
					children: "该版本没有附带更新日志。"
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Markdown, { text: note.text })]
			}, note.version)) });
		}
		/** Inline code and bold text; everything else stays plain, links included. */
		function inlineMarkdown(text) {
			return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, index) => {
				if (/^`.+`$/.test(part)) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
					className: "oiwb-code",
					children: part.slice(1, -1)
				}, index);
				if (/^\*\*.+\*\*$/.test(part)) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: part.slice(2, -2) }, index);
				return part;
			});
		}
		/** Join wrapped source lines: Chinese text takes no space, Latin words do. */
		function joinLines(lines) {
			return lines.reduce((text, line) => `${text}${/[\x21-\x7e]$/.test(text) && /^[\x21-\x7e]/.test(line) ? " " : ""}${line}`);
		}
		/** The Markdown subset the changelogs use: headings, lists, quotes, tables, and code blocks. */
		function Markdown(props) {
			const lines = props.text.replace(/\r/g, "").split("\n");
			const blocks = [];
			let index = 0;
			/** Take following lines while they match. */
			const take = (matches) => {
				const taken = [];
				while (index < lines.length && matches(lines[index])) taken.push(lines[index++]);
				return taken;
			};
			while (index < lines.length) {
				const line = lines[index];
				const key = index;
				if (line.trim() === "") index += 1;
				else if (/^#{1,6} /.test(line)) {
					index += 1;
					const title = line.replace(/^#+ /, "");
					blocks.push(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: inlineMarkdown(CHANGE_KINDS[title] ?? title) }, key));
				} else if (line.startsWith("```")) {
					index += 1;
					const code = take((next) => !next.startsWith("```"));
					index += 1;
					blocks.push(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
						className: "oiwb-pre",
						children: code.join("\n")
					}, key));
				} else if (line.startsWith("|")) {
					const [head = [], , ...rows] = take((next) => next.startsWith("|")).map((row) => row.replace(/^\||\|\s*$/g, "").split("|").map((cell) => cell.trim()));
					blocks.push(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("table", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tr", { children: head.map((cell, column) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", { children: inlineMarkdown(cell) }, column)) }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tbody", { children: rows.map((row, position) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tr", { children: row.map((cell, column) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", { children: inlineMarkdown(cell) }, column)) }, position)) })] }, key));
				} else if (/^\s*[-*] /.test(line)) {
					const items = [];
					for (const next of take((candidate) => /^\s*[-*] |^\s+\S/.test(candidate))) if (/^\s*[-*] /.test(next)) items.push(next.replace(/^\s*[-*] /, ""));
					else items.push(joinLines([items.pop() ?? "", next.trim()]));
					blocks.push(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", { children: items.map((item, position) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: inlineMarkdown(item) }, position)) }, key));
				} else {
					index += 1;
					const rest = take((next) => next.trim() !== "" && !/^(?:#{1,6} |```|\||\s*[-*] )/.test(next));
					blocks.push(/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: inlineMarkdown(joinLines([line, ...rest].map((part) => part.replace(/^> ?/, "").trim()))) }, key));
				}
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "oiwb-markdown",
				children: blocks
			});
		}
		/** First free generated profile id. */
		function nextProfileId(profiles) {
			const taken = new Set(profiles.map((profile) => profile.id));
			for (let index = 1; index < 1e3; index += 1) {
				const candidate = `hydro-${index}`;
				if (!taken.has(candidate)) return candidate;
			}
			return "hydro-new";
		}
		/** What the credential of one connection is. */
		function secretKind(profile) {
			if (profile.user !== "") return `${profile.user} 的密码`;
			return profile.kind === "hydro" ? "Cookie" : profile.kind === "hoj" ? "Token" : "访问令牌";
		}
		/** Where a credential currently comes from. */
		function credentialLabel(status) {
			if (status?.configured !== true) return "尚未填写";
			if (status.source === "memory") return "已填写，仅本次有效";
			if (status.source === "file") return "已保存";
			return "已由环境提供";
		}
		/** OJ tab: profiles, credentials, sign-in check, add/edit form. */
		function OjTab(props) {
			const profiles = props.state.oj?.profiles ?? [];
			const [draft, setDraft] = (0, react.useState)(null);
			const [profileId, setProfileId] = (0, react.useState)(null);
			const [editing, setEditing] = (0, react.useState)(false);
			const [formError, setFormError] = (0, react.useState)(null);
			const [pendingDelete, setPendingDelete] = (0, react.useState)(null);
			const [secretFor, setSecretFor] = (0, react.useState)(null);
			const [secret, setSecret] = (0, react.useState)("");
			const disabled = props.busy !== null;
			(0, react.useEffect)(() => {
				if (pendingDelete === null) return void 0;
				const timer = setTimeout(() => setPendingDelete(null), 5e3);
				return () => clearTimeout(timer);
			}, [pendingDelete]);
			const openNew = () => {
				setDraft({
					id: nextProfileId(profiles),
					kind: "hydro",
					name: "",
					base: "",
					user: "",
					credentialEnv: ""
				});
				setEditing(false);
				setFormError(null);
				setPendingDelete(null);
			};
			const openEdit = (profile) => {
				setDraft({
					id: profile.id,
					kind: profile.kind,
					name: profile.name,
					base: profile.base,
					user: profile.user,
					credentialEnv: profile.credentialEnv
				});
				setEditing(true);
				setFormError(null);
				setPendingDelete(null);
			};
			const submit = () => {
				if (draft === null) return;
				const id = draft.id.trim();
				const base = draft.base.trim();
				const name = draft.name.trim() === "" ? id : draft.name.trim();
				if (id === "") {
					setFormError("请填写连接 id");
					return;
				}
				if (/\s/.test(id)) {
					setFormError("连接 id 不能包含空白字符");
					return;
				}
				if (base === "") {
					setFormError("请填写实例地址（base）");
					return;
				}
				if (!/^https?:\/\//i.test(base)) {
					setFormError("实例地址需以 http:// 或 https:// 开头");
					return;
				}
				if (draft.credentialEnv.trim() === "") {
					setFormError("请填写凭据名（例如 HYDRO_PASSWORD）");
					return;
				}
				const profile = {
					id,
					kind: draft.kind,
					name,
					base,
					user: draft.kind === "syncoj" ? "" : draft.user.trim(),
					credentialEnv: draft.credentialEnv.trim()
				};
				setFormError(null);
				props.run(`oj-save:${id}`, `保存 OJ 连接 ${name}`, {
					kind: "oj-save",
					profile
				}).then((ok) => {
					if (ok) {
						setDraft(null);
						setEditing(false);
						setProfileId(id);
					}
				});
			};
			const profile = profiles.find((entry) => entry.id === profileId) ?? profiles.find((entry) => entry.id === props.state.oj.activeProfileId) ?? profiles[0];
			const isActive = profile !== void 0 && profile.id === props.state.oj.activeProfileId;
			const credential = profile === void 0 ? void 0 : props.state.credentials[profile.credentialEnv];
			const form = draft === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-form",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						className: "oiwb-card-title",
						children: editing ? `编辑连接 ${draft.id}` : "新增 OJ 连接"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-form-grid",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "id" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "oiwb-input",
										value: draft.id,
										disabled: editing,
										onChange: (event) => setDraft({
											...draft,
											id: event.target.value
										}),
										placeholder: "hydro-main"
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "oiwb-hint",
										children: editing ? "id 是稳定的本地标识，编辑时不可修改" : "稳定本地标识，建议小写短横线"
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "OJ 类型" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
									className: "oiwb-select",
									value: draft.kind,
									onChange: (event) => setDraft({
										...draft,
										kind: event.target.value
									}),
									children: Object.entries(OJ_LABELS).map(([kind, label]) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: kind,
										children: label
									}, kind))
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "显示名称" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									value: draft.name,
									onChange: (event) => setDraft({
										...draft,
										name: event.target.value
									}),
									placeholder: "例如 主站 Hydro"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "实例地址（base）" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									value: draft.base,
									onChange: (event) => setDraft({
										...draft,
										base: event.target.value
									}),
									placeholder: draft.kind === "syncoj" ? "http://192.168.1.10:8000" : "https://hydro.example.com"
								})]
							}),
							draft.kind === "syncoj" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "用户名" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									value: draft.user,
									onChange: (event) => setDraft({
										...draft,
										user: event.target.value
									}),
									placeholder: "可留空（仅用 Cookie / Token 时）"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "凭据名" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: "oiwb-input",
										value: draft.credentialEnv,
										onChange: (event) => setDraft({
											...draft,
											credentialEnv: event.target.value
										}),
										placeholder: draft.kind === "syncoj" ? "SYNCOJ_TOKEN" : "HYDRO_PASSWORD"
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "oiwb-hint",
										children: draft.kind === "syncoj" ? "与环境变量同名，存访问令牌。在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发" : "与环境变量同名。填了用户名时存密码；没填时 Hydro 存 Cookie，HOJ 存 Token"
									})
								]
							})
						]
					}),
					formError === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-form-error",
						children: formError
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-form-actions",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn ghost",
							onClick: () => setDraft(null),
							children: "取消"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn primary",
							disabled,
							onClick: submit,
							children: editing ? "保存修改" : "保存连接"
						})]
					})
				]
			});
			if (profile === void 0 && form === null) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "oiwb-page",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-placeholder",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: "还没有 OJ 连接" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: "新增 Hydro、HOJ 或 SyncOJ 连接后，就可以在「题目」页直接发布。" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn primary",
							onClick: openNew,
							disabled,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新增连接"]
						})
					]
				})
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SplitView, {
				label: "OJ 连接列表",
				items: profiles.map((entry) => ({
					key: entry.id,
					title: entry.name,
					meta: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Dot, { tone: props.state.credentials[entry.credentialEnv]?.configured === true ? "ok" : "warn" }), OJ_LABELS[entry.kind]] }),
					extra: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "oiwb-item-note",
						children: entry.base.replace(/^https?:\/\//i, "")
					})
				})),
				selected: draft !== null && !editing ? void 0 : profile?.id,
				onSelect: (id) => {
					setProfileId(id);
					setDraft(null);
					setSecretFor(null);
					setPendingDelete(null);
				},
				forceOpen: draft !== null,
				onBack: () => setDraft(null),
				top: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "oiwb-list-top",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "oiwb-btn",
						onClick: openNew,
						disabled,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新增连接"]
					})
				}),
				empty: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-list-empty",
					children: "保存后显示在这里"
				}),
				children: form ?? (profile === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(DetailHead, {
						title: profile.name,
						note: `${OJ_LABELS[profile.kind]}${isActive ? "，默认连接" : ""}`,
						children: [
							isActive ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: () => void props.run(`oj-active:${profile.id}`, `设为默认连接 ${profile.name}`, {
									kind: "oj-set-active",
									id: profile.id
								}),
								children: "设为默认"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: () => openEdit(profile),
								children: "编辑"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: pendingDelete === profile.id ? "oiwb-btn danger is-confirm" : "oiwb-btn danger",
								disabled,
								onClick: () => {
									if (pendingDelete !== profile.id) {
										setPendingDelete(profile.id);
										return;
									}
									setPendingDelete(null);
									props.run(`oj-delete:${profile.id}`, `删除连接 ${profile.name}`, {
										kind: "oj-delete",
										id: profile.id
									});
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TrashIcon, { size: 13 }), pendingDelete === profile.id ? "确认删除？" : "删除"]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
						className: "oiwb-kv is-roomy",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "地址" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: profile.base }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "用户名" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: profile.user === "" ? "（未设置）" : profile.user }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "凭据" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: "oiwb-code",
									children: profile.credentialEnv === "" ? "（未设置）" : profile.credentialEnv
								}),
								" ",
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: credential?.configured === true ? "oiwb-ok" : "oiwb-warn",
									children: credentialLabel(credential)
								})
							] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "连接 id" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
								className: "oiwb-code",
								children: profile.id
							}) })
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-row",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "oiwb-btn primary",
								disabled: disabled || credential?.configured !== true,
								onClick: () => void props.run(`oj-login:${profile.id}`, `登录检查 ${profile.name}`, {
									kind: "oj-login",
									id: profile.id
								}),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, { size: 13 }), "登录检查"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: () => void props.run(`oj-test:${profile.id}`, `连接测试 ${profile.name}`, {
									kind: "oj-test",
									id: profile.id
								}),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlugIcon, { size: 13 }), "连接测试"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled: disabled || profile.credentialEnv === "",
								onClick: () => {
									setSecret("");
									setSecretFor((current) => current === profile.id ? null : profile.id);
								},
								children: "填写凭据"
							})
						]
					}),
					secretFor === profile.id ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
						className: "oiwb-fields",
						onSubmit: (event) => {
							event.preventDefault();
							const value = secret;
							setSecret("");
							setSecretFor(null);
							props.run(`oj-credential:${profile.id}`, `保存凭据 ${profile.credentialEnv}`, {
								kind: "oj-credential-set",
								id: profile.id,
								value
							});
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-field",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: secretKind(profile) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									type: "password",
									autoComplete: "off",
									autoFocus: true,
									value: secret,
									onChange: (event) => setSecret(event.target.value)
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "submit",
								className: "oiwb-btn primary",
								disabled: disabled || secret.trim() === "",
								children: "保存凭据"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: () => {
									setSecretFor(null);
									props.run(`oj-credential:${profile.id}`, `清除凭据 ${profile.credentialEnv}`, {
										kind: "oj-credential-clear",
										id: profile.id
									});
								},
								children: "清除已填写的凭据"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn ghost",
								onClick: () => setSecretFor(null),
								children: "取消"
							})
						]
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: "oiwb-hint",
						children: ["连接只记录凭据名。", props.state.host === "dsh" ? "在这里填写的凭据交给 DeepSeek Harness 的凭据服务保存。" : "凭据取自同名环境变量；在这里填写的只留在内存中，关闭面板后失效。"]
					})
				] }))
			});
		}
		/** First free generated contest id. */
		function nextContestId(contests) {
			const taken = new Set(contests.map((contest) => contest.id));
			for (let index = 1; index < 1e3; index += 1) {
				const candidate = `contest-${index}`;
				if (!taken.has(candidate)) return candidate;
			}
			return "contest-new";
		}
		/** Names of the contest rules. */
		const RULE_LABELS = {
			oi: "OI",
			ioi: "IOI",
			acm: "ACM"
		};
		/** Creates a contest on an OJ; like publishing, the real run unlocks only after a dry run of the same settings. */
		function ContestPublishForm(props) {
			const { contest, disabled } = props;
			const { profiles, activeProfileId } = props.state.oj;
			const [profileId, setProfileId] = (0, react.useState)(activeProfileId || (profiles[0]?.id ?? ""));
			const [start, setStart] = (0, react.useState)("");
			const [hours, setHours] = (0, react.useState)("4");
			const [rule, setRule] = (0, react.useState)("oi");
			const [pids, setPids] = (0, react.useState)("");
			const [previewed, setPreviewed] = (0, react.useState)(null);
			const profile = profiles.find((entry) => entry.id === profileId);
			if (profile === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-row",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "oiwb-hint",
					children: "还没有可用的 OJ 连接。"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "oiwb-btn",
					onClick: () => props.onNavigate("oj"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新增连接"]
				})]
			});
			const configured = props.state.credentials[profile.credentialEnv]?.configured === true;
			const ready = previewed === contest.updatedAt;
			const filled = start !== "" && Number(hours) > 0;
			const action = (dryRun) => ({
				kind: "contest-publish",
				id: contest.id,
				profileId: profile.id,
				start,
				durationHours: Number(hours),
				rule,
				pids: pids.split(/[\s,，、]+/).filter((entry) => entry !== ""),
				dryRun
			});
			const change = (set) => (event) => {
				set(event.target.value);
				setPreviewed(null);
			};
			const selectProfile = (id) => {
				setProfileId(id);
				const next = profiles.find((entry) => entry.id === id);
				if (next !== void 0 && !CONTEST_RULES[next.kind].includes(rule)) setRule("oi");
				setPreviewed(null);
			};
			const picker = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProfilePicker, {
				profiles,
				value: profile.id,
				disabled,
				onChange: selectProfile
			});
			if (profile.kind === "syncoj") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SyncojForm, {
				profile,
				source: {
					plan: contest.id,
					name: contest.title
				},
				configured,
				disabled,
				run: props.run,
				children: picker
			}, `${profile.id} ${contest.updatedAt}`);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-fields",
				children: [
					picker,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-field",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "开始时间" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: "oiwb-input",
							type: "datetime-local",
							value: start,
							disabled,
							onChange: change(setStart)
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-field is-short",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "时长（小时）" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: "oiwb-input",
							inputMode: "decimal",
							value: hours,
							disabled,
							onChange: change(setHours)
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-field is-short",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "赛制" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
							className: "oiwb-select",
							value: rule,
							disabled,
							onChange: change((value) => setRule(value)),
							children: CONTEST_RULES[profile.kind].map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: entry,
								children: RULE_LABELS[entry]
							}, entry))
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: "oiwb-field",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "题目编号（按上面的顺序）" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: "oiwb-input",
							value: pids,
							disabled,
							onChange: change(setPids),
							placeholder: "使用各题 spec.json 中的 pid"
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "oiwb-btn",
						disabled: disabled || !filled,
						onClick: () => void props.run(`contest-preview:${contest.id}`, `预演创建比赛 ${contest.title}`, action(true)).then((ok) => setPreviewed(ok ? contest.updatedAt : null)),
						children: "预演"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: ready ? "oiwb-btn primary" : "oiwb-btn",
						disabled: disabled || !filled || !ready || !configured,
						onClick: () => {
							setPreviewed(null);
							props.run(`contest-publish:${contest.id}`, `创建比赛 ${contest.title}`, action(false));
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UploadIcon, { size: 13 }), "确认创建"]
					})
				]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
				className: "oiwb-hint",
				children: [configured ? "题目要先发布到这个 OJ。先预演核对，再确认创建，预演不会发送任何内容。" : "此连接还没有凭据：可以预演，创建前请在「OJ」页填写。", profile.kind === "hydro" ? "开始时间按 Hydro 账号设置的时区理解。" : "开始时间按本机时区理解，比赛创建后默认对选手隐藏。"]
			})] });
		}
		/** Contests tab: saved plans, new plan form, build. */
		function ContestsTab(props) {
			const contests = props.state.contests ?? [];
			const problems = props.state.problems ?? [];
			const [draft, setDraft] = (0, react.useState)(null);
			const [editing, setEditing] = (0, react.useState)(false);
			const [contestId, setContestId] = (0, react.useState)(null);
			const [formError, setFormError] = (0, react.useState)(null);
			const [pendingDelete, setPendingDelete] = (0, react.useState)(null);
			const disabled = props.busy !== null;
			(0, react.useEffect)(() => {
				if (pendingDelete === null) return void 0;
				const timer = setTimeout(() => setPendingDelete(null), 5e3);
				return () => clearTimeout(timer);
			}, [pendingDelete]);
			const openNew = () => {
				setDraft({
					id: nextContestId(contests),
					title: "",
					problems: []
				});
				setEditing(false);
				setFormError(null);
				setPendingDelete(null);
			};
			const openEdit = (entry) => {
				setDraft({
					id: entry.id,
					title: entry.title,
					problems: [...entry.problems]
				});
				setEditing(true);
				setFormError(null);
				setPendingDelete(null);
			};
			const toggleProblem = (name) => {
				setDraft((current) => {
					if (current === null) return current;
					const selected = current.problems.includes(name) ? current.problems.filter((entry) => entry !== name) : [...current.problems, name];
					return {
						...current,
						problems: selected
					};
				});
			};
			const submit = () => {
				if (draft === null) return;
				const id = draft.id.trim();
				const title = draft.title.trim();
				if (id === "") {
					setFormError("请填写比赛 id");
					return;
				}
				if (/\s/.test(id)) {
					setFormError("比赛 id 不能包含空白字符");
					return;
				}
				if (!editing && contests.some((entry) => entry.id === id)) {
					setFormError("这个比赛 id 已经存在");
					return;
				}
				if (title === "") {
					setFormError("请填写比赛标题");
					return;
				}
				if (draft.problems.length === 0) {
					setFormError("请至少选择一个题目");
					return;
				}
				setFormError(null);
				props.run(`contest-save:${id}`, `保存比赛方案 ${title}`, {
					kind: "contest-save",
					contest: {
						id,
						title,
						problems: draft.problems
					}
				}).then((ok) => {
					if (!ok) return;
					setDraft(null);
					setContestId(id);
				});
			};
			const contest = contests.find((entry) => entry.id === contestId) ?? contests[0];
			const choices = [.../* @__PURE__ */ new Set([...problems.map((entry) => entry.name), ...draft?.problems ?? []])];
			const form = draft === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-form",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						className: "oiwb-card-title",
						children: editing ? "编辑比赛方案" : "新建比赛方案"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-form-grid",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "oiwb-field",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "比赛 id" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: "oiwb-input",
									disabled: editing,
									value: draft.id,
									onChange: (event) => setDraft({
										...draft,
										id: event.target.value
									}),
									placeholder: "contest-1"
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "oiwb-hint",
									children: "本地标识，建议小写短横线"
								})
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: "oiwb-field",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "比赛标题" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: "oiwb-input",
								value: draft.title,
								onChange: (event) => setDraft({
									...draft,
									title: event.target.value
								}),
								placeholder: "例如 2026 春季训练赛 Round 1"
							})]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-field",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [
							"题目（已选 ",
							draft.problems.length,
							"）"
						] }), choices.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "oiwb-hint",
							children: "工作台里还没有题目，先到「题目」页刷新。"
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "oiwb-picker",
							children: choices.map((name) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: "oiwb-pick",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: draft.problems.includes(name),
									onChange: () => toggleProblem(name)
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [draft.problems.includes(name) ? `${draft.problems.indexOf(name) + 1}. ` : "", name] })]
							}, name))
						})]
					}),
					formError === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "oiwb-form-error",
						children: formError
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "oiwb-form-actions",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn ghost",
							onClick: () => setDraft(null),
							children: "取消"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "oiwb-btn primary",
							disabled,
							onClick: submit,
							children: "保存方案"
						})]
					})
				]
			});
			if (contest === void 0 && form === null) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "oiwb-page",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-placeholder",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: "还没有比赛方案" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: "把若干题目组合成一个方案，之后可以一键重新构建。" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "oiwb-btn primary",
							onClick: openNew,
							disabled,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新建比赛"]
						})
					]
				})
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SplitView, {
				label: "比赛列表",
				items: contests.map((entry) => ({
					key: entry.id,
					title: entry.title,
					extra: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: "oiwb-item-note",
						children: contestStatus(entry, problems)
					})
				})),
				selected: draft === null ? contest?.id : void 0,
				onSelect: (id) => {
					setContestId(id);
					setDraft(null);
					setPendingDelete(null);
				},
				forceOpen: draft !== null,
				onBack: () => setDraft(null),
				top: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "oiwb-list-top",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "oiwb-btn",
						onClick: openNew,
						disabled,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlusIcon, { size: 13 }), "新建比赛"]
					})
				}),
				empty: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "oiwb-list-empty",
					children: "保存后显示在这里"
				}),
				children: form ?? (contest === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(DetailHead, {
						title: contest.title,
						note: `${contest.id}，更新于 ${formatTime(contest.updatedAt)}`,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "oiwb-btn primary",
								disabled,
								onClick: () => void props.run(`contest-build:${contest.id}`, `构建比赛 ${contest.title}`, {
									kind: "contest-build",
									id: contest.id
								}),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BoxIcon, { size: 13 }), "构建整场"]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn",
								disabled,
								onClick: () => openEdit(contest),
								children: "编辑"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: pendingDelete === contest.id ? "oiwb-btn danger is-confirm" : "oiwb-btn danger",
								disabled,
								onClick: () => {
									if (pendingDelete !== contest.id) {
										setPendingDelete(contest.id);
										return;
									}
									setPendingDelete(null);
									props.run(`contest-delete:${contest.id}`, `删除比赛 ${contest.title}`, {
										kind: "contest-delete",
										id: contest.id
									});
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TrashIcon, { size: 13 }), pendingDelete === contest.id ? "确认删除？" : "删除"]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-section",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "题目" }), (contest.problems ?? []).length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "oiwb-hint",
							children: "（未包含题目）"
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
							className: "oiwb-rows is-boxed",
							children: (contest.problems ?? []).map((name) => {
								const problem = problems.find((entry) => entry.name === name);
								return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										title: name,
										children: splitName(name).title
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "oiwb-hint",
										children: problem === void 0 ? "找不到这道题" : problemStatus(problem)
									}),
									problem === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Segments, {
										label: "出题进度",
										steps: problem.stages
									})
								] }, name);
							})
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-section",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: "发布整场到 OJ" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ContestPublishForm, {
							state: props.state,
							contest,
							disabled,
							run: props.run,
							onNavigate: props.onNavigate
						}, contest.id)]
					})
				] }))
			});
		}
		/** Help tab: capabilities, workflow, safety boundary, skill name. */
		function HelpTab(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "oiwb-stack oiwb-columns",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: "oiwb-card-title",
							children: "这个面板能做什么"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ul", {
							className: "oiwb-list",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: "检查题目包结构：题面、题解、std、数据、spec.json 是否齐全" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [
									"构建 ",
									Object.values(PACKAGE_LABELS).join("、"),
									" 的题目包"
								] }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: "本地评测 std 代码，查看命令输出、退出码与耗时" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: "一键验题：运行标程、暴力与全部错解，查看每份解法在哪些测试点上没有通过" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: "校验测试数据的格式与范围，用随机小数据对拍并保存反例" }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", { children: "管理 Hydro、HOJ 与 SyncOJ 连接与比赛方案，检查登录、发布题目并创建比赛" })
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: "oiwb-card-title",
							children: "推荐工作流"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ol", {
							className: "oiwb-steps",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "检查" }), "：确认题目包结构完整，缺什么补什么"] }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "构建" }), "：选择目标 OJ 生成题目包，并按输出中的 [note] 完成导入后的设置"] }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "验题" }), "：运行全部解法，确认数据强度与时限"] }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: "发布" }), "：先预演核对，再确认发布，最后到 OJ 网页核对结果"] })
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: "oiwb-card-title",
							children: "安全边界"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "oiwb-text",
							children: "面板只向宿主发送结构化参数，由宿主在工作台根目录内执行固定工具链； 密码与 Token 由凭据服务或环境变量提供，工作台自己的配置文件只记录凭据名。 发布前必须预演，题目默认对选手隐藏。"
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: "oiwb-card",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: "oiwb-card-title",
								children: "技能"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								className: "oiwb-text",
								children: [
									"在对话中提及技能名 ",
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
										className: "oiwb-code",
										children: "oi-workbench"
									}),
									"， Agent 会按出题流程执行。在「环境」页可以把技能与 MCP 服务接入各个 agent。"
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
								className: "oiwb-kv",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "根目录" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
										className: "oiwb-code",
										children: props.state.root === "" ? "（未配置）" : props.state.root
									}) }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: "插件版本" }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dd", { children: ["v", props.state.version] })
								]
							})
						]
					})
				]
			});
		}
		/** Command log: message, argv, stdout, stderr, timing. */
		function LogDrawer(props) {
			const [expanded, setExpanded] = (0, react.useState)(props.startExpanded);
			const frame = (0, react.useRef)(null);
			const first = (0, react.useRef)(props.log);
			(0, react.useEffect)(() => {
				if (props.log === first.current && props.log.tone !== "running") return;
				frame.current?.scrollIntoView({ block: "nearest" });
			}, [props.log]);
			const toneClass = props.log.tone === "ok" ? "oiwb-log-tone is-ok" : props.log.tone === "error" ? "oiwb-log-tone is-error" : "oiwb-log-tone is-running";
			const toneText = props.log.tone === "ok" ? "完成" : props.log.tone === "error" ? "失败" : "进行中";
			const command = props.log.command;
			const stdout = command?.stdout ?? "";
			const stderr = command?.stderr ?? "";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "oiwb-log",
				"aria-live": "polite",
				ref: frame,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
					className: "oiwb-log-head",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "oiwb-log-title",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TerminalIcon, { size: 13 }), props.log.title]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: toneClass,
							children: toneText
						}),
						command === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "oiwb-log-meta",
							children: [
								"退出码 ",
								command.exitCode,
								" · ",
								command.durationMs,
								" ms"
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "oiwb-log-actions",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn ghost",
								onClick: () => setExpanded((value) => !value),
								children: expanded ? "收起" : "展开"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "oiwb-btn icon",
								"aria-label": "关闭日志",
								onClick: props.onDismiss,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CloseIcon, { size: 12 })
							})]
						})
					]
				}), expanded ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "oiwb-log-body",
					children: [
						props.log.message === void 0 || props.log.message === "" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "oiwb-log-msg",
							children: props.log.message
						}),
						props.log.tone === "running" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "oiwb-running",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "oiwb-spinner" }), props.log.progress === void 0 ? "执行中…" : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "oiwb-progress",
								role: "progressbar",
								"aria-label": "发布进度",
								"aria-valuemin": 0,
								"aria-valuemax": props.log.progress.steps,
								"aria-valuenow": props.log.progress.step,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "oiwb-progress-bar",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: { width: `${props.log.progress.step / props.log.progress.steps * 100}%` } })
									}),
									"第 ",
									props.log.progress.step,
									" 步，共 ",
									props.log.progress.steps,
									" 步"
								]
							})]
						}) : null,
						command === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
							command.argv.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "oiwb-log-argv",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: command.argv.join(" ") })
							}),
							stdout.trim() === "" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "oiwb-log-label",
								children: "stdout"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								className: "oiwb-pre",
								children: stdout
							})] }),
							stderr.trim() === "" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "oiwb-log-label is-error",
								children: "stderr"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								className: "oiwb-pre is-error",
								children: stderr
							})] }),
							stdout.trim() === "" && stderr.trim() === "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "oiwb-log-msg",
								children: "（没有命令输出）"
							}) : null
						] })
					]
				}) : null]
			});
		}
		// src/client/index.tsx
		/** Row order among the shell's global panel rows (Plugins is 0, Schedule 10). */
		const PANEL_ORDER = 30;
		/** Services that must be up before this plugin's `apply` runs. */
		const inject = ["slots"];
		/**
		* Register the panel's sidebar row and center-column page.
		* @param ctx - client root context (services: slots).
		* @returns disposer releasing both registrations.
		*/
		function registerWorkbenchPanel(ctx) {
			const slots = ctx.slots;
			const disposers = [];
			/** Install one seat contribution; a failed seat never blocks the other. */
			const seat = (label, install) => {
				try {
					disposers.push(install());
				} catch (error) {
					console.error(`[oi-workbench] 注册槽位失败：${label}`, error);
				}
			};
			seat("sidebar.panellist", () => slots.inject("sidebar.panellist", () => slots.register({
				name: "sidebar.panellist",
				id: WORKBENCH_PANEL_ID,
				order: PANEL_ORDER,
				label: () => "OI 工作台"
			}, WorkbenchIcon)));
			seat("main", () => slots.inject("main", () => slots.register({
				name: "main",
				key: WORKBENCH_PANEL_ID
			}, WorkbenchPanel)));
			return () => {
				for (const dispose of disposers.splice(0)) try {
					dispose();
				} catch (error) {
					console.error("[oi-workbench] 释放槽位失败", error);
				}
			};
		}
		/**
		* Client plugin body.
		* @param ctx - client root context (services: slots).
		*/
		function apply(ctx) {
			try {
				ctx.effect(() => registerWorkbenchPanel(ctx), "oi-workbench: sidebar row + main panel");
			} catch (error) {
				console.error("[oi-workbench] 客户端面板注册失败，已跳过", error);
			}
		}
		exports.WORKBENCH_PANEL_ID = WORKBENCH_PANEL_ID;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map