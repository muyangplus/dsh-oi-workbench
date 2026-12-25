/**
 * Running the bundled tools as child processes: captured output, timeouts, and the search for Python.
 *
 * @module @muyangplus/algohone/api/command
 */
import { execFile, spawn, spawnSync } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { closeSync, openSync } from 'node:fs'
import { readFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { CommandResult } from './contract.js'
import { setting } from './legacy.js'

/** Timeout of every spawned Python tool, in milliseconds. */
export const COMMAND_TIMEOUT_MS = 120_000

/** Kept tail length of each captured stream, to bound host memory. */
const MAX_OUTPUT_CHARS = 200_000

/**
 * Keep the tail of an oversized captured stream and mark the elision.
 * @param text - captured output.
 * @returns text no longer than {@link MAX_OUTPUT_CHARS}.
 */
function truncate(text: string): string {
  if (text.length <= MAX_OUTPUT_CHARS) return text
  return `…(输出过长，已截断前 ${text.length - MAX_OUTPUT_CHARS} 字符)\n${text.slice(-MAX_OUTPUT_CHARS)}`
}

/** How to run one command. */
export interface RunOptions {
  readonly cwd?: string
  readonly timeoutMs?: number
  readonly env?: NodeJS.ProcessEnv
  /** Receives stdout as it arrives; not called when output is captured through files. */
  readonly onStdout?: (chunk: string) => void
  /** Asks the command to end early; the result arrives once it has cleaned up and exited. */
  readonly stop?: AbortSignal
}

/** End a command when its {@link RunOptions.stop} fires. Windows has no signals, so its whole process tree is ended. */
function endOnStop(child: ChildProcess, stop: AbortSignal | undefined): void {
  if (stop === undefined) return
  const end = (): void => {
    if (process.platform === 'win32' && child.pid !== undefined) spawn('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore', windowsHide: true }).on('error', () => child.kill())
    else child.kill()
  }
  if (stop.aborted) end()
  else {
    stop.addEventListener('abort', end, { once: true })
    child.once('close', () => stop.removeEventListener('abort', end))
  }
}

/**
 * Assemble one {@link CommandResult} from an execFile-shaped outcome.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param startedAt - epoch milliseconds when the run started.
 * @param timeout - enforced timeout, reported on a timeout failure.
 * @param error - execFile error, or `null` on success.
 * @param stdout - captured standard output.
 * @param stderr - captured standard error.
 * @returns the normalized command result.
 */
function commandResult(
  command: string,
  args: readonly string[],
  startedAt: number,
  timeout: number,
  error: Error | null,
  stdout: string,
  stderr: string,
): CommandResult {
  const timedOut = error !== null
    && ((error as NodeJS.ErrnoException & { killed?: boolean }).killed === true
      // `signal` is null, not undefined, when the command simply exited with a non-zero code.
      || typeof (error as NodeJS.ErrnoException & { signal?: string | null }).signal === 'string')
  const rawCode = (error as NodeJS.ErrnoException | null)?.code
  const exitCode = error === null ? 0 : typeof rawCode === 'number' ? rawCode : -1
  let errText = stderr
  if (timedOut) errText += `\n[timeout] 命令超过 ${timeout}ms 被终止`
  else if (error !== null && errText.trim() === '') errText = error.message
  return {
    ok: error === null,
    exitCode,
    stdout: truncate(stdout),
    stderr: truncate(errText),
    durationMs: Date.now() - startedAt,
    argv: [command, ...args],
  }
}

/**
 * Whether a spawn failure means the host forbids piped stdio.
 *
 * The DSH Windows sandbox denies pipe creation for child processes, so
 * `execFile` — which always pipes — fails with `EPERM` before the program ever
 * starts. That is the documented sandbox boundary, not a tool failure, so the
 * capture moves to regular files instead.
 * @param error - the spawn/execFile failure.
 * @returns whether the fallback capture should be attempted.
 */
function isPipeDenial(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null | undefined)?.code
  return code === 'EPERM' || code === 'EACCES'
}

/**
 * Run one command with regular-file capture instead of pipes.
 *
 * Identical contract to the `execFile` path (argv, timeout, truncation), but the
 * child writes standard output and standard error into session temp files that
 * are read back and removed afterwards.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param options - working directory and timeout.
 * @param startedAt - epoch milliseconds when the run started.
 * @returns the captured result.
 */
