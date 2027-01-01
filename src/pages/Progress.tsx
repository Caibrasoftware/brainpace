import { useState } from 'react'
import { useApp } from '../app-state'
import { Choice } from '../components/ui'
import { addDays, dayOf, friendlyDay, showMinutes } from '../lib/dates'
import { isQuest, say } from '../lib/words'

const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** Only what happened. No streaks, scores, targets, or comparison with any other week. */
export function Progress() {
  const { tasks, logs, focusLogs, day } = useApp()
  const [span, setSpan] = useState<7 | 30>(7)
  const since = addDays(day, 1 - span)
  const inSpan = (at: number | null) => at !== null && dayOf(at) >= since
  const done = tasks.filter((t) => t.status === 'done' && inSpan(t.closedAt))
  const released = tasks.filter((t) => t.status === 'released' && inSpan(t.closedAt))
  const routines = logs.filter((l) => l.day >= since && l.doneItemIds.length > 0)
  const focus = focusLogs.filter((f) => f.day >= since)
  const partial = tasks.filter((t) => t.status === 'open').reduce((n, t) => n + t.steps.filter((s) => s.done).length, 0)
  const minutes = focus.reduce((n, f) => n + f.minutes, 0)
  const facts = [
    done.length && count(done.length, isQuest() ? 'quest' : 'task') + (isQuest() ? ' completed' : ' finished'),
    routines.length && count(routines.length, isQuest() ? 'ritual' : 'routine') + ' started or finished',
    minutes && showMinutes(minutes) + (isQuest() ? ' on the road' : ' of focus'),
    partial && count(partial, isQuest() ? 'stage' : 'step') + ` done on ${isQuest() ? 'quests' : 'things'} still underway`,
    released.length && (isQuest() ? count(released.length, 'quest') + ' released on purpose' : count(released.length, 'thing') + ' let go on purpose'),
  ].filter(Boolean) as string[]
  const days = Array.from({ length: span }, (_, i) => addDays(day, -i)).map((d) => ({
    d, items: [
      ...done.filter((t) => dayOf(t.closedAt!) === d).map((t) => ({ id: t.id, text: t.title })),
      ...routines.filter((l) => l.day === d).map((l) => ({ id: l.id, text: l.finishedAt ? l.name : `Part of ${l.name}` })),
      ...focus.filter((f) => f.day === d).map((f) => ({ id: f.id, text: `${showMinutes(f.minutes)} ${isQuest() ? 'on the road for' : 'of focus on'} ${f.title}` })),
    ],
  })).filter((x) => x.items.length)
  return (
    <>
      <div className="page-top"><h1>{facts.length ? say('Look what you did') : say('Progress')}</h1><Choice label="Show" hideLabel value={span} onChange={setSpan} options={[{ value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }]} /></div>
      {facts.length === 0 ? <p>{say('Nothing recorded in this stretch. That says nothing about how hard it was. Whatever you finish next will show up here.')}</p>
        : <ul className="facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
      <div className="trail">{days.map(({ d, items }) => <section key={d}><h2>{friendlyDay(d)}</h2><ul>{items.map((i) => <li key={i.id}>{i.text}</li>)}</ul></section>)}</div>
    </>
  )
}
