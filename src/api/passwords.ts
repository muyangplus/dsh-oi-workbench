/**
 * OJ passwords the user asked to remember. The operating system keeps them, through `password_vault.py`: DPAPI on
 * Windows, the login keychain on macOS, the desktop keyring on Linux.
 *
 * @module @muyangplus/algohone/api/passwords
 */
import { existsSync, readFileSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import type { CommandResult } from './contract.js'

/** Runs `password_vault.py`. */
type RunVault = (args: readonly string[], env: NodeJS.ProcessEnv) => Promise<CommandResult>

export class PasswordVault {
  /**
   * @param file - lists the remembered names, and on Windows holds the encrypted passwords.
   * @param run - runs the script.
   */
  constructor(private readonly file: string, private readonly run: RunVault) {}

  /** Whether this computer has somewhere to keep passwords. */
  available(): boolean {
    if (process.platform === 'win32' || process.platform === 'darwin') return true
    return (process.env.PATH ?? '').split(delimiter).some((dir) => dir !== '' && existsSync(join(dir, 'secret-tool')))
  }

  /** Whether a password is remembered under this name; does not ask the operating system. */
  has(name: string): boolean {
    try {
      return Object.hasOwn(JSON.parse(readFileSync(this.file, 'utf8')) as object, name)
    } catch {
      return false
    }
  }

  async get(name: string): Promise<string> {
    const { stdout } = await this.act('get', name)
    return JSON.parse(stdout.slice(stdout.indexOf('[password] ') + '[password] '.length)) as string
  }

  async set(name: string, password: string): Promise<void> {
    await this.act('set', name, { AHO_VAULT_VALUE: password })
  }

  async delete(name: string): Promise<void> {
    if (this.has(name)) await this.act('delete', name)
  }

  private async act(action: 'get' | 'set' | 'delete', name: string, env: NodeJS.ProcessEnv = {}): Promise<CommandResult> {
    const result = await this.run([action, name, '--file', this.file], env)
    if (!result.ok) throw new Error(/^\[error\] (.+)$/m.exec(result.stderr)?.[1]?.trim() ?? '系统没有回应')
    return result
  }
}
