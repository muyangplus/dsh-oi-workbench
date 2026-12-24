/**
 * Scores of single contestants, kept only when the user asks for it, and which accounts belong to one student.
 *
 * Everything is in `scores/` of the data directory, apart from the problems, so that names never get into a
 * problem package or a saved version. Messages of this module do not name anyone, because the panel shows them in its log.
 *
 * @module @muyangplus/algohone/api/scores
 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { ContestEntry, DifficultyLevel, ProblemEntry, ScoreAccount, ScoreBook, ScorePerson, Topic } from './contract.js'
import { topicResolver } from './pick.js'

/** What the user got wrong; the message is shown as it is. */
export class ScoreError extends Error {}

/** Source of score tables that belong to no OJ connection. */
export const TABLE_SOURCE = 'table'

/** Scores of one contest as saved. */
export interface SavedScores {
  readonly contest: string
  readonly source: string
  /** Name of the source at that time, for when its connection is gone. */
  readonly label: string
  readonly date: string
  readonly problems: readonly string[]
  readonly contestants: readonly { readonly account: string; readonly name: string; readonly rates: readonly (number | null)[] }[]
}

interface SavedPeople {
  readonly people: readonly { readonly id: string; readonly name: string; readonly accounts: readonly ScoreAccount[] }[]
  /** Pairs of {@link keyOf} that are different students. */
  readonly distinct: readonly (readonly [string, string])[]
}

/** What the book is put together with. */
export interface BookContext {
  readonly contests: readonly ContestEntry[]
  readonly problems: readonly ProblemEntry[]
  readonly sources: readonly { readonly id: string; readonly label: string }[]
  readonly topics: readonly Topic[]
  readonly levels: readonly DifficultyLevel[]
}

/** One account as text; also the id of a student made from this account alone. */
const keyOf = ({ source, account }: ScoreAccount): string => JSON.stringify([source, account])

const fold = (text: string): string => text.trim().toLowerCase()

async function readJson<T>(file: string): Promise<T | undefined> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
  try {
    return JSON.parse(text) as T
  } catch {
    // Treating it as empty would lose the students with the next change.
    throw new ScoreError(`${file} 已损坏，请修正或删除这个文件`)
  }
}