function runCommandWithFiles(
  command: string,
  args: readonly string[],
  options: RunOptions,
  startedAt: number,
): Promise<CommandResult> {
  const timeout = options.timeoutMs ?? COMMAND_TIMEOUT_MS
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const stdoutFile = join(tmpdir(), `aho-${token}.out`)
  const stderrFile = join(tmpdir(), `aho-${token}.err`)
  return (async (): Promise<CommandResult> => {
    let stdoutFd: number
    let stderrFd: number
    try {
      stdoutFd = openSync(stdoutFile, 'w')
      stderrFd = openSync(stderrFile, 'w')
    } catch (error) {
      return commandResult(command, args, startedAt, timeout, error instanceof Error ? error : new Error(String(error)), '', '')
    }
    return await new Promise<CommandResult>((resolveResult) => {
      let settled = false
      let timedOut = false
      let spawnError: Error | null = null
      const releaseFiles = async (): Promise<[string, string]> => {
        try { closeSync(stdoutFd) } catch { /* already closed */ }
        try { closeSync(stderrFd) } catch { /* already closed */ }
        const stdoutText = await readFile(stdoutFile, 'utf8').catch(() => '')
        const stderrText = await readFile(stderrFile, 'utf8').catch(() => '')
        await unlink(stdoutFile).catch(() => undefined)
        await unlink(stderrFile).catch(() => undefined)
        return [stdoutText, stderrText]
      }
      let child: ReturnType<typeof spawn>
      try {
        child = spawn(command, [...args], {
          ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
          env: options.env ?? process.env,
          stdio: ['ignore', stdoutFd, stderrFd],
          windowsHide: true,
        })
      } catch (error) {
        const spawnFailure = error instanceof Error ? error : new Error(String(error))
        void releaseFiles().then(([stdoutText, stderrText]) => {
          resolveResult(commandResult(command, args, startedAt, timeout, spawnFailure, stdoutText, stderrText))
        })
        return
      }
      endOnStop(child, options.stop)
      const timer = setTimeout(() => {
        timedOut = true
        child.kill()
      }, timeout)
      const finish = async (exitCode: number | null): Promise<void> => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        const [stdoutText, stderrText] = await releaseFiles()
        if (timedOut) {
          const timeoutError = Object.assign(new Error(`命令超过 ${timeout}ms`), { killed: true }) as Error & { killed: true }
          resolveResult(commandResult(command, args, startedAt, timeout, timeoutError, stdoutText, stderrText))
          return
        }
        if (spawnError !== null) {
          resolveResult(commandResult(command, args, startedAt, timeout, spawnError, stdoutText, stderrText))
          return
        }
        if (exitCode !== null && exitCode !== 0) {
          const exitError = Object.assign(new Error(`命令退出码 ${exitCode}`), { code: exitCode }) as Error & { code: number }
          resolveResult(commandResult(command, args, startedAt, timeout, exitError, stdoutText, stderrText))
          return
        }
        resolveResult(commandResult(command, args, startedAt, timeout, null, stdoutText, stderrText))
      }
      child.once('error', (error) => {
        spawnError = error
        void finish(null)
      })
      child.once('close', (code) => {
        void finish(code)
      })
    })
  })()
}

/**
 * Run one command asynchronously and capture its bounded output.
 *
 * Prefers `execFile`; when the host denies piped stdio (see
 * {@link isPipeDenial}) the same command is captured through temp files, so the
 * panel keeps working inside a confined sandbox.
 * @param command - executable name or path.
 * @param args - argv after the executable.
 * @param options - working directory and timeout.
 * @returns the captured result; never rejects for a non-zero exit or a timeout.
 */
export function runCommand(command: string, args: readonly string[], options: RunOptions = {}): Promise<CommandResult> {
  const timeout = options.timeoutMs ?? COMMAND_TIMEOUT_MS
  const startedAt = Date.now()
  return new Promise<CommandResult>((resolveResult) => {
    const fallback = (): void => {
      void runCommandWithFiles(command, args, options, startedAt).then(resolveResult)
    }
    const finish = (error: Error | null, stdout: string, stderr: string): void => {
      resolveResult(commandResult(command, args, startedAt, timeout, error, stdout, stderr))
    }
    try {
      const child = execFile(
        command,
        [...args],
        {
          ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
          env: options.env ?? process.env,
          timeout,
          maxBuffer: 8 * 1024 * 1024,
          encoding: 'utf8',
          windowsHide: true,
        },
        (error, stdout, stderr) => {
          if (error !== null && isPipeDenial(error)) {
            fallback()
            return
          }
          finish(error, String(stdout ?? ''), String(stderr ?? ''))
        },
      )
      endOnStop(child, options.stop)
      if (options.onStdout !== undefined) child.stdout?.on('data', options.onStdout)
    } catch (error) {
      if (isPipeDenial(error)) {
        fallback()
        return
      }
      finish(error instanceof Error ? error : new Error(String(error)), '', '')
    }
  })
}

/**
 * Find a Python 3 command. Most Linux and macOS systems only have `python3`; on
 * Windows `python3` is often the Store placeholder.
 * @returns the first candidate that runs, or the preferred name when none does.
 */
export function findPython(): string {
  const chosen = setting('AHO_PYTHON')
  if (chosen) return chosen
  const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']
  return candidates.find((name) => spawnSync(name, ['--version'], { stdio: 'ignore', windowsHide: true }).status === 0) ?? candidates[0]!
}
