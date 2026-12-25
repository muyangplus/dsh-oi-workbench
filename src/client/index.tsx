/**
 * AlgoHone — browser half of the DSH plugin.
 *
 * The workbench is a native main-column panel, not a DOM takeover: the sidebar
 * shell owns the row button and the active highlight (`sidebar.panellist`), the
 * layout owns the center column and mounts this page only while the row is
 * selected (`main`, keyed by the same id). Both contributions go through
 * `ctx.slots.inject`, which fires once the owning shell entry declares the seat,
 * so plugin load order does not matter and a shell without that seat simply
 * leaves the workbench absent instead of failing boot.
 *
 * Failure policy: registration problems are logged, never thrown — the web
 * shell fails the whole boot when a client plugin's `apply` throws, and a render
 * crash is contained by the panel's own error boundary.
 *
 * @module @muyangplus/algohone/client
 */
import type { Context as CordisContext } from '@deepseek-ai/cordis'
// Type-only imports: merge the shell packages' SlotMap entries so the slot
// names below are checked against the seat contracts that declare them.
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'

import { provideSessions } from './conversations.js'
import type { SessionsService } from './conversations.js'
import { WorkbenchIcon } from './icons.js'
import { WORKBENCH_PANEL_ID, WorkbenchPanel } from './panel.js'

/** The panel id shared by the sidebar row and the main-slot occupant. */
export { WORKBENCH_PANEL_ID }

/** Row order among the shell's global panel rows (Plugins is 0, Schedule 10). */
const PANEL_ORDER = 30

/**
 * The slice of the slot registry service this plugin consumes.
 *
 * The renderer package that augments `Context` with a typed `ctx.slots` is not
 * a dependency of this package, so the service is described structurally at the
 * boundary (same approach as the shipped third-party native panels).
 */
interface SlotsService {
  inject(key: string, callback: () => () => void): () => void
  register(options: SlotRegistration, component: unknown): () => void
}

/** Registration options for the two seats this plugin contributes to. */
interface SlotRegistration {
  name: string
  readonly id?: string
  readonly key?: string
  readonly order?: number
  readonly label?: string | (() => string)
}

/** Client root context with the slot registry service present. */
type ClientContext = CordisContext & { slots: SlotsService }

/** Services that must be up before this plugin's `apply` runs. */
export const inject = ['slots']

/**
 * Register the panel's sidebar row and center-column page.
 * @param ctx - client root context (services: slots).
 * @returns disposer releasing both registrations.
 */
function registerWorkbenchPanel(ctx: ClientContext): () => void {
  const slots = ctx.slots
  const disposers: Array<() => void> = []

  /** Install one seat contribution; a failed seat never blocks the other. */
  const seat = (label: string, install: () => () => void): void => {
    try {
      disposers.push(install())
    } catch (error) {
      console.error(`[algohone] 注册槽位失败：${label}`, error)
    }
  }

  seat('sidebar.panellist', () => slots.inject('sidebar.panellist', () => slots.register({
    name: 'sidebar.panellist',
    id: WORKBENCH_PANEL_ID,
    order: PANEL_ORDER,
    // The shell resolves the label through resolveSlotLabel on every locale
    // change, so the thunk keeps the row readable at call time.
    label: () => '算砚',
  }, WorkbenchIcon)))

  seat('main', () => slots.inject('main', () => slots.register({
    name: 'main',
    key: WORKBENCH_PANEL_ID,
  }, WorkbenchPanel)))

  return () => {
    for (const dispose of disposers.splice(0)) {
      try {
        dispose()
      } catch (error) {
        console.error('[algohone] 释放槽位失败', error)
      }
    }
  }
}

/**
 * Client plugin body.
 * @param ctx - client root context (services: slots).
 */
export function apply(ctx: ClientContext): void {
  try {
    ctx.effect(() => registerWorkbenchPanel(ctx), 'algohone: sidebar row + main panel')
    // Not among the required services: without it the panel works, only sending into a conversation is missing.
    ctx.inject(['sessions'], (scope) => {
      const { sessions } = scope as unknown as { readonly sessions: SessionsService }
      scope.effect(() => provideSessions(sessions), 'algohone: conversations')
    })
  } catch (error) {
    // A plugin apply MUST NOT throw: the shell treats it as a boot failure.
    console.error('[algohone] 客户端面板注册失败，已跳过', error)
  }
}