/** Local date of an ISO time, or of a Chinese date such as `2026 年 8 月 22 日`; `undefined` when there is none. */
export function localDate(text: string | undefined): string | undefined {
  const written = /(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(text ?? '')
  const date = written === null ? new Date(text ?? '') : new Date(Number(written[1]), Number(written[2]) - 1, Number(written[3]))
  if (Number.isNaN(date.getTime())) return undefined
  return [String(date.getFullYear()), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

/** Rows of a CSV file; quotes may hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  const pattern = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|\r|$)/y
  const source = text.replace(/^\ufeff/, '')
  while (pattern.lastIndex < source.length) {
    const match = pattern.exec(source)
    if (match === null) throw new ScoreError(`第 ${rows.length} 行的引号不成对`)
    rows.at(-1)!.push((match[1]?.replaceAll('""', '"') ?? match[2] ?? '').trim())
    if (match[3] === '') break
    if (match[3] !== ',') rows.push([])
    else if (pattern.lastIndex === source.length) rows.at(-1)!.push('')
  }
  return rows.filter((row) => row.some((cell) => cell !== ''))
}

export class ScoreStore {
  private readonly dir: string

  constructor(homeDir: string) {
    this.dir = join(homeDir, 'scores')
  }

  /** File name of one contest: plan ids may hold any character. */
  private file(contest: string): string {
    return join(this.dir, `${createHash('sha256').update(contest).digest('hex').slice(0, 16)}.json`)
  }

  has(contest: string): boolean {
    return existsSync(this.file(contest))
  }

  private async write(file: string, value: unknown): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 })
    // The data directory may be part of a repository, for example of dotfiles.
    if (!existsSync(join(this.dir, '.gitignore'))) await writeFile(join(this.dir, '.gitignore'), '*\n')
    const temporary = `${file}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, `${JSON.stringify(value)}\n`, { mode: 0o600 })
      await rename(temporary, file)
    } catch (error) {
      await rm(temporary, { force: true })
      throw error
    }
  }

  save(scores: SavedScores): Promise<void> {
    return this.write(this.file(scores.contest), scores)
  }

  /** Delete the scores of one contest, or everything including the students. */
  async remove(contest?: string): Promise<void> {
    await rm(contest === undefined ? this.dir : this.file(contest), { recursive: true, force: true })
  }

  async setDate(contest: string, date: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || localDate(`${date}T00:00:00`) !== date) throw new ScoreError('日期应写成 2026-08-22')
    const saved = await readJson<SavedScores>(this.file(contest))
    if (saved === undefined) throw new ScoreError('这场比赛没有保存成绩')
    await this.save({ ...saved, date })
  }

  private get peopleFile(): string {
    return join(this.dir, 'people.json')
  }

  private async readPeople(): Promise<SavedPeople> {
    return await readJson<SavedPeople>(this.peopleFile) ?? { people: [], distinct: [] }
  }

  private async readScores(contests: readonly { readonly id: string }[]): Promise<SavedScores[]> {
    const saved = await Promise.all(contests.map(({ id }) => readJson<SavedScores>(this.file(id))))
    return saved.filter((entry) => entry !== undefined)
  }

  /** Saved students, then one for every account that belongs to none of them. */
  private allPeople(scores: readonly SavedScores[], saved: SavedPeople): ScorePerson[] {
    const people = new Map<string, ScorePerson>()
    const taken = new Set<string>()
    for (const person of saved.people) {
      people.set(person.id, { ...person, saved: true })
      for (const account of person.accounts) taken.add(keyOf(account))
    }
    for (const { source, contestants } of scores) {
      for (const { account, name } of contestants) {
        const id = keyOf({ source, account })
        const known = people.get(id)
        // A later table may have the real name that an earlier one lacked.
        if (!taken.has(id) && (known === undefined || known.name === account)) people.set(id, { id, name: name || account, accounts: [{ source, account }], saved: false })
      }
    }
    return [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  }

  async book({ contests, problems, sources, topics, levels }: BookContext): Promise<ScoreBook> {
    const [scores, saved] = await Promise.all([this.readScores(contests), this.readPeople()])
    const people = this.allPeople(scores, saved)
    const owner = new Map(people.flatMap((person) => person.accounts.map((account) => [keyOf(account), person.id] as const)))
    const resolveTopic = topicResolver(topics)
    const known = new Map(problems.map((problem) => [problem.name, problem.badges]))
    const titles = new Map(contests.map((contest) => [contest.id, contest.title]))
    const labels = new Map<string, string>([...scores.map(({ source, label }) => [source, label] as const), ...sources.map(({ id, label }) => [id, label] as const)])
    const used = new Set([...scores.map(({ source }) => source), ...people.flatMap((person) => person.accounts.map(({ source }) => source))])
    return {
      contests: scores.map((entry) => ({
        id: entry.contest,
        title: titles.get(entry.contest) ?? entry.contest,
        source: entry.source,
        date: entry.date,
        problems: entry.problems.map((name) => {
          const badges = known.get(name)
          return { name, ...(badges?.difficulty === undefined ? {} : { difficulty: badges.difficulty }), topics: [...new Set((badges?.tags ?? []).map(resolveTopic))] }
        }),
        rows: entry.contestants.map(({ account, rates }) => ({ person: owner.get(keyOf({ source: entry.source, account }))!, rates })),
      })).sort((a, b) => a.date.localeCompare(b.date)),
      people,
      sources: [...used].map((id) => ({ id, label: id === TABLE_SOURCE ? '成绩表格' : labels.get(id) ?? id })),
      suggestions: this.suggest(people, saved.distinct),
      groups: Object.fromEntries(topics.map((topic) => [topic.name, topic.group])),
      levels,
    }
  }

  /** Pairs with the same user name or the same real name on different sources. */
  private suggest(people: readonly ScorePerson[], distinct: SavedPeople['distinct']): ScoreBook['suggestions'][number][] {
    const refused = new Set(distinct.map((pair) => [...pair].sort().join('\n')))
    const seen = new Map<string, ScorePerson[]>()
    const found = new Map<string, ScoreBook['suggestions'][number]>()
    for (const person of people) {
      const words = new Set([
        ...person.accounts.map(({ account }) => `用户名相同\n${fold(account)}`),
        ...(person.accounts.some(({ account }) => account === person.name) ? [] : [`姓名相同\n${fold(person.name)}`]),
      ])
      for (const word of words) {
        const earlier = seen.get(word) ?? []
        for (const other of earlier) {
          const shared = other.accounts.some(({ source }) => person.accounts.some((account) => account.source === source))
          const no = other.accounts.some((a) => person.accounts.some((b) => refused.has([keyOf(a), keyOf(b)].sort().join('\n'))))
          if (!shared && !no) found.set(`${other.id}\n${person.id}`, { ids: [other.id, person.id], reason: word.split('\n')[0]! })
        }
        seen.set(word, [...earlier, person])
      }
    }
    return [...found.values()]
  }

  /** Read, change and check the students, then save them. */
  private async change(contests: readonly ContestEntry[], work: (all: readonly ScorePerson[], saved: SavedPeople) => SavedPeople): Promise<void> {
    const [scores, saved] = await Promise.all([this.readScores(contests), this.readPeople()])
    const next = work(this.allPeople(scores, saved), saved)
    const owner = new Map(next.people.flatMap((person) => person.accounts.map((account) => [keyOf(account), person.id] as const)))
    for (const { contest, source, contestants } of scores) {
      const present = contestants.map(({ account }) => owner.get(keyOf({ source, account }))).filter((id) => id !== undefined)
      if (new Set(present).size === present.length) continue
      throw new ScoreError(`有两个用户名同时参加了「${contests.find((entry) => entry.id === contest)?.title ?? contest}」，不能对应到同一个学生`)
    }
    await this.write(this.peopleFile, next)
  }

  rename(contests: readonly ContestEntry[], id: string, name: string): Promise<void> {
    return this.change(contests, (all, saved) => {
      const person = requirePerson(all, id)
      return { ...saved, people: [...saved.people.filter((entry) => entry.id !== id), { id: person.saved ? id : randomUUID(), name: name.trim(), accounts: person.accounts }] }
    })
  }

  merge(contests: readonly ContestEntry[], ids: readonly string[]): Promise<void> {
    return this.change(contests, (all, saved) => {
      const pair = ids.map((id) => requirePerson(all, id))
      if (pair.length !== 2 || pair[0] === pair[1]) throw new ScoreError('请选择两个不同的学生')
      // A name somebody wrote says more than a user name.
      const named = pair.find((person) => person.accounts.every(({ account }) => account !== person.name)) ?? pair[0]!
      return {
        ...saved,
        people: [...saved.people.filter((entry) => !ids.includes(entry.id)), { id: randomUUID(), name: named.name, accounts: pair.flatMap((person) => person.accounts) }],
      }
    })
  }

  keepApart(contests: readonly ContestEntry[], ids: readonly string[]): Promise<void> {
    return this.change(contests, (all, saved) => {
      const [a, b] = ids.map((id) => requirePerson(all, id))
      if (a === undefined || b === undefined) throw new ScoreError('请选择两个学生')
      return { ...saved, distinct: [...saved.distinct, ...a.accounts.flatMap((one) => b.accounts.map((other) => [keyOf(one), keyOf(other)] as const))] }
    })
  }

  split(contests: readonly ContestEntry[], id: string): Promise<void> {
    return this.change(contests, (all, saved) => {
      requirePerson(all, id)
      return { ...saved, people: saved.people.filter((entry) => entry.id !== id) }
    })
  }

  /** Each row replaces what was known about its accounts; students not in the file stay. */
  async import(contests: readonly ContestEntry[], text: string, sources: BookContext['sources']): Promise<number> {
    const [header, ...rows] = parseCsv(text)
    if (header === undefined || rows.length === 0) throw new ScoreError('对照表没有内容，第一行应为列名，之后每行一个学生')
    const nameAt = header.findIndex((cell) => ['姓名', '姓名或代号', '代号', 'name'].includes(cell.toLowerCase()))
    if (nameAt < 0) throw new ScoreError('对照表缺少「姓名」列')
    const columns = header.flatMap((cell, index) => {
      if (index === nameAt || cell === '') return []
      const matches = sources.filter(({ id, label }) => id === cell || label === cell)
      if (matches.length !== 1) throw new ScoreError(`列名「${cell}」${matches.length === 0 ? '不是已有的 OJ 连接' : '对应多个 OJ 连接，请改用连接的 id'}`)
      return [{ index, source: matches[0]!.id }]
    })
    const listed = new Set<string>()
    const people = rows.map((row, index) => {
      const accounts = columns.flatMap(({ index: at, source }) => (row[at] ?? '').split('|').map((account) => ({ source, account: account.trim() }))).filter(({ account }) => account !== '')
      const name = row[nameAt] ?? ''
      if (name === '' || accounts.length === 0) throw new ScoreError(`第 ${index + 2} 行缺少${name === '' ? '姓名' : '用户名'}`)
      for (const account of accounts) {
        if (listed.has(keyOf(account))) throw new ScoreError(`第 ${index + 2} 行的用户名与前面重复`)
        listed.add(keyOf(account))
      }
      return { id: randomUUID(), name, accounts }
    })
    await this.change(contests, (_all, saved) => ({
      ...saved,
      people: [
        ...saved.people.map((person) => ({ ...person, accounts: person.accounts.filter((account) => !listed.has(keyOf(account))) })).filter((person) => person.accounts.length > 0),
        ...people,
      ],
    }))
    return people.length
  }
}

function requirePerson(people: readonly ScorePerson[], id: string): ScorePerson {
  const person = people.find((entry) => entry.id === id)
  if (person === undefined) throw new ScoreError('没有这个学生，请刷新后重试')
  return person
}
