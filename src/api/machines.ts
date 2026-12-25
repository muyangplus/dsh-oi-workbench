/**
 * Judge machines this computer can be compared with: the published ones, and results people measured.
 * They only serve comparison and advice; nothing here decides whether a solution is too slow.
 *
 * @module @muyangplus/algohone/api/machines
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import type { ReferenceMachine, SpeedReport } from './contract.js'

const MAX_NAME = 40
const MAX_MACHINES = 20

/** The request cannot be carried out; the message is for the user. */
export class MachineError extends Error {}

function readList(path: string): ReferenceMachine[] {
  try {
    const value: unknown = JSON.parse(readFileSync(path, 'utf8'))
    return Array.isArray(value) ? value.filter((entry): entry is ReferenceMachine => typeof entry?.id === 'string' && typeof entry.name === 'string') : []
  } catch {
    return []
  }
}

const ownFile = (homeDir: string): string => join(homeDir, 'machines.json')

/** Machines measured by the user or sent to them, without damaged entries. */
function measured(homeDir: string): ReferenceMachine[] {
  return readList(ownFile(homeDir)).filter((entry) => typeof entry.ratio === 'number' && entry.ratio > 0)
}

function save(homeDir: string, list: readonly ReferenceMachine[]): void {
  mkdirSync(homeDir, { recursive: true })
  const temporary = `${ownFile(homeDir)}.${process.pid}.tmp`
  writeFileSync(temporary, `${JSON.stringify(list, null, 2)}\n`)
  renameSync(temporary, ownFile(homeDir))
}

/** The user's results first: they are measured, the published machines are estimates. */
export function listMachines(homeDir: string, skillsDir: string): ReferenceMachine[] {
  return [...measured(homeDir), ...readList(join(skillsDir, 'knowledge-base', 'machines.json'))]
}

/** @param report - a result from the other machine, read by `speed_check.py`. */
export function addMachine(homeDir: string, name: unknown, report: SpeedReport & { readonly cpu?: string }): ReferenceMachine {
  const label = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : ''
  if (label === '' || label.length > MAX_NAME) throw new MachineError(`请填写这台机器的名称，不超过 ${MAX_NAME} 个字`)
  const list = measured(homeDir)
  if (list.length >= MAX_MACHINES) throw new MachineError(`最多保存 ${MAX_MACHINES} 台机器，请先删除不用的`)
  if (list.some((machine) => machine.name === label)) throw new MachineError(`已经有名为「${label}」的机器`)
  let index = 1
  while (list.some((machine) => machine.id === `measured-${index}`)) index += 1
  const machine: ReferenceMachine = {
    id: `measured-${index}`, name: label, kind: 'measured', ratio: report.ratio, low: report.ratio, high: report.ratio,
    detail: report.cpu ?? '没有写明处理器',
    note: report.busy === null ? '在这台机器上运行测速程序得到的结果。' : '在这台机器上运行测速程序得到的结果，当时机器正忙，可能偏慢。',
  }
  save(homeDir, [...list, machine])
  return machine
}

export function removeMachine(homeDir: string, id: unknown): ReferenceMachine {
  const list = measured(homeDir)
  const machine = list.find((entry) => entry.id === id)
  if (machine === undefined) throw new MachineError('没有找到这台机器，内置的不能删除')
  save(homeDir, list.filter((entry) => entry !== machine))
  return machine
}
