import type { UserConfig } from 'tsdown'

const PLUGIN_ID = '@muyangplus/algohone'

/**
 * Modules the DSH Web shell already seeds into the browser module table
 * (`staticModules` in the shell bundle). Client bundles may `require()` them
 * but must never inline their own copy: a second React would break hooks and
 * a second slots registry would silently drop slot registrations.
 */
const CLIENT_EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
  '@tanstack/react-virtual',
  'zod',
]

const clientBundle: UserConfig = {
  entry: { client: 'src/client/index.tsx' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  dts: false,
  sourcemap: true,
  clean: false,
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
  },
  deps: {
    neverBundle: [...CLIENT_EXTERNALS],
    alwaysBundle: (id: string) => !CLIENT_EXTERNALS.includes(id),
  },
  outputOptions: {
    entryFileNames: 'client.js',
    banner: 'window.__ModuleLoader__.load({ id: ' + JSON.stringify(PLUGIN_ID) + ', factory: (require) => {',
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
    codeSplitting: false,
  },
}

/** 独立面板：自带 React，由 `algohone panel` 的本机服务提供。 */
const panelBundle: UserConfig = {
  entry: { panel: 'src/client/standalone.tsx' },
  outDir: 'lib',
  format: 'iife',
  platform: 'browser',
  dts: false,
  sourcemap: false,
  minify: true,
  clean: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  deps: { alwaysBundle: () => true },
  outputOptions: { entryFileNames: 'panel.js' },
}

/** 对话内卡片：由 MCP 服务内联到页面里，在客户端的沙盒中运行。 */
const cardBundle: UserConfig = {
  ...panelBundle,
  entry: { card: 'src/client/card.ts' },
  outputOptions: { entryFileNames: 'card.js' },
}

/** 宿主用的第三方库：各打成一个文件，运行时无需安装依赖。 */
const vendorBundle = (name: string): UserConfig => ({
  entry: { [name]: `src/vendor/${name}.ts` },
  outDir: 'lib/vendor',
  format: 'esm',
  platform: 'node',
  target: 'node20',
  dts: false,
  sourcemap: false,
  minify: true,
  clean: false,
  deps: { alwaysBundle: () => true },
  outputOptions: { entryFileNames: `${name}.js`, codeSplitting: false },
})

export default [clientBundle, panelBundle, cardBundle, vendorBundle('mcp-sdk'), vendorBundle('markdown')] satisfies UserConfig[]
