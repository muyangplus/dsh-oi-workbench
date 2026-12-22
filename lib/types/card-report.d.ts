/**
 * 从工具的文本结果中取出对话内卡片要显示的内容。
 *
 * 卡片只依赖文本，因此不支持卡片的客户端收到的结果与之前完全相同。
 * 本模块同时打包进浏览器，不能引用 Node 与第三方库。
 *
 * @module @muyangplus/oi-workbench/card-report
 */
/** 一道题的进度，由 `progressLine` 的一行文本还原。 */
export interface CardProgress {
    readonly name: string;
    /** 按出题顺序排列的各阶段是否完成。 */
    readonly done: readonly boolean[];
    readonly pending: readonly string[];
}
export interface CardCase {
    readonly name: string;
    readonly verdict: string;
    readonly detail: string;
}
export interface CardReport {
    /** 第一行，一句话结论。 */
    readonly message: string;
    /** 结论之后的完整输出。 */
    readonly log: string;
    readonly score?: string;
    readonly cases: readonly CardCase[];
    readonly subtasks: readonly string[];
    /** 错误、警告与需要手动处理的事项。 */
    readonly notes: readonly {
        readonly level: 'error' | 'warn' | 'note';
        readonly text: string;
    }[];
    /** 输出过长，开头部分没有传给客户端。 */
    readonly truncated: boolean;
}
export declare function parseProgress(line: string): CardProgress | undefined;
export declare function parseReport(text: string): CardReport;
