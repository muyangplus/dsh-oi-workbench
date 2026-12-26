/**
 * Template presets: named sets of defaults and skeletons that new problems and contests start from.
 *
 * Built-in presets are read-only files of the skill. A preset of the user holds only what was changed; everything else
 * follows the built-in one it was copied from. `generator/presets.py` reads the same files for the scripts.
 *
 * @module @muyangplus/algohone/api/presets
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { ContestLanguage, ContestRule, DifficultyLevel, GroupColor, Preset, PresetCover, PresetDetail, PresetItem, PresetParts, PresetRules, SeriesId, SeriesPlan, StatementPartKey, TemplateKind, Topic, TopicGroup, UserTemplate } from './contract.js'
import { CONTEST_LANGUAGES, CPP_STANDARDS, GROUP_COLORS, MAX_TIME_FACTOR, OPTIMIZE_LEVELS, RELAXED_LANGUAGES, SERIES, STATEMENT_PARTS, TEMPLATE_LABELS } from './contract.js'
import { foldTopic, MAX_DIFFICULTY } from './pick.js'

/** Read-only presets, in display order. */
const BUILTIN = ['noi', 'xcpc', 'ioi'] as const
type BuiltinId = typeof BUILTIN[number]

/** The preset every user has. It lives in `templates/`, where templates were kept before there were presets. */
const MINE = 'mine'

export const TEMPLATE_FILES: Readonly<Record<TemplateKind, string>> = {
  code: 'solution.cpp', editorial: 'solution.md', statement: 'statement.md', requirements: 'requirements.md', misleading: 'misleading.md', contest: 'contest.md',
}
export const TEMPLATE_KINDS = Object.keys(TEMPLATE_FILES) as readonly TemplateKind[]

const SCORING_LABELS: Readonly<Record<PresetRules['scoring'], string>> = { points: '按测试点给分', subtasks: '按子任务给分', all: '全部通过才算通过' }
const IO_LABELS: Readonly<Record<PresetRules['io'], string>> = { file: '文件读写', standard: '标准输入输出' }
const RULE_LABELS: Readonly<Record<ContestRule, string>> = { oi: 'OI', ioi: 'IOI', acm: 'ACM' }
const ITEM_LABELS: Readonly<Record<Preset['changed'][number], string>> = { ...TEMPLATE_LABELS, rules: '赛制与评测', parts: '题面包含的部分', cover: '封面与注意事项', knowledge: '知识点与难度' }

const MAX_TEMPLATE_BYTES = 100 * 1024
const MAX_NAME = 40
/** Sections the package builders split a statement by. */
const STATEMENT_SECTIONS = ['题目描述', '输入格式', '输出格式', '数据范围']
/** What the contest description can be filled with. */
export const CONTEST_FIELDS = ['比赛名称', '题数', '赛制', '开始时间', '结束时间', '时长'] as const

/** The request asks for something a preset cannot hold; the message is shown to the user. */
export class PresetError extends Error {}

type JsonRecord = Record<string, unknown>

/** `preset.json` of a user preset; absent fields follow the base. */
interface PresetFile {
  readonly name?: string
  readonly base?: string
  /** The user decides the defaults, so it belongs to no series. */
  readonly custom?: boolean
  /** Machine contestants are judged on, only in built-in presets. */
  readonly machine?: string
  /** Fields that differ from the base. Files saved before 0.8.0 hold all of them. */
  readonly rules?: Partial<PresetRules>
  readonly parts?: Partial<PresetParts>
  readonly cover?: Partial<PresetCover>
  readonly levels?: readonly DifficultyLevel[]
  readonly topics?: { readonly difficulty?: Readonly<Record<string, number>>; readonly excluded?: readonly string[]; /** Left out by the base, but wanted. */ readonly included?: readonly string[] }
}

/** One built-in topic; its name is also its id. */
interface BuiltinTopic {
  readonly name: string
  readonly group: string
  readonly difficulty: number
  readonly aliases: readonly string[]
}

/** One line of the user's `topics.json`: a change of a built-in topic, or a topic of their own. */
interface TopicEdit {
  readonly id: string
  readonly name: string
  readonly aliases: readonly string[]
  /** Only for the user's own topics. */
  readonly difficulty?: number
  /** Id of the group, when the user chose one. */
  readonly group?: string
}

/** One line of the user's `topic-groups.json`: a change of a built-in group, or a group of their own. */
interface GroupEdit {
  readonly id: string
  readonly name?: string
  readonly color?: GroupColor
  readonly deleted?: true
}

/** Group that takes the topics of deleted groups, and the one of new topics without a choice. */
const FALLBACK_GROUP = '其他'
const OWN_GROUP = '自己添加'

const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value)
const isDifficulty = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= MAX_DIFFICULTY
const isColor = (value: unknown): value is GroupColor => typeof value === 'string' && Object.hasOwn(GROUP_COLORS, value)
const isBuiltin = (id: string): id is BuiltinId => (BUILTIN as readonly string[]).includes(id)

function readText(path: string): string {
  if (!existsSync(path)) return ''
  const text = readFileSync(path, 'utf8')
  return text.trim() === '' ? '' : text
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readText(path))
  } catch {
    return undefined
  }
}

function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  const temporary = `${path}.${process.pid}.tmp`
  writeFileSync(temporary, text)
  renameSync(temporary, path)
}

