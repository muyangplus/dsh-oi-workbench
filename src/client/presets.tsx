/**
 * Templates page: the presets new problems and contests start from.
 *
 * @module @muyangplus/algohone/client/presets
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'

import { CONTEST_LANGUAGES, CPP_STANDARDS, MAX_TIME_FACTOR, OPTIMIZE_LEVELS, RELAXED_LANGUAGES, STATEMENT_PARTS, TEMPLATE_LABELS } from '../api/contract.js'
import type { ContestLanguage, ContestRule, CppStandard, OptimizeLevel, Preset, PresetCover, PresetDetail, PresetItem, PresetParts, PresetRules, RelaxedLanguage, RenderedMarkdown, StatementPartKey, TemplateKind, WorkbenchState } from '../api/contract.js'
import { fetchPreset, fetchPreview, KATEX_STYLESHEET } from './api.js'
import type { ApiResult } from './api.js'
import { CodeEditor, ThemePicker } from './code.js'
import { PlusIcon, TrashIcon } from './icons.js'
import { DetailHead, SplitView } from './layout.js'
import type { RunAction } from './shared.js'
import { KnowledgeView } from './topics.js'

/** Names of the contest rules. */
export const RULE_LABELS: Readonly<Record<ContestRule, string>> = { oi: 'OI', ioi: 'IOI', acm: 'ACM' }

const SCORING_LABELS: Readonly<Record<PresetRules['scoring'], string>> = { points: '按测试点给分', subtasks: '按子任务给分', all: '全部通过才算通过' }
const IO_LABELS: Readonly<Record<PresetRules['io'], string>> = { file: '文件读写', standard: '标准输入输出' }
const standardLabel = (standard: CppStandard): string => standard.replace('c', 'C')
const STANDARD_LABELS = Object.fromEntries(CPP_STANDARDS.map((standard) => [standard, standardLabel(standard)])) as Record<CppStandard, string>
const OPTIMIZE_LABELS = Object.fromEntries(OPTIMIZE_LEVELS.map((level) => [level, level === 'O0' ? '不开优化（-O0）' : `-${level}`])) as Record<OptimizeLevel, string>

function mapLanguages<T>(value: (key: RelaxedLanguage) => T): Record<RelaxedLanguage, T> {
  return { java: value('java'), kotlin: value('kotlin'), python: value('python') }
}

/** What each text is for, and what to know while editing it. */
const TEXTS: Readonly<Record<TemplateKind, { readonly use: string; readonly editing: string }>> = {
  code: { use: '标程、暴力、错解和题解中的 C++ 代码', editing: '保存时按预设的 C++ 标准检查能否编译。' },
  editorial: { use: '题解的小节与固定文字', editing: '用 Markdown 书写，{{ }} 中是给 agent 的填写说明。' },
  statement: { use: '题面的固定文字与附加小节', editing: '可以增加小节和固定文字。题目描述、输入格式、输出格式、数据范围这几个名称不能改，打包时按它们拆分题面。' },
  requirements: { use: 'agent 出题前必须读的要求，优先于内置规范', editing: '例如测试点数量、分档习惯、缺省时限与内存。数据、答案与标程的正确性检查不受它影响。' },
  misleading: { use: '开启误导向样例解释时，agent 按它写', editing: '每句话属实、不让题意有歧义、错解被数据卡住、题解点明陷阱，这几条由规范与检查保证，改了提示词也有效。' },
  contest: { use: '发布比赛到 OJ 时填写的说明', editing: '可以使用 {{比赛名称}}、{{题数}}、{{赛制}}、{{开始时间}}、{{结束时间}}、{{时长}}，发布时自动填入，预演时可以看到结果。' },
}

const PART_KEYS = Object.keys(STATEMENT_PARTS) as StatementPartKey[]

/** The preset a contest uses, which follows the one in use unless the contest names another. */
export function presetOf(state: WorkbenchState, id: string | undefined): Preset {
  const { current, list } = state.presets
  return list.find((preset) => preset.id === id) ?? list.find((preset) => preset.id === current) ?? list[0]!
}

