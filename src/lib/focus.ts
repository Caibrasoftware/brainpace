import { useSyncExternalStore } from 'react'
import { add } from '../data/store'
import { dayOf } from './dates'

/** One focus session at a time. Kept outside React so it survives page changes and reloads. */
export interface Focus { taskId: string; title: string; planned: number | null; banked: number; startedAt: number | null }

const KEY = 'bp-focus'
const read = (): Focus | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }
let current = read()
const subs = new Set<() => void>()
function save(next: Focus | null) {
  current = next
  try { if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY) } catch { /* still works until reload */ }
  subs.forEach((f) => f())
}
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { current = read(); subs.forEach((f) => f()) } })

export const useFocus = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => current)
export const elapsed = (f: Focus) => f.banked + (f.startedAt ? Date.now() - f.startedAt : 0)

export const pauseFocus = () => { if (current?.startedAt) save({ ...current, banked: elapsed(current), startedAt: null }) }
export const resumeFocus = () => { if (current && !current.startedAt) save({ ...current, startedAt: Date.now() }) }
export const setPlanned = (planned: number | null) => { if (current) save({ ...current, planned }) }

export async function endFocus() {
  const f = current
  if (!f) return
  save(null)
  const minutes = Math.round(elapsed(f) / 60_000)
  if (minutes >= 1) await add('focus', { taskId: f.taskId, title: f.title, day: dayOf(Date.now()), minutes, endedAt: Date.now() })
}
export async function startFocus(task: { id: string; title: string }, planned: number | null) {
  if (current?.taskId === task.id) return resumeFocus()
  await endFocus()
  save({ taskId: task.id, title: task.title, planned, banked: 0, startedAt: Date.now() })
}
export const dropFocus = () => save(null)
export const focusedTask = () => current?.taskId ?? null
