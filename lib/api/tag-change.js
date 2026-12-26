import { foldTopic, MAX_DIFFICULTY, topicResolver } from './pick.js';
/** Longest name of a knowledge point. */
const MAX_NAME = 40;
/** The tags outside the list, the most used first. */
export function unlistedTags(problems, topics) {
    const known = new Set(topics.flatMap((topic) => [topic.name, ...topic.aliases]).map(foldTopic));
    const found = new Map();
    for (const problem of problems) {
        for (const tag of problem.badges.tags) {
            const key = foldTopic(tag);
            if (key === '' || known.has(key))
                continue;
            const entry = found.get(key) ?? { tag: tag.trim(), problems: new Set() };
            entry.problems.add(problem);
            found.set(key, entry);
        }
    }
    return [...found.values()].map(({ tag, problems: own }) => ({ tag, problems: [...own] })).sort((a, b) => b.problems.length - a.problems.length);
}
/** Write names over a tag. A name the problem has already, in any spelling, is not added again. */
export function replaceTag(tags, tag, names, resolve) {
    const wanted = foldTopic(tag);
    const others = new Set(tags.filter((entry) => foldTopic(entry) !== wanted).map((entry) => foldTopic(resolve(entry))));
    const added = names.filter((name) => !others.has(foldTopic(name)));
    const at = tags.findIndex((entry) => foldTopic(entry) === wanted);
    return tags.flatMap((entry, index) => (foldTopic(entry) !== wanted ? [entry] : index === at ? added : []));
}
/** Check a change against the current list and problems. @returns what it would do, or why it cannot be done. */
export function planTagChange(tag, change, preset, problems) {
    const { topics, groups } = preset;
    const resolve = topicResolver(topics);
    const find = (name) => topics.find((topic) => topic.name === resolve(name));
    if (find(tag) !== undefined)
        return { error: `「${tag}」已经在知识点列表里` };
    const using = problems.filter((problem) => problem.badges.tags.some((entry) => foldTopic(entry) === foldTopic(tag)));
    if (using.length === 0)
        return { error: `没有题目在用「${tag}」` };
    const plan = (summary, names, target) => ({
        summary,
        names,
        ...(target === undefined ? {} : { target }),
        edits: using.map(({ name, path, badges }) => ({ name, path, before: badges.tags, after: replaceTag(badges.tags, tag, names, resolve) }))
            .filter(({ before, after }) => JSON.stringify(before) !== JSON.stringify(after)),
    });
    if (change.how === 'alias') {
        if (change.into.trim() === '')
            return { error: '请选择并入哪个知识点' };
        const target = find(change.into);
        return target === undefined ? { error: `列表里没有知识点「${change.into}」` } : plan(`作为「${target.name}」的别名`, [target.name], target);
    }
    if (change.how === 'replace') {
        const missing = change.topics.find((name) => find(name) === undefined);
        if (missing !== undefined)
            return { error: `列表里没有知识点「${missing}」` };
        const names = [...new Set(change.topics.map(resolve))];
        return plan(names.length === 0 ? '从题目中去掉' : `在题目中改为「${names.join('」「')}」`, names);
    }
    const name = change.name.trim();
    if (name === '' || name.length > MAX_NAME)
        return { error: `请填写知识点名称，最多 ${MAX_NAME} 个字` };
    const taken = find(name);
    if (taken !== undefined)
        return { error: `「${name}」已经是知识点「${taken.name}」的名称或别名，可以改为并入它` };
    if (!(change.difficulty >= 0 && change.difficulty <= MAX_DIFFICULTY))
        return { error: `难度需为 0–${MAX_DIFFICULTY} 之间的数` };
    if (!groups.some((group) => group.name === change.group))
        return { error: `没有大类「${change.group}」` };
    return plan(`添加知识点「${name}」，大类「${change.group}」，难度 ${change.difficulty}`, [name]);
}
//# sourceMappingURL=tag-change.js.map