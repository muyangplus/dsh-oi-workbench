/**
 * Analysis of a finished contest: choose where the scores come from, then show
 * score distributions, pass rates and what deserves a second look.
 *
 * @module @muyangplus/algohone/client/analysis
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { AnalysisJob, ContestAnalysis, ContestEntry, ScoreStats, WorkbenchAction, WorkbenchState } from '../api/contract.ts'
import { fetchAnalysis } from './api.js'
import { analysisPrompt } from './flow.js'
import { PlayIcon } from './icons.js'
import { SendPrompt } from './send.js'
import type { RunAction } from './shared.js'

/** Pause between two reads of a running analysis. */
const POLL_MS = 1_000

/** Largest score table the host accepts, after Base64 encoding and with room for the rest of the request. */
const MAX_TABLE_BYTES = 2_900_000

/** Labels under the score distribution: zero, each tenth of the full score, full score. */
const BUCKETS = ['0', '1', '10', '20', '30', '40', '50', '60', '70', '80', '90', '满']

function bucketRange(index: number): string {
  if (index === 0) return '0 分'
  if (index === BUCKETS.length - 1) return '满分'
  return index === 1 ? '不到满分的 10%' : `满分的 ${index - 1}0% 至 ${index}0%`
}

const percent = (rate: number): string => `${Math.round(rate * 100)}%`

/** File content as Base64. */
function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^[^,]*,/, ''))
    reader.onerror = () => reject(reader.error ?? new Error('读取失败'))
    reader.readAsDataURL(file)
  })
}

