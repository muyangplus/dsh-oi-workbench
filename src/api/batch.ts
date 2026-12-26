/**
 * One operation on many problems: at most one batch at a time, with the state of each
 * problem while it runs and afterwards.
 *
 * @module @muyangplus/algohone/api/batch
 */
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { BATCH_STEPS } from './contract.js'
import type { BatchItem, BatchJob, BatchPlan, BatchStep, BatchView, TimeoutRule, TopicView } from './contract.js'

/** Failures in a row after which the rest is left alone: the OJ is down or refuses the account. */
const MAX_FAILURES_IN_A_ROW = 3

/** What one problem of a batch came to. */
export interface BatchResult {
  readonly status: 'ok' | 'warn' | 'failed' | 'skipped'
  readonly message: string
  readonly plan?: BatchPlan
  /** The failure is about this problem alone, so it says nothing about the next one. */
  readonly local?: boolean
}

/** The running or most recent batch of this workbench. */
export class BatchRunner {
  private current: BatchJob | null = null
  private stopper = new AbortController()

  get job(): BatchJob | null {
    return this.current
  }

  get running(): boolean {
    return this.current !== null && ['running', 'stopping'].includes(this.current.status)
  }

  /** Fires when the user stops the batch. */
  get signal(): AbortSignal {
    return this.stopper.signal
  }

  /**
   * Start a batch in the background. Callers must not start another one while {@link running}.
   * @param work - does everything, reporting through {@link update} and {@link item}; returns why the batch as a whole failed.
   */
  start(job: Pick<BatchJob, 'op' | 'title' | 'steps' | 'profileId' | 'team'>, names: readonly string[], total: number, work: () => Promise<string | undefined>): BatchJob {
    this.stopper = new AbortController()
    this.current = {
      ...job, id: randomUUID(), status: 'running', message: '', done: 0, total,
      items: names.map((name) => ({ name, status: 'waiting', message: '' })),
    }
    const finish = (failure: string | undefined): void => {
      const stopped = this.stopper.signal.aborted
      this.update({
        status: stopped ? 'stopped' : failure === undefined ? 'done' : 'failed',
        message: stopped ? '' : failure ?? '',
        items: this.current!.items.map((item) => (['waiting', 'running'].includes(item.status) ? { ...item, status: 'skipped', message: [item.message, '没有做完'].filter((text) => text !== '').join('，') } : item)),
      })
    }
    void work().then(finish, (error: unknown) => finish(error instanceof Error ? error.message : String(error)))
    return this.current
  }

  update(change: Partial<BatchJob>): void {
    if (this.current !== null) this.current = { ...this.current, ...change }
  }

  item(name: string, change: Partial<BatchItem>): void {
    this.update({ items: this.current!.items.map((item) => (item.name === name ? { ...item, ...change } : item)) })
  }

  stop(): void {
    if (this.current?.status !== 'running') return
    this.update({ status: 'stopping' })
    this.stopper.abort()
  }

  /** Go through all items one after another, for `work` of {@link start}. A failure does not hold up the others. */
  async each(run: (name: string) => Promise<BatchResult>, giveUp = false): Promise<string | undefined> {
    let failures = 0
    for (const { name } of this.current!.items) {
      if (this.stopper.signal.aborted) return undefined
      this.item(name, { status: 'running' })
      const { local = false, ...result } = await run(name).catch((error: unknown): BatchResult => ({ status: 'failed', message: error instanceof Error ? error.message : String(error) }))
      this.item(name, result)
      this.update({ done: this.current!.done + 1 })
      if (!local) failures = result.status === 'failed' ? failures + 1 : 0
      if (giveUp && failures === MAX_FAILURES_IN_A_ROW) return `连续 ${failures} 道失败，其余的没有继续`
    }
    return undefined
  }
}

/** One `[event]` line of `generator/batch_check.py`. Without `status` the step has only started. */
interface CheckEvent {
  readonly dir: string
  readonly step: BatchStep
  readonly status?: '通过' | '未通过' | '无法运行' | '待复测' | '缺少' | '不适用'
  readonly message?: string
  readonly warnings?: number
  readonly reused?: boolean
  readonly unfinished?: boolean
  readonly timeouts?: readonly TimeoutRule[]
}

