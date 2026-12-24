/**
 * 单题出题进度。只看题目目录里的产物，因此无论由 agent、脚本还是手工完成都一致。
 *
 * @module @muyangplus/algohone/api/progress
 */
import { readdirSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { PACKAGE_LABELS, type PackageKind, type ProblemBadges, type ProblemEntry, type ProblemStage } from './contract.js'

// 这里有意使用同步接口：每题要查看几十个小文件，逐个走异步接口的开销是同步的数倍。
function modifiedAt(path: string): number {
  try {
    // 多数题目包并不存在，返回 undefined 比抛出异常快得多。
    return statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0
  } catch {
    return 0
  }
}

/** 目录中的文件名；目录不存在时为空。 */
export function listNames(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

/** 题目包的输出位置：Hydro 包与目录同名，其余加 OJ 后缀。 */
export function packagePath(dir: string, kind: PackageKind): string {
  return join(dirname(dir), `${basename(dir)}${kind === 'hydro' ? '' : `-${kind}`}.zip`)
}

/** 题目包在目录旁边，且不早于题面、配置与数据。 */
function isPackaged(dir: string, dataFiles: readonly string[]): boolean {
  const packagedAt = Math.max(...(Object.keys(PACKAGE_LABELS) as PackageKind[]).map((kind) => modifiedAt(packagePath(dir, kind))))
  // 多数题目还没有题目包，不必再逐个查看测试数据。
  if (packagedAt === 0) return false
  const data = join(dir, 'data')
  const sources = [join(dir, 'problem.md'), join(dir, 'spec.json'), data, ...dataFiles.map((name) => join(data, name))]
  return sources.every((source) => modifiedAt(source) <= packagedAt)
}

/**
 * 按出题顺序列出各阶段是否完成。
 * @param dataFiles - `data/` 中的文件名，由调用方读取一次后共用。
 */
export function problemStages(dir: string, badges: ProblemBadges, dataFiles: readonly string[]): ProblemStage[] {
  const present = new Set(dataFiles)
  const inputs = dataFiles.filter((name) => name.endsWith('.in'))
  const dataReady = inputs.length > 0 && inputs.length >= badges.caseCount
    && inputs.every((name) => present.has(`${name.slice(0, -3)}.out`))
  return [
    { label: '题面', done: badges.hasProblemMd },
    { label: '标程', done: badges.hasStd },
    { label: '数据', done: dataReady },
    { label: '样例', done: listNames(join(dir, 'sample')).some((name) => name.endsWith('.in')) },
    { label: '题解', done: badges.hasSolution },
    { label: '打包', done: isPackaged(dir, dataFiles) },
  ]
}

/** 下一步要做的阶段，即第一个未完成的；全部完成时为 null。 */
export function nextStage(stages: readonly ProblemStage[]): string | null {
  return stages.find((stage) => !stage.done)?.label ?? null
}

/** 供会话显示的一行进度，例如 `demo  ■■■■■□ 5/6  待完成：打包`。 */
export function progressLine({ name, stages }: Pick<ProblemEntry, 'name' | 'stages'>): string {
  const pending = stages.filter((stage) => !stage.done).map((stage) => stage.label)
  const bar = stages.map((stage) => (stage.done ? '■' : '□')).join('')
  return `${name}  ${bar} ${stages.length - pending.length}/${stages.length}  ${pending.length === 0 ? '已完成' : `待完成：${pending.join('、')}`}`
}
