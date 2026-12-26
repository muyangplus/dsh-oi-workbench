#!/usr/bin/env node
/**
 * `algohone` 命令：系统在 DeepSeek Harness 之外的入口。
 *
 * @module @muyangplus/algohone/cli
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { constants } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { PACKAGE_LABELS, SERIES, TEMPLATE_LABELS, TIMEOUT_RULES } from './api/contract.js';
import { AGENT_IDS, compareVersions, EnvironmentError, EnvironmentManager, agentLabel, defaultHomeDir, packageVersion } from './api/environments.js';
import { HARNESS_ID, HARNESS_LABEL, HarnessPlugin } from './api/harness.js';
import { findPython } from './api/command.js';
import { nextContestId } from './api/pick.js';
import { isJudgingNumber, isTimeoutRule, JUDGING_RANGES, readJudging, saveJudging } from './api/judging.js';
import { BATCH_JOBS, isBatchJobs, readBatchSettings, saveBatchSettings } from './api/batch.js';
import { isRetestTimes, readRetest, RETEST_TIMES, saveRetest } from './api/retest.js';
import { parseSource } from './api/update-source.js';
import { Running } from './api/running.js';
import { updateSummary, Updater } from './api/update.js';
import { nextStage, progressLine } from './api/progress.js';
import { ProposalError, proposalText } from './api/proposals.js';
import { setting } from './api/legacy.js';
import { speedText } from './api/speed.js';
import { BadRequestError, similarText, WorkbenchService } from './api/service.js';
const HELP = `用法：
  algohone panel      [--root <目录>] [--port <端口>] [--no-open]   打开管理面板
  algohone status     [--root <目录>] [--json]                     查看题目进度与下一步
  algohone check      <题目目录> [--root <目录>] [--json]          检查题目是否齐全
  algohone judge      <题目目录> [--source <源码>] [选项同上]      本地评测，默认评测标程
  algohone batch      [<目录>…] [--steps <步骤>] [--jobs <N>]      批量检查整个题库，可以中断后继续，--help 查看全部选项
  algohone blind      export|save|summary [<目录>…]                批量盲审，导出题面、保存报告与汇总，--help 查看全部选项
  algohone build      <题目目录> [--target <OJ>] [选项同上]        打包，默认打包 Hydro 与 HOJ
  algohone import     <题目包> [选项同上]                          把 Hydro、HOJ 或 Polygon 题目包转成题目目录
  algohone pick       <条件>… [--repeat] [--save <比赛标题>] [--root <目录>] [--json]  按条件选题组卷
  algohone similar    <题目目录> [--root <目录>] [--json]          检查查重文字是否脱敏，列出查重网站，不联网
  algohone review     <题目目录> [--root <目录>] [--json]          查看上次的题目审查结果，审查由 agent 进行
  algohone inbox      wait [--agent <名称>] [--timeout <秒>] [--root <目录>] [--json]  等待面板发送的指令，收到后输出并结束
  algohone inbox      done <编号> [--summary <结果>] [--failed]    报告一条指令的结果
  algohone propose    <JSON 文件> [--root <目录>] [--json]         提交修改建议，用户在面板中确认后才写入，由 agent 使用
  algohone doctor     [--json]                                     检查 Python、g++、其他解法语言与 XeLaTeX
  algohone speed      [--share] [--json]                           比对这台电脑与参考环境的速度，判断标程会不会被误判超时
  algohone series     [<系列>] [--dry-run] [--json]                查看或选择赛事系列，新题与比赛的默认值按它来
  algohone preset     [use|copy|rename|delete <预设> [<名称>]]     查看、切换或管理模板预设
  algohone template   [<模板> [<文件>|none]]                       查看、设置或恢复正在使用的预设中的模板
  algohone mcp        [--root <目录>]                              运行 MCP 服务，由 agent 启动
  algohone install    --agent <名称[,名称]|all> [选项]             接入 agent：安装技能并登记 MCP 服务
  algohone uninstall  --agent <名称[,名称]|all> [选项]             断开 agent
  algohone update     [--project <目录>] [--check] [--local]       更新到最新版本，并显示更新日志
  algohone config     [<名称> <值>]                                查看或修改设置
  algohone list       [--project <目录>]                           查看接入状态

--json 供其他程序读取：status 输出题目列表，similar 与 review 输出检查和审查结果，其余输出 ok、message、stdout 与 stderr。
--target 可选：both（默认）| ${Object.keys(PACKAGE_LABELS).join(' | ')}

选题条件（algohone pick）：
  写成 <题数>[:<难度>[:<知识点>]]，例如 1:2-3 2:4-6:贪心,堆 1:7- 依次选 1 道、2 道、1 道
  难度可以写 3、2-5、4-（4 以上）、-5（5 以下）或等级名称，留空表示不限；知识点满足任意一个即可
  --repeat          允许选用其他比赛计划中已有的题，仍优先选没用过的；缺省不允许
  --save <标题>     选够后保存为新的比赛计划

模板（algohone template）：${Object.entries(TEMPLATE_LABELS).map(([key, label]) => `${key} ${label}`).join('，')}

agent 名称：
${AGENT_IDS.map((id) => `  ${id.padEnd(10)}${agentLabel(id)}`).join('\n')}
  ${HARNESS_ID.padEnd(10)}${HARNESS_LABEL}，用 dsh 命令安装插件，需要联网；all 不包含它

接入选项：
  --project <目录>  只对该项目生效；缺省对当前用户的所有项目生效
  --skill-only      只安装技能，不登记 MCP 服务，也不安装内置面板
  --link            指向当前安装位置而不是复制，适合从仓库检出目录开发
  --force           覆盖来源不明的同名内容
  --dry-run         只显示将要执行的操作

更新选项：
  --check  只检查并显示更新日志，不安装
  --local  不联网，把已接入的环境更新到当前运行的版本

设置（algohone config）：
  check-update   on|off   每天检查一次更新，默认 on
  auto-update    on|off   检查到新版本后自动安装，默认 on
  update-channel stable（只收到正式版，默认）| beta（同时收到测试版）
  update-source  auto（自动选择最快的，默认）| npm | github
  update-mirror  所选来源的镜像，更换来源后恢复为 auto：auto（自动选择最快的，默认）| direct（直连）|
                 <镜像代号> | <镜像地址> | npm-config（来源为 npm 时，沿用 npm 配置）
  update-proxy   <代理地址> | none（沿用 npm 配置与环境变量，默认）
  retest         on|off   评测与验题时，超时的测试点自动重测，默认 on
  retest-times   最多重测几次，1 到 100，默认 10
  limit-factor   用到时限的多少倍强制结束，超过时限但在这之内跑完的可以重测，1 到 10，默认 1.2
  on-timeout     不该超时的解法超时后怎么办：strict（算不符合预期，默认）| wide（放宽时限后再判断）| accept（错解与暴力只提醒）
  wide-factor    on-timeout 为 wide 时时限放宽到多少倍，1 到 10，默认 3
  standard-ms    标准环境运行 benchmark.cpp 的毫秒数，设置后按换算用时判断是否超时，默认 none
  batch-jobs     批量检查最多同时处理几道题，1 到 256，默认 none（处理器核数）

环境变量：
  AHO_ROOT    工作台根目录，等同 --root
  AHO_PYTHON  Python 解释器
  AHO_SOLUTION_PYTHON  运行 Python 解法的解释器，默认优先使用 pypy3
  AHO_HOME    系统数据目录，默认 ~/.algohone；已有旧版本的数据目录时沿用它
  AHO_NO_UPDATE  设为 1 时关闭后台的检查与自动更新`;
/** 用户输入有误；只打印消息，不打印调用栈。 */
class UsageError extends Error {
}
function parseAgents(values) {
    const ids = (values ?? []).flatMap((value) => value.split(',')).map((id) => id.trim().toLowerCase()).filter((id) => id !== '');
    if (ids.length === 0)
        throw new UsageError('缺少 --agent，可用 algohone --help 查看名称');
    const harness = ids.includes(HARNESS_ID);
    if (ids.includes('all'))
        return { agents: AGENT_IDS, harness };
    const unknown = ids.find((id) => id !== HARNESS_ID && !AGENT_IDS.includes(id));
    if (unknown !== undefined)
        throw new UsageError(`未知的 agent：${unknown}，可选 ${[...AGENT_IDS, HARNESS_ID].join(' / ')} / all`);
    return { agents: [...new Set(ids.filter((id) => id !== HARNESS_ID))], harness };
}
function describe(part) {
    const version = part.version === undefined ? '' : ` v${part.version}`;
    switch (part.state) {
        case 'absent': return '未安装';
        case 'current': return `已安装${version}`;
        case 'outdated': return `可更新${version}`;
        case 'foreign': return '存在同名内容，来源不明';
        case 'unreadable': return '配置文件无法解析';
    }
}
function printNotes(notes) {
    for (const { version, text } of notes)
        console.log(`\n${text.trim() === '' ? `v${version}：该版本没有附带更新日志` : text.trim()}`);
}
/** 联网更新。当前程序已是最新版时（例如经 npx @latest 运行），由它自己更新已接入的环境。 */
async function update(options) {
    const updater = new Updater();
    let state;
    try {
        state = await updater.check();
    }
    catch (error) {
        if (options.checkOnly || !(error instanceof EnvironmentError))
            throw error;
        console.error(`[WARN] ${error.message}\n改用当前运行的 v${packageVersion()} 更新。`);
        return options.local();
    }
    if (options.checkOnly) {
        console.log(updateSummary(state));
        if (state.via !== undefined)
            console.log(`来源：${state.via}（${state.verified === true ? '已通过 npm 官方签名校验' : '该来源没有提供 npm 官方签名'}）`);
        if (state.available)
            return printNotes(state.notes);
        if (state.last === undefined)
            return;
        console.log(`最近一次更新：v${state.last.from} → v${state.last.to}，${new Date(state.last.at).toLocaleString('zh-CN', { hour12: false })}`);
        return printNotes(state.last.notes);
    }
    const { latest, notes } = state;
    if (latest === undefined || compareVersions(packageVersion(), latest) >= 0)
        return options.local();
    if (options.project !== undefined) {
        await updater.installProject(options.project);
        return console.log(`项目接入已更新到 v${latest}`);
    }
    if (state.installable) {
        state = await updater.install();
        console.log(`已更新到 v${latest}，重新打开 agent 会话后生效。${new Running(homeDir()).hasPanel() ? '打开着的面板会提示重启。' : ''}`);
        printNotes(notes);
    }
    if (state.manual.length > 0)
        console.log(`\n以下部分需要手工更新：\n${state.manual.map((command) => `  ${command}`).join('\n')}`);
    else if (!state.installable && notes.length === 0)
        console.log(`没有需要更新的内容（最新发布 v${latest}）`);
}
/** 供 agent 内置面板等外部程序调用的题目操作，与管理面板共用同一套实现。 */
const PROBLEM_COMMANDS = ['check', 'judge', 'build', 'import'];
function isProblemCommand(name) {
    return PROBLEM_COMMANDS.includes(name);
}
async function status(service, asJson) {
    const problems = await service.problems();
    if (asJson) {
        return console.log(JSON.stringify({
            root: service.rootDir,
            version: packageVersion(),
            problems: problems.map(({ name, path, stages }) => ({ dir: name, path, stages, next: nextStage(stages) })),
        }));
    }
    console.log(problems.length === 0 ? `没有找到题目：${service.rootDir}` : problems.map(progressLine).join('\n'));
}
async function runProblemCommand(service, action, asJson) {
    const { ok, message, command } = await service.act(action);
    const [stdout, stderr] = [command?.stdout ?? '', command?.stderr ?? ''];
    if (asJson)
        console.log(JSON.stringify({ ok, message, stdout, stderr }));
    else {
        if (stdout.trim() !== '')
            console.log(stdout.trimEnd());
        if (stderr.trim() !== '')
            console.error(stderr.trimEnd());
        console.log(message);
    }
    if (!ok)
        process.exitCode = 1;
}
/** 检查查重文字，并列出可以自行提交的网站。 */
async function similar(service, dir, asJson) {
    const { ok, message, similar: report, command } = await service.act({ kind: 'similar', dir });
    if (report === undefined)
        throw new Error(`${message}\n${command?.stderr ?? ''}`.trim());
    if (!ok)
        process.exitCode = 1;
    console.log(asJson ? JSON.stringify(report) : `${similarText(report)}\n${message}`);
}
/** 比对本机与参考环境的速度；`share` 只输出一行结果，发给别人用来比对。 */
async function speed(service, { asJson, share }) {
    const { ok, message, speed: report } = await service.act({ kind: 'speed-check' });
    if (share && !asJson && report?.share !== undefined) {
        if (report.busy !== null)
            console.error(`机器正忙：${report.busy}。结果可能偏慢，请关闭其他程序后再测一次。`);
        console.log(report.share);
    }
    else if (asJson)
        console.log(JSON.stringify({ ok, message, ...(report === undefined ? {} : { speed: report }) }));
    else {
        if (report !== undefined)
            console.log(`内置标准环境：${report.standard}`);
        for (const part of report?.busy === null ? report.parts : [])
            console.log(`  ${part.label}：${speedText(part.ratio)}`);
        console.log(message);
    }
    if (!ok)
        process.exitCode = 1;
}
/** 查看或选择赛事系列。 */
async function series(service, target, { asJson, preview }) {
    const current = (await service.preset()).series;
    if (target === undefined) {
        if (asJson)
            return console.log(JSON.stringify({ current, list: SERIES }));
        for (const [id, { label, use }] of Object.entries(SERIES))
            console.log(`${id === current ? '*' : ' '} ${id.padEnd(8)}${label}：${use}`);
        return;
    }
    if (!Object.hasOwn(SERIES, target))
        throw new UsageError(`未知的赛事系列：${target}，可选 ${Object.keys(SERIES).join(' / ')}`);
    const { message, seriesPlan } = await service.act({ kind: 'series-use', series: target, preview });
    if (asJson)
        return console.log(JSON.stringify(seriesPlan));
    for (const { label, from, to } of seriesPlan.changes)
        console.log(`${label}：${from} -> ${to}`);
    if (seriesPlan.kept.length > 0)
        console.log(`保留你改过的：${seriesPlan.kept.join('、')}`);
    console.log(message);
}
/** 查看上次的审查结果。 */
async function review(service, dir, asJson) {
    const { message, review: state, command } = await service.act({ kind: 'review', dir });
    if (state === undefined)
        throw new Error(`${message}\n${command?.stderr ?? ''}`.trim());
    console.log(asJson ? JSON.stringify(state) : command.stdout.trimEnd());
}
/** 等待面板发送的指令时默认的时间，秒。Claude Code 的后台命令最长运行两小时，要在那之前自己结束。 */
const INBOX_TIMEOUT_SEC = 110 * 60;
/** 检查启动它的程序是否还在的间隔。 */
const PARENT_CHECK_MS = 2_000;
/** 等待面板发送的指令，或报告一条指令的结果。 */
async function inbox(service, [command, id], options) {
    if (command === 'done') {
        if (id === undefined)
            throw new UsageError('缺少指令编号：algohone inbox done <编号>');
        if (!service.inbox.finish(id, !options.failed, options.summary ?? ''))
            throw new UsageError('没有这条指令，可能已在面板中移除');
        return console.log(options.asJson ? JSON.stringify({ ok: true }) : '已记录');
    }
    if (command !== 'wait' || id !== undefined)
        throw new UsageError('用法：algohone inbox wait，或 algohone inbox done <编号>');
    const seconds = Number(options.timeout ?? INBOX_TIMEOUT_SEC);
    if (!Number.isFinite(seconds) || seconds < 0)
        throw new UsageError(`等待时间无效：${options.timeout}`);
    const stop = new AbortController();
    // 启动它的 agent 退出后不能再取走指令，否则没有人执行。
    const parent = process.ppid;
    const watch = setInterval(() => { if (process.ppid !== parent)
        stop.abort(); }, PARENT_CHECK_MS);
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
        process.once(signal, () => stop.abort());
    try {
        const found = await service.inbox.wait(options.agent?.[0]?.trim() || '命令行', { timeoutMs: seconds * 1000, signal: stop.signal });
        if (options.asJson)
            return console.log(JSON.stringify(found ?? { id: null }));
        if (found === undefined)
            return console.log('等待已结束，没有收到指令。');
        console.log(`${found.text}\n\n报告结果后，在后台再次运行同一条等待命令，接收下一条指令，直到用户让你停止。`);
    }
    finally {
        clearInterval(watch);
    }
}
/** 保存 agent 的修改建议，等用户在面板中确认。文件内容与 `algohone_propose` 的参数相同。 */
async function propose(service, file, asJson) {
    let input;
    try {
        input = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    }
    catch (error) {
        throw new UsageError(`无法读取 ${file}：${error.message}`);
    }
    const { kind, items, note } = (input ?? {});
    try {
        const result = await service.proposals.add({ kind, items, note });
        console.log(asJson ? JSON.stringify(result) : proposalText(result));
    }
    catch (error) {
        throw error instanceof ProposalError ? new UsageError(error.message) : error;
    }
}
/** 查看、设置（给出文件）或恢复（`none`）正在使用的预设中的一份模板。 */
async function template(service, name, file, asJson) {
    const { id, name: preset, changed, texts } = await service.preset();
    const kinds = Object.keys(TEMPLATE_LABELS);
    if (name === undefined) {
        if (asJson)
            return console.log(JSON.stringify(texts));
        console.log(`模板预设：${preset}`);
        for (const kind of kinds)
            console.log(`${kind.padEnd(14)}${TEMPLATE_LABELS[kind]}  ${texts[kind].text === '' ? '没有设置' : `${changed.includes(kind) ? '已修改' : '内置'}  ${texts[kind].path}`}`);
        return;
    }
    const kind = kinds.find((entry) => entry === name);
    if (kind === undefined)
        throw new UsageError(`未知的模板：${name}，可选 ${kinds.map((entry) => `${entry}（${TEMPLATE_LABELS[entry]}）`).join(' / ')}`);
    if (file === undefined) {
        if (asJson)
            return console.log(JSON.stringify(texts[kind]));
        return console.log(texts[kind].text === '' ? `没有设置。用 algohone template ${name} <文件> 设置` : texts[kind].text.trimEnd());
    }
    if (file !== 'none' && !existsSync(file))
        throw new UsageError(`文件不存在：${file}`);
    const text = file === 'none' ? '' : readFileSync(file, 'utf8');
    if (file !== 'none' && text.trim() === '')
        throw new UsageError(`文件是空的：${file}。恢复默认请用 algohone template ${name} none`);
    return runProblemCommand(service, { kind: 'preset-save', id, item: kind, value: text }, asJson);
}
/** 查看、切换、复制、改名或删除模板预设；预设可以写 id 或名称。 */
async function preset(service, [verb, target, name], asJson) {
    const { presets } = await service.state();
    if (verb === undefined) {
        if (asJson)
            return console.log(JSON.stringify(presets));
        for (const { id, name: label, summary } of presets.list)
            console.log(`${id === presets.current ? '*' : ' '} ${id.padEnd(12)}${label}  ${summary}`);
        return;
    }
    if (verb !== 'use' && verb !== 'copy' && verb !== 'rename' && verb !== 'delete')
        throw new UsageError(`未知的操作：${verb}，可选 use / copy / rename / delete`);
    if (target === undefined)
        throw new UsageError(`缺少预设：algohone preset ${verb} <预设>`);
    const id = (presets.list.find((entry) => entry.id === target) ?? presets.list.find((entry) => entry.name.toLowerCase() === target.toLowerCase()))?.id;
    if (id === undefined)
        throw new UsageError(`没有这个模板预设：${target}，可选 ${presets.list.map((entry) => entry.name).join('、')}`);
    if (verb === 'use' || verb === 'delete') {
        if (name !== undefined)
            throw new UsageError(`多余的参数：${name}`);
        return runProblemCommand(service, { kind: `preset-${verb}`, id }, asJson);
    }
    if (name === undefined)
        throw new UsageError(`缺少新名称：algohone preset ${verb} <预设> <名称>`);
    return runProblemCommand(service, { kind: `preset-${verb}`, id, name }, asJson);
}
/** 解析 `<题数>[:<难度>[:<知识点>]]`；数值范围由服务检查。 */
function parseGroup(text) {
    const match = /^(\d+)(?::(?:(\d+)|(\d+)-(\d+)|(\d+)-|-(\d+)|([^:]+))?(?::(.*))?)?$/.exec(text);
    if (match === null)
        throw new UsageError(`选题条件无法识别：${text}，应写成 <题数>[:<难度>[:<知识点>]]，例如 2:3-5:贪心,堆`);
    const [, count, exact, from, to, above, below, level, tags] = match;
    const [min, max] = [exact ?? from ?? above, exact ?? to ?? below];
    return {
        count: Number(count),
        ...(min === undefined ? {} : { min: Number(min) }), ...(max === undefined ? {} : { max: Number(max) }),
        ...(level === undefined ? {} : { level }),
        tags: (tags ?? '').split(/[,，、]/).filter((tag) => tag.trim() !== ''),
    };
}
/** 按条件选题，选够并给出标题时保存为新的比赛计划。 */
async function pick(service, options) {
    const outcome = await service.act({ kind: 'contest-pick', groups: options.groups, repeat: options.repeat });
    const { ok, picked = [] } = outcome;
    const problems = picked.flatMap((group) => group.problems);
    let { message } = outcome;
    let id;
    if (ok && options.title !== undefined) {
        id = nextContestId((await service.state()).contests);
        message += `\n${(await service.act({ kind: 'contest-save', contest: { id, title: options.title, problems } })).message}（${id}）`;
    }
    console.log(options.asJson ? JSON.stringify({ ok, message, problems, groups: picked, ...(id === undefined ? {} : { id }) }) : message);
    if (!ok)
        process.exitCode = 1;
}
/** `algohone config` 的名称与设置字段的对应关系。 */
const SETTINGS = { 'check-update': 'check', 'auto-update': 'auto', 'update-channel': 'channel', 'update-source': 'source', 'update-mirror': 'mirror', 'update-proxy': 'proxy' };
const homeDir = () => resolve(setting('AHO_HOME') ?? defaultHomeDir());
/** 重测的设置名称与字段的对应关系。 */
const RETEST_SETTINGS = { retest: 'enabled', 'retest-times': 'times' };
function configureRetest(name, value) {
    if (name === 'retest') {
        if (value !== 'on' && value !== 'off')
            throw new UsageError(`${name} 的值应为 on 或 off`);
        saveRetest(homeDir(), { enabled: value === 'on' });
        return;
    }
    const number = /^\d+$/.test(value) ? Number(value) : undefined;
    if (!isRetestTimes(number))
        throw new UsageError(`${name} 的值应为 ${RETEST_TIMES.join(' 到 ')} 的整数`);
    saveRetest(homeDir(), { times: number });
}
/** 判断超时的设置名称与字段的对应关系。 */
const JUDGING_SETTINGS = { 'limit-factor': 'limitFactor', 'on-timeout': 'onTimeout', 'wide-factor': 'wideFactor', 'standard-ms': 'standardMs' };
function configureJudging(name, value) {
    const field = JUDGING_SETTINGS[name];
    if (field === 'onTimeout') {
        if (!isTimeoutRule(value))
            throw new UsageError(`${name} 的值应为 ${Object.keys(TIMEOUT_RULES).join(' / ')}`);
        saveJudging(homeDir(), { onTimeout: value });
        return;
    }
    const number = value === 'none' && field === 'standardMs' ? null : /^\d+(\.\d+)?$/.test(value) ? Number(value) : undefined;
    if (number !== null && !isJudgingNumber(field, number))
        throw new UsageError(`${name} 的值应在 ${JUDGING_RANGES[field].join(' 到 ')} 之间${field === 'standardMs' ? '，或为 none' : ''}`);
    saveJudging(homeDir(), { [field]: number });
}
function configure(name, value) {
    const updater = new Updater();
    if (name !== undefined) {
        const retest = Object.hasOwn(RETEST_SETTINGS, name);
        const judging = Object.hasOwn(JUDGING_SETTINGS, name);
        if (!retest && !judging && name !== 'batch-jobs' && !Object.hasOwn(SETTINGS, name))
            throw new UsageError(`未知的设置：${name}，可选 ${[...Object.keys(SETTINGS), ...Object.keys(RETEST_SETTINGS), ...Object.keys(JUDGING_SETTINGS), 'batch-jobs'].join(' / ')}`);
        if (value === undefined)
            throw new UsageError(`缺少 ${name} 的值，可用 algohone --help 查看`);
        const field = SETTINGS[name];
        if (name === 'batch-jobs') {
            const jobs = value === 'none' ? null : /^\d+$/.test(value) ? Number(value) : undefined;
            if (jobs !== null && !isBatchJobs(jobs))
                throw new UsageError(`${name} 的值应为 ${BATCH_JOBS.join(' 到 ')} 的整数，或为 none`);
            saveBatchSettings(homeDir(), { batchJobs: jobs });
        }
        else if (retest) {
            configureRetest(name, value);
        }
        else if (judging) {
            configureJudging(name, value);
        }
        else if (field === 'check' || field === 'auto') {
            if (value !== 'on' && value !== 'off')
                throw new UsageError(`${name} 的值应为 on 或 off`);
            updater.configure({ [field]: value === 'on' });
        }
        else if (field === 'channel') {
            if (value !== 'stable' && value !== 'beta')
                throw new UsageError(`${name} 的值应为 stable 或 beta`);
            updater.configure({ channel: value });
        }
        else if (field === 'source') {
            updater.configure(parseSource(value));
        }
        else {
            updater.configure({ [field]: field === 'proxy' && value === 'none' ? '' : value });
        }
    }
    const settings = { ...updater.settings(), ...readRetest(homeDir()), ...readJudging(homeDir()) };
    for (const [key, field] of Object.entries({ ...SETTINGS, ...RETEST_SETTINGS, ...JUDGING_SETTINGS })) {
        const current = settings[field];
        const note = field === 'standardMs' && settings.standardOutdated === true ? '（基准程序已更换，请重新提交 benchmark.cpp 并填写）' : '';
        console.log(`${key.padEnd(15)}${typeof current === 'boolean' ? (current ? 'on' : 'off') : current || 'none'}${note}`);
    }
    console.log(`${'batch-jobs'.padEnd(15)}${readBatchSettings(homeDir()).batchJobs ?? 'none'}`);
}
/** 处理整个题库的命令。可能运行几小时，所以直接显示脚本的输出，参数也由脚本解析。 */
const LIBRARY_SCRIPTS = { batch: 'batch_check.py', blind: 'blind_batch.py' };
function runLibraryScript(name, args) {
    const script = fileURLToPath(new URL(`../skills/algohone/generator/${name}`, import.meta.url));
    const done = new Running(homeDir()).work('命令行的批量操作');
    const child = spawn(findPython(), [script, ...args], { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    // 终端里的 Ctrl+C 会同时发给脚本，这里等它保存结果并给出汇总。只发给本进程的终止信号要转交。
    const ignore = () => undefined;
    const forward = (signal) => { child.kill(signal); };
    process.on('SIGINT', ignore);
    process.on('SIGTERM', forward);
    return new Promise((finish, fail) => {
        child.on('error', fail);
        child.on('close', (code, signal) => {
            process.exitCode = code ?? 128 + (signal === null ? 0 : constants.signals[signal]);
            process.off('SIGINT', ignore);
            process.off('SIGTERM', forward);
            finish();
        });
    }).finally(done);
}
async function main(argv) {
    const libraryScript = Object.hasOwn(LIBRARY_SCRIPTS, argv[0] ?? '') ? LIBRARY_SCRIPTS[argv[0]] : undefined;
    if (libraryScript !== undefined)
        return runLibraryScript(libraryScript, argv.slice(1));
    let parsed;
    try {
        parsed = parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                agent: { type: 'string', short: 'a', multiple: true },
                project: { type: 'string', short: 'p' },
                root: { type: 'string' },
                port: { type: 'string' },
                'no-open': { type: 'boolean' },
                'skill-only': { type: 'boolean' },
                link: { type: 'boolean' },
                force: { type: 'boolean' },
                'dry-run': { type: 'boolean' },
                check: { type: 'boolean' },
                local: { type: 'boolean' },
                json: { type: 'boolean' },
                source: { type: 'string' },
                repeat: { type: 'boolean' },
                save: { type: 'string' },
                share: { type: 'boolean' },
                timeout: { type: 'string' },
                summary: { type: 'string' },
                failed: { type: 'boolean' },
                target: { type: 'string' },
                help: { type: 'boolean', short: 'h' },
                version: { type: 'boolean', short: 'v' },
            },
        });
    }
    catch (error) {
        throw new UsageError(error.message);
    }
    const { values, positionals } = parsed;
    if (values.version)
        return console.log(packageVersion());
    if (values.help || positionals.length === 0)
        return console.log(HELP);
    const limit = positionals[0] === 'pick' ? Infinity : positionals[0] === 'preset' ? 4 : positionals[0] === 'config' || positionals[0] === 'template' || positionals[0] === 'inbox' ? 3 : isProblemCommand(positionals[0]) || positionals[0] === 'similar' || positionals[0] === 'review' || positionals[0] === 'series' || positionals[0] === 'propose' ? 2 : 1;
    if (positionals.length > limit)
        throw new UsageError(`多余的参数：${positionals.slice(limit).join(' ')}`);
    for (const dir of [values.project, values.root ?? setting('AHO_ROOT')]) {
        if (dir && !existsSync(dir))
            throw new UsageError(`目录不存在：${dir}`);
    }
    const root = values.root ?? (setting('AHO_ROOT') || undefined);
    const scope = values.project === undefined ? 'user' : 'project';
    const manager = new EnvironmentManager({ projectDir: values.project ?? process.cwd() });
    const prefix = values['dry-run'] ? '[dry-run] ' : '';
    const print = (lines) => { for (const line of lines)
        console.log(`${prefix}${line}`); };
    const service = () => new WorkbenchService({ rootDir: root ?? process.cwd(), python: findPython(), host: 'standalone' });
    const asJson = values.json === true;
    switch (positionals[0]) {
        case 'status': return status(service(), asJson);
        case 'check':
        case 'judge':
        case 'build':
        case 'import': {
            const [kind, dir] = positionals;
            if (dir === undefined)
                throw new UsageError(kind === 'import' ? '缺少题目包：algohone import <题目包>' : `缺少题目目录：algohone ${kind} <题目目录>`);
            const action = kind === 'import' ? { kind, file: resolve(dir) } : kind === 'check' ? { kind, dir }
                : kind === 'judge' ? { kind, dir, ...(values.source === undefined ? {} : { source: values.source }) }
                    : { kind, dir, target: (values.target ?? 'both') };
            return runProblemCommand(service(), action, asJson);
        }
        case 'pick': {
            if (positionals.length === 1)
                throw new UsageError('缺少选题条件，例如 algohone pick 1:2-3 2:4-6:贪心,堆');
            if (values.save !== undefined && values.save.trim() === '')
                throw new UsageError('--save 需要比赛标题');
            return pick(service(), { groups: positionals.slice(1).map(parseGroup), repeat: values.repeat === true, title: values.save, asJson });
        }
        case 'similar': {
            if (positionals[1] === undefined)
                throw new UsageError('缺少题目目录：algohone similar <题目目录>');
            return similar(service(), positionals[1], asJson);
        }
        case 'review': {
            if (positionals[1] === undefined)
                throw new UsageError('缺少题目目录：algohone review <题目目录>');
            return review(service(), positionals[1], asJson);
        }
        case 'inbox': return inbox(service(), positionals.slice(1), { agent: values.agent, timeout: values.timeout, summary: values.summary, failed: values.failed === true, asJson });
        case 'propose': {
            if (positionals[1] === undefined)
                throw new UsageError('缺少建议文件：algohone propose <JSON 文件>');
            return propose(service(), positionals[1], asJson);
        }
        case 'doctor': return runProblemCommand(service(), { kind: 'doctor' }, asJson);
        case 'speed': return speed(service(), { asJson, share: values.share === true });
        case 'series': return series(service(), positionals[1], { asJson, preview: values['dry-run'] === true });
        case 'preset': return preset(service(), positionals.slice(1), asJson);
        case 'template': return template(service(), positionals[1], positionals[2], asJson);
        case 'install': {
            const { agents, harness } = parseAgents(values.agent);
            if (harness && (scope === 'project' || values['skill-only'] || values.link))
                throw new UsageError(`${HARNESS_LABEL} 只能为当前用户安装完整的插件，不支持 --project、--skill-only 与 --link`);
            if (agents.length > 0) {
                print(manager.install(agents, scope, {
                    skillOnly: values['skill-only'] === true,
                    force: values.force === true,
                    link: values.link === true,
                    dryRun: values['dry-run'] === true,
                }));
            }
            if (harness)
                print(await new HarnessPlugin().install(new Updater().harnessFlags(), { dryRun: values['dry-run'] === true }));
            if (!values['dry-run'])
                console.log(`完成。${agents.length > 0 ? '重新打开 agent 会话' : `重启 ${HARNESS_LABEL} `}后，直接描述出题需求即可。`);
            return;
        }
        case 'uninstall': {
            const { agents, harness } = parseAgents(values.agent);
            if (harness && scope === 'project')
                throw new UsageError(`${HARNESS_LABEL} 的插件只有用户级安装，不支持 --project`);
            const options = { dryRun: values['dry-run'] === true };
            if (agents.length > 0)
                print(manager.uninstall(agents, scope, options));
            if (harness)
                print(await new HarnessPlugin().uninstall(options));
            return;
        }
        case 'update': {
            const local = () => {
                const lines = manager.update(scope);
                print(lines.length === 0 ? [`没有需要更新的内容（当前版本 v${packageVersion()}）`] : lines);
            };
            return values.local ? local() : update({ checkOnly: values.check === true, project: values.project, local });
        }
        case 'config': return configure(positionals[1], positionals[2]);
        case 'list': {
            for (const id of AGENT_IDS) {
                const { label, skill, mcp, panel, native } = manager.entry(id, scope);
                console.log(`${label}${native === undefined ? '' : `（已通过插件或扩展安装 v${native}）`}`);
                console.log(`  技能  ${describe(skill)}  ${skill.path}`);
                console.log(`  MCP   ${describe(mcp)}  ${mcp.path}`);
                if (panel !== undefined)
                    console.log(`  面板  ${describe(panel)}  ${panel.path}`);
            }
            if (scope === 'user') {
                const { label, plugin } = new HarnessPlugin().entry();
                console.log(`${label}\n  插件  ${describe(plugin)}  ${plugin.path}`);
            }
            return;
        }
        case 'mcp': {
            const { runMcpServer } = await import('./mcp.js');
            return runMcpServer({ python: findPython(), ...(root === undefined ? {} : { root }) });
        }
        case 'panel': {
            const port = Number(values.port ?? 0);
            if (!Number.isInteger(port) || port < 0 || port > 65_535)
                throw new UsageError(`端口无效：${values.port}`);
            const { runPanel } = await import('./panel-process.js');
            return runPanel({ root: resolve(root ?? process.cwd()), python: findPython(), port, open: values['no-open'] !== true }).catch((error) => {
                throw error.code === 'EADDRINUSE' ? new UsageError(`端口 ${port} 已被占用`) : error;
            });
        }
        default: throw new UsageError(`未知的命令：${positionals[0]}，可用 algohone --help 查看用法`);
    }
}
main(process.argv.slice(2)).catch((error) => {
    const expected = error instanceof UsageError || error instanceof BadRequestError || error instanceof EnvironmentError;
    console.error(expected ? `[ERROR] ${error.message}` : error);
    process.exitCode = expected ? 2 : 1;
});
//# sourceMappingURL=cli.js.map