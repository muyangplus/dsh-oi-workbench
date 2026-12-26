/**
 * Panel styles. Every selector is scoped by the panel's own class prefix and
 * every color reads a `--dsw-*` theme token first, so light, dark and skinned
 * themes keep native contrast. No CSS-module build chain is involved.
 *
 * @module @muyangplus/algohone/client/styles
 */
import type { CodeTheme } from '../api/contract.js'

type Token = 'keyword' | 'string' | 'number' | 'title' | 'type' | 'comment' | 'meta'
/** A plain color, then the same as chroma, hue, and lightness in light and in dark themes. */
type TokenColor = readonly [plain: string, chroma: number, hue: number, light: number, dark: number]

const CODE_PALETTES: Readonly<Record<CodeTheme, Readonly<Record<Token, TokenColor>>>> = {
  blue: {
    keyword: ['#3b82f6', 0.15, 255, 0.5, 0.74],
    string: ['#d9673f', 0.11, 40, 0.5, 0.76],
    number: ['#4d9a5a', 0.1, 145, 0.52, 0.82],
    title: ['#a8892b', 0.09, 95, 0.5, 0.86],
    type: ['#1f9a8a', 0.09, 185, 0.52, 0.79],
    comment: ['#5f9a55', 0.1, 140, 0.52, 0.66],
    meta: ['#b45cc0', 0.13, 320, 0.5, 0.74],
  },
  purple: {
    keyword: ['#a855f7', 0.17, 305, 0.5, 0.79],
    string: ['#22a05a', 0.13, 150, 0.5, 0.79],
    number: ['#d97706', 0.13, 60, 0.5, 0.79],
    title: ['#3b82f6', 0.15, 258, 0.5, 0.79],
    type: ['#0891b2', 0.1, 210, 0.5, 0.79],
    comment: ['#7c8798', 0.02, 258, 0.55, 0.68],
    meta: ['#db2777', 0.17, 0, 0.5, 0.79],
  },
}

/** As with the cards, the lightness of the text tells light and dark themes apart. */
const CODE_COLORS = Object.entries(CODE_PALETTES).map(([theme, palette]) => {
  const rule = (color: (entry: TokenColor) => string): string => `[data-aho-code="${theme}"] { ${Object.entries(palette).map(([token, entry]) => `--aho-hl-${token}: ${color(entry)};`).join(' ')} }`
  return `${rule(([plain]) => `color-mix(in srgb, ${plain} 72%, var(--aho-text))`)}
@supports (color: oklch(from red l c h)) {
  ${rule(([, chroma, hue, light, dark]) => `oklch(from var(--aho-text) calc(${light} + clamp(0, (l - 0.6) * 10, 1) * ${(dark - light).toFixed(2)}) ${chroma} ${hue})`)}
}`
}).join('\n')