export function PresetsTab(props: { readonly state: WorkbenchState; readonly busy: string | null; readonly run: RunAction }): ReactElement {
  const { state, run } = props
  const { current, list } = state.presets
  const disabled = props.busy !== null
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<PresetDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [knowledge, setKnowledge] = useState(false)
  const preset = presetOf(state, selected ?? undefined)

  // The snapshot has no texts, so they are read again whenever it changes.
  useEffect(() => {
    let active = true
    void fetchPreset(preset.id).then((result) => {
      if (!active) return
      if (result.ok) setDetail(result.value)
      setError(result.ok ? null : result.error)
    })
    return () => { active = false }
  }, [preset.id, state])

  const shown = detail?.id === preset.id ? detail : null
  return (
    <SplitView
      label="预设列表"
      items={list.map((entry) => ({
        key: entry.id,
        title: entry.name,
        ...(entry.id === current ? { meta: '正在使用' } : entry.builtin ? { meta: '内置' } : {}),
        extra: <span className="aho-item-note">{entry.summary}</span>,
      }))}
      selected={preset.id}
      onSelect={(id) => { setSelected(id); setKnowledge(false) }}
    >
      {shown === null ? <p className={error === null ? 'aho-hint' : 'aho-form-error'}>{error ?? '正在读取'}</p>
        : knowledge ? <KnowledgeView key={shown.id} view={state.topicView} preset={shown} problems={state.problems} disabled={disabled} run={run} onBack={() => setKnowledge(false)} />
          : <PresetPage key={shown.id} preset={shown} current={current} disabled={disabled} run={run} onSelect={setSelected} onKnowledge={() => setKnowledge(true)} />}
    </SplitView>
  )
}

