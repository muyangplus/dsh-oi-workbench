/**
 * Instructions the user sends from the panel to the agent that is already open.
 *
 * The panel, the MCP servers and the `algohone inbox` command are separate
 * processes that share nothing but the data directory, so every instruction is a
 * few small files there: the instruction itself, who took it, and the result.
 * A file that is created exclusively decides who gets it, which needs no lock.
 * Nothing is written to the problem directories.
 *
 * @module @muyangplus/algohone/api/inbox
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

import type { InboxItem, InboxState } from './contract.js'

/** Longest instruction accepted, in characters. */
export const TEXT_LIMIT = 20_000
/** Longest result kept, in characters. */
const SUMMARY_LIMIT = 2_000
/** Finished instructions are removed after this long. */
const KEEP_MS = 7 * 24 * 60 * 60_000
/** How often a waiting agent says that it is still there, and after how long it counts as gone. */
const BEAT_MS = 4_000
const LISTENER_MS = 12_000
/** Pause between two looks at the directory while waiting. */
const POLL_MS = 500

const ID = /^[0-9a-z]+-[0-9a-f]{8}$/

/** An instruction as the panel wrote it. */
interface Sent {
  readonly id: string
  readonly root: string
  readonly label: string
  readonly text: string
  readonly about?: string
  /** Only this agent may take it. */
  readonly to?: string
  readonly sentAt: string
}

/** An instruction handed to an agent. */
export interface Delivery {
  readonly id: string
  readonly text: string
}

function readJson(file: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(readFileSync(file, 'utf8'))
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
  } catch {
    return undefined
  }
}

export function realPath(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return resolve(path)
  }
}

/** One of the directories is the other one or lies inside it: an agent is often opened a level above or below the workbench. */
export function related(left: string, right: string): boolean {
  const inside = (parent: string, child: string): boolean => {
    const path = relative(parent, child)
    return path === '' || path !== '..' && !path.startsWith(`..${sep}`) && resolve(parent, path) === child && !/^[A-Za-z]:/.test(path)
  }
  return inside(left, right) || inside(right, left)
}

export class Inbox {
  private readonly dir: string
  private readonly listenerDir: string
  private readonly settings: string
  private readonly root: string

  /**
   * @param homeDir - data directory of the system.
   * @param root - workbench root; only its instructions are visible.
   */
  constructor(homeDir: string, root: string) {
    this.dir = join(homeDir, 'inbox')
    this.listenerDir = join(this.dir, 'listeners')
    this.settings = join(homeDir, 'inbox.json')
    this.root = realPath(root)
  }

  /** Everything the panel shows, newest instruction first. */
  state(): InboxState {
    return { confirm: this.confirm(), listeners: this.listeners(), items: this.items() }
  }

  /** Whether the panel shows an instruction in full and asks before sending it. */
  confirm(): boolean {
    return readJson(this.settings)?.confirm !== false
  }

  setConfirm(confirm: boolean): void {
    this.write(this.settings, { confirm })
  }