export const STYLES = `
[data-aho-view] {
  --aho-border: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.24));
  --aho-border-strong: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  --aho-text: var(--dsw-alias-label-primary, #e8ecf3);
  --aho-text-2: var(--dsw-alias-label-secondary, #a3adbf);
  --aho-text-3: var(--dsw-alias-label-tertiary, #8590a4);
  /* The host's own primary color is black or white, so the accent takes its blue instead.
     Mixing in the text color keeps accent text readable on light and dark alike. */
  --aho-blue: var(--dsw-static-blue-500, #3b82f6);
  --aho-brand: color-mix(in srgb, var(--aho-blue) 72%, var(--aho-text));
  --aho-brand-fill: var(--dsw-static-blue-600, #2563eb);
  --aho-on-brand: #ffffff;
  --aho-danger: var(--dsw-alias-label-danger, #f27d8a);
  --aho-warning: var(--dsw-alias-label-warning, #e6a549);
  --aho-success: var(--dsw-alias-detail-success, #43c388);
  --aho-success-text: color-mix(in srgb, var(--aho-success) 72%, var(--aho-text));
  --aho-warning-text: color-mix(in srgb, var(--aho-warning) 72%, var(--aho-text));
  --aho-subtle: color-mix(in srgb, var(--aho-text) 4%, transparent);
  --aho-hover: color-mix(in srgb, var(--aho-text) 7%, transparent);
  --aho-track: color-mix(in srgb, var(--aho-text) 14%, transparent);
  --aho-selected: color-mix(in srgb, var(--aho-blue) 15%, transparent);
  --aho-input-bg: var(--dsw-specific-input-major, color-mix(in srgb, var(--aho-text) 3%, transparent));
  /* Cards sit on a slightly darker page in light themes and are slightly lighter than the page
     in dark ones. The lightness of the text tells the two apart, because a host may switch
     themes without setting color-scheme. Without relative colors, only borders separate them. */
  --aho-base: var(--dsw-alias-bg-base, Canvas);
  --aho-page: transparent;
  --aho-lift: transparent;
  --aho-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  --aho-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --aho-mono: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  --aho-font: var(--dsw-font-family, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);

  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--aho-text);
  font-family: var(--aho-font);
  font-size: 13.5px;
  line-height: 1.55;
  container-type: inline-size;
}
@supports (color: oklch(from red l c h)) {
  [data-aho-view] {
    --aho-page: oklch(from var(--aho-text) 0.45 0.03 h / clamp(0, (0.6 - l) * 0.2, 0.06));
    --aho-lift: oklch(from var(--aho-text) 1 0 0 / clamp(0, (l - 0.6) * 0.16, 0.05));
  }
}
[data-aho-view] *,
[data-aho-view] *::before,
[data-aho-view] *::after {
  box-sizing: border-box;
}
[data-aho-view] :is(h1, h2, h3, p) {
  margin: 0;
}
[data-aho-view] code {
  font-family: var(--aho-mono);
  font-size: 12px;
}
[data-aho-view] svg {
  flex: none;
}
.aho-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* --- navigation ----------------------------------------------------------- */
.aho-shell {
  display: flex;
  width: 100%;
  height: 100%;
}
.aho-main {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}
.aho-head {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: none;
  width: 176px;
  min-height: 0;
  padding: 18px 10px 12px;
  border-right: 1px solid var(--aho-border);
}
.aho-title {
  flex: none;
  padding: 0 10px;
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}
.aho-tabs {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  scrollbar-width: none;
}
.aho-tab {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--aho-text-2);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}
.aho-tab:not(.is-active):hover {
  background: var(--aho-hover);
  color: var(--aho-text);
}
.aho-tab.is-active {
  color: var(--aho-brand);
  font-weight: 600;
}
.aho-btn.aho-refresh {
  justify-content: flex-start;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  font-size: inherit;
}
/* Groups of buttons with a sliding highlight: the buttons stay above it. */
:is(.aho-tabs, .aho-filters, .aho-views) > button {
  position: relative;
  z-index: 1;
}
.aho-highlight {
  position: absolute;
  z-index: 0;
  top: 0;
  left: 0;
  width: 0;
  pointer-events: none;
  transition: transform 0.28s var(--aho-ease), width 0.28s var(--aho-ease), height 0.28s var(--aho-ease);
}
.aho-tabs > .aho-highlight {
  border-radius: 9px;
  background: var(--aho-selected);
}
/* Thin moving line above the page while a command runs. */
.aho-activity {
  position: absolute;
  z-index: 2;
  top: 0;
  right: 0;
  left: 0;
  height: 2px;
  overflow: hidden;
}
.aho-activity::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 30%;
  border-radius: 1px;
  background: var(--aho-brand);
  animation: aho-slide 1.3s ease-in-out infinite;
}
.aho-tab-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  opacity: 0.75;
}
.aho-tab-new {
  margin-left: auto;
  padding: 0 6px;
  border-radius: 8px;
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
  font-size: 11px;
  font-weight: 600;
  line-height: 17px;
}

/* --- body ------------------------------------------------------------------ */
.aho-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--aho-page);
}
.aho-body > .aho-stack,
.aho-body > .aho-page,
.aho-body > .aho-placeholder {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 22px max(28px, (100% - 1180px) / 2) 32px;
}
.aho-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.aho-stack > * {
  flex: none;
}
.aho-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.aho-text {
  color: var(--aho-text-2);
}
.aho-hint {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-ok {
  color: var(--aho-success-text);
}
.aho-warn {
  color: var(--aho-warning-text);
}

/* --- list and detail ------------------------------------------------------- */
.aho-split {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}
.aho-list-pane {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 288px;
  min-height: 0;
  border-right: 1px solid var(--aho-border);
}
.aho-list-top {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: none;
  padding: 14px 14px 8px;
}
.aho-filters,
.aho-views {
  position: relative;
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--aho-hover);
}
.aho-detail > .aho-workflow > .aho-views {
  align-self: flex-start;
  width: auto;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}
.aho-filters button,
.aho-views button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1 0 auto;
  height: 26px;
  padding: 0 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--aho-text-2);
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
/* The count has a line of its own, so that four filters fit the narrow list with any number of problems. */
.aho-filters button {
  flex: 1 1 0;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  height: 40px;
  padding: 0 2px;
  line-height: 1.35;
}
.aho-filters button > span {
  font-size: 12px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.aho-views button {
  height: 30px;
  padding: 0 16px;
  font-size: 13px;
}
:is(.aho-filters, .aho-views) button:is(:hover, .is-active) {
  color: var(--aho-text);
}
:is(.aho-filters, .aho-views) button.is-active {
  font-weight: 600;
}
:is(.aho-filters, .aho-views) > .aho-highlight {
  border-radius: 7px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
}
.aho-items {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 4px 10px 14px;
  overflow: auto;
  list-style: none;
}
/* Rows outside the visible part of a long list are not laid out or painted. */
.aho-items > li {
  content-visibility: auto;
  contain-intrinsic-size: auto 104px;
}
.aho-item {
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
  transition: background-color 0.15s;
}
.aho-item:not(.is-active):hover {
  background: var(--aho-hover);
}
.aho-item.is-active {
  background: var(--aho-selected);
}
.aho-item-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}
.aho-item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-item-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-item-note {
  margin-top: -5px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--aho-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Mixing in the text color keeps every hue readable on light and dark alike. */
.aho-tag {
  --aho-tint: var(--aho-text-2);
  display: inline-block;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: color-mix(in srgb, var(--aho-tint) 14%, transparent);
  color: color-mix(in srgb, var(--aho-tint) 44%, var(--aho-text));
  font: inherit;
  font-size: 11.5px;
  font-weight: 400;
  line-height: 18px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-tag.is-colored {
  --aho-tint: oklch(0.64 0.17 var(--aho-hue));
  background: color-mix(in srgb, var(--aho-tint) 20%, transparent);
}
/* Levels are outlined, so that they are not taken for a group of the same color. */
.aho-tag.is-level {
  flex: none;
  max-width: 60%;
  border-color: color-mix(in srgb, var(--aho-tint) 55%, transparent);
  background: transparent;
  font-weight: 600;
}
.aho-tag.is-tone-0 {
  --aho-tint: var(--aho-success);
}
.aho-tag.is-tone-1 {
  --aho-tint: var(--aho-warning);
}
.aho-tag.is-tone-2 {
  --aho-tint: var(--aho-danger);
}
.aho-tag small {
  margin-left: 4px;
  font-size: 11px;
  opacity: 0.8;
}
.aho-tag.is-choice {
  appearance: none;
  flex: 0 1 auto;
  max-width: 100%;
  font-size: 12px;
  line-height: 21px;
  cursor: pointer;
}
.aho-tag.is-choice:hover {
  border-color: var(--aho-tint);
}
.aho-tag.is-choice.is-active {
  border-color: var(--aho-brand-fill);
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
}
.aho-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 20px;
  overflow: hidden;
}
.aho-tags-more {
  flex: none;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-search-row {
  display: flex;
  gap: 6px;
}
.aho-search-row > .aho-input {
  flex: 1 1 0;
  min-width: 0;
}
.aho-search-row > .aho-btn {
  flex: none;
}
.aho-search-row > .aho-btn.is-active {
  border-color: var(--aho-brand);
  color: var(--aho-brand);
}
.aho-tag-filter {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: min(340px, 45vh);
  padding: 10px 11px;
  border: 1px solid var(--aho-border);
  border-radius: 10px;
  overflow: auto;
}
.aho-tag-filter h4 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}
.aho-tag-choices {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 5px;
}
.aho-tag-choices.is-topics {
  padding-left: 8px;
  border-left: 2px solid var(--aho-border);
}
.aho-tag-foot,
.aho-list-count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.aho-list-count {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-fields .aho-field.aho-swatch-field {
  flex: 1 1 100%;
}
.aho-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.aho-swatches > .aho-tag {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-color: var(--aho-tint);
  cursor: pointer;
}
.aho-swatches input {
  margin: 0;
  accent-color: var(--aho-brand-fill);
}
.aho-list-empty {
  padding: 18px 22px;
  color: var(--aho-text-2);
}
.aho-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: auto;
  padding: 24px 32px 32px;
}
.aho-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.aho-view[hidden] {
  display: none;
}
.aho-detail > *,
.aho-workflow > * {
  flex: none;
  width: 100%;
  max-width: 1040px;
}
.aho-btn.aho-back {
  display: none;
}
.aho-detail-head {
  display: flex;
  align-items: flex-start;
  gap: 12px 16px;
  flex-wrap: wrap;
}
.aho-detail-name {
  flex: 1 1 200px;
  min-width: 0;
}
.aho-detail-name h2 {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.aho-detail-name p {
  margin-top: 2px;
  color: var(--aho-text-2);
  overflow-wrap: anywhere;
}
.aho-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* The gradient fills the border box: sized to the padding box it repeats under the border, and Chrome
   then draws the whole height of a card again for every tile, which makes long cards stutter. */
.aho-card,
.aho-form,
.aho-section,
.aho-hero,
.aho-detail > .aho-kv {
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  box-shadow: var(--aho-shadow);
}
.aho-section,
.aho-detail > .aho-kv {
  padding: 16px 18px;
}
.aho-section h3 {
  font-size: 14px;
  font-weight: 650;
}

/* --- progress marks -------------------------------------------------------- */
.aho-segments {
  display: flex;
  gap: 3px;
  width: 100%;
}
.aho-segments > span {
  flex: 1 1 0;
  height: 4px;
  border-radius: 2px;
  background: var(--aho-track);
  transition: background-color 0.3s;
}
.aho-segments > .is-done {
  background: var(--aho-success);
}
.aho-ring {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  font-size: 12px;
  font-weight: 650;
}
.aho-ring svg {
  position: absolute;
  inset: 0;
}
.aho-ring circle {
  fill: none;
  stroke: var(--aho-track);
  stroke-width: 4;
}
.aho-ring circle + circle {
  stroke: var(--aho-success);
  transition: stroke-dasharray 0.5s var(--aho-ease);
  animation: aho-ring 0.7s var(--aho-ease);
}
.aho-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--aho-track);
}
.aho-dot.is-ok {
  background: var(--aho-success);
}
.aho-dot.is-warn {
  background: var(--aho-warning);
}
.aho-next {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 18px;
  border-radius: 14px;
  background: var(--aho-selected);
}
.aho-next > div {
  flex: 1 1 220px;
  min-width: 0;
}
.aho-next h3 {
  font-size: 14px;
  font-weight: 650;
}
.aho-next p {
  color: var(--aho-text-2);
}
.aho-next .aho-prompt {
  flex: 1 0 100%;
  color: var(--aho-text);
  user-select: all;
  overflow-wrap: anywhere;
}
.aho-detail > .aho-workflow > .aho-views.is-steps {
  align-self: stretch;
}
.aho-views.is-steps button {
  flex: 1 1 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 104px;
  height: auto;
  padding: 9px 14px;
  text-align: left;
}
.aho-views.is-steps strong {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.aho-views.is-steps svg {
  color: var(--aho-success-text);
}
.aho-views.is-steps button > span {
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
  text-overflow: ellipsis;
}

/* --- verification ---------------------------------------------------------- */
.aho-verify {
  display: flex;
  flex-direction: column;
  margin: 0 -18px -16px;
  padding: 0;
  border-top: 1px solid var(--aho-border);
  list-style: none;
}
.aho-verify > li {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 18px;
}
.aho-verify > li + li {
  border-top: 1px solid var(--aho-border);
}
.aho-overscored {
  padding: 10px 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--aho-warning) 12%, transparent);
}
.aho-overscored ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
.aho-overscored li {
  overflow-wrap: anywhere;
}
.aho-verify-head {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  flex-wrap: wrap;
  color: var(--aho-text-2);
}
.aho-verify-head strong {
  font-weight: 600;
  color: var(--aho-text);
  overflow-wrap: anywhere;
}
.aho-verify-state {
  margin-left: auto;
}
.aho-verify-state.is-ok {
  color: var(--aho-success-text);
}
.aho-verify-state.is-warn {
  color: var(--aho-warning-text);
}
.aho-verify-cases {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.aho-verify-cases li {
  position: relative;
  min-width: 26px;
  padding: 1px 6px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--aho-success) 16%, transparent);
  text-align: center;
}
.aho-verify-cases b {
  margin-left: 4px;
  font-weight: 650;
}
.aho-verify-cases .is-wa,
.aho-verify-cases .is-re {
  background: color-mix(in srgb, var(--aho-danger) 24%, transparent);
}
.aho-verify-cases .is-tle,
.aho-verify-cases .is-mle {
  background: color-mix(in srgb, var(--aho-warning) 26%, transparent);
}

/* --- review ---------------------------------------------------------------- */
.aho-optional {
  margin-left: 8px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--aho-hover);
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-review-items {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px 20px;
}
.aho-review-items label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.aho-review-items input {
  flex: none;
  margin-top: 3px;
}
.aho-review-items label > span {
  display: flex;
  flex-direction: column;
}
.aho-review-items strong {
  font-weight: 550;
}
.aho-review-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.aho-review-actions .aho-prompt {
  flex: 1 0 100%;
  overflow-wrap: anywhere;
  user-select: text;
}
.aho-review-solution {
  white-space: pre-line;
}
.aho-review-solution > strong {
  margin-right: 8px;
}
.aho-review-solution > .aho-hint {
  display: block;
}
.aho-review-difficulty {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}
.aho-review-list,
.aho-review-mistakes,
.aho-review-findings {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-review-list {
  color: var(--aho-text-2);
}
.aho-review-mistakes > li {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: baseline;
}
.aho-review-mistakes code {
  margin-left: 8px;
}
.aho-review-findings > li {
  padding-left: 11px;
  border-left: 3px solid var(--aho-border-strong);
  overflow-wrap: anywhere;
  user-select: text;
}
.aho-review-findings > li.is-must {
  border-left-color: var(--aho-warning);
}
.aho-review-findings b {
  margin-right: 8px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-review-findings .is-must b {
  color: var(--aho-warning-text);
}
.aho-review-findings strong {
  margin-right: 8px;
  font-weight: 600;
}

/* --- contest analysis ------------------------------------------------------ */
.aho-fields .aho-field.is-wide {
  flex: 1 1 260px;
}
.aho-input.aho-file {
  padding: 0 10px 0 0;
  line-height: 28px;
}
.aho-file::file-selector-button {
  height: 100%;
  margin: 0 10px 0 0;
  padding: 0 12px;
  border: 0;
  border-right: 1px solid var(--aho-border-strong);
  background: transparent;
  font: inherit;
  color: inherit;
}
.aho-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 14px 24px;
}
.aho-histogram {
  min-width: 0;
  max-width: 620px;
  margin: 0;
}
.aho-histogram figcaption {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-histogram ol {
  display: flex;
  gap: 2px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.aho-histogram li {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  font-size: 11px;
  text-align: center;
  color: var(--aho-text-2);
}
.aho-column-plot {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 84px;
  border-bottom: 1px solid var(--aho-border-strong);
  font-variant-numeric: tabular-nums;
  color: var(--aho-text);
}
.aho-column-plot i {
  flex: none;
  max-width: 24px;
  width: 100%;
  margin: 0 auto;
  border-radius: 4px 4px 0 0;
  background: var(--aho-blue);
}
.aho-histogram li:hover .aho-column-plot {
  background: var(--aho-hover);
}
.aho-histogram li:hover::after {
  content: attr(data-tip);
  position: absolute;
  z-index: 2;
  bottom: 100%;
  left: 50%;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--aho-text);
  color: var(--dsw-alias-bg-base, #14181f);
  font-size: 12px;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}
.aho-histogram li:first-child:hover::after,
.aho-histogram li:nth-child(2):hover::after {
  left: 0;
  transform: none;
}
.aho-histogram li:last-child:hover::after,
.aho-histogram li:nth-last-child(2):hover::after {
  right: 0;
  left: auto;
  transform: none;
}
.aho-analysis .aho-bars dt {
  width: 9em;
}
.aho-analysis .aho-bar > span {
  background: var(--aho-blue);
}
.aho-analysis .aho-bar-value {
  min-width: 6em;
}

/* --- overview -------------------------------------------------------------- */
.aho-hero {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 20px 24px;
}
.aho-hero > div {
  flex: 1 1 auto;
  min-width: 0;
}
.aho-hero h2 {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}
.aho-hero p {
  margin-top: 2px;
  color: var(--aho-text-2);
}
.aho-hero .aho-ring {
  width: 72px;
  height: 72px;
  font-size: 16px;
}
.aho-overview {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.aho-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  align-items: start;
}
.aho-card,
.aho-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px 18px;
}
.aho-card-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 15px;
  font-weight: 650;
}
.aho-link {
  appearance: none;
  margin-left: auto;
  padding: 0;
  border: none;
  background: none;
  color: var(--aho-brand);
  font: inherit;
  font-size: 12.5px;
  font-weight: 400;
  cursor: pointer;
}
.aho-link:hover {
  text-decoration: underline;
}
.aho-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-rows > li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 6px 0;
  border-top: 1px solid var(--aho-border);
}
.aho-rows.is-long > li {
  content-visibility: auto;
  contain-intrinsic-size: auto 42px;
}
.aho-rows > li:first-child {
  border-top: none;
}
.aho-rows > li > strong {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-rows > li > .aho-hint {
  flex: 1 1 auto;
  min-width: 0;
}
.aho-rows > li > .is-end {
  text-align: right;
  white-space: nowrap;
}
.aho-rows > li:has(> .aho-diff),
.aho-rows > li.is-open {
  flex-wrap: wrap;
}
.aho-rows > li.aho-preset-item > strong {
  flex: 0 0 auto;
  width: 8.5em;
}
.aho-rows > li.aho-preset-item > .aho-hint {
  flex-basis: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aho-rows > li.is-off > strong {
  color: var(--aho-text-3);
}
.aho-preset-state {
  color: var(--aho-text-3);
  font-size: 12px;
  white-space: nowrap;
}
.aho-preset-state.is-changed {
  color: var(--aho-brand);
}
.aho-preset-editor {
  display: flex;
  flex: 1 0 100%;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 6px 0 10px;
}
.aho-rows > li:has(> .aho-diff) > .aho-hint {
  flex-basis: 0;
}
.aho-diff {
  flex: 1 0 100%;
  min-width: 0;
}
.aho-section > .aho-diff {
  flex: none;
}
.aho-diff > summary {
  color: var(--aho-text-2);
  font-size: 12px;
  cursor: pointer;
}
.aho-diff > .aho-pre {
  margin: 6px 0;
}
.aho-changed {
  color: var(--aho-warning-text);
}
.aho-changes {
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--aho-text-2);
  font-size: 12.5px;
}
.aho-changes > li {
  overflow-wrap: anywhere;
}
.aho-changes span {
  margin-right: 8px;
}
.aho-changes .is-new {
  color: var(--aho-success-text);
}
.aho-changes .is-modified {
  color: var(--aho-warning-text);
}
.aho-changes .is-deleted {
  color: var(--aho-danger);
}
.aho-changes code {
  color: var(--aho-text);
  font-family: var(--aho-mono);
}
.aho-rows .aho-segments {
  flex: none;
  width: 120px;
}
.aho-bars {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
}
.aho-bars > div,
.aho-bars dd {
  display: flex;
  align-items: center;
  gap: 12px;
}
.aho-bars dt {
  flex: none;
  width: 2.4em;
}
.aho-bars dd {
  flex: 1 1 auto;
  margin: 0;
}
.aho-bar {
  flex: 1 1 auto;
  height: 8px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--aho-track);
}
.aho-bar > span {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--aho-success);
  transform-origin: left;
  transition: width 0.5s var(--aho-ease);
  animation: aho-grow 0.7s var(--aho-ease);
}
.aho-bar-value {
  flex: none;
  min-width: 2.6em;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--aho-text-2);
  text-align: right;
}
.aho-agents {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-agents li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
}
.aho-kv {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 20px;
  margin: 0;
}
.aho-kv.is-roomy {
  gap: 12px 24px;
}
.aho-kv dt {
  color: var(--aho-text-2);
  white-space: nowrap;
}
.aho-kv dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}
.aho-code {
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--aho-hover);
  overflow-wrap: anywhere;
}
[data-aho-view] .aho-path {
  display: block;
  color: var(--aho-text-2);
}

/* --- controls -------------------------------------------------------------- */
.aho-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 9px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  color: var(--aho-text);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s, transform 0.1s;
}
.aho-btn:active:not(:disabled) {
  transform: scale(0.97);
}
.aho-btn:hover:not(:disabled) {
  background: linear-gradient(var(--aho-hover), var(--aho-hover)) border-box, var(--aho-base);
}
.aho-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.aho-btn.small {
  height: 28px;
  padding: 0 11px;
  font-size: 12.5px;
}
.aho-btn.primary {
  border-color: transparent;
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
  font-weight: 600;
}
.aho-btn.primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--aho-brand-fill) 88%, #000000);
}
.aho-btn.ghost {
  background: transparent;
  border-color: transparent;
  color: var(--aho-text-2);
}
.aho-btn.ghost:hover:not(:disabled) {
  color: var(--aho-text);
}
.aho-btn.danger {
  color: var(--aho-danger);
}
.aho-btn.danger.is-confirm {
  border-color: var(--aho-danger);
  background: color-mix(in srgb, var(--aho-danger) 12%, transparent);
}
.aho-btn.icon {
  background: transparent;
  width: 32px;
  padding: 0;
  border-color: transparent;
  color: var(--aho-text-2);
}
.aho-btn.is-loading > svg {
  animation: aho-spin 0.8s linear infinite;
}
.aho-input,
.aho-select {
  height: 32px;
  min-width: 0;
  padding: 0 10px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 9px;
  background: var(--aho-input-bg);
  color: var(--aho-text);
  font: inherit;
  font-size: 13px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
:is(.aho-input, .aho-select):hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--aho-text) 34%, transparent);
}
[data-aho-view] :is(.aho-input, .aho-select):focus-visible {
  border-color: var(--aho-blue);
  outline: 3px solid color-mix(in srgb, var(--aho-blue) 30%, transparent);
  outline-offset: 0;
}
.aho-select {
  appearance: none;
  padding-right: 30px;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%);
  background-position: right 15px center, right 10px center;
  background-size: 5px 5px;
  background-repeat: no-repeat;
  cursor: pointer;
}
.aho-select option {
  background: var(--dsw-alias-bg-base, Canvas);
  color: var(--aho-text);
}
.aho-input.aho-textarea {
  width: 100%;
  height: auto;
  padding: 8px 10px;
  box-sizing: border-box;
  line-height: 1.6;
  resize: vertical;
}
.aho-input.aho-masked {
  resize: none;
  -webkit-text-security: disc;
}
[data-aho-view] :is(button, input, select, textarea, summary):focus-visible {
  outline: 2px solid var(--dsw-alias-monitor-focus-ring, var(--aho-brand));
  outline-offset: 1px;
}
[data-aho-view] :is(.aho-tab, .aho-item, .aho-views button, .aho-tag):focus-visible {
  outline-offset: -2px;
}
.aho-input::placeholder {
  color: var(--aho-text-3);
}
.aho-input:disabled,
.aho-select:disabled {
  opacity: 0.6;
}
[data-aho-view] input[type="checkbox"] {
  flex: none;
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--aho-brand-fill);
}

/* --- forms ----------------------------------------------------------------- */
.aho-fields {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.aho-fields .aho-field {
  flex: 0 1 200px;
}
.aho-fields .aho-field.is-short {
  flex-basis: 110px;
}
.aho-fields .aho-field.is-count {
  flex-basis: 84px;
}
.aho-fields .aho-field.is-tags {
  flex: 1 1 180px;
}
.aho-sign-in {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}
.aho-sign-in > .aho-form-grid {
  align-self: stretch;
}
.aho-switch {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--aho-track);
}
.aho-switch > button {
  height: 26px;
  padding: 0 12px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--aho-text-2);
  font: inherit;
  cursor: pointer;
}
.aho-switch > button[aria-pressed='true'] {
  background: var(--aho-base);
  color: var(--aho-text);
  font-weight: 600;
  box-shadow: var(--aho-shadow);
}
.aho-pick-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 6px;
}
.aho-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}
.aho-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.aho-field > span {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-field > label {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-new-row {
  display: flex;
  gap: 6px;
}
.aho-new-row > .aho-btn {
  flex: 1 1 0;
}
.aho-topic-picker {
  position: relative;
}
.aho-topic-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  height: auto;
  min-height: 32px;
  padding-block: 4px;
  box-sizing: border-box;
  cursor: text;
}
.aho-topic-box:focus-within {
  border-color: var(--aho-blue);
  outline: 3px solid color-mix(in srgb, var(--aho-blue) 30%, transparent);
}
[data-aho-view] .aho-topic-box > input {
  flex: 1 1 90px;
  min-width: 0;
  height: 22px;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font: inherit;
}
.aho-topic-box > .aho-tag {
  max-width: 100%;
  line-height: 20px;
  cursor: pointer;
}
.aho-topic-box > .aho-tag > span {
  margin-left: 5px;
  opacity: 0.7;
}
.aho-topic-box > .aho-tag:hover {
  border-color: var(--aho-tint);
}
.aho-topic-list {
  position: absolute;
  z-index: 5;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  min-width: 200px;
  max-height: 260px;
  padding: 6px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 10px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)), var(--aho-base);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  overflow: auto;
}
/* The window scrolls, so a floating list would be cut off at its edge. */
.aho-dock-window .aho-topic-list {
  position: static;
  max-height: 180px;
  margin-top: 4px;
  box-shadow: none;
}
.aho-dock-window .aho-fields:has(.aho-topic-picker) {
  align-items: flex-start;
}
.aho-topic-list > .aho-hint {
  margin: 6px;
}
.aho-topic-list h5 {
  margin: 8px 6px 3px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--aho-text-2);
}
.aho-topic-list [role='option'] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px;
  border-radius: 7px;
  cursor: pointer;
}
.aho-topic-list [role='option']:hover {
  background: color-mix(in srgb, var(--aho-text) 6%, transparent);
}
.aho-topic-list [role='option'].is-active {
  background: color-mix(in srgb, var(--aho-brand) 14%, transparent);
}
.aho-topic-list small {
  flex: none;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  white-space: nowrap;
}
.aho-form-error {
  color: var(--aho-danger);
}
.aho-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.aho-picker {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--aho-border);
  border-radius: 10px;
}
.aho-pick {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 8px;
  border-radius: 7px;
  cursor: pointer;
  content-visibility: auto;
  contain-intrinsic-size: auto 33px;
}
.aho-pick:hover {
  background: var(--aho-hover);
}

/* --- instructions for an agent --------------------------------------------- */
.aho-dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: calc(100vh - 48px);
  box-sizing: border-box;
  padding: 18px 20px;
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay, var(--aho-base));
  color: var(--aho-text);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.3);
}
.aho-dialog[open] {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.aho-dialog::backdrop {
  background: rgba(0, 0, 0, 0.35);
}
.aho-dialog h2 {
  font-size: 15px;
  font-weight: 650;
}
.aho-dialog p {
  overflow-wrap: anywhere;
}
.aho-instruction {
  min-height: 60px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--aho-border);
  border-radius: 9px;
  background: var(--aho-subtle);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-update-notes {
  min-height: 60px;
  max-height: 40vh;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--aho-border);
  border-radius: 9px;
}
.aho-update-notes:focus-visible {
  outline: 2px solid var(--aho-brand);
}
.aho-inbox {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
:is(ul.aho-inbox, .aho-inbox > ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-inbox-item strong {
  font-weight: 550;
  overflow-wrap: anywhere;
}
.aho-inbox-actions {
  display: flex;
  gap: 10px;
  margin-left: auto;
}
.aho-send {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
}
.aho-inbox-summary {
  padding-left: 16px;
  color: var(--aho-text-2);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* --- suggestions of an agent ----------------------------------------------- */
.aho-proposals {
  width: min(760px, calc(100vw - 32px));
}
.aho-proposal-note {
  white-space: pre-line;
}
.aho-proposal-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-proposal-list > li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--aho-border);
}
.aho-proposal-list > li:first-child {
  border-top: none;
}
.aho-proposal-list > li > div {
  flex: 1;
  min-width: 0;
}
.aho-proposal-list dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 10px;
  margin: 4px 0 0;
}
.aho-proposal-list dt {
  color: var(--aho-text-3);
}
.aho-proposal-list dd {
  min-width: 0;
  margin: 0;
  color: var(--aho-text-2);
  overflow-wrap: anywhere;
}
.aho-proposal-list dd.is-after {
  color: var(--aho-text);
  font-weight: 550;
}
.aho-proposal-actions {
  position: sticky;
  bottom: -18px;
  padding: 10px 0;
  background: var(--dsw-alias-bg-overlay, var(--aho-base));
}
.aho-proposal-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}

/* --- first-start guide ------------------------------------------------------ */
.aho-guide {
  width: min(660px, calc(100vw - 32px));
  padding: 22px 26px 18px;
}
.aho-guide[open] {
  gap: 14px;
}
.aho-guide h2 {
  font-size: 18px;
}
.aho-guide-steps {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-guide-steps > li {
  flex: 1 1 0;
  padding-top: 7px;
  border-top: 3px solid var(--aho-track);
}
.aho-guide-steps > .is-done {
  border-color: var(--aho-brand-fill);
}
.aho-guide-steps > [aria-current] {
  color: var(--aho-text);
  font-weight: 600;
}
.aho-guide-checks {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-guide-checks > li {
  display: grid;
  grid-template-columns: 8px 5em minmax(0, 1fr);
  gap: 0 10px;
  align-items: baseline;
}
.aho-guide-checks strong {
  font-weight: 550;
}
.aho-guide-checks .aho-hint {
  overflow-wrap: anywhere;
}
.aho-guide-series,
.aho-choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}
.aho-guide-series > label,
.aho-choices > label {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 2px 10px;
  align-items: center;
  align-content: start;
  padding: 12px 14px;
  border: 1px solid var(--aho-track);
  border-radius: 11px;
  cursor: pointer;
}
.aho-guide-series > .is-chosen,
.aho-choices > .is-chosen {
  border-color: var(--aho-brand-fill);
  background: var(--aho-subtle);
}
.aho-guide-series .aho-hint,
.aho-choices .aho-hint {
  grid-column: 2;
}
.aho-kv dd.is-editable {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  align-items: center;
}
.aho-inline-form {
  display: grid;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--aho-track);
  border-radius: 11px;
}
.aho-inline-form p {
  margin: 0;
}
.aho-guide-changes {
  display: grid;
  gap: 5px;
  margin: 0;
}
.aho-guide-changes > div {
  display: grid;
  grid-template-columns: 8em minmax(0, 1fr);
}
.aho-guide-changes dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.aho-guide-machine {
  flex-wrap: nowrap;
}
.aho-guide-tip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 11px;
  background: var(--aho-subtle);
}
.aho-guide-tip.is-warn {
  background: color-mix(in srgb, var(--aho-warning) 12%, transparent);
}
.aho-guide-skip {
  margin-right: auto;
}
.aho-speed-total {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.aho-speed-total > strong {
  flex: none;
  font-size: 24px;
  font-weight: 700;
}
.aho-speed {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
}
.aho-speed > div {
  display: grid;
  grid-template-columns: 6em minmax(0, 1fr);
  align-items: center;
}
.aho-speed dd {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
}
.aho-speed .aho-bar-value {
  min-width: 4.8em;
}
.aho-speed-track {
  position: relative;
  flex: 1 1 auto;
  height: 8px;
  border-radius: 4px;
  background: var(--aho-track);
}
.aho-speed-track > span {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--aho-blue);
}
.aho-speed-track > i {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 2px;
  background: var(--aho-text-2);
}
.aho-title-btn {
  margin-left: auto;
}

/* --- banners / placeholders ------------------------------------------------ */
.aho-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 11px;
  background: var(--aho-selected);
}
.aho-banner.is-warn {
  background: color-mix(in srgb, var(--aho-warning) 14%, transparent);
}
.aho-banner.is-error {
  background: color-mix(in srgb, var(--aho-danger) 14%, transparent);
}
.aho-banner.is-top {
  flex: none;
  margin: 12px 20px;
}
.aho-banner > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-banner .aho-btn {
  margin-left: auto;
}
.aho-banner .aho-btn.is-next {
  margin-left: 0;
}
.aho-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: min(420px, 100%);
  text-align: center;
  color: var(--aho-text-2);
}
.aho-placeholder h2 {
  font-size: 18px;
  font-weight: 650;
  color: var(--aho-text);
}
.aho-placeholder p {
  max-width: 60ch;
}
.aho-fatal {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 28px;
}
.aho-fatal h2 {
  font-size: 18px;
}
.aho-fatal-msg {
  font-family: var(--aho-mono);
  font-size: 12.5px;
  color: var(--aho-danger);
  overflow-wrap: anywhere;
}

/* --- command output -------------------------------------------------------- */
.aho-log {
  display: flex;
  flex-direction: column;
  flex: none;
  max-height: 42%;
  min-height: 0;
  border-top: 1px solid var(--aho-border);
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  animation: aho-rise 0.24s var(--aho-ease);
}
.aho-detail > .aho-log {
  max-height: none;
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  box-shadow: var(--aho-shadow);
}
.aho-log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  min-width: 0;
  padding: 8px 8px 8px 16px;
}
.aho-log-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-log-tone {
  flex: none;
  font-size: 12.5px;
  font-weight: 600;
}
.aho-log-tone.is-ok {
  color: var(--aho-success-text);
}
.aho-log-tone.is-error {
  color: var(--aho-danger);
}
.aho-log-tone.is-running {
  color: var(--aho-brand);
}
.aho-log-meta {
  flex: none;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-log-actions {
  display: flex;
  align-items: center;
  flex: none;
  margin-left: auto;
}
.aho-log-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding: 0 16px 14px;
}
.aho-log-msg {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-log-argv {
  color: var(--aho-text-2);
  overflow-wrap: anywhere;
}
.aho-log-label {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-log-label.is-error {
  color: var(--aho-danger);
}
.aho-pre {
  max-height: 280px;
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  border-radius: 9px;
  background: var(--aho-hover);
  font-family: var(--aho-mono);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-pre.is-error {
  color: var(--aho-danger);
}
.aho-running {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--aho-text-2);
}
.aho-progress {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.aho-progress-bar {
  width: 120px;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--aho-track);
}
.aho-progress-bar > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--aho-brand);
  transition: width 0.4s var(--aho-ease);
}
.aho-spinner {
  display: inline-block;
  flex: none;
  width: 13px;
  height: 13px;
  border: 2px solid var(--aho-track);
  border-top-color: var(--aho-brand);
  border-radius: 50%;
  animation: aho-spin 0.8s linear infinite;
}

/* --- motion ---------------------------------------------------------------- */
/* Content enters once when it is mounted. Only opacity and transform move, so it stays smooth. */
.aho-body > .aho-stack > *,
.aho-detail > :not(.aho-back, .aho-workflow, .aho-log),
.aho-workflow > :not(.aho-view),
.aho-view > *,
.aho-body > .aho-page {
  animation: aho-rise 0.24s var(--aho-ease) backwards;
}
.aho-body > .aho-stack > :nth-child(2),
.aho-workflow > :nth-child(2),
.aho-view > :nth-child(2) {
  animation-delay: 30ms;
}
.aho-body > .aho-stack > :nth-child(n + 3),
.aho-workflow > :nth-child(3),
.aho-view > :nth-child(n + 3) {
  animation-delay: 60ms;
}
/* Shapes of the page while the first state loads; a fast answer never shows them. */
.aho-skeleton {
  animation: aho-fade 0.2s 0.15s backwards;
}
.aho-skeleton > div {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
}
.aho-skeleton span:not(.aho-sr) {
  height: 112px;
  border-radius: 14px;
  background: var(--aho-hover);
  animation: aho-pulse 1.4s ease-in-out infinite alternate;
}
.aho-skeleton > div > span:not(.aho-sr) {
  height: 260px;
}
@keyframes aho-spin {
  to { transform: rotate(360deg); }
}
@keyframes aho-rise {
  from { opacity: 0; transform: translateY(6px); }
}
@keyframes aho-fade {
  from { opacity: 0; }
}
@keyframes aho-pulse {
  to { opacity: 0.5; }
}
@keyframes aho-ring {
  from { stroke-dasharray: 0 100; }
}
@keyframes aho-grow {
  from { transform: scaleX(0); }
}
@keyframes aho-slide {
  from { transform: translateX(-100%); }
  to { transform: translateX(334%); }
}

/* --- text ------------------------------------------------------------------ */
.aho-notes + .aho-notes {
  margin-top: 8px;
}
.aho-notes > summary {
  cursor: pointer;
  font-weight: 600;
}
.aho-workflow {
  display: contents;
}
.aho-workflow[hidden] {
  display: none;
}
.aho-parts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--aho-border);
}
.aho-parts .aho-row {
  flex-wrap: wrap;
  column-gap: 16px;
}
.aho-statement {
  contain: content;
  max-width: 820px;
  padding: 8px 10px;
  overflow-x: auto;
  font-size: 15px;
  line-height: 1.75;
  overflow-wrap: break-word;
}
.aho-statement > :first-child {
  margin-top: 0;
}
.aho-statement > :last-child {
  margin-bottom: 0;
}
.aho-statement h1 {
  margin: 0 0 16px;
  font-size: 22px;
}
.aho-statement h2 {
  margin: 24px 0 8px;
  font-size: 17px;
}
.aho-statement h3 {
  margin: 18px 0 6px;
  font-size: 15px;
}
.aho-statement p,
.aho-statement ul,
.aho-statement ol,
.aho-statement table,
.aho-statement blockquote {
  margin: 10px 0;
}
.aho-statement ul,
.aho-statement ol {
  padding-left: 26px;
}
.aho-statement > ul {
  list-style: disc;
}
.aho-statement blockquote {
  padding-left: 14px;
  border-left: 3px solid var(--aho-border-strong);
  color: var(--aho-text-2);
}
.aho-statement pre {
  margin: 10px 0;
  padding: 12px 14px;
  overflow-x: auto;
  border-radius: 9px;
  background: var(--aho-hover);
  line-height: 1.55;
}
.aho-statement code {
  font-family: var(--aho-mono);
  font-size: 13px;
}
.aho-statement :not(pre) > code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--aho-hover);
}
.aho-statement table {
  border-collapse: collapse;
}
.aho-statement th,
.aho-statement td {
  padding: 6px 12px;
  border: 1px solid var(--aho-border-strong);
}
.aho-statement th {
  background: var(--aho-subtle);
}
.aho-statement img {
  max-width: 100%;
}
.aho-statement a,
.aho-attachment {
  color: var(--aho-brand);
}
.aho-statement .katex-display {
  overflow: auto hidden;
}
.aho-markdown {
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
}
.aho-markdown h3 {
  margin: 12px 0 4px;
  font-size: 13px;
}
.aho-markdown p,
.aho-markdown ul,
.aho-markdown table {
  margin: 4px 0;
}
.aho-markdown ul {
  padding-left: 20px;
}
.aho-markdown table {
  border-collapse: collapse;
}
.aho-markdown th,
.aho-markdown td {
  padding: 3px 8px;
  border: 1px solid var(--aho-border);
  text-align: left;
}
.aho-list,
.aho-steps {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding-left: 20px;
  color: var(--aho-text-2);
}
.aho-steps strong {
  color: var(--aho-text);
}

/* --- narrower panels ------------------------------------------------------- */
/* A rail of icons; the names stay readable for screen readers and as tooltips. */
/* --- several contests -------------------------------------------------------- */
.aho-list-top > .aho-views button {
  flex: 1 1 0;
  height: 26px;
  padding: 0 8px;
  font-size: 12.5px;
}
.aho-include {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  padding: 4px 14px 14px;
  overflow: auto;
}
.aho-include label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 4px;
}
.aho-include input {
  flex: none;
  margin: 4px 0 0;
}
.aho-include label > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-include strong {
  font-weight: 600;
}
.aho-include .aho-hint {
  display: block;
}
.aho-weak > li > strong {
  flex: none;
}
.aho-section-head {
  display: flex;
  align-items: center;
  gap: 8px 14px;
  flex-wrap: wrap;
}
.aho-section-head > :last-child {
  margin-left: auto;
}
.aho-language-map {
  width: 100%;
  border-collapse: collapse;
}
.aho-language-map :is(th, td) {
  padding: 8px 14px 8px 0;
  border-top: 1px solid var(--aho-border);
  text-align: left;
  font-weight: 400;
}
.aho-language-map thead th {
  color: var(--aho-text-2);
  font-size: 12.5px;
  white-space: nowrap;
}
.aho-language-map input {
  display: block;
}
.aho-language-map tbody th {
  font-weight: 600;
}
.aho-language-map :is(th, td):last-child {
  width: 100%;
  padding-right: 0;
}
.aho-language-map .is-off :is(th, .aho-tag) {
  color: var(--aho-text-2);
}
.aho-language-ids {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.aho-language-ids > .aho-tag > span {
  margin-left: 6px;
  opacity: 0.7;
}
.aho-language-ids > .aho-select {
  width: 76px;
  height: 26px;
  padding-block: 0;
  font-size: 12.5px;
}
.aho-scale {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-scale i {
  width: 18px;
  height: 11px;
  border-radius: 3px;
}
.aho-scale .aho-weak-key {
  margin-left: 10px;
}
.aho-heat-wrap {
  overflow-x: auto;
}
.aho-heat {
  width: 100%;
  border-collapse: separate;
  border-spacing: 3px;
  font-variant-numeric: tabular-nums;
}
.aho-heat th {
  padding: 2px 6px;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--aho-text-2);
  white-space: nowrap;
}
.aho-heat thead small {
  display: block;
  font-size: 11.5px;
}
.aho-heat tbody th {
  font-size: 13.5px;
  color: var(--aho-text);
  text-align: left;
}
.aho-heat tbody th small {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-heat tr.is-part th {
  padding-left: 27px;
  color: var(--aho-text-2);
}
.aho-heat th button {
  appearance: none;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.aho-heat th button::before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 5px;
  margin: 0 9px 2px 3px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(-45deg);
  transition: transform 0.15s;
}
.aho-heat th button[aria-expanded="true"]::before {
  transform: rotate(45deg);
}
.aho-heat td {
  position: relative;
  min-width: 62px;
  padding: 5px 12px;
  border-radius: 6px;
  text-align: center;
  white-space: nowrap;
}
.aho-heat td small {
  margin-left: 5px;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-heat td:not([style]) {
  color: var(--aho-text-2);
}
:is(.aho-heat td, .aho-scale i)[style] {
  background: color-mix(in srgb, var(--aho-blue) calc(var(--aho-rate) * 42%), var(--aho-subtle));
}
.aho-heat td.is-weak::after,
.aho-weak-key::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--aho-warning);
}
.aho-heat td.is-weak::after {
  position: absolute;
  top: 5px;
  right: 5px;
}
.aho-weak-key::before {
  display: inline-block;
  margin-right: 5px;
}
.aho-people {
  width: 100%;
  border-collapse: collapse;
}
.aho-people :is(th, td) {
  padding: 7px 12px 7px 0;
  border-top: 1px solid var(--aho-border);
  text-align: left;
  overflow-wrap: anywhere;
}
.aho-people th {
  border-top: none;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-people td:last-child {
  text-align: right;
}
.aho-people .aho-input {
  width: 100%;
  min-width: 90px;
  max-width: 180px;
}
.aho-people .aho-select {
  max-width: 150px;
}

/* --- operations on several entries ----------------------------------------- */
.aho-items > li.has-tick {
  position: relative;
}
.has-tick > input {
  position: absolute;
  z-index: 1;
  top: 14px;
  left: 12px;
  width: 14px;
  height: 14px;
  margin: 0;
  opacity: 0.45;
  accent-color: var(--aho-brand-fill);
  cursor: pointer;
  transition: opacity 0.15s;
}
.has-tick > .aho-item {
  padding-left: 38px;
}
.has-tick:hover > input,
.has-tick > input:is(:checked, :focus-visible) {
  opacity: 1;
}
.has-tick.is-ticked > .aho-item:not(.is-active) {
  background: color-mix(in srgb, var(--aho-blue) 8%, transparent);
}
.aho-dock {
  position: relative;
  z-index: 3;
  flex: none;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--aho-border);
  animation: aho-rise 0.2s var(--aho-ease);
}
.aho-dock.is-inline {
  position: sticky;
  bottom: -20px;
  padding: 0;
  border: none;
}
.aho-dock.is-inline > .aho-dock-window {
  right: 0;
  width: min(560px, 100%);
}
.aho-dock.is-narrow-only {
  display: none;
}
.aho-dock-bar,
.aho-dock-window {
  border: 1px solid var(--aho-border-strong);
  border-radius: 14px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)), var(--aho-base);
}
.aho-dock-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 8px 16px;
}
.aho-dock-bar > strong {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-dock-bar > .aho-btn.is-open:not(.primary) {
  border-color: var(--aho-brand);
  color: var(--aho-brand);
}
.aho-dock-window {
  position: absolute;
  right: 14px;
  bottom: calc(100% + 6px);
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(760px, calc(100% - 28px));
  max-height: min(60vh, 560px);
  overflow: auto;
  padding: 16px 18px;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.18);
  animation: aho-rise 0.18s var(--aho-ease);
}
.aho-dock-window > * {
  flex: none;
}
.aho-dock-window > h3 {
  padding-right: 34px;
  font-size: 14px;
  font-weight: 650;
}
.aho-dock-window > .aho-btn.icon {
  position: absolute;
  top: 11px;
  right: 11px;
}
/* The window is a card already. */
.aho-dock-window .aho-section {
  padding: 0;
  border: none;
  background: none;
  box-shadow: none;
}
.aho-dock-window .aho-section > h3 {
  font-size: 13px;
}
.aho-dock-bar > .aho-btn,
.aho-dock .aho-btn.is-folded {
  white-space: nowrap;
}
.aho-dock .aho-btn.is-folded {
  display: none;
}
.aho-batch-list {
  max-height: 240px;
  overflow: auto;
}
.aho-batch-progress .aho-progress-bar {
  display: block;
  width: 100%;
}

/* --- knowledge points of a preset ------------------------------------------ */
.aho-section.aho-topics {
  container: aho-topics / inline-size;
}
.aho-topics-split {
  display: grid;
  grid-template-columns: 158px minmax(0, 1fr);
  gap: 18px;
  scroll-margin-top: 16px;
}
.aho-topics-split.is-top {
  grid-template-columns: minmax(0, 1fr);
}
.aho-topics-rail {
  padding-right: 12px;
  border-right: 1px solid var(--aho-border);
}
.aho-topics-rail > button {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 31px;
  padding: 0 9px;
  border: none;
  border-radius: 7px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.aho-topics-rail > button:hover {
  background: var(--aho-hover);
}
.aho-topics-rail > button[aria-pressed='true'] {
  background: color-mix(in srgb, var(--aho-brand) 14%, transparent);
  color: var(--aho-brand);
  font-weight: 600;
}
.aho-topics-rail > button > i.aho-tag {
  flex: none;
  width: 9px;
  height: 9px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: var(--aho-tint);
}
.aho-topics-rail > button > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-topics-rail > button > small {
  margin-left: auto;
  color: var(--aho-text-2);
  font-size: 12px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.aho-topics-rail > div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin-top: 10px;
}
.aho-topics-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.aho-topics-main .aho-select {
  flex: none;
  width: auto;
}
.aho-topics-main .aho-topics-narrow {
  display: none;
}
:is(.aho-topics-levels, .aho-topics-tags) {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
:is(.aho-topics-levels, .aho-topics-tags) > .aho-tag-choices {
  flex: 1 1 0;
  min-width: 0;
}
.aho-topics-tools {
  display: flex;
  flex: none;
  gap: 4px;
}
.aho-topics-levels > .aho-btn {
  flex: none;
}
.aho-topics-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.aho-topics-table :is(th, td) {
  height: 38px;
  padding: 0 10px 0 0;
  border-bottom: 1px solid var(--aho-border);
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-topics-table th {
  height: 30px;
  color: var(--aho-text-2);
  font-size: 12px;
  font-weight: 400;
}
.aho-topics-table th > button {
  appearance: none;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.aho-topics-table th > button:is(:hover, .is-active) {
  color: var(--aho-text);
}
.aho-topics-table th > button > span {
  margin-left: 3px;
}
.aho-topics-table th.is-tick {
  width: 26px;
}
.aho-topics-table th.is-group {
  width: 92px;
}
.aho-topics-table th.is-difficulty {
  width: 82px;
}
.aho-topics-table th.is-count {
  width: 56px;
}
.aho-topics-table th.is-edit {
  width: 50px;
}
.aho-topics-table :is(th, td):is(.is-edit, :last-child) {
  padding-right: 0;
  text-align: right;
}
.aho-topics-table input[type='checkbox'] {
  margin: 0;
  vertical-align: middle;
  accent-color: var(--aho-brand-fill);
}
.aho-topics-table td > .aho-tag {
  max-width: 100%;
  vertical-align: middle;
}
.aho-topics-table td.is-alias {
  color: var(--aho-text-2);
  font-size: 12.5px;
}
.aho-topics-table td.is-count {
  font-variant-numeric: tabular-nums;
}
.aho-topics-table td > small {
  margin-left: 6px;
  color: var(--aho-text-3);
  font-size: 12px;
}
.aho-topics-table tr.is-off > td > strong {
  color: var(--aho-text-3);
}
.aho-topics-table tr.is-open > td {
  border-bottom-color: transparent;
}
.aho-topics-table tr.is-form > td {
  overflow: visible;
  text-align: left;
  white-space: normal;
}
.aho-tag-edits {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--aho-hover);
  font-size: 12.5px;
  list-style: none;
}
.aho-tag-edits > li {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
}
.aho-tag-edits > li > strong {
  font-weight: 600;
}
.aho-tag-edits > li > small {
  color: var(--aho-text-2);
}
.aho-tag-edits del {
  color: var(--aho-text-3);
}
.aho-tag-edits ins {
  color: var(--aho-brand);
  font-weight: 600;
  text-decoration: none;
}
.aho-pager {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
}
.aho-pager > span {
  margin-right: auto;
  color: var(--aho-text-2);
  font-size: 12.5px;
}
.aho-pager > div {
  display: flex;
  align-items: center;
  gap: 2px;
}
.aho-pager > div > span {
  width: 20px;
  color: var(--aho-text-2);
  text-align: center;
}
.aho-pager button {
  appearance: none;
  min-width: 30px;
  height: 30px;
  padding: 0 6px;
  border: none;
  border-radius: 7px;
  background: none;
  color: inherit;
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.aho-pager button:hover:not(:disabled) {
  background: var(--aho-hover);
}
.aho-pager button:disabled {
  opacity: 0.35;
  cursor: default;
}
.aho-pager button.is-active {
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
  font-weight: 600;
}
@container aho-topics (max-width: 640px) {
  .aho-topics-split {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-topics-rail {
    display: none;
  }
  .aho-topics-main select.aho-topics-narrow {
    display: block;
  }
  .aho-topics-main div.aho-topics-narrow {
    display: flex;
  }
}
@container aho-topics (max-width: 480px) {
  .aho-topics-main .aho-search-row {
    flex-wrap: wrap;
  }
  .aho-topics-main .aho-search-row > .aho-input {
    flex-basis: 100%;
  }
  .aho-topics-main .aho-search-row > .aho-select {
    flex: 1 1 0;
    min-width: 0;
  }
  :is(.aho-topics-levels, .aho-topics-tags) {
    flex-wrap: wrap;
  }
  :is(.aho-topics-levels, .aho-topics-tags) > .aho-tag-choices {
    flex-basis: 100%;
  }
  .aho-topics-table .is-alias,
  .aho-topics-table .is-group {
    display: none;
  }
}

@container (max-width: 900px) {
  .aho-dock-bar > .aho-btn.is-foldable {
    display: none;
  }
  .aho-dock .aho-btn.is-folded {
    display: inline-flex;
  }
}
.aho-section.aho-files {
  container: aho-files / inline-size;
  padding: 0;
}
.aho-files-split {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
}
.aho-files-list {
  position: sticky;
  top: 0;
  align-self: start;
  max-height: 82vh;
  padding: 8px;
  overflow-y: auto;
}
.aho-files-list h4 {
  margin: 0;
  padding: 8px 8px 3px;
  color: var(--aho-text-3);
  font-size: 12px;
  font-weight: 400;
}
.aho-files-list p {
  margin: 0;
  padding: 5px 8px;
  font-size: 12px;
}
.aho-files-list button {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 5px 8px;
  border: none;
  border-radius: 7px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.aho-files-list button:hover {
  background: var(--aho-hover);
}
.aho-files-list button.is-active {
  background: var(--aho-selected);
  color: var(--aho-brand);
  font-weight: 600;
}
.aho-files-list button > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-files-list button > span + span {
  flex: none;
  color: var(--aho-text-3);
  font-size: 12px;
  font-weight: 400;
}
.aho-files-folder > button ~ button {
  padding-left: 22px;
}
.aho-files-view {
  min-width: 0;
  border-left: 1px solid var(--aho-border);
}
.aho-files-view > header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 47px;
  padding: 7px 16px;
  border-bottom: 1px solid var(--aho-border);
}
.aho-files-view > header > strong {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-files-view > p {
  margin: 0;
  padding: 10px 16px 0;
}
.aho-files-mode {
  display: flex;
  padding: 2px;
  border-radius: 7px;
  background: var(--aho-hover);
}
.aho-files-mode button {
  padding: 3px 10px;
  border: none;
  border-radius: 5px;
  background: none;
  color: var(--aho-text-2);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.aho-files-mode button[aria-pressed="true"] {
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  color: var(--aho-text);
  font-weight: 600;
}
.aho-files-body {
  padding: 14px 16px;
}
.aho-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* --- code ------------------------------------------------------------------ */
${CODE_COLORS}
.aho-select.aho-code-theme {
  width: auto;
}
.aho-template-bar > .aho-code-theme {
  margin-left: auto;
}
.aho-editor {
  position: relative;
  min-width: 0;
  min-height: 120px;
  overflow: hidden;
  resize: vertical;
  border: 1px solid var(--aho-border-strong);
  border-radius: 9px;
  background: var(--aho-input-bg);
}
.aho-editor:focus-within {
  border-color: var(--aho-brand);
}
.aho-editor.is-disabled {
  opacity: 0.6;
}
[data-aho-view] .aho-editor > :is(pre, textarea) {
  margin: 0;
  padding: 8px 10px;
  border: none;
  font: 12.5px/20px var(--aho-mono);
  letter-spacing: normal;
  white-space: pre;
  tab-size: 4;
}
.aho-editor > pre {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
}
.aho-editor > textarea {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: auto;
  resize: none;
  outline: none;
  background: none;
  color: transparent;
  caret-color: var(--aho-text);
}
/* Both keep room for a scrollbar, so that lines break at the same place. */
[data-aho-view] .aho-editor.is-prose > :is(pre, textarea) {
  width: 100%;
  overflow-x: hidden;
  scrollbar-gutter: stable;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-editor > textarea::selection {
  background: color-mix(in srgb, var(--aho-blue) 30%, transparent);
  color: transparent;
}
.aho-editor > textarea::placeholder {
  color: var(--aho-text-3);
}
.aho-preset-editor.is-text {
  container: aho-text / inline-size;
}
.aho-template {
  display: grid;
  gap: 10px;
}
.aho-template.is-both {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
.aho-template-preview {
  min-width: 0;
  max-height: 75vh;
  padding: 8px;
  overflow: auto;
  border: 1px solid var(--aho-border);
  border-radius: 9px;
}
.aho-template-preview:focus-visible {
  outline: 2px solid var(--aho-brand);
  outline-offset: -2px;
}
/* As tall as the editor beside it, also after the editor is resized. */
.aho-template.is-both > .aho-template-preview {
  height: 0;
  min-height: 100%;
  max-height: none;
}
@container aho-text (max-width: 580px) {
  .aho-template.is-both {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-template.is-both > .aho-template-preview {
    height: auto;
    min-height: 0;
    max-height: 60vh;
  }
}
.aho-slot {
  border-radius: 4px;
  background: color-mix(in srgb, var(--aho-blue) 14%, transparent);
  color: var(--aho-brand);
}
.aho-statement .aho-slot {
  padding: 1px 4px;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}
/* KaTeX enlarges its text to match the serif letters around it. */
.aho-statement .katex .aho-slot .text {
  font-size: 0.85em;
}
.aho-hl-comment,
.aho-hl-quote {
  color: var(--aho-hl-comment);
}
.aho-hl-keyword,
.aho-hl-literal,
.aho-hl-section {
  color: var(--aho-hl-keyword);
}
.aho-hl-string,
.aho-hl-code,
.aho-hl-regexp {
  color: var(--aho-hl-string);
}
.aho-hl-number,
.aho-hl-formula,
.aho-hl-symbol {
  color: var(--aho-hl-number);
}
.aho-hl-title,
.aho-hl-link {
  color: var(--aho-hl-title);
}
.aho-hl-type,
.aho-hl-built_in,
.aho-hl-attr {
  color: var(--aho-hl-type);
}
.aho-hl-meta,
.aho-hl-bullet {
  color: var(--aho-hl-meta);
}
.aho-hl-addition {
  background: color-mix(in srgb, var(--aho-success) 14%, transparent);
}
.aho-hl-deletion {
  background: color-mix(in srgb, var(--aho-danger) 14%, transparent);
}

.aho-files-text {
  max-height: 75vh;
  margin: 0;
  overflow: auto;
  font-family: var(--aho-mono);
  font-size: 12.5px;
  line-height: 1.6;
  tab-size: 4;
}
:is(.aho-files-list, .aho-files-mode) button:focus-visible {
  outline: 2px solid var(--aho-brand);
  outline-offset: -2px;
}
@container aho-files (max-width: 520px) {
  .aho-files-split {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-files-list {
    position: static;
    max-height: 240px;
  }
  .aho-files-view {
    border-top: 1px solid var(--aho-border);
    border-left: none;
  }
}

@container (min-width: 701px) and (max-width: 1080px) {
  .aho-head {
    width: 57px;
  }
  .aho-title,
  .aho-tab-count {
    display: none;
  }
  .aho-tab-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .aho-tab-new {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 8px;
    height: 8px;
    padding: 0;
    overflow: hidden;
    color: transparent;
  }
}
@container (max-width: 940px) {
  .aho-list-pane {
    width: 264px;
  }
  .aho-detail {
    padding: 20px 22px 28px;
  }
}
@container (max-width: 700px) {
  .aho-dock.is-narrow-only {
    display: block;
  }
  .aho-shell {
    flex-direction: column;
  }
  .aho-head {
    flex-direction: row;
    align-items: center;
    gap: 4px;
    width: auto;
    height: 50px;
    padding: 0 8px;
    border-right: none;
    border-bottom: 1px solid var(--aho-border);
  }
  .aho-tabs {
    flex-direction: row;
  }
  .aho-title,
  .aho-tab > svg,
  .aho-tab-count,
  .aho-refresh > .aho-tab-label {
    display: none;
  }
  .aho-body > .aho-stack,
  .aho-body > .aho-page {
    padding: 14px 14px 24px;
  }
  .aho-overview,
  .aho-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-list-pane {
    flex: 1 1 auto;
    width: auto;
    border-right: none;
  }
  .aho-split.is-open > .aho-list-pane,
  .aho-split:not(.is-open) > .aho-detail {
    display: none;
  }
  .aho-detail {
    padding: 12px 14px 24px;
    gap: 18px;
  }
  .aho-btn.aho-back {
    display: inline-flex;
    align-self: flex-start;
    width: auto;
    margin: 0 0 -8px -10px;
  }
  .aho-fields .aho-field,
  .aho-fields .aho-field.is-short {
    flex: 1 1 100%;
  }
  .aho-hero {
    flex-wrap: wrap;
    gap: 14px 16px;
    padding: 16px;
  }
  .aho-hero > div {
    flex-basis: 180px;
  }
  .aho-hero h2 {
    font-size: 17px;
  }
  .aho-hero .aho-ring {
    width: 60px;
    height: 60px;
    font-size: 14px;
  }
  .aho-log {
    max-height: 50%;
  }
  .aho-log-meta {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-aho-view] *,
  [data-aho-view] *::before,
  [data-aho-view] *::after {
    animation: none !important;
    transition: none !important;
  }
  /* Still tells that something is running. */
  [data-aho-view] :is(.aho-spinner, .aho-btn.is-loading > svg) {
    animation: aho-spin 3s linear infinite !important;
  }
}
`
