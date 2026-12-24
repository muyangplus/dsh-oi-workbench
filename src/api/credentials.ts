/**
 * OJ 凭据的读取与保存。连接档案只记录凭据名，值由这里按名字取用，绝不写入系统自己的文件。
 *
 * DeepSeek Harness 内使用它的凭据服务；独立面板与 MCP 服务使用进程环境变量，
 * 面板里输入的值只留在本进程内存中。
 *
 * @module @muyangplus/algohone/api/credentials
 */
import type { CredentialStatus } from './contract.js'

export interface CredentialStore {
  describe(name: string): Promise<CredentialStatus>
  resolve(name: string): Promise<string | undefined>
  set(name: string, value: string): Promise<void>
  unset(name: string): Promise<void>
}

/** 进程环境变量，叠加一层只存在于内存的值。 */
export class ProcessCredentials implements CredentialStore {
  private readonly entered = new Map<string, string>()

  async describe(name: string): Promise<CredentialStatus> {
    if (this.entered.has(name)) return { configured: true, source: 'memory' }
    return process.env[name] ? { configured: true, source: 'env' } : { configured: false }
  }

  async resolve(name: string): Promise<string | undefined> {
    return this.entered.get(name) ?? (process.env[name] || undefined)
  }

  async set(name: string, value: string): Promise<void> {
    this.entered.set(name, value)
  }

  async unset(name: string): Promise<void> {
    this.entered.delete(name)
  }
}