  /** Queue an instruction. With `takenBy` it was put into a conversation directly and only its result is awaited. */
  send(input: { readonly label: string; readonly text: string; readonly about?: string; readonly to?: string; readonly takenBy?: string }): Delivery {
    this.prune()
    const { takenBy, ...rest } = input
    // The time comes first, so that names sort in the order of sending.
    const id = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`
    const sent: Sent = { id, root: this.root, ...rest, sentAt: new Date().toISOString() }
    this.write(join(this.dir, `${id}.json`), sent)
    if (takenBy !== undefined) this.claim(id, takenBy)
    return { id, text: deliveryText(sent) }
  }

  /** Hand the oldest waiting instruction to an agent. */
  take(agent: string): Delivery | undefined {
    for (const sent of this.sent()) {
      if (sent.to !== undefined && sent.to !== agent || existsSync(this.file(sent.id, 'taken'))) continue
      if (this.claim(sent.id, agent)) return { id: sent.id, text: deliveryText(sent) }
    }
    return undefined
  }

  /**
   * Wait for an instruction, and let the panel know that this agent is listening.
   * @returns the instruction, or undefined once the time is up or the signal fires.
   */
  async wait(agent: string, options: { readonly timeoutMs: number; readonly signal?: AbortSignal; readonly onBeat?: () => void }): Promise<Delivery | undefined> {
    const { timeoutMs, signal, onBeat } = options
    const file = join(this.listenerDir, `${process.pid}-${randomBytes(4).toString('hex')}.json`)
    const leave = (): void => rmSync(file, { force: true })
    const end = Date.now() + timeoutMs
    let beat = 0
    process.once('exit', leave)
    try {
      while (signal?.aborted !== true) {
        const found = this.take(agent)
        if (found !== undefined || Date.now() >= end) return found
        if (Date.now() - beat >= BEAT_MS) {
          beat = Date.now()
          this.write(file, { root: this.root, agent, at: beat })
          onBeat?.()
        }
        await new Promise((done) => setTimeout(done, Math.min(POLL_MS, Math.max(1, end - Date.now()))))
      }
      return undefined
    } finally {
      process.off('exit', leave)
      leave()
    }
  }

  /** Record the result of an instruction. Returns false when there is no such instruction in this workbench. */
  finish(id: string, ok: boolean, summary: string): boolean {
    if (this.find(id) === undefined) return false
    this.claim(id, '')
    this.write(this.file(id, 'done'), { ok, summary: summary.trim().slice(0, SUMMARY_LIMIT), at: new Date().toISOString() })
    return true
  }

  /** Withdraw an instruction nobody took yet, or drop the record of any other one. An agent that already works on it is not stopped. */
  remove(id: string): 'withdrawn' | 'dropped' | undefined {
    if (this.find(id) === undefined) return undefined
    // Claiming it first keeps an agent from taking it between the check and the removal.
    const withdrawn = this.claim(id, '')
    this.erase(id)
    return withdrawn ? 'withdrawn' : 'dropped'
  }

  private items(): InboxItem[] {
    return this.sent().reverse().map((sent): InboxItem => {
      const taken = readJson(this.file(sent.id, 'taken'))
      const done = readJson(this.file(sent.id, 'done'))
      const agent = typeof taken?.agent === 'string' && taken.agent !== '' ? taken.agent : sent.to
      return {
        id: sent.id,
        label: sent.label,
        text: sent.text,
        ...(sent.about === undefined ? {} : { about: sent.about }),
        ...(agent === undefined ? {} : { agent }),
        status: done !== undefined ? done.ok === true ? 'done' : 'failed' : existsSync(this.file(sent.id, 'taken')) ? 'running' : 'waiting',
        sentAt: sent.sentAt,
        ...(typeof done?.at === 'string' ? { finishedAt: done.at } : {}),
        ...(typeof done?.summary === 'string' && done.summary !== '' ? { summary: done.summary } : {}),
      }
    })
  }

  /** Agents waiting for an instruction right now. */
  private listeners(): string[] {
    const names = new Set<string>()
    for (const name of this.names(this.listenerDir)) {
      const file = join(this.listenerDir, name)
      const entry = readJson(file)
      const age = Date.now() - (typeof entry?.at === 'number' ? entry.at : 0)
      // The process was killed before it could remove the file.
      if (age > 10 * LISTENER_MS && entry !== undefined) rmSync(file, { force: true })
      if (age <= LISTENER_MS && typeof entry?.agent === 'string' && typeof entry.root === 'string' && related(entry.root, this.root)) names.add(entry.agent)
    }
    return [...names].sort()
  }

  /** Instructions of this workbench, oldest first. */
  private sent(): Sent[] {
    return this.names(this.dir).flatMap((name) => {
      const id = name.slice(0, -'.json'.length)
      const sent = ID.test(id) ? this.find(id) : undefined
      return sent === undefined ? [] : [sent]
    })
  }

  private find(id: string): Sent | undefined {
    if (!ID.test(id)) return undefined
    const sent = readJson(join(this.dir, `${id}.json`)) as Partial<Sent> | undefined
    if (sent?.id !== id || [sent.root, sent.label, sent.text, sent.sentAt].some((value) => typeof value !== 'string')) return undefined
    return related(sent.root!, this.root) ? sent as Sent : undefined
  }

  /** Whether this call was the one that took it. */
  private claim(id: string, agent: string): boolean {
    try {
      writeFileSync(this.file(id, 'taken'), JSON.stringify({ agent, at: new Date().toISOString() }), { flag: 'wx', mode: 0o600 })
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
      throw error
    }
  }

  private prune(): void {
    for (const name of this.names(this.dir)) {
      const id = /^(.+)\.done\.json$/.exec(name)?.[1]
      if (id !== undefined && ID.test(id) && Date.now() - parseInt(id, 36) > KEEP_MS) this.erase(id)
    }
  }

  private erase(id: string): void {
    // The instruction goes first: without it the other two mean nothing.
    for (const file of [join(this.dir, `${id}.json`), this.file(id, 'taken'), this.file(id, 'done')]) rmSync(file, { force: true })
  }

  private file(id: string, part: 'taken' | 'done'): string {
    return join(this.dir, `${id}.${part}.json`)
  }

  private names(dir: string): string[] {
    try {
      return readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
    } catch {
      return []
    }
  }

  /** Written aside first, so that no other process reads half a file. Instructions may describe unpublished problems: only this user may read them. */
  private write(file: string, value: unknown): void {
    mkdirSync(this.listenerDir, { recursive: true, mode: 0o700 })
    const temporary = `${file}.${process.pid}.tmp`
    writeFileSync(temporary, `${JSON.stringify(value)}\n`, { mode: 0o600 })
    renameSync(temporary, file)
  }
}

/** What the agent reads: the instruction, and how to report back. */
function deliveryText(sent: Sent): string {
  return `${sent.text}\n\n（这条指令由用户在算砚面板中发送，编号 ${sent.id}。处理完、或者确定无法完成时，调用 algohone_inbox_done 报告结果；没有这个工具时不用报告。）`
}

/** Readable name of an MCP client. */
export function clientLabel(name: string | undefined): string {
  const known: readonly (readonly [RegExp, string])[] = [
    [/^claude-code/i, 'Claude Code'], [/codex/i, 'Codex'], [/copilot/i, 'Copilot CLI'], [/opencode/i, 'OpenCode'], [/gemini/i, 'Gemini CLI'], [/cursor/i, 'Cursor'],
  ]
  return known.find(([pattern]) => pattern.test(name ?? ''))?.[1] ?? (name?.trim().slice(0, 40) || 'agent')
}
