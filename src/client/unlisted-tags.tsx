/**
 * Tags that problems use but the list of knowledge points does not have, and the form that settles one.
 *
 * @module @muyangplus/algohone/client/unlisted-tags
 */
import { useMemo, useState } from 'react'
import type { ReactElement } from 'react'

import type { PresetDetail, ProblemEntry, TagChange } from '../api/contract.js'
import { MAX_DIFFICULTY } from '../api/pick.js'
import { planTagChange, unlistedTags } from '../api/tag-change.js'
import type { TagPlan } from '../api/tag-change.js'
import { tagsPrompt } from './flow.js'
import { SendPrompt } from './send.js'
import { splitNames } from './shared.js'
import type { RunAction } from './shared.js'
import { TopicPicker } from './topic-picker.js'

/** Rows shown before the user asks for all of them. */
const FIRST = 6

const WAYS: Readonly<Record<TagChange['how'], string>> = { alias: '并入已有知识点', add: '添加为新知识点', replace: '只改题目' }

/** The change a way starts with. */
function startOf(how: TagChange['how'], tag: string, preset: PresetDetail): TagChange {
  if (how === 'alias') return { how, into: '' }
  if (how === 'replace') return { how, topics: [] }
  return { how, name: tag, group: (preset.groups.find((group) => group.name === '自己添加') ?? preset.groups.find((group) => group.fallback)!).name, difficulty: Number.NaN, aliases: [] }
}

/** Fields of one change. */
export function TagChangeForm(props: {
  readonly tag: string
  readonly preset: PresetDetail
  readonly change: TagChange
  readonly disabled: boolean
  readonly onChange: (change: TagChange) => void
}): ReactElement {
  const { tag, preset, change, disabled, onChange } = props
  // A number cannot hold what is typed on the way to one, such as an empty field.
  const [difficulty, setDifficulty] = useState(change.how === 'add' && !Number.isNaN(change.difficulty) ? String(change.difficulty) : '')
  const [aliases, setAliases] = useState(change.how === 'add' ? change.aliases.join('、') : '')
  return (
    <>
      <div className="aho-row" role="radiogroup" aria-label={`怎样处理 ${tag}`}>
        {(Object.keys(WAYS) as TagChange['how'][]).map((how) => (
          <label key={how} className="aho-check">
            <input type="radio" checked={change.how === how} disabled={disabled} onChange={() => { setDifficulty(''); setAliases(''); onChange(startOf(how, tag, preset)) }} />{WAYS[how]}
          </label>
        ))}
      </div>
      {change.how === 'alias' ? (
        <TopicPicker label="并入哪个知识点" preset={preset} all value={change.into === '' ? [] : [change.into]} onChange={(names) => onChange({ how: 'alias', into: names.at(-1) ?? '' })} />
      ) : change.how === 'replace' ? (
        <TopicPicker label="改成哪些知识点，不选则从题目中去掉" preset={preset} all value={change.topics} onChange={(topics) => onChange({ how: 'replace', topics })} />
      ) : (
        <div className="aho-fields">
          <label className="aho-field"><span>名称</span><input className="aho-input" value={change.name} maxLength={40} disabled={disabled} onChange={(event) => onChange({ ...change, name: event.target.value })} /></label>
          <label className="aho-field"><span>其他别名，用逗号分开</span><input className="aho-input" value={aliases} disabled={disabled} onChange={(event) => { setAliases(event.target.value); onChange({ ...change, aliases: splitNames(event.target.value) }) }} /></label>
          <label className="aho-field is-short">
            <span>大类</span>
            <select className="aho-select" value={change.group} disabled={disabled} onChange={(event) => onChange({ ...change, group: event.target.value })}>
              {preset.groups.map((group) => <option key={group.id} value={group.name}>{group.name}</option>)}
            </select>
          </label>
          <label className="aho-field is-count">
            <span>难度</span>
            <input
              className="aho-input"
              inputMode="decimal"
              value={difficulty}
              placeholder={`0–${MAX_DIFFICULTY}`}
              disabled={disabled}
              onChange={(event) => { setDifficulty(event.target.value); onChange({ ...change, difficulty: event.target.value.trim() === '' ? Number.NaN : Number(event.target.value) }) }}
            />
          </label>
        </div>
      )}
    </>
  )
}

