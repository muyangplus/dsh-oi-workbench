/**
 * Environments page: connect the skill and the MCP server to each agent.
 *
 * @module @muyangplus/algohone/client/environments
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import type { EnvironmentEntry, EnvironmentPart, EnvironmentScope, WorkbenchState } from '../api/contract.js'
import { CheckIcon, PlugIcon, TrashIcon } from './icons.js'
import { DetailHead, Dot, SplitView } from './layout.js'
import type { Tone } from './layout.js'
import type { RunAction } from './shared.js'

/** Every part of the system the agent can have. */
function partsOf(entry: EnvironmentEntry): readonly EnvironmentPart[] {
  return [entry.skill, entry.mcp, ...(entry.panel === undefined ? [] : [entry.panel])]
}

/** Whether this system is already available to the agent through any route. */
export function isConnected(entry: EnvironmentEntry): boolean {
  const installed = (part: EnvironmentPart): boolean => part.state === 'current' || part.state === 'outdated'
  return entry.native !== undefined || partsOf(entry).some(installed)
}

/** Readable status of one installed half. */
function partLabel(part: EnvironmentPart): string {
  if (part.state === 'current') return '已安装'
  if (part.state === 'outdated') return part.version === undefined ? '可更新' : `可更新（v${part.version}）`
  if (part.state === 'foreign') return '同名内容来源不明'
  if (part.state === 'unreadable') return '配置无法解析'
  return '未安装'
}

/** Whether every half, some, or none of the system is installed for the agent. */
export function environmentTone(entry: EnvironmentEntry): Tone {
  if (entry.native !== undefined || partsOf(entry).every((part) => part.state === 'current')) return 'ok'
  return partsOf(entry).every((part) => part.state === 'absent') ? 'off' : 'warn'
}

/** Short status of one agent for lists. */
export function environmentStatus(entry: EnvironmentEntry): string {
  const states = partsOf(entry).map((part) => part.state)
  if (states.includes('foreign') || states.includes('unreadable')) return '需要处理'
  if (states.includes('outdated')) return '可更新'
  if (environmentTone(entry) === 'ok') return '已接入'
  return isConnected(entry) ? '部分接入' : '未接入'
}

/** List entry of the check of this computer, next to the agents. */
const LOCAL_TOOLS = 'local-tools'

/** Environments tab: connect the skill and the MCP server to each agent. */
export function EnvironmentsTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
}): ReactElement {
  const [scope, setScope] = useState<EnvironmentScope>('user')
  const [agent, setAgent] = useState<string>(LOCAL_TOOLS)
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)
  const disabled = props.busy !== null
  const entries = props.state.environments.filter((entry) => entry.scope === scope)
  const hasProject = props.state.environments.some((entry) => entry.scope === 'project')

  useEffect(() => {
    if (pendingRemove === null) return undefined
    const timer = setTimeout(() => setPendingRemove(null), 5000)
    return () => clearTimeout(timer)
  }, [pendingRemove])

  const remove = (entry: EnvironmentEntry): void => {
    if (pendingRemove !== entry.agent) {
      setPendingRemove(entry.agent)
      return
    }
    setPendingRemove(null)
    void props.run(`env:${entry.agent}`, `卸载 ${entry.label}`, { kind: 'env-uninstall', agent: entry.agent, scope })
  }

  const entry = agent === LOCAL_TOOLS ? undefined : entries.find((candidate) => candidate.agent === agent) ?? entries[0]
  const parts = entry === undefined ? [] : partsOf(entry)
  const installed = parts.some((part) => part.state === 'current' || part.state === 'outdated')
  const blocked = parts.filter((part) => part.state === 'foreign' || part.state === 'unreadable')
  const complete = parts.every((part) => part.state === 'current')

  return (
    <SplitView
      label="环境列表"
      items={[{ key: LOCAL_TOOLS, title: '本机编译环境', meta: '体检' }, ...entries.map((candidate) => ({
        key: candidate.agent,
        title: candidate.label,
        meta: <><Dot tone={environmentTone(candidate)} />{environmentStatus(candidate)}</>,
      }))]}
      selected={entry?.agent ?? LOCAL_TOOLS}
      onSelect={(key) => { setAgent(key); setPendingRemove(null) }}
      top={(
        <div className="aho-list-top">
          <select
            className="aho-select"
            aria-label="安装范围"
            value={scope}
            disabled={disabled}
            onChange={(event) => {
              setScope(event.target.value === 'project' ? 'project' : 'user')
              setPendingRemove(null)
            }}
          >
            <option value="user">当前用户的所有项目</option>
            {hasProject ? <option value="project">仅当前工作台目录</option> : null}
          </select>
        </div>
      )}
    >
      {entry === undefined ? (
        <>
          <DetailHead title="本机编译环境">
            <button type="button" className="aho-btn primary" disabled={disabled} onClick={() => void props.run('doctor', '环境体检', { kind: 'doctor' })}>
              <CheckIcon size={13} />开始体检
            </button>
          </DetailHead>
          <p className="aho-text">实际运行一次 Python、g++、静态编译、testlib 与 XeLaTeX，不能用的给出修复方法。不会安装任何东西。</p>
        </>
      ) : (
        <>
          <DetailHead title={entry.label} note={environmentStatus(entry)}>
            {entry.native !== undefined || complete ? null : (
              <button
                type="button"
                className="aho-btn primary"
                disabled={disabled || blocked.length > 0}
                onClick={() => void props.run(`env:${entry.agent}`, `接入 ${entry.label}`, { kind: 'env-install', agent: entry.agent, scope })}
              >
                <PlugIcon size={13} />{parts.some((part) => part.state === 'outdated') ? '更新' : '接入'}
              </button>
            )}
            {installed ? (
              <button
                type="button"
                className={pendingRemove === entry.agent ? 'aho-btn danger is-confirm' : 'aho-btn danger'}
                disabled={disabled}
                onClick={() => remove(entry)}
              >
                <TrashIcon size={13} />{pendingRemove === entry.agent ? '确认卸载' : '卸载'}
              </button>
            ) : null}
          </DetailHead>
          {entry.native === undefined ? null : <p className="aho-text">已通过插件或扩展安装 v{entry.native}</p>}
          <dl className="aho-kv is-roomy">
            <dt>技能</dt>
            <dd>{partLabel(entry.skill)}<code className="aho-path">{entry.skill.path}</code></dd>
            <dt>MCP 服务</dt>
            <dd>{partLabel(entry.mcp)}<code className="aho-path">{entry.mcp.path}</code></dd>
            {entry.panel === undefined ? null : (
              <>
                <dt>内置面板</dt>
                <dd>{partLabel(entry.panel)}<code className="aho-path">{entry.panel.path}</code></dd>
              </>
            )}
          </dl>
          {blocked.length === 0 ? null : (
            <div className="aho-banner is-warn">
              <span>{blocked.map((part) => part.path).join('、')} 不是由本系统写入或无法解析，请手工处理后刷新。</span>
            </div>
          )}
          <p className="aho-hint">技能提供出题流程，MCP 提供可直接调用的工具。安装后需要重新打开 agent 会话。</p>
        </>
      )}
    </SplitView>
  )
}
