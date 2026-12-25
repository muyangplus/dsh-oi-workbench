/**
 * Groups of knowledge points: names and colors, shared by all presets.
 *
 * @module @muyangplus/algohone/client/groups
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import { GROUP_COLORS } from '../api/contract.js'
import type { GroupColor, PresetDetail, TopicGroup } from '../api/contract.js'
import { PlusIcon } from './icons.js'
import type { RunAction } from './shared.js'
import { groupColor } from './tags.js'

const COLORS = Object.keys(GROUP_COLORS) as readonly GroupColor[]

/** The groups as tags; choosing one opens its form. */
export function GroupsSection(props: { readonly preset: PresetDetail; readonly disabled: boolean; readonly run: RunAction }): ReactElement {
  const { groups, topics } = props.preset
  const [editing, setEditing] = useState<TopicGroup | 'new' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const opened = editing === null || editing === 'new' ? editing : groups.find((group) => group.id === editing.id) ?? null

  return (
    <section className="aho-section">
      <h3>知识点大类</h3>
      <div className="aho-row">
        {groups.map((group) => {
          const { className, style } = groupColor(group.color)
          const active = opened !== null && opened !== 'new' && opened.id === group.id
          return (
            <button key={group.id} type="button" className={`${className} is-choice${active ? ' is-active' : ''}`} style={style} aria-expanded={active} title={`修改${group.name}`} onClick={() => setEditing(active ? null : group)}>
              {group.name}<small>{topics.filter((topic) => topic.group === group.name).length}</small>
            </button>
          )
        })}
        <button type="button" className="aho-btn small" onClick={() => setEditing('new')}><PlusIcon size={11} />添加大类</button>
        <button
          type="button"
          className={confirming ? 'aho-btn small danger is-confirm' : 'aho-btn small'}
          disabled={props.disabled}
          onBlur={() => setConfirming(false)}
          onClick={() => {
            if (confirming) void props.run('topic-group-reset', '恢复默认的大类', { kind: 'topic-group-reset' }).then((ok) => { if (ok) setEditing(null) })
            setConfirming(!confirming)
          }}
        >
          {confirming ? '确认删除自己的大类并还原归类？' : '恢复默认'}
        </button>
      </div>
      <p className="aho-hint">点击大类可以改名或换颜色。题目列表中的标签用所属大类的颜色，所有预设共用。</p>
      {opened === null ? null : <GroupForm key={opened === 'new' ? '' : opened.id} {...props} group={opened === 'new' ? undefined : opened} onClose={() => setEditing(null)} />}
    </section>
  )
}

function GroupForm(props: {
  readonly preset: PresetDetail
  readonly group: TopicGroup | undefined
  readonly disabled: boolean
  readonly run: RunAction
  readonly onClose: () => void
}): ReactElement {
  const { group, disabled, run, onClose } = props
  const [name, setName] = useState(group?.name ?? '')
  const [color, setColor] = useState<GroupColor>(group?.color ?? COLORS.find((key) => props.preset.groups.every((other) => other.color !== key)) ?? 'blue')
  const [confirming, setConfirming] = useState(false)
  const preview = groupColor(color)

  const save = async (): Promise<void> => {
    if (await run('topic-group-save', `保存大类 ${name}`, { kind: 'topic-group-save', ...(group === undefined ? {} : { group: group.id }), name, color })) onClose()
  }
  const remove = async (id: string): Promise<void> => {
    if (await run('topic-group-delete', `删除大类 ${name}`, { kind: 'topic-group-delete', group: id })) onClose()
  }

  return (
    <form className="aho-preset-editor" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <div className="aho-fields">
        <label className="aho-field"><span>{group === undefined ? '新大类的名称' : '名称'}</span><input className="aho-input" value={name} maxLength={40} disabled={disabled} onChange={(event) => setName(event.target.value)} /></label>
        <div className="aho-field is-count"><span>效果</span><span><span className={preview.className} style={preview.style}>{name.trim() || '标签'}</span></span></div>
        <div className="aho-field aho-swatch-field">
          <span>颜色</span>
          <div className="aho-swatches" role="radiogroup" aria-label="颜色">
            {COLORS.map((key) => {
              const look = groupColor(key)
              return (
                <label key={key} className={look.className} style={look.style} title={GROUP_COLORS[key].label}>
                  <input type="radio" name="aho-group-color" aria-label={GROUP_COLORS[key].label} checked={color === key} disabled={disabled} onChange={() => setColor(key)} />
                </label>
              )
            })}
          </div>
        </div>
      </div>
      {group?.fallback === true ? <span className="aho-hint">没有大类的知识点放在这里，所以它不能删除。</span> : null}
      <div className="aho-row">
        <button type="submit" className="aho-btn primary" disabled={disabled || name.trim() === ''}>保存</button>
        <button type="button" className="aho-btn" onClick={onClose}>取消</button>
        {group === undefined || group.fallback ? null : (
          <button
            type="button"
            className={confirming ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
            disabled={disabled}
            onBlur={() => setConfirming(false)}
            onClick={() => { if (confirming) void remove(group.id); setConfirming(!confirming) }}
          >
            {confirming ? '确认删除？其中的知识点会保留' : '删除'}
          </button>
        )}
      </div>
    </form>
  )
}