function PresetPage(props: {
  readonly preset: PresetDetail
  readonly current: string
  readonly disabled: boolean
  readonly run: RunAction
  readonly onSelect: (id: string) => void
  readonly onKnowledge: () => void
}): ReactElement {
  const { preset, disabled, run } = props
  const { id, name, builtin, baseName, rules, parts, cover, texts, levels, topics } = preset
  const [naming, setNaming] = useState<{ readonly verb: 'copy' | 'rename'; readonly name: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState<PresetItem | null>(null)

  const submitName = async (): Promise<void> => {
    if (naming === null) return
    let created: string | undefined
    const ok = await run(`preset-${naming.verb}`, naming.verb === 'copy' ? `复制预设 ${name}` : `重命名预设 ${name}`, { kind: `preset-${naming.verb}`, id, name: naming.name }, (outcome) => { created = outcome.id })
    if (!ok) return
    setNaming(null)
    if (created !== undefined) props.onSelect(created)
  }
  const save = async (item: PresetItem, label: string, value: string | PresetRules | PresetParts | PresetCover | null): Promise<void> => {
    if (await run(`preset-save:${item}`, `${value === null ? '恢复' : '保存'}${label}`, { kind: 'preset-save', id, item, value })) setEditing(null)
  }

  /** One line per item, with its editor below while it is open. */
  const row = (item: Exclude<PresetItem, 'levels'> | 'knowledge', label: string, use: string, editor?: ReactElement): ReactElement => {
    const changed = preset.changed.includes(item)
    const open = item === 'knowledge' ? props.onKnowledge : (): void => setEditing(editing === item ? null : item)
    return (
      <li key={item} className={editing === item ? 'aho-preset-item is-open' : 'aho-preset-item'}>
        <strong>{label}</strong>
        <span className="aho-hint">{use}</span>
        {builtin ? null : <span className={changed ? 'aho-preset-state is-changed' : 'aho-preset-state'}>{changed ? '已修改' : item === 'code' ? '没有设置' : `沿用 ${baseName}`}</span>}
        <button type="button" className="aho-btn small" aria-label={`${builtin ? '查看' : '修改'}${label}`} aria-expanded={item === 'knowledge' ? undefined : editing === item} onClick={open}>
          {editing === item ? '收起' : builtin ? '查看' : '修改'}
        </button>
        {editing === item ? editor : null}
      </li>
    )
  }
  const editorProps = { readOnly: builtin, disabled, onCancel: () => setEditing(null) }

  return (
    <>
      <DetailHead title={name} note={builtin ? '内置预设不能修改，复制一份后再改。' : `新写的内容按它生成，已有的文件不变。没有改过的项目沿用 ${baseName}。`}>
        {id === props.current ? <span className="aho-hint">正在使用</span> : (
          <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void run('preset-use', `使用预设 ${name}`, { kind: 'preset-use', id })}>使用</button>
        )}
        <button type="button" className="aho-btn" disabled={disabled} onClick={() => setNaming({ verb: 'copy', name: `${name} 副本` })}><PlusIcon size={13} />复制</button>
        {builtin ? null : <button type="button" className="aho-btn" disabled={disabled} onClick={() => setNaming({ verb: 'rename', name })}>重命名</button>}
        {builtin || id === 'mine' ? null : (
          <button
            type="button"
            className={confirming ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
            disabled={disabled}
            onBlur={() => setConfirming(false)}
            onClick={() => { if (confirming) void run('preset-delete', `删除预设 ${name}`, { kind: 'preset-delete', id }); setConfirming(!confirming) }}
          >
            <TrashIcon size={13} />{confirming ? '确认删除？' : '删除'}
          </button>
        )}
      </DetailHead>
      {naming === null ? null : (
        <form className="aho-section aho-row" onSubmit={(event) => { event.preventDefault(); void submitName() }}>
          <input className="aho-input" aria-label="预设名称" autoFocus maxLength={40} value={naming.name} onChange={(event) => setNaming({ ...naming, name: event.target.value })} />
          <button type="submit" className="aho-btn primary" disabled={disabled || naming.name.trim() === ''}>{naming.verb === 'copy' ? '新建' : '保存'}</button>
          <button type="button" className="aho-btn" onClick={() => setNaming(null)}>取消</button>
        </form>
      )}
      <section className="aho-section">
        <ul className="aho-rows">
          {row('rules', '赛制与评测', `${RULE_LABELS[rules.contest]} 赛制，${SCORING_LABELS[rules.scoring]}，${IO_LABELS[rules.io]}，${standardLabel(rules.cppStandard)} -${rules.optimize}`,
            <RulesEditor {...editorProps} rules={rules} changed={preset.changed.includes('rules')} onSave={(value) => void save('rules', '赛制与评测', value)} />)}
          {row('parts', '题面包含的部分', `${PART_KEYS.filter((key) => !parts.hide.includes(key)).map((key) => STATEMENT_PARTS[key]).join('、') || '只有固定的部分'}${parts.misleading ? '，样例解释误导向' : ''}`,
            <PartsEditor {...editorProps} parts={parts} changed={preset.changed.includes('parts')} onSave={(value) => void save('parts', '题面包含的部分', value)} />)}
          {(['code', 'editorial', 'statement', 'requirements', 'misleading'] as const).map((kind) => row(kind, TEMPLATE_LABELS[kind], TEXTS[kind].use,
            <TextEditor {...editorProps} kind={kind} preset={preset} onSave={(value) => void save(kind, TEMPLATE_LABELS[kind], value)} />))}
          {row('cover', '封面与注意事项', `试卷第一页的文字，${cover.notes.length} 条注意事项`,
            <CoverEditor {...editorProps} cover={cover} changed={preset.changed.includes('cover')} onSave={(value) => void save('cover', '封面与注意事项', value)} />)}
          {row('contest', TEMPLATE_LABELS.contest, TEXTS.contest.use,
            <TextEditor {...editorProps} kind="contest" preset={preset} onSave={(value) => void save('contest', TEMPLATE_LABELS.contest, value)} />)}
          {row('knowledge', '知识点与难度', `${levels.map((level) => level.name).join('、')}，收录 ${topics.filter((topic) => topic.included).length} 个知识点`)}
        </ul>
        {texts.code.text === '' && builtin ? <p className="aho-hint">内置预设没有代码模板，agent 按题目需要书写。</p> : null}
      </section>
    </>
  )
}

interface EditorProps<T> {
  readonly readOnly: boolean
  readonly disabled: boolean
  readonly onCancel: () => void
  /** `null` goes back to the built-in value. */
  readonly onSave: (value: T | null) => void
}

function EditorButtons(props: { readonly disabled: boolean; readonly changed: boolean; readonly onReset: () => void; readonly onCancel: () => void; readonly onSave: () => void }): ReactElement {
  return (
    <div className="aho-row">
      <button type="button" className="aho-btn primary" disabled={props.disabled} onClick={props.onSave}>保存</button>
      <button type="button" className="aho-btn" disabled={props.disabled} onClick={props.onCancel}>取消</button>
      {props.changed ? <button type="button" className="aho-btn danger" disabled={props.disabled} onClick={props.onReset}>恢复默认</button> : null}
    </div>
  )
}

type TextView = 'preview' | 'source' | 'both'

const TEXT_VIEWS: Readonly<Record<TextView, string>> = { preview: '预览', source: '原文', both: '两栏' }

/** Wait for a pause in typing before rendering again. */
const PREVIEW_DELAY_MS = 250

/** The draft as it will look. The previous result stays on screen while a new one is on its way. */
function TemplatePreview(props: { readonly text: string; readonly pane: RefObject<HTMLDivElement | null> }): ReactElement {
  const { text } = props
  const [result, setResult] = useState<ApiResult<RenderedMarkdown> | null>(null)
  const first = useRef(true)
  useEffect(() => {
    let current = true
    const timer = setTimeout(() => {
      first.current = false
      void fetchPreview(text).then((next) => { if (current) setResult(next) })
    }, first.current ? 0 : PREVIEW_DELAY_MS)
    return () => { current = false; clearTimeout(timer) }
  }, [text])
  return (
    <div ref={props.pane} className="aho-template-preview" role="region" aria-label="预览" tabIndex={0}>
      <link rel="stylesheet" href={KATEX_STYLESHEET} />
      {text.trim() === '' ? <p className="aho-hint">没有内容</p>
        : result === null ? <p className="aho-hint">正在渲染…</p>
          : !result.ok ? <p className="aho-form-error">{result.error}</p> : (
            <>
              {result.value.warnings.map((warning, index) => <p key={index} className="aho-form-error">{warning}</p>)}
              <div className="aho-statement" dangerouslySetInnerHTML={{ __html: result.value.html }} />
            </>
          )}
    </div>
  )
}

function TextEditor(props: EditorProps<string> & { readonly kind: TemplateKind; readonly preset: PresetDetail }): ReactElement {
  const { kind, preset, readOnly } = props
  const { text, example, path } = preset.texts[kind]
  const [draft, setDraft] = useState(text === '' && !readOnly ? example : text)
  const code = kind === 'code'
  const [view, setView] = useState<TextView>(code ? 'source' : 'preview')
  const pane = useRef<HTMLDivElement>(null)
  const follow = (ratio: number): void => {
    if (pane.current !== null) pane.current.scrollTop = ratio * (pane.current.scrollHeight - pane.current.clientHeight)
  }
  return (
    <div className="aho-preset-editor is-text">
      <div className="aho-row aho-template-bar">
        {code ? null : (
          <div className="aho-files-mode" role="group" aria-label="显示方式">
            {(Object.keys(TEXT_VIEWS) as TextView[]).map((key) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{TEXT_VIEWS[key]}</button>
            ))}
          </div>
        )}
        <ThemePicker />
      </div>
      <div className={view === 'both' ? 'aho-template is-both' : 'aho-template'}>
        {view === 'preview' ? null : (
          <CodeEditor
            value={draft}
            language={code ? 'cpp' : 'markdown'}
            label={TEMPLATE_LABELS[kind]}
            rows={kind === 'requirements' || kind === 'contest' ? 12 : 22}
            readOnly={readOnly}
            disabled={props.disabled}
            placeholder={readOnly ? '没有设置' : undefined}
            onChange={setDraft}
            onScroll={follow}
          />
        )}
        {view === 'source' ? null : <TemplatePreview text={draft} pane={pane} />}
      </div>
      <span className="aho-hint">{TEXTS[kind].editing}{preset.changed.includes(kind) || (readOnly && text !== '') ? <>位置：<code className="aho-code">{path}</code></> : null}</span>
      {readOnly ? null : (
        <EditorButtons disabled={props.disabled} changed={preset.changed.includes(kind)} onReset={() => props.onSave(null)} onCancel={props.onCancel} onSave={() => props.onSave(draft)} />
      )}
    </div>
  )
}