/** Tags of the problems before and after. */
function EditList(props: { readonly plan: TagPlan; readonly problems: readonly ProblemEntry[] }): ReactElement {
  const published = new Set(props.problems.filter((problem) => problem.publications.length > 0).map((problem) => problem.path))
  return (
    <ul className="aho-tag-edits">
      {props.plan.edits.map(({ name, path, before, after }) => (
        <li key={path}>
          <strong>{name}</strong>
          <span>{before.map((tag, index) => <span key={index}>{index === 0 ? '' : '、'}{after.includes(tag) ? tag : <del>{tag}</del>}</span>)}</span>
          <span aria-label="改为">→</span>
          <span>{after.length === 0 ? '没有标签' : after.map((tag, index) => <span key={index}>{index === 0 ? '' : '、'}{before.includes(tag) ? tag : <ins>{tag}</ins>}</span>)}</span>
          {published.has(path) ? <small>已发布，改后会提示更新 OJ</small> : null}
        </li>
      ))}
    </ul>
  )
}

function TagEditor(props: { readonly tag: string; readonly preset: PresetDetail; readonly problems: readonly ProblemEntry[]; readonly disabled: boolean; readonly run: RunAction; readonly onClose: () => void }): ReactElement {
  const { tag, preset, problems, disabled, run } = props
  const [change, setChange] = useState<TagChange>(() => startOf('alias', tag, preset))
  const plan = planTagChange(tag, change, preset, problems)
  const ready = 'error' in plan ? undefined : plan
  const save = async (): Promise<void> => {
    if (await run('tag-settle', `处理标签 ${tag}`, { kind: 'tag-settle', tag, change })) props.onClose()
  }
  return (
    <form className="aho-preset-editor" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <TagChangeForm tag={tag} preset={preset} change={change} disabled={disabled} onChange={setChange} />
      {ready === undefined ? <span className="aho-hint">{'error' in plan ? plan.error : ''}</span> : (
        <>
          <span className="aho-hint">{ready.summary}。{change.how === 'replace' ? '知识点列表不变。' : '对所有预设生效。'}</span>
          <EditList plan={ready} problems={problems} />
        </>
      )}
      <div className="aho-row">
        <button type="submit" className="aho-btn primary" disabled={disabled || ready === undefined}>确认{ready === undefined || ready.edits.length === 0 ? '' : `，改 ${ready.edits.length} 道题`}</button>
        <button type="button" className="aho-btn" onClick={props.onClose}>取消</button>
      </div>
    </form>
  )
}

/** Nothing when every tag is in the list. */
export function UnlistedTags(props: { readonly preset: PresetDetail; readonly problems: readonly ProblemEntry[]; readonly disabled: boolean; readonly run: RunAction }): ReactElement | null {
  const { preset, problems } = props
  const tags = useMemo(() => unlistedTags(problems, preset.topics), [problems, preset.topics])
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  if (tags.length === 0) return null
  return (
    <section className="aho-section">
      <h3>题目里有、列表里没有的标签（{tags.length}）</h3>
      <p className="aho-hint">它们没有大类和颜色，写法不同的标签在组卷时也选不到一起。确认之前不会改动题目。</p>
      <div className="aho-row"><SendPrompt {...tagsPrompt(tags)} action="让 agent 给建议" /></div>
      <ul className="aho-rows">
        {(all ? tags : tags.slice(0, FIRST)).map(({ tag, problems: own }) => (
          <li key={tag} className={`aho-preset-item${open === tag ? ' is-open' : ''}`}>
            <strong title={tag}>{tag}</strong>
            <span className="aho-hint" title={own.map((problem) => problem.name).join('、')}>{own.length} 道题：{own.map((problem) => problem.name).join('、')}</span>
            <button type="button" className="aho-btn small" aria-label={`处理${tag}`} aria-expanded={open === tag} onClick={() => setOpen(open === tag ? null : tag)}>{open === tag ? '收起' : '处理'}</button>
            {open === tag ? <TagEditor tag={tag} {...props} onClose={() => setOpen(null)} /> : null}
          </li>
        ))}
      </ul>
      {tags.length > FIRST ? <div className="aho-row"><button type="button" className="aho-btn small" onClick={() => setAll(!all)}>{all ? '收起' : `显示全部 ${tags.length} 个`}</button></div> : null}
    </section>
  )
}
