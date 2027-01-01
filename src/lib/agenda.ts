import type { Everything, Item } from '../data/store'
import type { CalendarEvent, Settings } from '../data/types'
import { addDays, clock, daysBetween, minutesOf, toDate, weekday } from './dates'

export function occursOn(e: CalendarEvent, day: string) {
  if (day < e.day) return false
  if (day === e.day) return true
  const a = toDate(e.day), b = toDate(day)
  // The 31st of a short month, or February 29, falls on the month's last day.
  const last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate()
  const sameDate = b.getDate() === Math.min(a.getDate(), last)
  return e.repeat === 'daily' || (e.repeat === 'weekly' && daysBetween(e.day, day) % 7 === 0) || (e.repeat === 'monthly' && sameDate) || (e.repeat === 'yearly' && sameDate && a.getMonth() === b.getMonth())
}
export const dueOn = (dueDay: number, day: string) => { const d = toDate(day); return d.getDate() === Math.min(dueDay, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) }
export const earlier = (time: string, minutes: number) => { const d = new Date(2000, 0, 2); d.setMinutes(minutesOf(time) - minutes); return clock(d) }

export interface AgendaItem { key: string; kind: 'event' | 'task' | 'meal' | 'bill' | 'chore'; title: string; time: string | null; detail: string; done?: boolean; id: string }
export interface SharedChore { id: string; title: string; assignee: string | null; day: string | null; weekly: boolean; done: boolean }

/** Everything with a place in a day, from every module, in order. */
export function agendaFor(all: Everything, s: Settings, day: string, chores: SharedChore[] = []): AgendaItem[] {
  const out: AgendaItem[] = []
  for (const e of all.event) if (occursOn(e, day)) out.push({ key: 'e' + e.id, id: e.id, kind: 'event', title: e.title, time: e.time, detail: e.who })
  for (const t of all.task) if (t.day === day && t.time && t.status !== 'released') out.push({ key: 't' + t.id, id: t.id, kind: 'task', title: t.title, time: t.time, detail: '', done: t.status === 'done' })
  for (const m of all.meal) if (m.day === day) out.push({ key: 'm' + m.id, id: m.id, kind: 'meal', title: m.title, time: s.dinnerTime, detail: 'Dinner', done: m.status === 'cooked' })
  for (const b of all.money) if (b.type === 'bill' && b.dueDay && dueOn(b.dueDay, day)) out.push({ key: 'b' + b.id, id: b.id, kind: 'bill', title: `${b.name} is due`, time: null, detail: '', done: b.paid.includes(day.slice(0, 7)) })
  for (const c of chores) if (c.day === day && !all.task.some((t) => t.choreId === c.id && t.time)) out.push({ key: 'c' + c.id, id: c.id, kind: 'chore', title: c.title, time: null, detail: 'At home', done: c.done })
  return out.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title))
}
/** Two or more things between 4 pm and 9 pm, not counting dinner itself. */
export const busyEvening = (items: AgendaItem[]) => items.filter((i) => i.kind !== 'meal' && i.time && i.time >= '16:00' && i.time < '21:00').length >= 2
export const weekStart = (day: string) => addDays(day, -((weekday(day) + 6) % 7))
/** Two things starting within half an hour of each other. */
export const clashes = (items: AgendaItem[]) => { const t = items.filter((i) => i.time && i.kind === 'event'); return new Set(t.filter((a) => t.some((b) => a !== b && Math.abs(minutesOf(a.time!) - minutesOf(b.time!)) < 30)).map((a) => a.key)) }
export type Meal = Item<'meal'>
