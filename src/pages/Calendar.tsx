import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useApp } from '../app-state'
import { Suggestions } from '../components/Suggestions'
import { agendaFor, clashes, earlier } from '../lib/agenda'
import { addDays, friendlyDay, longDay, showTime, toDate, WEEKDAYS, weekday } from '../lib/dates'

const KIND = { event: '', task: 'To do', meal: 'Dinner', bill: 'Bill', chore: 'At home' }

export function Calendar() {
  const { all, settings, day, home, openEvent, openTask } = useApp()
  const [from, setFrom] = useState(day)
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i))
  const month = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(toDate(days[3]))
  return <>
    <div className="page-top"><div><h1>Calendar</h1><p>{month}</p></div><div className="buttons">
      <button type="button" className="icon" aria-label="Earlier week" onClick={() => setFrom(addDays(from, -7))}><ChevronLeft aria-hidden /></button><button type="button" onClick={() => setFrom(day)}>Today</button><button type="button" className="icon" aria-label="Later week" onClick={() => setFrom(addDays(from, 7))}><ChevronRight aria-hidden /></button>
      <button type="button" className="main" onClick={() => openEvent({ day: from })}><Plus aria-hidden />New event</button></div></div>
    <Suggestions topics={['tasks']} />
    <div className="week-list">{days.map((d) => {
      const items = agendaFor(all, settings, d, home.chores), bad = clashes(items)
      return <section key={d} className={d === day ? 'is-today' : ''}><header><h2>{/^(Today|Tomorrow|Yesterday)$/.test(friendlyDay(d)) ? friendlyDay(d) : WEEKDAYS[weekday(d)]}</h2><small>{new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' }).format(toDate(d))}</small><button type="button" className="icon" aria-label={`Add to ${longDay(d)}`} onClick={() => openEvent({ day: d })}><Plus aria-hidden /></button></header>
        {items.length ? <ul className="agenda">{items.map((i) => {
          const e = i.kind === 'event' ? all.event.find((x) => x.id === i.id) : undefined
          const note = [KIND[i.kind], i.kind !== 'meal' && i.detail !== KIND[i.kind] && i.detail, e?.lead && i.time && `start getting ready at ${showTime(earlier(i.time, e.lead))}`, bad.has(i.key) && 'overlaps another event'].filter(Boolean).join(', ')
          return <li key={i.key} className={`a-${i.kind}${i.done ? ' done' : ''}`}><button type="button" onClick={() => { if (i.kind === 'event') openEvent({ id: i.id }); else if (i.kind === 'task') openTask(i.id); else location.hash = { meal: 'kitchen', bill: 'money', chore: 'family' }[i.kind] }}><span>{i.title}{note && <small> {note}</small>}</span><span>{i.time ? showTime(i.time) : 'Any time'}</span></button></li>
        })}</ul> : <p>Nothing scheduled.</p>}</section>
    })}</div>
  </>
}
