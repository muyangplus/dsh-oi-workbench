/**
 * Team picker of the publish forms: outside of any team, or one of the teams
 * the account manages. The list is read from the OJ when the user asks for it.
 *
 * @module @muyangplus/algohone/client/team
 */
import { useState } from 'react'
import type { ReactElement } from 'react'

import { hasTeams } from '../api/contract.js'
import type { OjProfile, OjTeam, ProblemEntry, TeamRef } from '../api/contract.js'
import { publicationsOn } from './flow.js'
import type { RunAction } from './shared.js'

/** Teams read since the panel was opened, by connection and address, so that every form offers them. */
const teamsRead = new Map<string, readonly OjTeam[]>()

function cacheKey(profile: OjProfile): string {
  return `${profile.id} ${profile.base} ${profile.user}`
}

/** Teams that some of the problems were published to through this connection. */
export function usedTeams(problems: readonly ProblemEntry[], profile: OjProfile): TeamRef[] {
  const found = problems.flatMap((problem) => publicationsOn(problem, [profile]).flatMap((entry) => (entry.team === undefined ? [] : [entry.team])))
  return [...new Map(found.map((team) => [team.id, team])).values()]
}

/** Shows nothing for an OJ without teams. */
export function TeamPicker(props: {
  readonly profile: OjProfile
  /** Every problem, whose publications name teams before the list is read. */
  readonly problems: readonly ProblemEntry[]
  readonly value: TeamRef | undefined
  readonly configured: boolean
  readonly disabled: boolean
  readonly run: RunAction
  readonly onChange: (team: TeamRef | undefined) => void
}): ReactElement | null {
  const { profile, value, disabled } = props
  const [, refresh] = useState(0)
  if (!hasTeams(profile.kind)) return null

  const read = teamsRead.get(cacheKey(profile))
  const choices = new Map<number, TeamRef>([...usedTeams(props.problems, profile), ...(value === undefined ? [] : [value]), ...(read ?? [])].map((team) => [team.id, team]))
  const load = (): void => {
    void props.run(`oj-teams:${profile.id}`, `读取团队 ${profile.name}`, { kind: 'oj-teams', id: profile.id }, (outcome) => {
      if (outcome.teams === undefined) return
      teamsRead.set(cacheKey(profile), outcome.teams)
      refresh((count) => count + 1)
    })
  }

  return (
    <>
      <label className="aho-field">
        <span>放在</span>
        <select
          className="aho-select"
          value={value?.id ?? 0}
          disabled={disabled}
          onChange={(event) => {
            const team = choices.get(Number(event.target.value))
            props.onChange(team === undefined ? undefined : { id: team.id, name: team.name })
          }}
        >
          <option value={0}>全站</option>
          {[...choices.values()].map((team) => <option key={team.id} value={team.id}>团队「{team.name}」</option>)}
        </select>
      </label>
      <button type="button" className="aho-btn" disabled={disabled || !props.configured} title={props.configured ? '列出这个账号能管理的团队' : '登录后才能读取'} onClick={load}>
        {read === undefined ? '读取团队' : read.length === 0 ? '没有可以管理的团队，重新读取' : '刷新团队'}
      </button>
    </>
  )
}
