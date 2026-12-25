/**
 * Form that creates a problem: its directory and the first files.
 *
 * @module @muyangplus/algohone/client/create
 */
import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'

import { PROBLEM_TYPES } from '../api/contract.js'
import type { PresetDetail, ProblemType, WorkbenchState } from '../api/contract.js'
import { sameName } from '../api/filter.js'
import { MAX_DIFFICULTY } from '../api/pick.js'
import { createPrompt } from './flow.js'
import { PlusIcon, SendIcon } from './icons.js'
import { DetailHead } from './layout.js'
import { presetOf } from './presets.js'
import { useSender } from './send.js'
import type { RunAction } from './shared.js'
import { TopicPicker } from './topic-picker.js'

export function CreateForm(props: {
  readonly state: WorkbenchState
  readonly topics: PresetDetail | null
  readonly busy: string | null
  readonly run: RunAction
  /** Receives the name of the new problem. */
  readonly onCreated: (name: string) => void
  readonly onCancel: () => void
}): ReactElement {
  const { state } = props
  const preset = presetOf(state, undefined)
  const [title, setTitle] = useState('')
  const [dir, setDir] = useState('')
  const [type, setType] = useState<ProblemType>('traditional')
  const [difficulty, setDifficulty] = useState('')
  const [tags, setTags] = useState<readonly string[]>([])
  const [time, setTime] = useState(String(preset.rules.timeMs))
  const [memory, setMemory] = useState(String(preset.rules.memoryMb))
  const [idea, setIdea] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { send } = useSender()

  const name = dir.trim().replace(/^(?:\.?\/)+|\/+$/g, '')
  const same = useMemo(() => sameName(name, state.problems ?? []), [name, state.problems])

  const create = (withAgent: boolean): void => {
    const problem = [title.trim() === '' && '请填写题名', name === '' && '请填写目录', same.taken !== undefined && `已经有 ${same.taken} 这道题，请换一个英文名`].find((text) => text !== false)
    if (problem !== undefined) {
      setError(problem)
      return
    }
    setError(null)
    const text = createPrompt(`${state.root.replace(/[\\/]+$/, '')}/${name}`, title.trim(), idea)
    let created: string | undefined
    void props.run('problem-create', '新建题目', {
      kind: 'problem-create', dir: name, title: title.trim(), type, tags, timeMs: Number(time), memoryMb: Number(memory),
      ...(difficulty === '' ? {} : { difficulty: Number(difficulty) }),
    }, (outcome) => { created = outcome.id }).then((ok) => {
      if (!ok || created === undefined) return
      props.onCreated(created)
      if (withAgent) send({ label: `制作 ${created}`, text, about: created })
    })
  }

  const disabled = props.busy !== null
  return (
    <>
      <DetailHead title="新建题目" note={`按「${preset.name}」生成题目目录与初始文件`} />
      <form className="aho-form" onSubmit={(event) => { event.preventDefault(); if (!disabled) create(false) }}>
        <div className="aho-form-grid">
          <label className="aho-field">
            <span>题名</span>
            <input className="aho-input" autoFocus maxLength={100} value={title} placeholder="例如 末班地铁" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="aho-field">
            <span>目录（英文名）</span>
            <input className="aho-input" value={dir} spellCheck={false} placeholder="例如 last-metro 或 graph/last-metro" aria-invalid={same.taken !== undefined} aria-describedby="aho-same-name" onChange={(event) => setDir(event.target.value)} />
          </label>
          <label className="aho-field">
            <span>类型</span>
            <select className="aho-select" value={type} onChange={(event) => setType(event.target.value as ProblemType)}>
              {(Object.keys(PROBLEM_TYPES) as ProblemType[]).map((key) => <option key={key} value={key}>{PROBLEM_TYPES[key]}</option>)}
            </select>
          </label>
          <label className="aho-field">
            <span>难度</span>
            <select className="aho-select" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option value="">以后再定</option>
              {Array.from({ length: MAX_DIFFICULTY }, (_, index) => index + 1).map((value) => {
                const level = preset.levels.find((entry) => value >= entry.min && value <= entry.max)
                return <option key={value} value={value}>{level === undefined ? value : `${value}，${level.name}`}</option>
              })}
            </select>
          </label>
          <label className="aho-field">
            <span>时限（毫秒）</span>
            <input className="aho-input" inputMode="numeric" value={time} onChange={(event) => setTime(event.target.value)} />
          </label>
          <label className="aho-field">
            <span>空间（MB）</span>
            <input className="aho-input" inputMode="numeric" value={memory} onChange={(event) => setMemory(event.target.value)} />
          </label>
        </div>
        <p id="aho-same-name" className={same.taken === undefined ? 'aho-hint aho-warn' : 'aho-form-error'} aria-live="polite" hidden={same.taken === undefined && same.others.length === 0}>
          {same.taken !== undefined ? `已经有 ${same.taken} 这道题，请换一个英文名`
            : `英文名与 ${same.others.slice(0, 3).join('、')}${same.others.length > 3 ? ` 等 ${same.others.length} 道题` : ''} 相同。可以新建，但不能放进同一场比赛。`}
        </p>
        <TopicPicker label="知识点" preset={props.topics} value={tags} onChange={setTags} />
        <label className="aho-field">
          <span>想法（可选，只写进给 agent 的指令，不保存到题目中）</span>
          <textarea className="aho-input aho-textarea" rows={4} value={idea} placeholder="题意、期望的做法、要卡掉的错误做法" onChange={(event) => setIdea(event.target.value)} />
        </label>
        {error === null ? null : <div className="aho-form-error" role="alert">{error}</div>}
        <p className="aho-hint">会生成 spec.json、题面模板、题解模板和标程骨架，不使用 AI。没有改过的模板不算完成。</p>
        <div className="aho-form-actions">
          <button type="button" className="aho-btn ghost" onClick={props.onCancel}>取消</button>
          <button type="button" className="aho-btn" disabled={disabled} onClick={() => create(true)}><SendIcon size={13} />新建并发送给 agent</button>
          <button type="submit" className="aho-btn primary" disabled={disabled}><PlusIcon size={13} />新建题目</button>
        </div>
      </form>
    </>
  )
}
