/**
 * New problems: the directory and the first files, filled in from the template preset in use.
 *
 * @module @muyangplus/algohone/api/create
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { PROBLEM_TYPES, type PresetDetail, type ProblemType } from './contract.js'
import { MAX_DIFFICULTY } from './pick.js'

/** Hashes of the generated files, so that an untouched template does not count as written. */
const SCAFFOLD = join('.aho', 'scaffold.json')

/** Keeps `.aho/` out of git from the start, same as `ignored_folder` in `generator/check_state.py`. */
const IGNORE = join('.aho', '.gitignore')

/** Used when the preset has no code template. */
const EMPTY_PROGRAM = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main()\n{\n    return 0;\n}\n'

/** A request that cannot become a problem; the message is for the user. */
export class CreateError extends Error {}

/** What the user filled in, checked. */
export interface NewProblem {
  readonly title: string
  readonly type: ProblemType
  readonly difficulty?: number
  readonly tags: readonly string[]
  readonly timeMs: number
  readonly memoryMb: number
}

const digest = (text: string | Buffer): string => createHash('sha256').update(text).digest('hex')

function requireCount(value: unknown, label: string, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) throw new CreateError(`${label}应为 1–${max} 之间的整数`)
  return value
}

/** Check the fields of a request. */
export function readNewProblem(input: { readonly [Key in keyof NewProblem]?: unknown }): NewProblem {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (title === '' || title.length > 100 || /[\r\n]/.test(title)) throw new CreateError('请填写题名，不超过 100 个字')
  if (typeof input.type !== 'string' || !Object.hasOwn(PROBLEM_TYPES, input.type)) throw new CreateError(`题目类型应为 ${Object.keys(PROBLEM_TYPES).join('、')} 之一`)
  if (!Array.isArray(input.tags) || input.tags.some((tag) => typeof tag !== 'string' || tag.trim() === '')) throw new CreateError('知识点必须是文字')
  return {
    title,
    type: input.type as ProblemType,
    ...(input.difficulty === undefined ? {} : { difficulty: requireCount(input.difficulty, '难度', MAX_DIFFICULTY) }),
    tags: [...new Set((input.tags as string[]).map((tag) => tag.trim()))],
    timeMs: requireCount(input.timeMs, '时限（毫秒）', 600_000),
    memoryMb: requireCount(input.memoryMb, '空间（MB）', 65_536),
  }
}

/**
 * The files of a new problem by their path in its directory.
 * @param name - name of that directory.
 * @param defaults - what the preset puts into every new `spec.json`.
 */
export function problemFiles(name: string, problem: NewProblem, preset: PresetDetail, defaults: object): Readonly<Record<string, string>> {
  const { title, type, difficulty, tags, timeMs, memoryMb } = problem
  const { scoring, io } = preset.rules
  // An interactor talks to the program through its standard streams.
  const file = io === 'file' && type !== 'interactive' ? name.toLowerCase() : undefined
  const judge = {
    ...(scoring === 'all' ? { mode: 'acm' } : scoring === 'subtasks' ? { mode: 'subtask' } : {}),
    ...(type === 'spj' ? { spj: true, checker: 'checker.cpp' } : type === 'interactive' ? { interactor: 'interactor.cpp' } : {}),
  }
  const spec = {
    title,
    type: 'oi',
    tags,
    time: `${timeMs}ms`,
    memory: `${memoryMb}m`,
    ...(difficulty === undefined ? {} : { difficulty }),
    ...defaults,
    ...(Object.keys(judge).length === 0 ? {} : { judge }),
    ...(file === undefined ? {} : { io: { type: 'file', input: `${file}.in`, output: `${file}.out` } }),
    cases: [],
  }
  const known: Readonly<Record<string, string>> = { 题目名: title, 题目名称: title, 英文题名: name, 文件名: file ?? name.toLowerCase() }
  // A function, because `$` in a replacement text has a meaning of its own.
  const fill = (text: string): string => text
    .replace(/\{\{(题目名|题目名称|英文题名|文件名)\}\}/g, (_, key: string) => known[key]!)
    .replace(/^时间限制：.*?；空间限制：.*$/m, () => `时间限制：${timeMs / 1000}s；空间限制：${memoryMb}MB。`)
  const code = preset.texts.code.text
  return {
    'spec.json': `${JSON.stringify(spec, null, 2)}\n`,
    'problem.md': fill(preset.texts.statement.text),
    'solution/solution.md': fill(preset.texts.editorial.text),
    'std/std.cpp': code.trim() === '' ? EMPTY_PROGRAM : code,
  }
}

/** Write a new problem. It appears as a whole or not at all. @param dir - must not exist yet. */
export function writeProblem(dir: string, files: Readonly<Record<string, string>>): void {
  const parent = dirname(dir)
  mkdirSync(parent, { recursive: true })
  // Hidden, so that a scan does not find a problem that is only half there.
  const staging = mkdtempSync(join(parent, `.${basename(dir)}-`))
  try {
    const { 'spec.json': _, ...templates } = files
    const all = { ...files, [IGNORE]: '*\n', [SCAFFOLD]: `${JSON.stringify(Object.fromEntries(Object.entries(templates).map(([path, text]) => [path, digest(text)])), null, 2)}\n` }
    const root = join(staging, basename(dir))
    for (const [path, text] of Object.entries(all)) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), text)
    }
    if (existsSync(dir)) throw new CreateError('这个目录已经存在，请换一个英文名')
    renameSync(root, dir)
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

/** Which generated files of a problem are still as they were generated. Costs one failed read for other problems. */
export function untouchedFiles(dir: string): ReadonlySet<string> {
  let hashes: unknown
  try {
    hashes = JSON.parse(readFileSync(join(dir, SCAFFOLD), 'utf8'))
  } catch {
    return new Set()
  }
  if (hashes === null || typeof hashes !== 'object') return new Set()
  return new Set(Object.entries(hashes).filter(([path, hash]) => {
    try {
      return digest(readFileSync(join(dir, path))) === hash
    } catch {
      return false
    }
  }).map(([path]) => path))
}
