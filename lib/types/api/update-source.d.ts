import type { ReleaseNote, UpdateSettings } from './contract.js';
/** Release 中说明最新版本的附件，由 `tools/release_assets.mjs` 生成。改名前的版本找的是 `update.tgz`，它们不认新包名的签名，所以不能同名。 */
export declare const UPDATE_ASSET = "algohone-update.tgz";
/** 可以用名字选择的 npm 源；`npm-config` 不指定源，由用户的 npm 配置决定。 */
export declare const NPM_SOURCES: Record<string, {
    readonly label: string;
    readonly registry?: string;
}>;
/** 可以用名字选择的 GitHub 镜像，按自动尝试的顺序排列。用法都是把完整的 GitHub 地址接在后面。 */
export declare const GITHUB_MIRRORS: Record<string, string>;
/** npm 官方源的签名公钥，来自 registry.npmjs.org/-/npm/v1/keys。 */
export declare const NPM_KEYS: {
    readonly keyid: string;
    readonly key: string;
}[];
/** 一个可以尝试的来源。`prefix` 是 GitHub 地址前面的镜像地址，直连时为空。 */
export type Origin = {
    readonly kind: 'npm';
    readonly label: string;
    readonly registry?: string;
} | {
    readonly kind: 'github';
    readonly label: string;
    readonly prefix: string;
};
/** 一次查询的结果。 */
export interface Release {
    readonly version: string;
    /** 安装包的 sha512 摘要，下载后据此核对。 */
    readonly integrity: string;
    /** 摘要是否有 npm 官方的签名，或与官方源一致。 */
    readonly verified: boolean;
}
/** 校验更新来源：`auto`、`github`、npm 源的名称，或 npm 源地址。 */
export declare function normalizeSource(input: string): string;
/** 校验 GitHub 镜像：`auto`、`direct`、镜像名称，或镜像地址。 */
export declare function normalizeMirror(input: string): string;
/** 校验代理地址；空字符串表示沿用 npm 配置与系统环境变量。 */
export declare function normalizeProxy(input: string): string;
/**
 * 按设置列出要依次尝试的来源。
 * 自动选择只使用 npm 与 GitHub 自己的服务和 npmmirror；第三方 GitHub 镜像在用户选择 GitHub 后才会使用。
 */
export declare function originsOf({ source, mirror }: UpdateSettings): Origin[];
export interface RunResult {
    readonly ok: boolean;
    readonly stdout: string;
    readonly stderr: string;
}
/** 运行一个命令并收集输出。Windows 上 npm 是 .cmd 脚本，只能经 shell 启动，参数需要自行加引号。 */
export declare function run(command: string, args: readonly string[], options: {
    readonly cwd: string;
    readonly timeout: number;
    readonly env?: NodeJS.ProcessEnv;
}): Promise<RunResult>;
/** 从命令输出里取出一行可读的原因。 */
export declare function failure(result: RunResult): string;
/** 从 npm 或 npx 脚本启动时，npm 会把当时的包名与命令留在环境变量里，不能带进新的 npm。 */
export declare function npmEnv(): NodeJS.ProcessEnv;
/**
 * 核对 npm 官方的签名。
 * @returns 有内置公钥对应的有效签名时为 `true`；没有这样的签名时为 `false`。
 * @throws 签名存在但与内容不符。
 */
export declare function checkSignature(version: string, integrity: string, signatures: unknown): boolean;
/** 读取 npm 安装包里的 `package.json`。 */
export declare function packedManifest(data: Buffer): Record<string, unknown>;
/** 使用某一组设置访问来源。 */
export declare class SourceClient {
    private readonly dir;
    private readonly settings;
    /**
     * @param dir - 下载目录，也是命令的工作目录。
     * @param settings - 更新设置。
     */
    constructor(dir: string, settings: UpdateSettings);
    /**
     * 查询最新版本。测试通道同时查询正式版与测试版，取较新的一个，所以测试版转正后会自动换成正式版。
     * @param origin - 要查询的来源。
     * @param probe - 失败后还有其他来源时为 `true`，缩短等待。
     * @param since - 返回日志的起点；`undefined` 表示不需要日志。
     */
    latest(origin: Origin, probe: boolean, since: (version: string) => string | undefined): Promise<Release & {
        readonly notes: readonly ReleaseNote[];
    }>;
    /** 下载一个版本的安装包，并核对摘要。 */
    download(origin: Origin, { version, integrity }: Release): Promise<Buffer>;
    /** 整理并校验来源给出的版本信息。`strict` 时没有可信依据就拒绝。 */
    private release;
    private view;
    /** 用 `npm pack` 下载一个安装包；它不解压，也不运行包里的脚本。 */
    private pack;
    private registryFlags;
    private networkFlags;
}
/** 安装包是否与摘要一致。 */
export declare function matches(data: Buffer, integrity: string): boolean;
/**
 * 在本机临时提供一个只含这一个安装包的 npm 源，供 npm 与 pnpm 安装。
 *
 * 这样装进去的就是已经校验过的那一份，而安装记录仍是普通的版本号，与直接从 npm 安装没有区别。
 * 其他包不受影响，仍走用户自己的源。
 */
export declare function withLocalRegistry<T>(version: string, data: Buffer, task: (flag: string) => Promise<T>): Promise<T>;