/**
 * Turn the output of `batch_check.py --events` into the state of each problem.
 * @param names - name of each problem by its canonical directory.
 * @returns a listener for stdout, however it is split into chunks.
 */
export function checkListener(batch: BatchRunner, names: ReadonlyMap<string, string>, steps: readonly BatchStep[]): (chunk: string) => void {
  const results = new Map<string, Map<BatchStep, CheckEvent>>()
  let rest = ''
  const receive = (event: CheckEvent): void => {
    const name = names.get(event.dir)
    if (name === undefined) return
    const own = results.get(name) ?? new Map<BatchStep, CheckEvent>()
    results.set(name, own)
    if (event.status !== undefined) {
      if (!own.has(event.step)) batch.update({ done: batch.job!.done + 1 })
      own.set(event.step, event)
    }
    const found = [...own.values()]
    const failed = found.some(({ status }) => status === '未通过' || status === '无法运行')
    const open = found.some(({ status, unfinished }) => status === '待复测' || status === '缺少' || unfinished)
    const running = event.status === undefined
    const timeouts = own.get('verify')?.timeouts ?? []
    const message = found.map((one) => describe(one)).join('；')
    batch.update({ step: event.step })
    batch.item(name, {
      status: failed ? 'failed' : running ? 'running' : own.size < steps.length ? 'waiting' : open ? 'warn' : 'ok',
      message: running ? [message, `正在${BATCH_STEPS[event.step]}`].filter((text) => text !== '').join('；') : message,
      ...(timeouts.length === 0 ? {} : { timeouts }),
    })
  }
  return (chunk) => {
    const lines = (rest + chunk).split(/\r?\n/)
    rest = lines.pop()!
    for (const line of lines) {
      if (!line.startsWith('[event] ')) continue
      let event: CheckEvent
      try {
        event = JSON.parse(line.slice('[event] '.length)) as CheckEvent
      } catch {
        continue // A damaged line only loses a little progress; an exception here would end the host.
      }
      receive(event)
    }
  }
}

function describe({ step, status, message, warnings = 0, reused }: CheckEvent): string {
  const label = BATCH_STEPS[step]
  if (status === '通过') return `${label}通过${reused === true ? '（没有改动，沿用上次结果）' : ''}${warnings === 0 ? '' : `，${warnings} 条提醒`}`
  return `${label}${status === '缺少' ? '没有做' : status}${message ? `：${message}` : ''}`
}

/** Smallest and largest number of problems handled at once. */
export const BATCH_JOBS = [1, 256] as const

/** Whether a value can be saved as the number of problems handled at once. */
export function isBatchJobs(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= BATCH_JOBS[0] && (value as number) <= BATCH_JOBS[1]
}

/** What the user chose for batches, and for the list of knowledge points that has batches of its own. */
export interface BatchSettings {
  /** Where batch operations appear; the bar unless the user changed it. */
  readonly batchView: BatchView
  /** Beside the list unless the user changed it. */
  readonly topicView: TopicView
  /** Problems handled at once, also read by `default_jobs` in `generator/batch_check.py`; `null` for one per processor core. */
  readonly batchJobs: number | null
}

/** The saved choices; anything missing or invalid gets its default. */
export function readBatchSettings(homeDir: string): BatchSettings {
  let saved: Record<string, unknown> = {}
  try {
    const value: unknown = JSON.parse(readFileSync(join(homeDir, 'panel.json'), 'utf8'))
    if (typeof value === 'object' && value !== null) saved = value as Record<string, unknown>
  } catch { /* never changed, or damaged */ }
  return { batchView: saved.batchView === 'page' ? 'page' : 'bar', topicView: saved.topicView === 'top' ? 'top' : 'side', batchJobs: isBatchJobs(saved.batchJobs) ? saved.batchJobs : null }
}

/** Change some of the choices; the values must be valid. */
export function saveBatchSettings(homeDir: string, change: Partial<BatchSettings>): void {
  const next = { ...readBatchSettings(homeDir), ...change }
  mkdirSync(homeDir, { recursive: true })
  const file = join(homeDir, 'panel.json')
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temporary, file)
}