/** Form, progress and latest result. The host keeps the result, so it survives a restart. Mount it with the plan id as key. */
export function AnalysisSection(props: {
  readonly state: WorkbenchState
  readonly contest: ContestEntry
  readonly disabled: boolean
  readonly run: RunAction
}): ReactElement {
  const { contest } = props
  // Scores can only be read from these; an exported table works for the others.
  const profiles = props.state.oj.profiles.filter((profile) => profile.kind === 'hydro' || profile.kind === 'hoj')
  const [profileId, setProfileId] = useState('')
  const [target, setTarget] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [job, setJob] = useState<AnalysisJob | null>(null)
  const [started, setStarted] = useState(false)
  // Keeping personal data is the user's decision; once made, it holds for the next contests too.
  const [keep, setKeep] = useState(props.state.scored.length > 0)
  const [owner, setOwner] = useState('table')
  const [account, setAccount] = useState('')
  const active = started || job?.status === 'running'

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async (): Promise<void> => {
      const result = await fetchAnalysis(contest.id)
      if (stopped) return
      if (result.ok) setJob(result.value)
      if (active) timer = setTimeout(() => void read(), POLL_MS)
    }
    void read()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [contest.id, active])

  const profile = profiles.find((entry) => entry.id === profileId)
  const configured = profile === undefined || props.state.credentials[profile.id]?.configured === true
  const filled = profile === undefined ? file !== null : target.trim() !== ''

  const start = async (): Promise<void> => {
    setError(null)
    let action: WorkbenchAction
    if (profile !== undefined) {
      action = { kind: 'contest-analyze', id: contest.id, profileId: profile.id, contest: target.trim(), ...(keep ? { keep: {} } : {}) }
    } else {
      if (file === null) return
      if (file.size > MAX_TABLE_BYTES) return setError('成绩表超过 2.9 MB，请只保留成绩后另存，或改用脚本分析')
      try {
        action = { kind: 'contest-analyze', id: contest.id, table: { name: file.name, data: await readBase64(file) }, ...(keep ? { keep: { source: owner, account: account.trim() } } : {}) }
      } catch {
        return setError('无法读取这个文件，请重新选择')
      }
    }
    setStarted(true)
    await props.run(`contest-analyze:${contest.id}`, `赛后分析 ${contest.title}`, action)
    setStarted(false)
  }

  const disabled = props.disabled || active
  const last = job?.last
  return (
    <section className="aho-section">
      <h3>赛后分析</h3>
      <div className="aho-fields">
        <label className="aho-field">
          <span>成绩来源</span>
          <select className="aho-select" value={profileId} disabled={disabled} onChange={(event) => setProfileId(event.target.value)}>
            <option value="">成绩表格</option>
            {profiles.map((entry) => <option key={entry.id} value={entry.id}>{entry.name || entry.id}</option>)}
          </select>
        </label>
        {profile === undefined ? (
          <label className="aho-field is-wide">
            <span>CSV 或 xlsx 文件</span>
            <input className="aho-input aho-file" type="file" accept=".csv,.tsv,.txt,.xlsx" disabled={disabled} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
        ) : (
          <label className="aho-field is-wide">
            <span>比赛网址或 id</span>
            <input className="aho-input" value={target} disabled={disabled} placeholder={`${profile.base}/contest/…`} onChange={(event) => setTarget(event.target.value)} />
          </label>
        )}
        <button type="button" className="aho-btn" disabled={disabled || !filled || !configured} onClick={() => void start()}>
          <PlayIcon size={13} />{active ? '正在分析' : '开始分析'}
        </button>
      </div>
      <label className="aho-check">
        <input type="checkbox" checked={keep} disabled={disabled} onChange={(event) => setKeep(event.target.checked)} />
        同时保存每个人的成绩，用于多场分析
      </label>
      {!keep ? null : (
        <>
          {profile !== undefined ? null : (
            <div className="aho-fields">
              <label className="aho-field">
                <span>用户名来自</span>
                <select className="aho-select" value={owner} disabled={disabled} onChange={(event) => setOwner(event.target.value)}>
                  <option value="table">不属于任何 OJ 连接</option>
                  {props.state.oj.profiles.map((entry) => <option key={entry.id} value={entry.id}>{entry.name || entry.id}</option>)}
                </select>
              </label>
              <label className="aho-field">
                <span>用户名所在的列</span>
                <input className="aho-input" value={account} disabled={disabled} placeholder="自动识别" onChange={(event) => setAccount(event.target.value)} />
              </label>
            </div>
          )}
          <p className="aho-hint">用户名与得分只保存在这台电脑的数据目录，不进入题目目录、git 与题目包，可以随时在「多场分析」中删除。</p>
        </>
      )}
      {error === null ? null : <p className="aho-form-error">{error}</p>}
      <p className="aho-hint" aria-live="polite">
        {active ? job?.status === 'running' ? job.message : '准备分析'
          : !configured ? '此连接还没有登录，请先在「OJ」页登录。'
            : profile === undefined ? '每行一名选手，每题一列得分。Hydro、HOJ、SyncOJ 导出的 OI 成绩表可以直接使用。'
              : '读取每题得分与逐点结果，不修改 OJ 上的内容。每人每题一次请求，人多时需要几分钟。'}
      </p>
      {active || last === undefined ? null : <Report contest={contest} report={last.report} source={last.source} at={last.at} />}
    </section>
  )
}

/** One bar of {@link Columns}. */
interface Column {
  readonly label: string
  /** Height, from 0 to 1. */
  readonly share: number
  readonly tip: string
  /** Text above the bar. */
  readonly value?: string
}

/** Room above the columns for the text of the highest one, in pixels. */
const VALUE_HEIGHT = 18

/** Most labels that fit under one chart. */
const MAX_LABELS = 12

