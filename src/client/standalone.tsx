/**
 * 独立面板入口：不依赖 DSH Web 外壳，自带 React 与一套明暗主题变量。
 *
 * @module @muyangplus/algohone/client/standalone
 */
import { createRoot } from 'react-dom/client'
import { WorkbenchPanel } from './panel.js'

/** 面板样式读取的 `--dsw-*` 变量；在 DSH 中由外壳提供。 */
const THEME = `
:root {
  color-scheme: light dark;
  --dsw-alias-bg-base: light-dark(#ffffff, #14171d);
  --dsw-alias-label-primary: light-dark(#1a2233, #e8ecf3);
  --dsw-alias-label-secondary: light-dark(#566074, #a3adbf);
  --dsw-alias-label-tertiary: light-dark(#6b7588, #8590a4);
  --dsw-alias-label-danger: light-dark(#c52f41, #f27d8a);
  --dsw-alias-label-warning: light-dark(#a15c00, #e6a549);
  --dsw-alias-detail-success: light-dark(#13824f, #43c388);
}
html, body, #root { height: 100%; margin: 0; }
`

createRoot(document.getElementById('root')!).render(<><style>{THEME}</style><WorkbenchPanel /></>)
