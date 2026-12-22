/**
 * 从工具的文本结果中取出对话内卡片要显示的内容。
 *
 * 卡片只依赖文本，因此不支持卡片的客户端收到的结果与之前完全相同。
 * 本模块同时打包进浏览器，不能引用 Node 与第三方库。
 *
 * @module @muyangplus/oi-workbench/card-report
 */
export function parseProgress(line) {
    const match = /^(.+?) {2}([■□]+) \d+\/\d+ {2}(?:已完成|待完成：(.+))$/.exec(line);
    if (match === null)
        return undefined;
    return { name: match[1], done: [...match[2]].map((mark) => mark === '■'), pending: match[3]?.split('、') ?? [] };
}
export function parseReport(text) {
    const [message = '', ...rest] = text.split('\n');
    const cases = [];
    const subtasks = [];
    const notes = [];
    let score;
    for (const line of rest) {
        const subtask = /^\s*\[subtask (\d+)\] (\S+) \+(\d+)/.exec(line);
        const test = /^\s*\[\d+\] (.+?): ([A-Z]+)(?: \+\d+)? \((.*?)\)?$/.exec(line);
        const note = /^\s*\[(error|warn|note)\] (.+)$/.exec(line);
        if (subtask !== null)
            subtasks.push(`子任务 ${subtask[1]}：${subtask[2]}，${subtask[3]} 分`);
        else if (test !== null)
            cases.push({ name: test[1], verdict: test[2], detail: test[3] });
        else if (note !== null)
            notes.push({ level: note[1], text: note[2] });
        score = /^\[result\] (\d+\/\d+)/.exec(line)?.[1] ?? score;
    }
    const natural = new Intl.Collator('en', { numeric: true });
    cases.sort((a, b) => natural.compare(a.name, b.name));
    return {
        message,
        log: rest.join('\n').trim(),
        ...(score === undefined ? {} : { score }),
        cases,
        subtasks,
        notes,
        truncated: rest.some((line) => line.startsWith('…（已省略前 ')),
    };
}
//# sourceMappingURL=card-report.js.map