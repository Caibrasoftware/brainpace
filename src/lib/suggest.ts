import type { AppState, useKitchen } from '../app-state'
import { add, newId, newTask, patch } from '../data/store'
import type { Topic } from '../data/types'
import { agendaFor, occursOn } from './agenda'
import { addDays, dayOf, daysBetween, friendlyDay, toDate } from './dates'
import { billsSoon, cash, monthOf } from './money'
import { prepFor } from './prep'
import { suggestSteps } from './steps'
import { understand } from './understand'

export interface Suggestion {
  /** Stays the same until the facts change, so a dismissed one doesn't come straight back. */
  id: string
  topic: Topic | 'inbox'
  text: string
  /** The fact it is based on. A suggestion without one isn't shown. */
  why: string
  href: string
  action?: { label: string; run: () => Promise<unknown>; done: string }
}

/** Looks across every module for something useful to offer. It only ever offers: nothing changes until a button is pressed. */
export function suggest(s: AppState, kitchen: Pick<ReturnType<typeof useKitchen>, 'stillNeeds' | 'shopFor' | 'putAway'>): Suggestion[] {
  const { all, settings, day } = s
  const out: Suggestion[] = []
  const soon = (d: string) => { const n = friendlyDay(d); return /^(Today|Tomorrow)$/.test(n) ? n.toLowerCase() : 'on ' + n }

  for (const n of s.home.partner?.notes ?? []) if (!n.mine && !n.seen) { out.push({ id: 'note' + n.id, topic: 'together', text: `${s.home.members.find((m) => m.id === s.home.partner!.connected)?.name ?? 'Your partner'} sent you something`, why: 'It’s waiting in Together.', href: 'together' }); break }

  const waiting = all.thought.filter((t) => !t.kept)
  const clear = waiting.filter((t) => understand(t.text, { today: day, recipes: s.recipes, partner: settings.partner }).place !== 'thought')
  if (clear.length) out.push({ id: `sort${clear.length}${clear[0].id}`, topic: 'inbox', text: `${clear.length} brain dump ${clear.length === 1 ? 'thought looks' : 'thoughts look'} ready to file`, why: 'They read like tasks, dates or groceries.', href: 'dump' })

  const meals = all.meal.filter((m) => m.status === 'planned' && m.day >= day && m.day <= addDays(day, 4)).sort((a, b) => a.day.localeCompare(b.day))
  const needy = meals.filter((m) => kitchen.stillNeeds(m).length)
  if (needy.length) {
    const first = needy[0], n = new Set(needy.flatMap((m) => kitchen.stillNeeds(m).map((i) => i.name))).size
    out.push({ id: 'shop' + needy.map((m) => m.id).join(), topic: 'food', text: needy.length === 1 ? `${first.title} still needs ${n} ${n === 1 ? 'thing' : 'things'}` : `${needy.length} planned dinners still need ${n} things`, why: `It’s planned for ${soon(first.day).replace('on ', '')}, and they’re not in your cupboard or on your list.`, href: 'groceries', action: { label: 'Add to groceries', run: () => kitchen.shopFor(needy), done: '' } })
  }
  const got = all.grocery.filter((g) => g.done)
  if (got.length >= 3 && got.length === all.grocery.length) out.push({ id: 'away' + got.length + got[0].id, topic: 'food', text: 'Put the groceries away?', why: 'Everything on the list is ticked. Dinner ideas use what’s in your cupboard.', href: 'groceries', action: { label: 'Put away', run: kitchen.putAway, done: '' } })

  for (const { bill, day: due } of billsSoon(all.money, day, 5)) out.push({
    id: `bill${bill.id}${due}`, topic: 'money', text: `${bill.name} is due ${soon(due)}`, why: cash(bill.amount, settings.currency), href: 'money',
    action: { label: 'Mark paid', run: () => patch('money', bill.id, (b) => ({ paid: [...b.paid, due.slice(0, 7)] })), done: 'Marked paid.' },
  })
  const month = monthOf(all.money, day.slice(0, 7))
  for (const [cat, limit] of Object.entries(settings.budget)) if (limit > 0 && (month.spent[cat] ?? 0) >= limit * 0.85) out.push({ id: `budget${cat}${day.slice(0, 7)}${month.spent[cat] >= limit}`, topic: 'money', text: month.spent[cat] >= limit ? `${cat} has passed the limit you set` : `${cat} is close to the limit you set`, why: `${cash(month.spent[cat], settings.currency)} of ${cash(limit, settings.currency)} this month. You can move the limit.`, href: 'money' })

  for (let i = 0; i <= 3; i++) {
    const d = addDays(day, i)
    for (const e of all.event) if (occursOn(e, d)) {
      const prep = prepFor(e.title)
      const todo = prep?.filter((p) => !all.task.some((t) => t.title === p && t.note.includes(e.title)))
      if (todo?.length && (e.repeat === 'none' || e.repeat === 'yearly')) out.push({
        id: `prep${e.id}${d}`, topic: 'tasks', text: `Get ready for ${e.title}?`, why: `It’s ${soon(d)}. This might help: ${todo.join(', ').toLowerCase()}.`, href: 'calendar',
        action: { label: 'Add to my tasks', done: 'Added to your tasks.', run: () => Promise.all(todo.map((p) => add('task', newTask(p, { day: i > 1 ? addDays(d, -1) : day, note: `For ${e.title}` })))) },
      })
    }
  }
  const tomorrow = agendaFor(all, settings, addDays(day, 1), s.home.chores)
  if (tomorrow.filter((a) => a.time && a.kind !== 'meal').length >= 4) out.push({ id: 'full' + addDays(day, 1), topic: 'tasks', text: 'Tomorrow has a lot in it', why: `${tomorrow.length} things are on the calendar. Is there one you could move?`, href: 'calendar' })

  const big = all.task.find((t) => t.status === 'open' && t.day === day && !t.steps.length && ((t.minutes ?? 0) >= 45 || /\b(clean|organi[sz]e|plan|essay|assignment|taxes|paperwork|project|sort out|declutter|pack)\b/i.test(t.title)))
  if (big) out.push({ id: 'split' + big.id, topic: 'tasks', text: `Break “${big.title}” into steps?`, why: 'It looks like a big one, and it has no steps yet.', href: 'today', action: { label: 'Add starter steps', done: 'Steps added. Change any of them.', run: () => patch('task', big.id, { steps: suggestSteps(big.title).map((title) => ({ id: newId(), title, done: false })) }) } })

  for (const c of s.home.chores) if (c.assignee === s.home.me && !c.done && c.day && c.day <= day && !all.task.some((t) => t.choreId === c.id && t.status === 'open')) {
    out.push({ id: `chore${c.id}${day}`, topic: 'tasks', text: `${c.title} is yours today`, why: 'It’s on the list at home.', href: 'family', action: { label: 'Add to my day', done: 'Added to today.', run: () => add('task', newTask(c.title, { day, choreId: c.id })) } })
  }

  const stale = all.task.filter((t) => t.status === 'open' && t.day === null && daysBetween(dayOf(t.createdAt), day) >= 30)
  const reset = settings.resetOn ? daysBetween(settings.resetOn, day) : all.task.length ? daysBetween(dayOf(Math.min(...all.task.map((t) => t.createdAt))), day) : 0
  if (reset >= 7) out.push({ id: 'reset' + day.slice(0, 7) + Math.floor(toDate(day).getDate() / 7), topic: 'tasks', text: 'Is this still working for you?', why: stale.length ? `A short, optional look back. ${stale.length} ${stale.length === 1 ? 'task has' : 'tasks have'} sat untouched for a month.` : 'A short, optional look at your week.', href: 'reset' })

  return out.filter((x) => !settings.dismissed.includes(x.id) && (x.topic === 'inbox' || !settings.hush.includes(x.topic)))
}
