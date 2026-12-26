import type { CommandResult, RememberProblem } from './contract.js';
/** Runs `password_vault.py`. */
type RunVault = (args: readonly string[], env: NodeJS.ProcessEnv) => Promise<CommandResult>;
export declare class PasswordVault {
    private readonly file;
    private readonly run;
    /**
     * @param file - lists the remembered names, and on Windows holds the encrypted passwords.
     * @param run - runs the script.
     */
    constructor(file: string, run: RunVault);
    /**
     * What is known to keep this computer from remembering passwords, without asking the operating system. `null` is no
     * promise: `set` makes the real check.
     */
    problem(): RememberProblem | null;
    /** Whether a password is remembered under this name; does not ask the operating system. */
    has(name: string): boolean;
    /**
     * Names of the passwords that sit readable in an unencrypted keyring file. Versions before the encryption check put
     * them there, and could also lose track of them when deleting failed.
     */
    exposed(): string[];
    get(name: string): Promise<string>;
    set(name: string, password: string): Promise<void>;
    delete(name: string): Promise<void>;
    private act;
}
export {};