function writeJson(path: string, value: unknown): void {
  // Reading treats a damaged file as empty, so keep the original before replacing it.
  if (readText(path) !== '' && readJson(path) === undefined) copyFileSync(path, `${path}.bak`)
  write(path, `${JSON.stringify(value, null, 2)}\n`)
}

/** The first edit of a `spec.json` that gives the wanted document, or the document formatted anew. */
function editSpec(next: JsonRecord, edits: Iterable<string>): string {
  for (const edited of edits) {
    // A nested field of the same name or a bracket inside a text would give another document.
    try {
      if (JSON.stringify(JSON.parse(edited.replace(/^\uFEFF/, ''))) === JSON.stringify(next)) return edited
    } catch { /* not this one */ }
  }
  return `${JSON.stringify(next, null, 2)}\n`
}

/** Every text in which one match of `pattern` has its first group replaced. */
function* replaceGroup(text: string, pattern: RegExp, value: string | ((before: string, indent: string) => string)): Generator<string> {
  for (const match of text.matchAll(pattern)) {
    const at = match.index + match[0].length - match[1]!.length
    const indent = /[ \t]*/.exec(text.slice(text.lastIndexOf('\n', match.index) + 1))![0]
    yield text.slice(0, at) + (typeof value === 'string' ? value : value(match[1]!, indent)) + text.slice(at + match[1]!.length)
  }
}

/** A list in the layout it had: on one line, or one entry per line. `indent` is that of the line it starts on. */
function listLike(before: string, indent: string, entries: readonly string[]): string {
  const texts = entries.map((entry) => JSON.stringify(entry))
  const lineBreak = /\r?\n[ \t]*(?=")/.exec(before)?.[0]
  if (lineBreak === undefined || texts.length === 0) return `[${texts.join(', ')}]`
  return `[${lineBreak}${texts.join(`,${lineBreak}`)}${lineBreak.startsWith('\r') ? '\r\n' : '\n'}${indent}]`
}

/** Replace the tags in the text of a `spec.json`, leaving the rest as the user formatted it. */
export function replaceTags(text: string, tags: readonly string[]): string {
  const spec = JSON.parse(text.replace(/^\uFEFF/, '')) as JsonRecord
  return editSpec({ ...spec, tags }, replaceGroup(text, /"tags"\s*:\s*(\[[^\]]*\])/g, (before, indent) => listLike(before, indent, tags)))
}

/** Replace the difficulty in the text of a `spec.json`, leaving the rest as the user formatted it. */
export function replaceDifficulty(text: string, difficulty: number): string {
  const spec = JSON.parse(text.replace(/^\uFEFF/, '')) as JsonRecord
  return editSpec({ ...spec, difficulty }, spec.difficulty === undefined
    ? [text.replace(/\s*\}\s*$/, (end) => `,${/\n[ \t]+(?=")/.exec(text)?.[0] ?? ' '}"difficulty": ${difficulty}${end}`)]
    : replaceGroup(text, /"difficulty"\s*:\s*("[^"]*"|[^\s,}]+)/g, String(difficulty)))
}

/** Choose what the statement shows in the text of a `spec.json`; fields that are not given here are kept. */
export function replaceStatement(text: string, hide: readonly string[], misleading: boolean): string {
  const spec = JSON.parse(text.replace(/^\uFEFF/, '')) as JsonRecord
  const { statement: before, ...rest } = spec
  const { hide: _, misleading: __, ...kept } = isRecord(before) ? before : {}
  const statement = { ...(hide.length === 0 ? {} : { hide }), ...(misleading ? { misleading } : {}), ...kept }
  if (Object.keys(statement).length === 0) return before === undefined ? text : editSpec(rest, [text.replace(/,\s*"statement"\s*:\s*\{[^{}]*\}/, '')])
  const inline = (entry: unknown): string => (Array.isArray(entry) ? `[${entry.map((item) => JSON.stringify(item)).join(', ')}]` : JSON.stringify(entry))
  const value = `{ ${Object.entries(statement).map(([key, entry]) => `${JSON.stringify(key)}: ${inline(entry)}`).join(', ')} }`
  if (before !== undefined) return editSpec({ ...spec, statement }, replaceGroup(text, /"statement"\s*:\s*(\{[^{}]*\})/g, value))
  const indent = /\n[ \t]+(?=")/.exec(text)?.[0] ?? ' '
  return editSpec({ ...spec, statement }, [text.replace(/\s*\}\s*$/, (end) => `,${indent}"statement": ${value}${end}`)])
}

function requireName(value: unknown, label: string): string {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (name === '' || name.length > MAX_NAME) throw new PresetError(`${label}应为 1–${MAX_NAME} 个字`)
  return name
}

function requireOneOf<T extends string>(value: unknown, choices: readonly T[], label: string): T {
  if (!choices.includes(value as T)) throw new PresetError(`${label}应为 ${choices.join('、')} 之一`)
  return value as T
}

function requireRules(value: unknown): PresetRules {
  if (!isRecord(value)) throw new PresetError('赛制与评测必须是对象')
  return {
    scoring: requireOneOf(value.scoring, ['points', 'subtasks', 'all'], 'scoring '),
    contest: requireOneOf<ContestRule>(value.contest, ['oi', 'ioi', 'acm'], 'contest '),
    io: requireOneOf(value.io, ['file', 'standard'], 'io '),
    cppStandard: requireOneOf(value.cppStandard, CPP_STANDARDS, 'C++ 标准'),
    optimize: requireOneOf(value.optimize, OPTIMIZE_LEVELS, '优化级别'),
    timeFactors: requireTimeFactors(value.timeFactors),
    languages: requireLanguages(value.languages),
    timeMs: requireAmount(value.timeMs, '默认时限（毫秒）', 600_000),
    memoryMb: requireAmount(value.memoryMb, '默认空间（MB）', 65_536),
    hours: requireHours(value.hours),
  }
}

function requireLanguages(value: unknown): ContestLanguage[] {
  const keys = Object.keys(CONTEST_LANGUAGES) as ContestLanguage[]
  if (!Array.isArray(value) || value.length === 0 || value.some((entry) => !keys.includes(entry as ContestLanguage))) throw new PresetError(`可用语言应至少选一种：${keys.join('、')}`)
  return keys.filter((key) => value.includes(key))
}

function requireAmount(value: unknown, label: string, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) throw new PresetError(`${label}应为 1–${max} 之间的整数`)
  return value
}