function RulesEditor(props: EditorProps<PresetRules> & { readonly rules: PresetRules; readonly changed: boolean }): ReactElement {
  const [draft, setDraft] = useState(props.rules)
  const [factors, setFactors] = useState<Record<RelaxedLanguage, string>>(() => mapLanguages((key) => String(props.rules.timeFactors[key])))
  const [amounts, setAmounts] = useState({ timeMs: String(props.rules.timeMs), memoryMb: String(props.rules.memoryMb), hours: String(props.rules.hours) })
  const amount = (key: keyof typeof amounts, label: string): ReactElement => (
    <label className="aho-field">
      <span>{label}</span>
      <input className="aho-input" type="number" min={1} step={key === 'hours' ? 0.5 : 1} value={amounts[key]} disabled={props.disabled || props.readOnly} onChange={(event) => setAmounts({ ...amounts, [key]: event.target.value })} />
    </label>
  )
  const select = <K extends 'scoring' | 'io' | 'contest' | 'cppStandard' | 'optimize'>(key: K, label: string, options: Readonly<Record<PresetRules[K], string>>): ReactElement => (
    <label className="aho-field">
      <span>{label}</span>
      <select className="aho-select" value={draft[key]} disabled={props.disabled || props.readOnly} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}>
        {Object.entries<string>(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )
  return (
    <div className="aho-preset-editor">
      <div className="aho-fields">
        {select('scoring', '新题计分', SCORING_LABELS)}
        {select('io', '新题读写', IO_LABELS)}
        {select('contest', '发布比赛时默认选', RULE_LABELS)}
        {select('cppStandard', '新题的 C++ 标准', STANDARD_LABELS)}
        {select('optimize', '新题的优化级别', OPTIMIZE_LABELS)}
        {(Object.keys(RELAXED_LANGUAGES) as RelaxedLanguage[]).map((key) => (
          <label key={key} className="aho-field">
            <span>{RELAXED_LANGUAGES[key]} 的时限是 C++ 的几倍</span>
            <input
              className="aho-input"
              type="number"
              min={1}
              max={MAX_TIME_FACTOR}
              step={0.5}
              value={factors[key]}
              disabled={props.disabled || props.readOnly}
              onChange={(event) => setFactors({ ...factors, [key]: event.target.value })}
            />
          </label>
        ))}
        {amount('timeMs', '新题的时限（毫秒）')}
        {amount('memoryMb', '新题的空间（MB）')}
        {amount('hours', '比赛时长（小时）')}
      </div>
      <div className="aho-row" role="group" aria-label="选手可用的语言">
        <span>选手可用的语言</span>
        {(Object.keys(CONTEST_LANGUAGES) as ContestLanguage[]).map((key) => (
          <label key={key} className="aho-check">
            <input type="checkbox" checked={draft.languages.includes(key)} disabled={props.disabled || props.readOnly} onChange={(event) => setDraft({ ...draft, languages: event.target.checked ? [...draft.languages, key] : draft.languages.filter((entry) => entry !== key) })} />
            {CONTEST_LANGUAGES[key]}
          </label>
        ))}
      </div>
      <span className="aho-hint">可用的语言写在试卷封面上，并告诉 agent，不会修改 OJ 上允许提交的语言。</span>
      <span className="aho-hint">只决定新题的默认值，已有的题目不变，发布时仍可改选赛制。赛制为 ACM 时，试卷封面改为题目列表。</span>
      {props.readOnly ? null : <EditorButtons disabled={props.disabled} changed={props.changed} onReset={() => props.onSave(null)} onCancel={props.onCancel} onSave={() => props.onSave({ ...draft, timeFactors: mapLanguages((key) => Number(factors[key])), timeMs: Number(amounts.timeMs), memoryMb: Number(amounts.memoryMb), hours: Number(amounts.hours) })} />}
    </div>
  )
}

function PartsEditor(props: EditorProps<PresetParts> & { readonly parts: PresetParts; readonly changed: boolean }): ReactElement {
  const [hide, setHide] = useState(props.parts.hide)
  const [misleading, setMisleading] = useState(props.parts.misleading)
  const locked = props.disabled || props.readOnly
  const explained = !hide.includes('explanation')
  return (
    <div className="aho-preset-editor">
      <div className="aho-row">
        {PART_KEYS.map((key) => (
          <label key={key} className="aho-check">
            <input type="checkbox" checked={!hide.includes(key)} disabled={locked} onChange={(event) => setHide(event.target.checked ? hide.filter((entry) => entry !== key) : [...hide, key])} />
            {STATEMENT_PARTS[key]}
          </label>
        ))}
      </div>
      <label className="aho-check">
        <input type="checkbox" checked={misleading && explained} disabled={locked || !explained} onChange={(event) => setMisleading(event.target.checked)} />
        样例解释误导向：顺着一种自然的错误做法讲
      </label>
      <span className="aho-hint">题目描述、输入格式、输出格式、样例与数据范围总是保留。只决定新题怎样写，已有的题目在「预览题面」中单独选择。</span>
      {props.readOnly ? null : <EditorButtons disabled={props.disabled} changed={props.changed} onReset={() => props.onSave(null)} onCancel={props.onCancel} onSave={() => props.onSave({ hide, misleading: misleading && explained })} />}
    </div>
  )
}

function CoverEditor(props: EditorProps<PresetCover> & { readonly cover: PresetCover; readonly changed: boolean }): ReactElement {
  const [subtitle, setSubtitle] = useState(props.cover.subtitle)
  const [level, setLevel] = useState(props.cover.level)
  const [notes, setNotes] = useState(props.cover.notes.join('\n'))
  const locked = props.disabled || props.readOnly
  return (
    <div className="aho-preset-editor">
      <div className="aho-fields">
        <label className="aho-field">
          <span>缺省副标题</span>
          <input className="aho-input" value={subtitle} disabled={locked} placeholder="不显示" onChange={(event) => setSubtitle(event.target.value)} />
        </label>
        <label className="aho-field">
          <span>缺省级别</span>
          <input className="aho-input" value={level} disabled={locked} placeholder="不显示" onChange={(event) => setLevel(event.target.value)} />
        </label>
      </div>
      <label className="aho-field">
        <span>注意事项，每行一条</span>
        <textarea className="aho-input aho-textarea" rows={11} readOnly={props.readOnly} disabled={props.disabled} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <span className="aho-hint">特殊符号会原样显示。每场比赛可以在比赛方案中另写副标题、级别与考试时间。</span>
      {props.readOnly ? null : (
        <EditorButtons
          disabled={props.disabled}
          changed={props.changed}
          onReset={() => props.onSave(null)}
          onCancel={props.onCancel}
          onSave={() => props.onSave({ subtitle, level, notes: notes.split('\n') })}
        />
      )}
    </div>
  )
}
