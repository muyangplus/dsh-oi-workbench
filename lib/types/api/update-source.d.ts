import type { ReleaseNote, UpdateSettings } from './contract.js';
import type { Lines } from './lines.js';
/** 两个来源的原地址。 */
export declare const UPSTREAM: {
    npm: string;
    github: string;
};
/** Release 中说明最新版本的附件，由 `tools/release_assets.mjs` 生成。改名前的版本找的是 `update.tgz`，它们不认新包名的签名，所以不能同名。 */
export declare const UPDATE_ASSET = "algohone-update.tgz";
/** npm 官方源的签名公钥，来自 registry.npmjs.org/-/npm/v1/keys。 */
export declare const NPM_KEYS: {
    readonly keyid: string;
    readonly key: string;
}[];
/**
 * 一条可以尝试的线路。`id` 与线路清单一致，例如 `npm`、`github/gh-proxy.com`；`trusted` 表示用户自己指定的 npm 源。
 * GitHub 线路的 `releases` 是替代 {@link UPSTREAM} 中 Release 地址的部分。
 */
export type Origin = {
    readonly kind: 'npm';
    readonly id: string;
    readonly label: string;
    readonly registry?: string;
    readonly trusted?: boolean;
} | {
    readonly kind: 'github';
    readonly id: string;
    readonly label: string;
    readonly releases: string;
};
/** 一次查询的结果。 */
export interface Release {
    readonly version: string;
    /** 安装包的 sha512 摘要，下载后据此核对。 */
    readonly integrity: string;
    /** 摘要是否有 npm 官方的签名，或与官方源一致。 */
    readonly verified: boolean;
}
/** 更新来源：`auto` 在各来源之间自动选择。 */
export declare const UPDATE_SOURCES: readonly ["auto", "npm", "github"];
export type UpdateSource = typeof UPDATE_SOURCES[number];
/** 来源与它的镜像。镜像属于所选的来源；来源为 `auto` 时镜像也只能是 `auto`。 */
export type Route = Pick<UpdateSettings, 'source' | 'mirror'>;
export declare function isUpdateSource(value: unknown): value is UpdateSource;
/** 校验镜像：`auto`、`direct`、镜像代号或镜像地址，来源为 npm 时还有 `npm-config`。代号是否存在由线路清单决定。 */
export declare function normalizeMirror(source: UpdateSource, input: string): string;
/**
 * 解析命令行给出的来源。0.7.0 及更早的版本把 npm 的各个镜像也当作来源，这些写法仍然接受，
 * 换成来源 npm 与对应的镜像。
 */
export declare function parseSource(input: string): {
    readonly source: UpdateSource;
    readonly mirror?: string;
};
/** 把 0.7.0 及更早的版本保存的设置换成来源与镜像，保持原来的下载地址不变。 */
export declare function upgradeRoute(source: string, mirror: string): Route;
/** 校验代理地址；空字符串表示沿用 npm 配置与系统环境变量。 */
export declare function normalizeProxy(input: string): string;
/** 某个来源可以选择的镜像。 */
export declare function mirrorsOf(lines: Lines, source: keyof typeof UPSTREAM): {
    readonly id: string;
    readonly name: string;
}[];
/**
 * 按设置列出可以使用的线路，直连在前。自动选择时，用户 npm 配置里的源放在最后，供只能使用内部源的网络使用。
 * 指定了一条线路时只使用它；它已经不在清单里时报错，不自行更换。
 */
export declare function originsOf({ source, mirror }: Route, lines: Lines): Origin[];
/** 安装包在一条线路上的地址，用于测速；由 npm 配置决定的源没有固定地址。 */
export declare function packageUrl(origin: Origin, version: string): string | undefined;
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
