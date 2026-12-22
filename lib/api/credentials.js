/** 进程环境变量，叠加一层只存在于内存的值。 */
export class ProcessCredentials {
    entered = new Map();
    async describe(name) {
        if (this.entered.has(name))
            return { configured: true, source: 'memory' };
        return process.env[name] ? { configured: true, source: 'env' } : { configured: false };
    }
    async resolve(name) {
        return this.entered.get(name) ?? (process.env[name] || undefined);
    }
    async set(name, value) {
        this.entered.set(name, value);
    }
    async unset(name) {
        this.entered.delete(name);
    }
}
//# sourceMappingURL=credentials.js.map