import type { Level, Routine, Task } from '../data/types'
import { weekday } from './dates'

type T = Task & { id: string }

const order = (a: T, b: T) =>
  Number(b.essential) - Number(a.essential) ||
  (a.time ?? '99').localeCompare(b.time ?? '99') ||
  a.createdAt - b.createdAt

export const STEADY_LIMIT = 5

/**
 * What to show for a day at a given capacity. Nothing is moved or changed: `held` is simply kept out of sight.
 * Low shows essentials and anything with a set time, or one single task when there are none.
 */
export function planDay(tasks: T[], day: string, level: Level) {
  const open = tasks.filter((t) => t.status === 'open' && t.day === day).sort(order)
  const done = tasks.filter((t) => t.status === 'done' && t.day === day).sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0))
  const fixed = (t: T) => t.essential || !!t.time
  let visible = open
  if (level === 'low') {
    visible = open.filter(fixed)
    if (!visible.length) visible = open.slice(0, 1)
  } else if (level === 'steady') {
    let room = STEADY_LIMIT - open.filter(fixed).length
    visible = open.filter((t) => fixed(t) || room-- > 0)
  }
  return { visible, held: open.filter((t) => !visible.includes(t)), done }
}

/** Open tasks from days that have passed. Shown as a choice, never as "overdue". */
export const leftFromBefore = (tasks: T[], day: string) => tasks.filter((t) => t.status === 'open' && t.day !== null && t.day < day).sort(order)

export const routinesFor = <R extends Routine>(routines: R[], day: string) =>
  routines.filter((r) => r.days.includes(weekday(day))).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.createdAt - b.createdAt)

/** Low days use the short version when the routine has one. */
export const itemsFor = (r: Routine, level: Level) => {
  const short = r.items.filter((i) => i.short)
  // A child's routine doesn't shrink because a parent is tired.
  return level === 'low' && short.length && !r.childId ? short : r.items
}
export const logId = (routineId: string, day: string) => `log-${routineId}-${day}`
