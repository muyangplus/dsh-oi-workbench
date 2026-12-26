/**
 * Test data tools of one problem: generation, validation and stress testing.
 *
 * @module @muyangplus/algohone/client/data-tools
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import type { ProblemEntry, SavedCheck, WorkbenchAction } from '../api/contract.ts'
import { SavedResult } from './checks.js'
import { CheckIcon, PlayIcon, RefreshIcon } from './icons.js'

export function DataTools(props: {
  readonly problem: ProblemEntry
  readonly checks: readonly SavedCheck[]
  readonly disabled: boolean
  readonly run: (key: string, label: string, action: WorkbenchAction) => Promise<unknown>
}): ReactElement {
  const { problem, disabled } = props
  const [answersOnly, setAnswersOnly] = useState(false)
  const [source, setSource] = useState('')
  const [rounds, setRounds] = useState('')
  const [error, setError] = useState<string | null>(null)

  const stress = (): void => {
    const count = rounds.trim() === '' ? undefined : Number(rounds.trim())
    if (count !== undefined && (!Number.isInteger(count) || count < 1 || count > 1_000_000)) {
      setError('轮数需为 1–1000000 之间的整数')
      return
    }
    setError(null)
    const file = source.trim()
    void props.run(`stress:${problem.path}`, `对拍 ${problem.name}`, {
      kind: 'stress', dir: problem.path, ...(file === '' ? {} : { source: file }), ...(count === undefined ? {} : { rounds: count }),
    })
  }

  return (
    <>
      <section className="aho-section">
        <h3>重造数据</h3>
        <div className="aho-row">
          <span className="aho-hint">用 generator/ 中的生成器重新生成全部输入，再用标程生成答案。有变化的旧文件备份到 data-backup/。</span>
          <label className="aho-check">
            <input type="checkbox" checked={answersOnly} onChange={(event) => setAnswersOnly(event.target.checked)} />
            只重算答案
          </label>
          <button
            type="button"
            className="aho-btn"
            disabled={disabled}
            onClick={() => void props.run(`generate:${problem.path}`, `重造数据 ${problem.name}`, { kind: 'generate', dir: problem.path, answersOnly })}
          >
            <RefreshIcon size={13} />重造数据
          </button>
        </div>
      </section>
      <section className="aho-section">
        <h3>数据校验</h3>
        <div className="aho-row">
          <span className="aho-hint">用 validator.cpp 检查每个输入的格式与范围，并提示没有取到的上下界。</span>
          <button
            type="button"
            className="aho-btn"
            disabled={disabled}
            onClick={() => void props.run(`validate:${problem.path}`, `校验数据 ${problem.name}`, { kind: 'validate', dir: problem.path })}
          >
            <CheckIcon size={13} />校验数据
          </button>
        </div>
        <SavedResult problem={problem} checks={props.checks} kind="validate" />
      </section>
      <section className="aho-section">
        <h3>自动对拍</h3>
        <div className="aho-fields">
          <label className="aho-field">
            <span>与暴力比较的源码</span>
            <input className="aho-input" value={source} onChange={(event) => setSource(event.target.value)} placeholder="标程；填错解可寻找击杀数据" />
          </label>
          <label className="aho-field is-short">
            <span>轮数</span>
            <input className="aho-input" inputMode="numeric" value={rounds} onChange={(event) => setRounds(event.target.value)} placeholder="10000" />
          </label>
          <button type="button" className="aho-btn" disabled={disabled} onClick={stress}>
            <PlayIcon size={13} />开始对拍
          </button>
        </div>
        {error === null ? null : <p className="aho-form-error">{error}</p>}
        <SavedResult problem={problem} checks={props.checks} kind="stress" />
      </section>
    </>
  )
}
