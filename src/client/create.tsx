/**
 * Form that creates a problem: its directory and the first files.
 *
 * @module @muyangplus/algohone/client/create
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import { PROBLEM_TYPES } from '../api/contract.js'
import type { PresetDetail, ProblemType, WorkbenchState } from '../api/contract.js'
import { MAX_DIFFICULTY } from '../api/pick.js'
import { createPrompt } from './flow.js'
import { PlusIcon, TerminalIcon } from './icons.js'
import { DetailHead } from './layout.js'
import { presetOf } from './presets.js'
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
  const [time, setTime] = useState('1000')
  const [memory, setMemory] = useState('256')
  const [idea, setIdea] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** Created, but the browser refused to copy the instruction. */
  const [manual, setManual] = useState<{ readonly name: string; readonly text: string } | null>(null)

  const create = (withPrompt: boolean): void => {
    const name = dir.trim().replace(/^(?:\.?\/)+|\/+$/g, '')
    const problem = [title.trim() === '' && '请填写题名', name === '' && '请填写目录'].find((text) => text !== false)
    if (problem !== undefined) {
      setError(problem)
      return
    }
    setError(null)
    const text = createPrompt(`${state.root.replace(/[\\/]+$/, '')}/${name}`, title.trim(), idea)
    // Started within the click: browsers refuse the clipboard once an answer has been waited for.
    const copied = withPrompt ? Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).then((ok) => ok === true, () => false) : Promise.resolve(true)
    let created: string | undefined
    void props.run('problem-create', withPrompt ? '新建题目，并复制给 agent 的提示词' : '新建题目', {
      kind: 'problem-create', dir: name, title: title.trim(), type, tags, timeMs: Number(time), memoryMb: Number(memory),
      ...(difficulty === '' ? {} : { difficulty: Number(difficulty) }),
    }, (outcome) => { created = outcome.id }).then(async (ok) => {
      if (!ok || created === undefined) return
      if (await copied) props.onCreated(created)
      else setManual({ name: created, text })
    })
  }

  if (manual !== null) {
    return (
      <>
        <DetailHead title="题目已新建" note={manual.name} />
        <div className="aho-form">
          <p className="aho-prompt" role="status">浏览器不允许自动复制，请手动复制：{manual.text}</p>
          <div className="aho-form-actions">
            <button type="button" className="aho-btn primary" onClick={() => props.onCreated(manual.name)}>打开题目</button>
          </div>
        </div>
      </>
    )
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
            <input className="aho-input" value={dir} spellCheck={false} placeholder="例如 last-metro 或 graph/last-metro" onChange={(event) => setDir(event.target.value)} />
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
        <TopicPicker label="知识点" preset={props.topics} value={tags} onChange={setTags} />
        <label className="aho-field">
          <span>想法（可选，只写进给 agent 的提示词，不保存到题目中）</span>
          <textarea className="aho-input aho-textarea" rows={4} value={idea} placeholder="题意、期望的做法、要卡掉的错误做法" onChange={(event) => setIdea(event.target.value)} />
        </label>
        {error === null ? null : <div className="aho-form-error" role="alert">{error}</div>}
        <p className="aho-hint">会生成 spec.json、题面模板、题解模板和标程骨架，不使用 AI。没有改过的模板不算完成。</p>
        <div className="aho-form-actions">
          <button type="button" className="aho-btn ghost" onClick={props.onCancel}>取消</button>
          <button type="button" className="aho-btn" disabled={disabled} onClick={() => create(true)}><TerminalIcon size={13} />新建并复制提示词</button>
          <button type="submit" className="aho-btn primary" disabled={disabled}><PlusIcon size={13} />新建题目</button>
        </div>
      </form>
    </>
  )
}