function requireHours(value: unknown): number {
  if (typeof value !== 'number' || !(value > 0 && value <= 720)) throw new PresetError('比赛时长应为 720 小时以内的正数')
  return value
}

/** The fields of an item that differ from the preset it is based on. */
function differing<T extends object>(value: Partial<T>, base: T): Partial<T> | undefined {
  const entries = Object.entries(value).filter(([key, entry]) => JSON.stringify(entry) !== JSON.stringify(base[key as keyof T]))
  return entries.length === 0 ? undefined : Object.fromEntries(entries) as Partial<T>
}

function requireTimeFactors(value: unknown): PresetRules['timeFactors'] {
  if (!isRecord(value)) throw new PresetError('时限倍数必须是对象')
  const factor = (key: keyof typeof RELAXED_LANGUAGES): number => {
    const number = value[key]
    if (typeof number !== 'number' || !(number >= 1 && number <= MAX_TIME_FACTOR)) throw new PresetError(`${RELAXED_LANGUAGES[key]} 的时限倍数应为 1–${MAX_TIME_FACTOR} 的数字`)
    return number
  }
  return { java: factor('java'), kotlin: factor('kotlin'), python: factor('python') }
}

function requireParts(value: unknown): PresetParts {
  if (!isRecord(value) || !Array.isArray(value.hide) || typeof value.misleading !== 'boolean') throw new PresetError('题面包含的部分应写明 hide 与 misleading')
  const { hide, misleading } = value
  const keys = Object.keys(STATEMENT_PARTS) as StatementPartKey[]
  const unknown: unknown = hide.find((key) => !keys.includes(key as StatementPartKey))
  if (unknown !== undefined) throw new PresetError(`题面没有这一部分：${String(unknown)}，可选 ${keys.join('、')}`)
  if (misleading && hide.includes('explanation')) throw new PresetError('误导向样例解释需要题面包含样例解释')
  return { hide: keys.filter((key) => hide.includes(key)), misleading }
}

function requireCover(value: unknown): PresetCover {
  if (!isRecord(value)) throw new PresetError('封面必须是对象')
  const line = (text: unknown, label: string): string => {
    if (typeof text !== 'string' || text.length > 1000) throw new PresetError(`${label}必须是不超过 1000 字的文字`)
    return text.trim().replace(/\s*\n\s*/g, ' ')
  }
  if (!Array.isArray(value.notes) || value.notes.length > 50) throw new PresetError('注意事项最多 50 条')
  return {
    subtitle: line(value.subtitle ?? '', '副标题'),
    level: line(value.level ?? '', '级别'),
    notes: value.notes.map((note) => line(note, '注意事项')).filter((note) => note !== ''),
  }
}

function requireLevels(value: unknown): DifficultyLevel[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_DIFFICULTY + 1) throw new PresetError('难度等级应为 1–11 个')
  const levels = value.map((entry): DifficultyLevel => {
    if (!isRecord(entry)) throw new PresetError('难度等级必须是对象')
    const name = requireName(entry.name, '等级名称')
    if (!isDifficulty(entry.min) || !isDifficulty(entry.max) || entry.min > entry.max) throw new PresetError(`「${name}」的范围应在 0–${MAX_DIFFICULTY} 之间，且最低不高于最高`)
    return { name, min: entry.min, max: entry.max }
  }).sort((a, b) => a.min - b.min)
  for (const [index, level] of levels.entries()) {
    const next = levels[index + 1]
    if (next !== undefined && next.min <= level.max) throw new PresetError(`「${level.name}」与「${next.name}」的范围重叠`)
    if (levels.findIndex((other) => foldTopic(other.name) === foldTopic(level.name)) !== index) throw new PresetError(`等级名称重复：${level.name}`)
  }
  return levels
}

