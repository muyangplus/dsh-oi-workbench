/**
 * algohone — 算砚 AlgoHone（DSH 原生 UI 版本）。
 *
 * host 侧：注册 `/algohone/api` 路由、`algohone` skill provider 与
 * `algohone_status` 状态工具；client 侧：DSH Web 面板（`src/client`，由
 * package.json 的 `dsh.client` 声明加载）。
 *
 * 配置：`rootDir`（题目工作台根目录，默认进程 cwd）、`python`（解释器名，默认自动查找）。
 */
import type { Context } from '@deepseek-ai/cordis'
import type { CredentialRef } from '@deepseek-ai/dsh-credentials'
import { defineTool } from '@deepseek-ai/dsh-tools'
import z from '@deepseek-ai/schemastery'
import { ProcessCredentials, type CredentialStore } from './api/credentials.js'
import { progressLine } from './api/progress.js'
import { PROPOSAL_FORMATS, proposalText } from './api/proposals.js'
import { createRoutes, requireAddressHost } from './api/routes.js'
import { findPython } from './api/command.js'
import { presetSummary, WorkbenchService } from './api/service.js'
import { updateSummary } from './api/update.js'
import { registerWorkbenchSkill, SKILL_DIRECTORY } from './skill.js'

export const name = 'algohone'

/** Services the plugin needs before it may activate. */
export const inject = ['webServer', 'tools', 'skills']

export interface Config {
  /** Workbench root scanned for problem packages; empty means `process.cwd()`. */
  rootDir: string
  /** Python executable used for the bundled tool scripts; empty means the first of `python3` / `python` that runs. */
  python: string
}

export const Config = z.object({
  rootDir: z.string().default(''),
  python: z.string().default(''),
})

/**
 * Keep OJ credentials in the DSH credential service, the same place as model
 * keys. A composition without that service falls back to the environment.
 */
function createCredentialStore(ctx: Context): CredentialStore {
  const fallback = new ProcessCredentials()
  const service = (): Context['credentials'] | undefined => ctx.get('credentials')
  const ref = (name: string): CredentialRef => name as CredentialRef
  return {
    describe: async (name) => {
      const info = await service()?.describe(ref(name))
      if (info === undefined) return fallback.describe(name)
      return { configured: info.configured, ...(info.source === undefined ? {} : { source: info.source }) }
    },
    resolve: async (name) => {
      const active = service()
      return active === undefined ? fallback.resolve(name) : (await active.resolve(ref(name)))?.value
    },
    set: (name, value) => (service()?.set(ref(name), value) ?? fallback.set(name, value)),
    unset: (name) => (service()?.unset(ref(name)) ?? fallback.unset(name)),
  }
}

/**
 * Activate the host half of the plugin.
 * @param ctx - host plugin context (webServer, tools, and skills are injected).
 * @param config - validated plugin configuration.
 */
export function apply(ctx: Context, config: Config): void {
  const root = config.rootDir || process.cwd()
  const service = new WorkbenchService({
    rootDir: root,
    skillsDir: SKILL_DIRECTORY,
    python: config.python || findPython(),
    credentials: createCredentialStore(ctx),
  })

  // ── Panel API ──
  ctx.effect(() => {
    // DSH before 0.2.3 has no `authorize`: its routes need no login and accept any `Host`.
    const protectedByHost = typeof (ctx.webServer as unknown as { authorize?: unknown }).authorize === 'function'
    const disposers = createRoutes(service)
      .map((route) => ctx.webServer.register(protectedByHost ? route : requireAddressHost(route)))
    return (): void => {
      for (const dispose of disposers) dispose()
    }
  }, 'algohone: api')

  // ── Self-update ──
  ctx.effect(() => service.updater.start(), 'algohone: updater')
  ctx.effect(() => () => service.closePanel(), 'algohone: panel')

  // ── Skill provider ──
  ctx.effect(() => registerWorkbenchSkill(ctx), 'algohone: skill')

  // ── Status tool ──
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'algohone_status',
    description: '算砚状态：根目录、每道题的出题进度条、比赛与 OJ 连接数量、最近一次发布的结果。写新题前先看 preset 的计分与读写方式，读取 requirements 与 statementTemplate；写题解前读取 editorialTemplate；返回 codeTemplate 时，写解法前读取它，以它为骨架。出题每完成一个阶段后调用，向用户展示进度',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute(): Promise<string> {
      const state = await service.state()
      return JSON.stringify({
        root: state.root,
        version: state.version,
        skill: state.skill,
        skillRegistered: state.skillRegistered,
        problemCount: state.problems.length,
        progress: state.problems.map(progressLine),
        publish: service.publishJob === null ? null : (({ command: _, ...job }) => job)(service.publishJob),
        ojProfiles: state.oj.profiles.length,
        contests: state.contests.length,
        ...presetSummary(await service.preset()),
        ...(state.update.available || state.update.restart ? { update: updateSummary(state.update) } : {}),
      }, null, 2)
    },
  })), 'algohone: status tool')

  // ── Result of an instruction from the panel ──
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'algohone_inbox_done',
    description: '报告用户从算砚面板发来的指令的结果，面板会显示它。只在指令写明编号时调用',
    parameters: {
      id: { type: 'string', required: true, description: '指令的编号' },
      ok: { type: 'boolean', required: true, description: '是否完成' },
      summary: { type: 'string', required: true, description: '结果，一两句话；没有完成时写明原因' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute({ id, ok, summary }): Promise<string> {
      return service.inbox.finish(id, ok, summary) ? '已记录' : '没有这条指令，可能已在面板中移除'
    },
  })), 'algohone: inbox tool')

  // ── Suggestions that the user confirms in the panel ──
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'algohone_propose',
    description: '提交修改建议。只保存建议，不改动任何文件，用户在算砚面板中逐条确认后才写入。用户要求判断或整理某类内容、并在面板中确认时使用；有一条不正确时全部不保存，修正后重新提交。'
      + `kind 与 items 的写法：${Object.entries(PROPOSAL_FORMATS).map(([kind, format]) => `${kind}：${format}`).join('；')}`,
    parameters: {
      kind: { type: 'string', required: true, description: `建议的类型：${Object.keys(PROPOSAL_FORMATS).join('、')}` },
      items: { type: 'array', required: true, description: '全部建议，写法见工具说明' },
      note: { type: 'string', description: '对这批建议的说明，例如没有处理哪些、为什么' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute({ kind, items, note }): Promise<string> {
      return proposalText(await service.proposals.add({ kind, items, note, agent: 'DeepSeek Harness' }))
    },
  })), 'algohone: propose tool')
}
