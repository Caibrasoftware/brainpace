import { useState } from 'react'
import { Plus, Star } from 'lucide-react'
import { useApp } from '../app-state'
import { RoutineItems, useRoutineItems } from '../components/RoutineCard'
import { Dialog } from '../components/ui'
import { add, newId, put, remove, type Item } from '../data/store'
import { agendaFor } from '../lib/agenda'
import { addDays, friendlyDay, showTime, weekday } from '../lib/dates'
import { RoutineEditor } from './Routines'

const item = (title: string) => ({ id: newId(), title, short: false })
const STARTERS: [string, () => ReturnType<typeof item>[]][] = [
  ['Morning', () => ['Use the toilet', 'Get dressed', 'Eat breakfast', 'Brush teeth', 'Shoes on', 'Backpack'].map(item)],
  ['After school', () => ['Empty lunch box', 'Wash hands', 'Have a snack', 'Homework or reading', 'Play'].map(item)],
  ['Bedtime', () => ['Tidy toys', 'Bath', 'Pyjamas', 'Brush teeth', 'Story', 'Lights out'].map(item)],
]
const PICTURES: [RegExp, string][] = [[/toilet|potty/i, '🚽'], [/dress|cloth/i, '👕'], [/pyjama|pajama/i, '🌙'], [/breakfast|eat|lunch/i, '🥣'], [/snack/i, '🍎'], [/teeth/i, '🪥'], [/shoe|boot/i, '👟'], [/backpack|bag/i, '🎒'], [/hand|wash/i, '🧼'], [/homework|write/i, '✏️'], [/read|story|book/i, '📖'], [/toy|tidy|clean/i, '🧸'], [/bath|shower/i, '🛁'], [/light|sleep|bed/i, '😴'], [/play/i, '🪁'], [/coat|jacket/i, '🧥'], [/pet|dog|cat|feed/i, '🐾'], [/drink|water/i, '🥤']]
const picture = (t: string) => PICTURES.find(([re]) => re.test(t))?.[1] ?? '⭐'

export function Kids() {
  const { all, routines, settings, day, openEvent, toast } = useApp()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<Item<'routine'> | null>(null)
  const [show, setShow] = useState<Item<'routine'> | null>(null)
  const make = (childId: string, title: string, items: ReturnType<typeof item>[]) => setEditing({ id: newId(), name: title, days: title === 'After school' ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6], time: null, items, createdAt: Date.now(), childId })
  return <>
    <div className="page-top"><div><h1>Kids</h1><p>Picture routines they can follow, and what’s coming up for each of them.</p></div></div>
    {all.child.length === 0 && <p>Add a child to start. A first name or nickname is all BrainPace asks for, and it stays with your own data.</p>}
    {[...all.child].sort((a, b) => a.createdAt - b.createdAt).map((c) => {
      const mine = routines.filter((r) => r.childId === c.id)
      const soon = Array.from({ length: 7 }, (_, i) => addDays(day, i)).flatMap((d) => agendaFor(all, settings, d).filter((i) => i.kind === 'event' && i.detail.includes(c.name)).map((i) => ({ ...i, d })))
      return <section key={c.id} className="kid"><div className="title-row"><h2>{c.name}</h2><button type="button" className="link" onClick={() => { const { id, ...x } = c; void remove('child', id); for (const r of mine) void remove('routine', r.id); toast(`${c.name}’s page is removed.`, () => { void put('child', id, x); for (const { id: i, ...r } of mine) void put('routine', i, r) }) }}>Remove</button></div>
        <div className="cards">{mine.map((r) => <section key={r.id} className="widget"><div className="title-row"><h3>{r.name}</h3><button type="button" className="link" onClick={() => setEditing(r)}>Edit</button></div>{r.days.includes(weekday(day)) ? <><RoutineItems routine={r} /><div><button type="button" className="soft" onClick={() => setShow(r)}>Show {c.name} the big version</button></div></> : <p>Not today.</p>}</section>)}</div>
        <div className="buttons">{STARTERS.filter(([n]) => !mine.some((r) => r.name === n)).map(([n, items]) => <button key={n} type="button" onClick={() => make(c.id, n, items())}><Plus aria-hidden />{n}</button>)}<button type="button" onClick={() => make(c.id, '', [])}><Plus aria-hidden />Another routine</button></div>
        {soon.length > 0 ? <ul className="agenda">{soon.map((i) => <li key={i.key + i.d} className="a-event"><button type="button" onClick={() => openEvent({ id: i.id })}><span>{i.title}</span><span>{friendlyDay(i.d)}{i.time && `, ${showTime(i.time)}`}</span></button></li>)}</ul> : <p><small>Calendar events with {c.name}’s name on them show up here.</small></p>}</section>
    })}
    <form className="inline" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void add('child', { name: name.trim(), createdAt: Date.now() }); setName('') }}><input aria-label="Child’s first name or nickname" placeholder="First name or nickname" value={name} onChange={(e) => setName(e.target.value)} /><button type="submit" className="main" disabled={!name.trim()}>Add child</button></form>
    {editing && <RoutineEditor key={editing.id} routine={editing} saved={routines.some((r) => r.id === editing.id)} onClose={() => setEditing(null)} />}
    {show && <Big routine={show} name={all.child.find((c) => c.id === show.childId)?.name ?? ''} onClose={() => setShow(null)} />}
  </>
}

/** Big pictures, few words, and nothing else on the screen to press by accident. */
function Big({ routine, name, onClose }: { routine: Item<'routine'>; name: string; onClose: () => void }) {
  const { items, done, toggle } = useRoutineItems(routine)
  const finished = items.every((i) => done.includes(i.id))
  return <Dialog title={`${name}’s ${routine.name.toLowerCase()}`} onClose={onClose} className="sheet big-kid">
    <ul className="pictures">{items.map((i) => <li key={i.id}><button type="button" aria-pressed={done.includes(i.id)} onClick={() => void toggle(i.id)}><span aria-hidden>{picture(i.title)}</span>{i.title}</button></li>)}</ul>
    <p role="status" className="now-step">{finished ? <><Star aria-hidden /> All done, {name}!</> : ''}</p></Dialog>
}
