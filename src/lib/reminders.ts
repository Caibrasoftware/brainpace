import type { Level, Routine, Settings, Task } from '../data/types'
import { clock, minutesOf } from './dates'
import { planDay, routinesFor } from './plan'

export interface Reminder { key: string; title: string; kind: 'nudge' | 'routine' }

const isQuiet = (now: number, from: number, to: number) => (from === to ? false : from < to ? now >= from && now < to : now >= from || now < to)

/** What should be announced right now. Pure, so the rules can be tested. */
export function dueReminders(o: {
  tasks: (Task & { id: string })[]; routines: (Routine & { id: string })[]; finishedRoutines: Set<string>
  settings: Settings; level: Level; day: string; now?: string; sent: string[]
  /** Events and dinners: when to start getting ready, and what for. */
  starts?: { id: string; title: string; time: string }[]
}): Reminder[] {
  const { settings: s, day, sent } = o
  const now = minutesOf(o.now ?? clock())
  if (isQuiet(now, minutesOf(s.quietFrom), minutesOf(s.quietTo))) return []
  const out: Reminder[] = []
  // A ten-minute window: a reminder missed while the app was closed stays missed instead of piling up.
  const inWindow = (at: number) => now >= at && now < at + 10
  if (s.remindTasks) for (const t of planDay(o.tasks, day, o.level).visible)
    if (t.time && inWindow(Math.max(0, minutesOf(t.time) - s.remindLead))) out.push({ key: `${day}/${t.id}/${t.time}`, title: t.title, kind: 'nudge' })
  if (s.remindTasks) for (const e of o.starts ?? [])
    if (inWindow(Math.max(0, minutesOf(e.time) - s.remindLead))) out.push({ key: `${day}/${e.id}/${e.time}`, title: e.title, kind: 'nudge' })
  if (s.remindRoutines) for (const r of routinesFor(o.routines, day))
    if (r.time && !o.finishedRoutines.has(r.id) && inWindow(minutesOf(r.time))) out.push({ key: `${day}/${r.id}/${r.time}`, title: r.name, kind: 'routine' })
  const sentToday = sent.filter((k) => k.startsWith(day + '/'))
  return out.filter((r) => !sent.includes(r.key)).slice(0, Math.max(0, s.remindMax - sentToday.length))
}
