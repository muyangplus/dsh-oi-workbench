/** 正式的清单地址。 */
export declare const LINES: {
    url: string;
};
/** 清单中地址的写法：https、正经域名，不带账号、端口与参数；镜像地址以占位符结尾。 */
export declare const RULES: {
    base: RegExp;
    mirror: RegExp;
    host: RegExp;
    protocols: string[];
};
/** 测速参数：默认值、下限、上限。超出范围时用默认值。 */
declare const PROBE: {
    readonly bytes: readonly [262144, 65536, 1048576];
    readonly timeout_ms: readonly [5000, 1000, 20000];
    readonly ttl_hours: readonly [24, 1, 168];
    readonly min_bytes_per_second: readonly [20480, 1024, 1048576];
    readonly slow_seconds: readonly [15, 5, 60];
    readonly rest_minutes: readonly [60, 5, 1440];
};
export type Probe = Readonly<Record<keyof typeof PROBE, number>>;
interface Mirror {
    readonly id: string;
    readonly name: string;
    /** 每种类型的地址写法，`{url}` 换成整个原地址，`{path}` 换成原地址去掉开头后剩下的部分。 */
    readonly urls: Readonly<Record<string, string>>;
}
interface Source {
    readonly id: string;
    readonly name: string;
    /** 每种类型的原地址开头。 */
    readonly bases: Readonly<Record<string, string>>;
    readonly mirrors: readonly Mirror[];
}
export interface Lines {
    readonly version: number;
    readonly sources: readonly Source[];
    readonly probe: Probe;
}
/** 一条线路。直连的编号是来源的代号，镜像的编号是“来源/镜像”。 */
export interface Way {
    readonly id: string;
    readonly name: string;
    readonly url: string;
}
export declare function isMirrorCode(value: string): boolean;
/** 解析清单。多余的键忽略，写错的镜像只跳过它自己；整份不能识别时抛出错误。 */
export declare function readLines(text: string): Lines;
/** 选用哪一份清单：刚取得的优先；没有时，在保存的与内置的之间用版本较新的。全都不能用时只剩直连。 */
export declare function bestLines(fetched: string | undefined, kept: readonly (string | undefined)[]): Lines;
/** 列出线路，按清单中的先后。`urls` 是同一个文件在各个来源的原地址；清单里没有的来源只有直连。 */
export declare function waysOf(lines: Lines, urls: Readonly<Record<string, string>>): Way[];
/** 按来源与镜像两项设置留下可用的线路。来源为自动或没有镜像的官网时不看镜像；没有符合的线路时为空。 */
export declare function chooseWays(ways: readonly Way[], source: string, mirror: string): Way[];
/** 按测得的速度（字节每秒，0 为不通）排列。相差不到两成按清单的先后；没测通的不丢掉，按清单的先后排在最后。 */
export declare function orderWays<T extends {
    readonly id: string;
}>(ways: readonly T[], speeds: Readonly<Record<string, number>>): T[];
export interface Fetched {
    readonly status: number;
    readonly etag?: string;
    readonly body: Buffer;
}
/**
 * 读取一个地址，最多 `limit` 字节，够了就断开。只跟随到 https 的跳转。
 * @param proxyFor - 访问某个地址时使用的代理，不用代理时为 `undefined`。
 * @param partial - 到时间还没有读完时，返回已经读到的部分，而不是报错。
 */
export declare function fetchBytes(url: string, options: {
    readonly headers?: Readonly<Record<string, string>>;
    readonly limit: number;
    readonly timeout: number;
    readonly proxyFor: (url: URL) => string | undefined;
    readonly partial?: boolean;
}): Promise<Fetched>;
/** 测量各条线路的速度，最多同时 4 条。 */
export declare function measureAll(targets: readonly {
    readonly id: string;
    readonly url: string;
}[], probe: Probe, proxyFor: (url: URL) => string | undefined): Promise<Record<string, number>>;
/** 按系统环境变量决定代理，规则与 curl、npm 相同。 */
export declare function environmentProxy(url: URL): string | undefined;
export {};
