/**
 * OJ 凭据的读取与保存。连接档案只记录凭据名，值由这里按名字取用，绝不写入系统自己的文件。
 *
 * DeepSeek Harness 内使用它的凭据服务；独立面板与 MCP 服务使用进程环境变量，
 * 面板里输入的值只留在本进程内存中。
 *
 * @module @muyangplus/dsh-oi-workbench/api/credentials
 */
import type { CredentialStatus } from './contract.js';
export interface CredentialStore {
    describe(name: string): Promise<CredentialStatus>;
    resolve(name: string): Promise<string | undefined>;
    set(name: string, value: string): Promise<void>;
    unset(name: string): Promise<void>;
}
/** 进程环境变量，叠加一层只存在于内存的值。 */
export declare class ProcessCredentials implements CredentialStore {
    private readonly entered;
    describe(name: string): Promise<CredentialStatus>;
    resolve(name: string): Promise<string | undefined>;
    set(name: string, value: string): Promise<void>;
    unset(name: string): Promise<void>;
}
