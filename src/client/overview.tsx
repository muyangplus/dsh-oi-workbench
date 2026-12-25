/**
 * Overview page: overall progress, what to do next, and the state of everything else.
 *
 * @module @muyangplus/algohone/client/overview
 */
import type { ReactElement } from 'react'

import type { ProblemEntry, WorkbenchState } from '../api/contract.js'
import { environmentStatus, environmentTone } from './environments.js'
import { missingFiles, nextStep, problemStatus, progressOf, STEP_LINKS } from './flow.js'
import type { Step } from './flow.js'
import { Dot, Ring } from './layout.js'
import { presetOf } from './presets.js'
import { InboxCard } from './send.js'
import { contestStatus, splitName } from './shared.js'
import type { RunAction, TabKey } from './shared.js'

/** Order of the overview's to-do list. */
const QUEUE_ORDER: readonly Step[] = ['update', 'publish', 'verify', 'write', 'done']

/** Overview tab: overall progress, what to do next, and the state of everything else. */
export function OverviewTab(props: {
  readonly state: WorkbenchState
  readonly busy: string | null
  readonly run: RunAction
  readonly onNavigate: (tab: TabKey) => void
  readonly onCreate: () => void
  readonly onGuide: () => void
  readonly onGuideDone: () => void
  readonly onOpenProblem: (name: string) => void
}): ReactElement {
  const { state } = props
  const problems = state.problems ?? []
  const profiles = state.oj?.profiles ?? []
  const steps = new Map(problems.map((problem) => [problem.name, nextStep(problem, profiles)]))
  const count = (...wanted: readonly Step[]): number => problems.filter((problem) => wanted.includes(steps.get(problem.name)!)).length
  const summary = ([
    ['道在制作', count('write', 'verify')],
    ['道可以发布', count('publish')],
    ['道有改动未更新到 OJ', count('update')],
    ['道已发布', count('done')],
  ] as const).filter(([, number]) => number > 0)
  const progress = problems.map((problem) => progressOf(problem, profiles))
  const stages = progress.flat()
  const done = stages.filter((stage) => stage.done).length
  const cases = problems.reduce((sum, problem) => sum + problem.badges.caseCount, 0)
  // The closest to finished come first.
  const left = (problem: ProblemEntry): number => QUEUE_ORDER.indexOf(steps.get(problem.name)!) * 10 + missingFiles(problem).length
  const queue = problems.filter((problem) => steps.get(problem.name) !== 'done').sort((a, b) => left(a) - left(b)).slice(0, 5)
  const stageCounts = (progress[0] ?? []).map((stage, index) => ({
    label: stage.label,
    done: progress.filter((entry) => entry[index]?.done).length,
  }))
  const agents = state.environments.filter((entry) => entry.scope === 'user')
  return (
    <div className="aho-stack">
      {state.update?.available || state.update?.restart ? (
        <div className="aho-banner">
          <span>{state.update.restart ? `已更新到 v${state.version}，重新启动后生效。` : `有新版本 v${state.update.latest}。`}</span>
          <button type="button" className="aho-btn" onClick={() => props.onNavigate('update')}>查看更新日志</button>
        </div>
      ) : null}
      {state.host !== 'dsh' || state.skillRegistered ? null : (
        <div className="aho-banner is-warn">
          <span>
            skill 尚未注册：Agent 在对话中可能找不到 <code className="aho-code">algohone</code>。
            请确认插件已安装并重启 DSH Web。
          </span>
        </div>
      )}
      {state.guide.status !== 'news' ? null : (
        <div className="aho-banner">
          <span>可以比对这台电脑与内置标准环境的速度，看看标程会不会因为电脑较慢而超时。</span>
          <button type="button" className="aho-btn" onClick={props.onGuide}>打开引导</button>
          <button type="button" className="aho-btn ghost is-next" onClick={props.onGuideDone}>不再提示</button>
        </div>
      )}
      <section className="aho-hero">
        <Ring value={done} total={stages.length} text={`${stages.length === 0 ? 0 : Math.floor((done / stages.length) * 100)}%`} />
        <div>
          <h2>{problems.length === 0 ? '还没有题目' : summary.map(([label, number]) => `${number} ${label}`).join('，')}</h2>
          <p>{problems.length === 0 ? '在这里新建一道题，或让 agent 出题。' : `共 ${problems.length} 道题目，${cases} 个测试点`}</p>
        </div>
        <button type="button" className="aho-btn primary" onClick={() => (problems.length === 0 ? props.onCreate() : props.onNavigate('problems'))}>
          {problems.length === 0 ? '新建题目' : '查看题目'}
        </button>
      </section>
      <div className="aho-overview">
        <div className="aho-stack">
          {queue.length === 0 ? null : (
            <section className="aho-card">
              <h2 className="aho-card-title">接下来</h2>
              <ul className="aho-rows">
                {queue.map((problem) => (
                  <li key={problem.name}>
                    <strong title={problem.name}>{splitName(problem.name).title}</strong>
                    <span className="aho-hint">{problemStatus(problem, profiles)}</span>
                    <button type="button" className="aho-btn small" onClick={() => props.onOpenProblem(problem.name)}>{STEP_LINKS[steps.get(problem.name)!]}</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="aho-card">
            <h2 className="aho-card-title">
              比赛<button type="button" className="aho-link" onClick={() => props.onNavigate('contests')}>管理</button>
            </h2>
            {state.contests.length === 0 ? <p className="aho-hint">还没有比赛方案。可以把若干题目组合起来，一键构建整场。</p> : (
              <ul className="aho-rows">
                {state.contests.map((contest) => (
                  <li key={contest.id}>
                    <strong title={contest.title}>{contest.title}</strong>
                    <span className="aho-hint">{contestStatus(contest, problems)}</span>
                    <button
                      type="button"
                      className="aho-btn small"
                      disabled={props.busy !== null}
                      onClick={() => void props.run(`contest-build:${contest.id}`, `构建比赛 ${contest.title}`, { kind: 'contest-build', id: contest.id })}
                    >
                      构建整场
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="aho-card">
            <h2 className="aho-card-title">工作台<button type="button" className="aho-btn small aho-title-btn" onClick={props.onGuide}>重新引导</button></h2>
            <dl className="aho-kv">
              <dt>根目录</dt>
              <dd><code className="aho-code">{state.root === '' ? '（未配置）' : state.root}</code></dd>
              <dt>版本</dt>
              <dd>v{state.version}</dd>
              <dt>模板预设</dt>
              <dd>{presetOf(state, undefined).name}<button type="button" className="aho-link" onClick={() => props.onNavigate('templates')}>管理</button></dd>
              <dt>技能名</dt>
              <dd><code className="aho-code">{state.skill}</code></dd>
            </dl>
          </section>
        </div>
        <div className="aho-stack">
          <InboxCard />
          {stageCounts.length === 0 ? null : (
            <section className="aho-card">
              <h2 className="aho-card-title">各阶段完成情况</h2>
              <dl className="aho-bars">
                {stageCounts.map((stage) => (
                  <div key={stage.label}>
                    <dt>{stage.label}</dt>
                    <dd>
                      <span className="aho-bar"><span style={{ width: `${(stage.done / problems.length) * 100}%` }} /></span>
                      <span className="aho-bar-value">{stage.done}/{problems.length}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="aho-card">
            <h2 className="aho-card-title">
              OJ 连接<button type="button" className="aho-link" onClick={() => props.onNavigate('oj')}>管理</button>
            </h2>
            {profiles.length === 0 ? <p className="aho-hint">还没有 OJ 连接，添加后可以直接发布题目。</p> : (
              <ul className="aho-rows">
                {profiles.map((profile) => {
                  const configured = state.credentials[profile.id]?.configured === true
                  return (
                    <li key={profile.id}>
                      <Dot tone={configured ? 'ok' : 'warn'} />
                      <strong title={profile.name}>{profile.name}</strong>
                      <span className="aho-hint is-end">{configured ? '已登录' : '尚未登录'}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <section className="aho-card">
            <h2 className="aho-card-title">
              agent 环境<button type="button" className="aho-link" onClick={() => props.onNavigate('environments')}>管理</button>
            </h2>
            <ul className="aho-agents">
              {agents.map((entry) => <li key={entry.agent} title={environmentStatus(entry)}><Dot tone={environmentTone(entry)} />{entry.label}<span className="aho-sr">{environmentStatus(entry)}</span></li>)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
