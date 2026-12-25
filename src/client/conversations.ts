/**
 * Conversations of the host that shows the panel. Only DeepSeek Harness has
 * them; its client entry registers them here, and everywhere else there are none.
 *
 * @module @muyangplus/algohone/client/conversations
 */

/** One conversation an instruction can be put into. */
export interface Conversation {
  readonly id: string
  readonly title: string
}

/** The part of the host's session service that is used here. It is not typed by the packages this plugin depends on. */
export interface SessionsService {
  readonly list: {
    getSnapshot(): { readonly byId: Readonly<Record<string, SessionRow>> }
  }
  using(id: string, options: { readonly source: string }, run: (reference: { readonly ready: Promise<SessionBinding> }) => Promise<void>): Promise<void>
}

interface SessionRow {
  readonly id: string
  readonly displayTitle?: string
  readonly cwd?: string
  readonly updatedAt?: number | string
}

interface SessionBinding {
  readonly session: { prompt(content: readonly { readonly type: 'text'; readonly text: string }[], mode: 'queue'): Promise<unknown> }
}

/** Most conversations offered at once. */
const OFFERED = 20
/** A refused instruction fails at once; one that is accepted may only resolve when the agent is done. */
const REFUSAL_MS = 3_000

let sessions: SessionsService | null = null

/** Offer the conversations of the host; returns the way to take them back. */
export function provideSessions(service: SessionsService): () => void {
  sessions = service
  return () => { if (sessions === service) sessions = null }
}

/** Conversations opened in the workbench directory, latest first. */
export function conversationsOf(root: string): readonly Conversation[] {
  const plain = (path: string | undefined): string => (path ?? '').replace(/[\\/]+$/, '')
  try {
    return Object.values(sessions?.list.getSnapshot().byId ?? {})
      .filter((row) => plain(row.cwd) === plain(root))
      .sort((left, right) => Number(new Date(right.updatedAt ?? 0)) - Number(new Date(left.updatedAt ?? 0)))
      .slice(0, OFFERED)
      .map(({ id, displayTitle }) => ({ id, title: displayTitle?.trim() || '未命名' }))
  } catch (error) {
    console.error('[algohone] 读取对话列表失败', error)
    return []
  }
}

/** Put a text into a conversation, after whatever it is doing now. */
export async function sendToConversation(id: string, text: string): Promise<void> {
  if (sessions === null) throw new Error('对话服务不可用')
  const sent = sessions.using(id, { source: 'algohone' }, async (reference) => {
    const { session } = await reference.ready
    await session.prompt([{ type: 'text', text }], 'queue')
  })
  await Promise.race([sent, new Promise((done) => setTimeout(done, REFUSAL_MS))])
  // A failure after that is reported by the conversation itself.
  sent.catch(() => undefined)
}