/** Small column chart of one series; hovering a column explains it. */
function Columns(props: { readonly title: string; readonly columns: readonly Column[] }): ReactElement {
  const step = Math.ceil(props.columns.length / MAX_LABELS)
  return (
    <figure className="aho-histogram">
      <figcaption>{props.title}</figcaption>
      <ol>
        {props.columns.map((column, index) => (
          <li key={index} data-tip={column.tip}>
            <span className="aho-column-plot" aria-hidden="true">
              {column.value === undefined ? null : <span>{column.value}</span>}
              <i style={{ height: `calc((100% - ${VALUE_HEIGHT}px) * ${column.share})` }} />
            </span>
            <span aria-hidden="true">{index % step === 0 ? column.label : '\u00a0'}</span>
            <span className="aho-sr">{column.tip}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}

function Distribution(props: { readonly stats: ScoreStats }): ReactElement {
  const { histogram } = props.stats
  const top = Math.max(1, ...histogram)
  return (
    <Columns
      title="得分分布（人数，横轴为得分占满分的百分比）"
      columns={histogram.map((count, index) => ({
        label: BUCKETS[index] ?? '',
        share: count / top,
        tip: `${bucketRange(index)}：${count} 人`,
        ...(count === 0 ? {} : { value: String(count) }),
      }))}
    />
  )
}

/** The numbers of one distribution, in words. */
function statsLine(stats: ScoreStats): string {
  if (stats.count === 0) return '没有成绩'
  return `平均 ${stats.mean} / ${stats.full}，中位数 ${stats.median}，标准差 ${stats.stdev}，最高 ${stats.max}`
}

function Report(props: { readonly contest: ContestEntry; readonly report: ContestAnalysis; readonly source: string; readonly at: string }): ReactElement {
  const { report } = props
  const prompt = analysisPrompt(props.contest, report)
  return (
    <>
      <p className="aho-hint">
        {`${props.source}，${new Date(props.at).toLocaleString('zh-CN', { hour12: false })} 分析。${report.contestants} 人参赛`}
        {report.absent === 0 ? '。' : `，另有 ${report.absent} 人没有提交，不计入。`}
      </p>
      {report.warnings.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
      <ul className="aho-verify aho-analysis">
        {report.problems.length < 2 ? null : (
          <li>
            <div className="aho-verify-head"><strong>总分</strong><span>{statsLine(report.total)}</span></div>
            <Distribution stats={report.total} />
          </li>
        )}
        {report.problems.map((problem) => (
          <li key={problem.label}>
            <div className="aho-verify-head">
              <strong>{problem.title === '' || problem.label.includes(problem.title) ? problem.label : `${problem.label} ${problem.title}`}</strong>
              <span>{statsLine(problem)}</span>
              <span>提交 {problem.submitted} 人</span>
              {problem.discrimination === null ? null : (
                <span title="这道题的得分与其他题总分的相关系数，越接近 1，越能区分水平不同的选手">区分度 {problem.discrimination.toFixed(2)}</span>
              )}
            </div>
            {problem.findings.map((text) => <p key={text} className="aho-hint aho-warn">{text}</p>)}
            <div className="aho-charts">
              <Distribution stats={problem} />
              {problem.cases.length === 0 ? null : (
                <Columns
                  title="各测试点通过率"
                  columns={problem.cases.map(({ name, passed, ran, rate }) => ({
                    label: name,
                    share: rate ?? 0,
                    tip: rate === null ? `测试点 ${name}：没有运行` : `测试点 ${name}：${passed} / ${ran} 人通过，${percent(rate)}`,
                  }))}
                />
              )}
            </div>
            {problem.groups.length === 0 ? null : (
              <dl className="aho-bars">
                {problem.groups.map((group) => (
                  <div key={group.label} title={`测试点 ${group.cases.join('、')}`}>
                    <dt>{group.label}{group.score === null ? '' : `（${group.score} 分）`}</dt>
                    <dd>
                      <span className="aho-bar"><span style={{ width: `${(group.rate ?? 0) * 100}%` }} /></span>
                      <span className="aho-bar-value">{group.passed} / {group.ran} 人</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
      {prompt === undefined ? null : (
        <div className="aho-row">
          <span className="aho-hint">只发送上面标出的问题，不含选手的姓名与成绩。</span>
          <SendPrompt {...prompt} action="让 agent 给出改题建议" />
        </div>
      )}
    </>
  )
}