/** Clean one template, or explain why it cannot be used. */
function requireTemplate(kind: TemplateKind, value: unknown): string {
  if (typeof value !== 'string') throw new PresetError('模板必须是文字')
  const text = value.replace(/\r\n?/g, '\n').trim()
  if (Buffer.byteLength(text) > MAX_TEMPLATE_BYTES) throw new PresetError(`${TEMPLATE_LABELS[kind]}超过 100 KB`)
  if (kind === 'statement' && text !== '') {
    const headings = new Set([...text.matchAll(/^##\s+(.+?)\s*$/gm)].map((match) => match[1]))
    const lost = STATEMENT_SECTIONS.filter((title) => !headings.has(title))
    if (lost.length > 0) throw new PresetError(`题面模板缺少小节「${lost.join('」「')}」。这些名称不能改，打包时按它们拆分题面`)
  }
  if (kind === 'contest') {
    const unknown = [...text.matchAll(/\{\{\s*(.*?)\s*\}\}/g)].map((match) => match[1]!).find((name) => !(CONTEST_FIELDS as readonly string[]).includes(name))
    if (unknown !== undefined) throw new PresetError(`比赛说明中不能使用 {{${unknown}}}，可以使用 ${CONTEST_FIELDS.map((name) => `{{${name}}}`).join('、')}`)
  }
  return text
}

/** Fill in a contest description. */
export function fillContest(text: string, values: Readonly<Record<typeof CONTEST_FIELDS[number], string>>): string {
  return text.replace(/\{\{\s*(.*?)\s*\}\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? values[name as typeof CONTEST_FIELDS[number]] : whole)).trim()
}

export class PresetStore {
  constructor(private readonly homeDir: string, private readonly skillsDir: string) {}

  /** Id of the preset in use. */
  current(): string {
    const value = readJson(join(this.homeDir, 'presets.json'))
    const id = isRecord(value) ? value.current : undefined
    return typeof id === 'string' && this.exists(id) ? id : MINE
  }

  exists(id: string): boolean {
    return isBuiltin(id) || id === MINE || (/^[a-z0-9][a-z0-9-]*$/.test(id) && existsSync(join(this.folder(id), 'preset.json')))
  }

  /** The user's presets first, then the built-in ones. */
  list(): Preset[] {
    const folder = join(this.homeDir, 'presets')
    const own = existsSync(folder) ? readdirSync(folder).filter((id) => id !== MINE && !isBuiltin(id) && this.exists(id)) : []
    own.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    return [MINE, ...own, ...BUILTIN].map((id) => this.summary(id))
  }

  /** @param id - omitted: the preset in use. */
  detail(id: string = this.current()): PresetDetail {
    return this.detailOf(this.require(id), this.file(id))
  }

  /**
   * @param file - what `preset.json` holds, or would hold.
   * @param ignored - own texts that do not count.
   */
  private detailOf(id: string, file: PresetFile, ignored: readonly TemplateKind[] = []): PresetDetail {
    const preset = this.summary(id, file, ignored)
    const read = (kind: TemplateKind): UserTemplate => {
      const name = TEMPLATE_FILES[kind]
      const builtin = this.builtinTemplate(preset.base as BuiltinId, kind)
      const own = join(this.folder(id), name)
      const text = preset.changed.includes(kind) ? readText(own) : ''
      const inherited = kind === 'code' ? '' : builtin.text
      return { path: text !== '' || inherited === '' ? own : builtin.path, text: text === '' ? inherited : text, example: builtin.text }
    }
    return { ...preset, texts: Object.fromEntries(TEMPLATE_KINDS.map((kind) => [kind, read(kind)])) as Record<TemplateKind, UserTemplate>, topics: this.topics(id, file), groups: this.groups() }
  }

  /** Every topic, with the difficulty and the selection of one preset. */
  topics(id: string = this.current(), file: PresetFile = this.file(id)): Topic[] {
    const { topics = {} } = file
    const excluded = this.excludedTopics(id, file)
    return this.allTopics().map((topic) => ({ ...topic, difficulty: topics.difficulty?.[topic.id] ?? topic.difficulty, included: !excluded.has(topic.id) }))
  }

  /** Topics new problems leave out: those of the base, with the user's changes. */
  private excludedTopics(id: string, file: PresetFile): Set<string> {
    const { topics = {} } = file
    const excluded = new Set([...this.file(this.baseOf(id, file)).topics?.excluded ?? [], ...topics.excluded ?? []])
    for (const topic of topics.included ?? []) excluded.delete(topic)
    return excluded
  }

  private baseOf(id: string, { base }: PresetFile = this.file(id)): BuiltinId {
    if (isBuiltin(id)) return id
    return base !== undefined && isBuiltin(base) ? base : 'noi'
  }

  /** Id of the machine that belongs to a preset, one of `knowledge-base/machines.json`. */
  machine(id: string = this.current()): string {
    return this.seriesMachine(this.summary(id).series)
  }

  /** Id of the machine that belongs to a series. */
  seriesMachine(series: SeriesId): string {
    return series === 'custom' ? 'own' : this.file(series).machine ?? 'builtin'
  }

  /**
   * Make the preset in use follow a series. What the user changed stays; everything else comes from the series.
   * @param preview - only tell what would change.
   */
  useSeries(series: unknown, preview: boolean): Omit<SeriesPlan, 'contests'> {
    if (typeof series !== 'string' || !Object.hasOwn(SERIES, series)) throw new PresetError(`赛事系列应为 ${Object.keys(SERIES).join('、')} 之一`)
    const wanted = series as SeriesId
    const before = this.detail()
    if (before.series === wanted) return { series: wanted, changes: [], kept: [] }
    // A built-in preset cannot be changed, so another one takes its place.
    const target = !before.builtin ? before.id : wanted === 'custom' ? MINE : wanted
    const own = this.file(target)
    const next = isBuiltin(target) ? own : this.rebased(target, wanted === 'custom' ? this.baseOf(target) : wanted, wanted === 'custom')
    // Copies of a built-in text are no change of the user's; they would hide the text of the series.
    const copies = isBuiltin(target) ? [] : TEMPLATE_KINDS.filter((kind) => {
      const text = readText(join(this.folder(target), TEMPLATE_FILES[kind])).trim()
      return kind !== 'code' && text !== '' && text === this.builtinTemplate(this.baseOf(target), kind).text.trim()
    })
    const after = this.detailOf(target, next, copies)
    const plan = { series: wanted, changes: this.compare(before, after), kept: after.changed.map((item) => ITEM_LABELS[item]) }
    if (preview) return plan
    if (!isBuiltin(target)) {
      for (const kind of copies) rmSync(join(this.folder(target), TEMPLATE_FILES[kind]))
      this.saveFile(target, next)
    }
    if (target !== before.id) this.use(target)
    return plan
  }

  /** The file of a preset based on another built-in one, with only the fields the user changed. */
  private rebased(id: string, base: BuiltinId, custom: boolean): PresetFile {
    const { custom: _, rules, parts, cover, levels, ...rest } = this.file(id)
    const origin = this.file(this.baseOf(id))
    const kept = {
      rules: differing(rules ?? {}, origin.rules as PresetRules),
      parts: differing(parts ?? {}, origin.parts as PresetParts),
      cover: differing(cover ?? {}, origin.cover as PresetCover),
      levels: JSON.stringify(levels) === JSON.stringify(origin.levels) ? undefined : levels,
    }
    return { ...rest, ...Object.fromEntries(Object.entries(kept).filter(([, value]) => value !== undefined)), base, ...(custom ? { custom } : {}) }
  }

  /** What differs for new work between two presets, in words. */
  private compare(before: PresetDetail, after: PresetDetail): SeriesPlan['changes'] {
    const changes: { label: string; from: string; to: string }[] = []
    const add = (label: string, describe: (preset: PresetDetail) => string): void => {
      const [from, to] = [describe(before), describe(after)]
      if (from !== to) changes.push({ label, from, to })
    }
    add('计分', ({ rules }) => SCORING_LABELS[rules.scoring])
    add('比赛规则', ({ rules }) => RULE_LABELS[rules.contest])
    add('读写方式', ({ rules }) => IO_LABELS[rules.io])
    add('可用语言', ({ rules }) => rules.languages.map((key) => CONTEST_LANGUAGES[key]).join('、'))
    add('C++ 编译选项', ({ rules }) => `${rules.cppStandard.replace('c', 'C')} -${rules.optimize}`)
    add('其他语言的时限', ({ rules }) => (Object.keys(RELAXED_LANGUAGES) as (keyof typeof RELAXED_LANGUAGES)[]).map((key) => `${RELAXED_LANGUAGES[key]} ${rules.timeFactors[key]} 倍`).join('、'))
    add('默认限制', ({ rules }) => `${rules.timeMs} 毫秒，${rules.memoryMb} MB`)
    add('比赛时长', ({ rules }) => `${rules.hours} 小时`)
    add('题面不写的部分', ({ parts }) => parts.hide.map((key) => STATEMENT_PARTS[key]).join('、') || '无')
    add('难度等级', ({ levels }) => levels.map((level) => level.name).join('、'))
    add('知识点范围', ({ topics }) => `${topics.filter((topic) => topic.included).length} 个知识点`)
    const texts = TEMPLATE_KINDS.filter((kind) => before.texts[kind].text !== after.texts[kind].text).map((kind) => TEMPLATE_LABELS[kind])
    if (JSON.stringify(before.cover) !== JSON.stringify(after.cover)) texts.push(ITEM_LABELS.cover)
    if (texts.length > 0) changes.push({ label: '文字', from: texts.join('、'), to: `改用「${after.builtin ? after.name : after.baseName}」的` })
    return changes
  }

  use(id: string): Preset {
    const preset = this.summary(this.require(id))
    writeJson(join(this.homeDir, 'presets.json'), { current: id })
    return preset
  }

  copy(id: string, name: unknown): Preset {
    const source = this.summary(this.require(id))
    const label = this.freeName(name)
    let index = 1
    while (existsSync(this.folder(`preset-${index}`))) index += 1
    const target = `preset-${index}`
    if (!source.builtin) {
      for (const kind of TEMPLATE_KINDS) {
        const text = readText(join(this.folder(id), TEMPLATE_FILES[kind]))
        if (text !== '') write(join(this.folder(target), TEMPLATE_FILES[kind]), text)
      }
    }
    // Written last: a folder without it is not a preset yet.
    writeJson(join(this.folder(target), 'preset.json'), { ...(source.builtin ? {} : this.file(id)), name: label, base: source.base })
    return this.summary(target)
  }

  rename(id: string, name: unknown): Preset {
    this.requireOwn(id)
    this.saveFile(id, { ...this.file(id), name: this.freeName(name, id) })
    return this.summary(id)
  }

  delete(id: string): Preset {
    this.requireOwn(id)
    const preset = this.summary(id)
    if (id === MINE) throw new PresetError(`「${preset.name}」不能删除，可以把改过的项目逐个恢复`)
    if (this.current() === id) this.use(MINE)
    rmSync(this.folder(id), { recursive: true, force: true })
    return preset
  }

  /** Change one item; `null` and blank text make it follow the built-in preset again. */
  save(id: string, item: PresetItem, value: unknown): void {
    this.requireOwn(id)
    if (item === 'rules' || item === 'parts' || item === 'cover' || item === 'levels') {
      const { [item]: _, ...rest } = this.file(id)
      const checked = value === null ? undefined : item === 'rules' ? requireRules(isRecord(value) ? { ...this.summary(id).rules, ...value } : value) : item === 'parts' ? requireParts(value) : item === 'cover' ? requireCover(value) : requireLevels(value)
      // Only what differs is kept, so that the other fields still follow the base.
      const base = this.file(this.baseOf(id))
      const own = checked === undefined ? undefined : Array.isArray(checked) ? checked : differing(checked, base[item] as typeof checked)
      this.saveFile(id, { ...rest, ...(own === undefined ? {} : { [item]: own }) })
      return
    }
    if (!Object.hasOwn(TEMPLATE_FILES, item)) throw new PresetError(`未知的项目：${String(item)}`)
    const text = value === null ? '' : requireTemplate(item, value)
    const path = join(this.folder(id), TEMPLATE_FILES[item])
    if (text === '') rmSync(path, { force: true })
    else write(path, `${text}\n`)
  }

  /**
   * Add a topic, or change one. The name and the aliases are shared by all presets; difficulty and selection belong to one.
   * A renamed topic keeps its old name as an alias, so that problems with the old tag are still found.
   */
  saveTopic(presetId: string, change: { readonly topic?: string; readonly name: unknown; readonly aliases: unknown; readonly difficulty: unknown; readonly included?: unknown; readonly group?: unknown }): Topic {
    this.require(presetId)
    const topics = this.topics(presetId)
    const before = change.topic === undefined ? undefined : topics.find((topic) => topic.id === change.topic)
    if (change.topic !== undefined && before === undefined) throw new PresetError('没有找到这个知识点，请刷新后重试')
    const name = requireName(change.name, '知识点名称')
    if (!Array.isArray(change.aliases)) throw new PresetError('别名必须是列表')
    if (!isDifficulty(change.difficulty)) throw new PresetError(`难度需为 0–${MAX_DIFFICULTY} 之间的数`)
    const { difficulty } = change
    const group = change.group === undefined ? undefined : this.requireGroup(change.group).id
    const included = change.included !== false
    const aliases = [...new Map([...change.aliases.map((alias) => requireName(alias, '别名')), ...(before === undefined || foldTopic(before.name) === foldTopic(name) ? [] : [before.name])]
      .filter((alias) => foldTopic(alias) !== foldTopic(name)).map((alias) => [foldTopic(alias), alias])).values()]
    for (const text of [name, ...aliases]) {
      const other = topics.find((topic) => topic.id !== before?.id && [topic.name, ...topic.aliases].some((known) => foldTopic(known) === foldTopic(text)))
      if (other !== undefined) throw new PresetError(`「${text}」已经是知识点「${other.name}」的名称或别名，可以改用合并`)
    }
    const builtin = isBuiltin(presetId)
    if (builtin && before !== undefined && (difficulty !== before.difficulty || included !== before.included)) {
      throw new PresetError('内置预设的难度与收录范围不能修改，请先复制一份')
    }
    // An id must not meet the name of a built-in topic that was merged away.
    const taken = new Set([...this.builtinTopics().map((topic) => topic.name), ...this.edits().map((edit) => edit.id)])
    let id = before?.id ?? name
    for (let index = 2; before === undefined && taken.has(id); index += 1) id = `${name} ${index}`
    const chosen = group ?? this.edits().find((edit) => edit.id === id)?.group
    this.saveEdits([{
      id, name, aliases,
      ...(before === undefined ? { difficulty } : before.custom ? { difficulty: this.allTopics().find((topic) => topic.id === id)!.difficulty } : {}),
      ...(chosen === undefined ? {} : { group: chosen }),
    }])
    if (!builtin && before !== undefined) this.saveTopicChoice(presetId, id, difficulty, included)
    return this.topics(presetId).find((topic) => topic.id === id)!
  }

  /** Make topics aliases of another one. */
  /** Let new problems use some topics of a preset, or stop that. @returns the topics that changed. */
  includeTopics(presetId: string, ids: unknown, included: unknown): Topic[] {
    if (!Array.isArray(ids) || typeof included !== 'boolean') throw new PresetError('请选择知识点')
    const { builtin, topics } = this.detail(presetId)
    if (builtin) throw new PresetError('内置预设不能停用知识点，请先复制一份')
    const changed = topics.filter((topic) => ids.includes(topic.id) && topic.included !== included)
    for (const topic of changed) this.saveTopicChoice(presetId, topic.id, topic.difficulty, included)
    return changed
  }

  mergeTopics(from: unknown, into: unknown): Topic {
    const topics = this.topics()
    const target = topics.find((topic) => topic.id === into)
    const merged = Array.isArray(from) ? topics.filter((topic) => from.includes(topic.id) && topic.id !== into) : []
    if (target === undefined || merged.length === 0) throw new PresetError('请选择要合并的知识点')
    const aliases = [...target.aliases, ...merged.flatMap((topic) => [topic.name, ...topic.aliases])]
    const gone = new Set(merged.map((topic) => topic.id))
    const own = this.edits().find((edit) => edit.id === target.id)
    // Changes of the merged topics go away with them; a built-in one is hidden because its name is an alias now.
    this.saveEdits([{ id: target.id, name: target.name, aliases, ...(own?.difficulty === undefined ? {} : { difficulty: own.difficulty }), ...(own?.group === undefined ? {} : { group: own.group }) }], gone)
    return this.topics().find((topic) => topic.id === target.id)!
  }

  /** Remove a topic the user added. */
  deleteTopic(id: unknown): Topic {
    const topic = this.topics().find((entry) => entry.id === id)
    if (topic === undefined) throw new PresetError('没有找到这个知识点，请刷新后重试')
    if (!topic.custom) throw new PresetError('内置的知识点不能删除，可以在预设中停用')
    this.saveEdits([], new Set([topic.id]))
    return topic
  }

  /** Every group of topics: the built-in ones with the user's changes, then the user's own. */
  groups(): TopicGroup[] {
    const edits = new Map(this.groupEdits().map((edit) => [edit.id, edit]))
    const builtin = this.builtinGroups().flatMap(({ name: id, color }) => {
      const edit = edits.get(id)
      edits.delete(id)
      return edit?.deleted ? [] : [{ id, name: edit?.name ?? id, color: edit?.color ?? color, custom: false, fallback: id === FALLBACK_GROUP }]
    })
    const own = [...edits.values()].filter((edit) => edit.name !== undefined && !edit.deleted)
      .map(({ id, name, color }) => ({ id, name: name!, color: color ?? 'gray', custom: true, fallback: false }))
    return [...builtin, ...own]
  }

  /** Add a group, or change one. @param change.group - id of the group to change. */
  saveGroup(change: { readonly group?: unknown; readonly name: unknown; readonly color: unknown }): TopicGroup {
    const before = change.group === undefined ? undefined : this.requireGroup(change.group)
    const name = requireName(change.name, '大类名称')
    if (!isColor(change.color)) throw new PresetError(`颜色应为 ${Object.keys(GROUP_COLORS).join('、')} 之一`)
    if (this.groups().some((group) => group.id !== before?.id && foldTopic(group.name) === foldTopic(name))) throw new PresetError(`已经有名为「${name}」的大类`)
    // An id must not meet that of a deleted built-in group, or its topics would come along.
    const taken = new Set([...this.builtinGroups().map((group) => group.name), ...this.groupEdits().map((edit) => edit.id)])
    let id = before?.id ?? name
    for (let index = 2; before === undefined && taken.has(id); index += 1) id = `${name} ${index}`
    this.saveGroupEdit({ id, name, color: change.color })
    return this.requireGroup(id)
  }

  deleteGroup(id: unknown): TopicGroup {
    const group = this.requireGroup(id)
    if (group.fallback) throw new PresetError(`「${group.name}」用来收留没有大类的知识点，不能删除，可以改名`)
    if (group.custom) this.writeGroups(this.groupEdits().filter((edit) => edit.id !== group.id))
    else this.saveGroupEdit({ id: group.id, deleted: true })
    // Without this, a new group of the same name would get the topics back.
    this.dropChoices((chosen) => chosen === group.id)
    return group
  }

  /** Forget every change of the groups and of which topic is in which. */
  resetGroups(): void {
    this.writeGroups([])
    this.dropChoices(() => true)
  }

  private dropChoices(gone: (group: string) => boolean): void {
    const edits = this.edits()
    if (!edits.some((edit) => edit.group !== undefined && gone(edit.group))) return
    this.saveEdits(edits.map(({ group, ...edit }) => (group === undefined || gone(group) ? edit : { ...edit, group })))
  }

  private requireGroup(id: unknown): TopicGroup {
    const group = this.groups().find((entry) => entry.id === id)
    if (group === undefined) throw new PresetError('没有找到这个大类，请刷新后重试')
    return group
  }

  private builtinGroups(): { readonly name: string; readonly color: GroupColor }[] {
    return (readJson(join(this.skillsDir, 'knowledge-base', 'topic-groups.json')) ?? []) as { name: string; color: GroupColor }[]
  }

  private groupEdits(): GroupEdit[] {
    const value = readJson(join(this.homeDir, 'topic-groups.json'))
    if (!Array.isArray(value)) return []
    return value.filter((entry): entry is JsonRecord => isRecord(entry) && typeof entry.id === 'string').map(({ id, name, color, deleted }) => ({
      id: id as string,
      ...(typeof name === 'string' && name.trim() !== '' ? { name } : {}),
      ...(isColor(color) ? { color } : {}),
      ...(deleted === true && id !== FALLBACK_GROUP ? { deleted } : {}),
    }))
  }

  private saveGroupEdit(edit: GroupEdit): void {
    const edits = this.groupEdits()
    // Replaced in place, so that the user's groups keep their order.
    this.writeGroups(edits.some((other) => other.id === edit.id) ? edits.map((other) => (other.id === edit.id ? edit : other)) : [...edits, edit])
  }

  private writeGroups(edits: readonly GroupEdit[]): void {
    writeJson(join(this.homeDir, 'topic-groups.json'), edits)
  }

  private require(id: string): string {
    if (typeof id !== 'string' || !this.exists(id)) throw new PresetError(`没有这个模板预设：${String(id)}`)
    return id
  }

  private requireOwn(id: string): void {
    if (isBuiltin(this.require(id))) throw new PresetError('内置预设不能修改，请先复制一份')
  }

  private freeName(value: unknown, except?: string): string {
    const name = requireName(value, '预设名称')
    if (this.list().some((preset) => preset.id !== except && preset.name === name)) throw new PresetError(`已经有名为「${name}」的预设`)
    return name
  }

  private folder(id: string): string {
    if (isBuiltin(id)) return join(this.skillsDir, 'presets', id)
    return id === MINE ? join(this.homeDir, 'templates') : join(this.homeDir, 'presets', id)
  }

  private file(id: string): PresetFile {
    const value = readJson(join(this.folder(id), 'preset.json'))
    return isRecord(value) ? value as PresetFile : {}
  }

  private saveFile(id: string, { topics = {}, ...rest }: PresetFile): void {
    const difficulty = Object.entries(topics.difficulty ?? {})
    const { excluded = [], included = [] } = topics
    writeJson(join(this.folder(id), 'preset.json'), {
      ...rest,
      ...(difficulty.length + excluded.length + included.length === 0 ? {} : { topics: { difficulty: Object.fromEntries(difficulty), excluded, ...(included.length === 0 ? {} : { included }) } }),
    })
  }

  private summary(id: string, own: PresetFile = this.file(id), ignored: readonly TemplateKind[] = []): Preset {
    const builtin = isBuiltin(id)
    const base: BuiltinId = builtin ? id : own.base !== undefined && isBuiltin(own.base) ? own.base : 'noi'
    const origin = builtin ? own : this.file(base)
    const changed: Preset['changed'][number][] = builtin ? [] : [
      ...(own.rules === undefined ? [] : ['rules'] as const),
      ...(own.parts === undefined ? [] : ['parts'] as const),
      ...TEMPLATE_KINDS.filter((kind) => !ignored.includes(kind) && readText(join(this.folder(id), TEMPLATE_FILES[kind])) !== ''),
      ...(own.cover === undefined ? [] : ['cover'] as const),
      ...(own.levels === undefined && own.topics === undefined ? [] : ['knowledge'] as const),
    ]
    return {
      id,
      name: own.name ?? '我的预设',
      builtin,
      base,
      baseName: origin.name!,
      series: own.custom === true ? 'custom' : base,
      summary: builtin ? (own as { summary: string }).summary : `以 ${origin.name!} 为基础，${changed.length === 0 ? '还没有修改' : `改了 ${changed.length} 项`}`,
      changed,
      rules: { ...origin.rules!, ...own.rules } as PresetRules,
      parts: { ...origin.parts, ...own.parts } as PresetParts,
      cover: { ...origin.cover, ...own.cover } as PresetCover,
      levels: own.levels ?? origin.levels!,
    }
  }

  private builtinTemplate(base: BuiltinId, kind: TemplateKind): { readonly path: string; readonly text: string } {
    const paths = [join(this.folder(base), TEMPLATE_FILES[kind]), join(this.skillsDir, 'templates', TEMPLATE_FILES[kind])]
    const path = paths.find((candidate) => existsSync(candidate)) ?? paths[1]!
    return { path, text: readText(path) }
  }

  private builtinTopics(): BuiltinTopic[] {
    return (readJson(join(this.skillsDir, 'knowledge-base', 'topics.json')) ?? []) as BuiltinTopic[]
  }

  private edits(): TopicEdit[] {
    const value = readJson(join(this.homeDir, 'topics.json'))
    return Array.isArray(value)
      ? value.filter((entry): entry is TopicEdit => isRecord(entry) && typeof entry.id === 'string' && typeof entry.name === 'string' && Array.isArray(entry.aliases))
      : []
  }

  /** Replace the changes of some topics and drop those of others. */
  private saveEdits(changes: readonly TopicEdit[], dropped: ReadonlySet<string> = new Set()): void {
    const ids = new Set([...dropped, ...changes.map((change) => change.id)])
    writeJson(join(this.homeDir, 'topics.json'), [...this.edits().filter((edit) => !ids.has(edit.id)), ...changes])
  }

  /** Built-in topics with the user's changes, then the user's own; `difficulty` is the one before any preset. */
  private allTopics(): Omit<Topic, 'included'>[] {
    const edits = new Map(this.edits().map((edit) => [edit.id, edit]))
    const names = new Map(this.groups().map((group) => [group.id, group.name]))
    const groupName = (chosen: string | undefined, standard: string): string => names.get(chosen ?? '') ?? names.get(standard) ?? names.get(FALLBACK_GROUP) ?? FALLBACK_GROUP
    const builtin = this.builtinTopics().map((topic) => {
      const edit = edits.get(topic.name)
      const { name, aliases } = edit ?? topic
      edits.delete(topic.name)
      return { id: topic.name, name, aliases, group: groupName(edit?.group, topic.group), difficulty: topic.difficulty, custom: false }
    })
    const own = [...edits.values()].filter((edit) => isDifficulty(edit.difficulty))
      .map(({ id, name, aliases, difficulty, group }) => ({ id, name, aliases, group: groupName(group, OWN_GROUP), difficulty: difficulty!, custom: true }))
    const topics = [...builtin, ...own]
    // A topic whose name became an alias was merged; removing that alias brings it back.
    const aliases = new Set(topics.flatMap((topic) => topic.aliases.map(foldTopic)))
    return topics.filter((topic) => !aliases.has(foldTopic(topic.name)))
  }

  private saveTopicChoice(presetId: string, id: string, difficulty: number, included: boolean): void {
    const file = this.file(presetId)
    const { [id]: _, ...others } = file.topics?.difficulty ?? {}
    const standard = this.allTopics().find((topic) => topic.id === id)!.difficulty
    const dropped = this.file(this.baseOf(presetId, file)).topics?.excluded?.includes(id) === true
    const wanted = [...(file.topics?.included ?? []).filter((entry) => entry !== id), ...(included && dropped ? [id] : [])]
    this.saveFile(presetId, {
      ...file,
      topics: {
        difficulty: difficulty === standard ? others : { ...others, [id]: difficulty },
        excluded: [...(file.topics?.excluded ?? []).filter((entry) => entry !== id), ...(included || dropped ? [] : [id])],
        included: wanted,
      },
    })
  }
}
