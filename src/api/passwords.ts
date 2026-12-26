/**
 * OJ passwords the user asked to remember. The operating system keeps them, through `password_vault.py`: DPAPI on
 * Windows, the login keychain on macOS, the GNOME keyring on Linux, only when it is encrypted.
 *
 * @module @muyangplus/algohone/api/passwords
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import type { CommandResult, RememberProblem } from './contract.js'

/** Runs `password_vault.py`. */
type RunVault = (args: readonly string[], env: NodeJS.ProcessEnv) => Promise<CommandResult>

const keyringFolder = (): string => join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'keyrings')

/** Contents of the GNOME keyring files, by file name. */
function keyrings(): Map<string, string> {
  const folder = keyringFolder()
  try {
    return new Map(readdirSync(folder).filter((file) => file.endsWith('.keyring')).map((file) => [file, readFileSync(join(folder, file), 'latin1')]))
  } catch {
    return new Map()
  }
}

/** Name of the keyring that takes new passwords, empty when none was chosen yet. */
function defaultKeyring(): string {
  try {
    return readFileSync(join(keyringFolder(), 'default'), 'utf8').trim()
  } catch {
    return ''
  }
}

/** Whether a keyring file is plain text. Encrypted ones start with `GnomeKeyring`. */
const isPlain = (text: string): boolean => text.startsWith('[')

export class PasswordVault {
  /**
   * @param file - lists the remembered names, and on Windows holds the encrypted passwords.
   * @param run - runs the script.
   */
  constructor(private readonly file: string, private readonly run: RunVault) {}

  /**
   * What is known to keep this computer from remembering passwords, without asking the operating system. `null` is no
   * promise: `set` makes the real check.
   */
  problem(): RememberProblem | null {
    if (process.platform === 'win32' || process.platform === 'darwin') return null
    if (!(process.env.PATH ?? '').split(delimiter).some((dir) => dir !== '' && existsSync(join(dir, 'secret-tool')))) return 'missing'
    const files = keyrings()
    const standard = files.get(`${defaultKeyring()}.keyring`)
    const used = standard === undefined ? [...files.values()] : [standard]
    return used.length > 0 && used.every(isPlain) ? 'unencrypted' : null
  }

  /** Whether a password is remembered under this name; does not ask the operating system. */
  has(name: string): boolean {
    try {
      return Object.hasOwn(JSON.parse(readFileSync(this.file, 'utf8')) as object, name)
    } catch {
      return false
    }
  }

  /**
   * Names of the passwords that sit readable in an unencrypted keyring file. Versions before the encryption check put
   * them there, and could also lose track of them when deleting failed.
   */
  exposed(): string[] {
    if (process.platform !== 'linux') return []
    return [...new Set([...keyrings().values()].filter(isPlain).flatMap((text) => text.match(/\bAHO_LOGIN_[0-9A-F]{24}\b/g) ?? []))]
  }

  async get(name: string): Promise<string> {
    const { stdout } = await this.act('get', name)
    return JSON.parse(stdout.slice(stdout.indexOf('[password] ') + '[password] '.length)) as string
  }

  async set(name: string, password: string): Promise<void> {
    await this.act('set', name, { AHO_VAULT_VALUE: password })
  }

  async delete(name: string): Promise<void> {
    if (this.has(name) || this.exposed().includes(name)) await this.act('delete', name)
  }

  private async act(action: 'get' | 'set' | 'delete', name: string, env: NodeJS.ProcessEnv = {}): Promise<CommandResult> {
    const result = await this.run([action, name, '--file', this.file], env)
    if (!result.ok) throw new Error(/^\[error\] (.+)$/m.exec(result.stderr)?.[1]?.trim() ?? '系统没有回应')
    return result
  }
}
