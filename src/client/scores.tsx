/**
 * Saved scores and which user names belong to one student.
 *
 * @module @muyangplus/algohone/client/scores
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import type { ScoreBook, ScorePerson, WorkbenchAction, WorkbenchState } from '../api/contract.js'
import { DetailHead } from './layout.js'
import type { RunAction } from './shared.js'

/** One CSV cell. A leading tab keeps spreadsheets from running a user name as a formula; reading trims it again. */
function csvCell(text: string): string {
  const safe = /^[=+\-@]/.test(text) ? `\t${text}` : text
  return /[",\r\n\t]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

function download(book: ScoreBook): void {
  const rows = book.people.map((person) => [
    person.name, ...book.sources.map(({ id }) => person.accounts.filter(({ source }) => source === id).map(({ account }) => account).join('|')),
  ])
  const text = [['姓名', ...book.sources.map(({ label }) => label)], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff', text, '\r\n'], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '用户名对照表.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export function ScoresPage(props: {
  readonly book: ScoreBook
  readonly state: WorkbenchState
  readonly hidden: boolean
  readonly onHide: (value: boolean) => void
  /** Back to the analysis. */
  readonly onClose: () => void
  readonly disabled: boolean
  readonly run: RunAction
  readonly onBook: (book: ScoreBook) => void
  readonly onOpenContest: (id: string) => void
}): ReactElement {
  const { book, disabled } = props
  const [pending, setPending] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (pending === null) return undefined
    const timer = setTimeout(() => setPending(null), 5000)
    return () => clearTimeout(timer)
  }, [pending])

  const act = (title: string, action: WorkbenchAction): Promise<boolean> => props.run(action.kind, title, action, ({ scores }) => {
    if (scores !== undefined) props.onBook(scores)
  })
  /** Deleting takes a second click. */
  const remove = (key: string, title: string, action: WorkbenchAction): void => {
    if (pending !== key) return setPending(key)
    setPending(null)
    void act(title, action)
  }
  const people = new Map(book.people.map((person) => [person.id, person]))
  const labels = new Map(book.sources.map(({ id, label }) => [id, label]))
  const missing = props.state.contests.filter(({ id }) => !book.contests.some((contest) => contest.id === id))
  const accountsOf = (person: ScorePerson): string => person.accounts.map(({ source, account }) => `${account}（${labels.get(source) ?? source}）`).join('、')

  return (
    <>
      <DetailHead title="成绩与对照表" note="只保存在这台电脑的数据目录，不进入题目目录、git 与题目包">
        <label className="aho-check"><input type="checkbox" checked={props.hidden} onChange={(event) => props.onHide(event.target.checked)} />隐藏姓名</label>
        <button type="button" className="aho-btn" onClick={props.onClose}>返回分析</button>
      </DetailHead>
      <section className="aho-section">
        <h3>各场成绩</h3>
        <div className="aho-heat-wrap">
          <table className="aho-people">
            <thead><tr><th scope="col">比赛</th><th scope="col">来源</th><th scope="col">日期</th><th scope="col">人数</th><th /></tr></thead>
            <tbody>
              {book.contests.map((contest) => (
                <tr key={contest.id}>
                  <td><strong>{contest.title}</strong></td>
                  <td>{labels.get(contest.source) ?? contest.source}</td>
                  <td>
                    <input
                      key={contest.date}
                      className="aho-input"
                      type="date"
                      aria-label={`${contest.title} 的日期`}
                      defaultValue={contest.date}
                      disabled={disabled}
                      onBlur={({ target }) => { if (target.value !== '' && target.value !== contest.date) void act('保存比赛日期', { kind: 'scores-date', id: contest.id, date: target.value }) }}
                    />
                  </td>
                  <td>{contest.rows.length}</td>
                  <td>
                    <button type="button" className="aho-btn small ghost" onClick={() => props.onOpenContest(contest.id)}>重新读取</button>
                    <button
                      type="button"
                      className={pending === contest.id ? 'aho-btn small danger is-confirm' : 'aho-btn small danger'}
                      disabled={disabled}
                      onClick={() => remove(contest.id, '删除比赛成绩', { kind: 'scores-delete', id: contest.id })}
                    >
                      {pending === contest.id ? '确认删除？' : '删除成绩'}
                    </button>
                  </td>
                </tr>
              ))}
              {missing.map((contest) => (
                <tr key={contest.id}>
                  <td><strong>{contest.title}</strong></td>
                  <td colSpan={3} className="aho-hint">没有保存每个人的成绩</td>
                  <td><button type="button" className="aho-btn small" onClick={() => props.onOpenContest(contest.id)}>读取成绩</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="aho-hint">各场按日期排列。读取成绩在比赛方案的「赛后分析」中进行。</p>
      </section>
      <section className="aho-section">
        <div className="aho-section-head">
          <h3>同一个学生的用户名</h3>
          <div className="aho-row">
            <input
              ref={file}
              type="file"
              accept=".csv"
              hidden
              onChange={({ target }) => {
                const chosen = target.files?.[0]
                target.value = ''
                if (chosen !== undefined) void chosen.text().then((text) => act('导入对照表', { kind: 'people-import', text }))
              }}
            />
            <button type="button" className="aho-btn small" disabled={disabled} onClick={() => file.current?.click()}>导入 CSV</button>
            <button type="button" className="aho-btn small" disabled={book.people.length === 0} onClick={() => download(book)}>导出 CSV</button>
          </div>
        </div>
        <p className="aho-hint">CSV 的第一列是「姓名」，可以写代号；其余各列的列名是 OJ 连接的名称，内容是用户名，一格有几个时用 | 分开。</p>
        {props.hidden ? <p className="aho-text">已隐藏姓名与用户名，取消勾选「隐藏姓名」后可以修改。</p> : (
          <>
            {book.suggestions.length === 0 ? null : (
              <>
                <div className="aho-banner is-warn"><span>下面 {book.suggestions.length} 组可能是同一个学生，确认前按不同的人计算。</span></div>
                <ol className="aho-rows">
                  {book.suggestions.map(({ ids, reason }) => (
                    <li key={ids.join('\n')}>
                      <span className="aho-hint">{ids.map((id) => { const person = people.get(id)!; return `${person.name}：${accountsOf(person)}` }).join('，')}。{reason}</span>
                      <button type="button" className="aho-btn small" disabled={disabled} onClick={() => void act('保存对照表', { kind: 'people-merge', ids })}>是同一人</button>
                      <button type="button" className="aho-btn small" disabled={disabled} onClick={() => void act('保存对照表', { kind: 'people-distinct', ids })}>不是</button>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {book.people.length === 0 ? <p className="aho-hint">保存成绩后，参赛的用户名会列在这里。</p> : (
              <div className="aho-heat-wrap">
                <table className="aho-people">
                  <thead><tr><th scope="col">姓名或代号</th>{book.sources.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}<th /></tr></thead>
                  <tbody>
                    {book.people.map((person) => (
                      <tr key={person.id}>
                        <td>
                          <input
                            key={person.name}
                            className="aho-input"
                            aria-label="姓名或代号"
                            defaultValue={person.name}
                            disabled={disabled}
                            onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur() }}
                            onBlur={({ target }) => {
                              const name = target.value.trim()
                              if (name === '') target.value = person.name
                              else if (name !== person.name) void act('保存对照表', { kind: 'people-rename', id: person.id, name })
                            }}
                          />
                        </td>
                        {book.sources.map(({ id }) => (
                          <td key={id}>{person.accounts.filter(({ source }) => source === id).map(({ account }) => account).join('、') || <span className="aho-hint">没有</span>}</td>
                        ))}
                        <td>
                          {person.accounts.length > 1 ? (
                            <button type="button" className="aho-btn small ghost" disabled={disabled} onClick={() => void act('保存对照表', { kind: 'people-split', id: person.id })}>拆开</button>
                          ) : (
                            <select
                              className="aho-select"
                              aria-label={`${person.name} 与谁是同一人`}
                              value=""
                              disabled={disabled}
                              onChange={({ target }) => { if (target.value !== '') void act('保存对照表', { kind: 'people-merge', ids: [target.value, person.id] }) }}
                            >
                              <option value="">与…是同一人</option>
                              {book.people.filter(({ id }) => id !== person.id).map((other) => <option key={other.id} value={other.id}>{other.name}</option>)}
                            </select>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
      <section className="aho-section">
        <h3>删除</h3>
        <div className="aho-row">
          <button
            type="button"
            className={pending === '' ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
            disabled={disabled}
            onClick={() => remove('', '删除全部成绩与对照表', { kind: 'scores-delete' })}
          >
            {pending === '' ? '确认全部删除？' : '删除全部成绩与对照表'}
          </button>
          <span className="aho-hint">比赛方案、题目与单场的赛后分析不受影响。删除后不能恢复。</span>
        </div>
      </section>
    </>
  )
}
