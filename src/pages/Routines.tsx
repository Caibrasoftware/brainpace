import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, X } from 'lucide-react'
import { useApp } from '../app-state'
import { RoutineItems, routineNote } from '../components/RoutineCard'
import { Dialog } from '../components/ui'
import { newId, put, remove, type Item } from '../data/store'
import type { Routine } from '../data/types'
import { WEEKDAYS, weekday } from '../lib/dates'
import { itemsFor } from '../lib/plan'
import { say } from '../lib/words'

const EVERY = [0, 1, 2, 3, 4, 5, 6]
const item = (title: string, short = false) => ({ id: newId(), title, short })
const STARTERS: [string, () => Routine['items']][] = [
  ['Gentle morning', () => [item('Medication, if you take any', true), item('Drink some water', true), item('Wash face, brush teeth', true), item('Get dressed'), item('Eat something'), item('Look at today')]],
  ['Winding down', () => [item('Plug in phone', true), item('Brush teeth', true), item('Clothes out for tomorrow'), item('Brain dump anything still buzzing'), item('Lights low')]],
  ['Ten-minute reset', () => [item('Garbage in the bin', true), item('Dishes to the kitchen', true), item('Clothes in one pile'), item('Clear one surface')]],
]
const daysText = (d: number[]) => d.length === 7 ? 'Every day' : d.length === 0 ? 'Paused, no days set' : [...d].sort().join() === '1,2,3,4,5' ? 'Weekdays' : [...d].sort().join() === '0,6' ? 'Weekends' : [...d].sort().map((n) => WEEKDAYS[n].slice(0, 3)).join(', ')

export function Routines() {
  const { routines: every, day, level } = useApp()
  const routines = every.filter((r) => !r.childId)
  const [editing, setEditing] = useState<Item<'routine'> | null>(null)
  const start = (name: string, items: Routine['items']) => setEditing({ id: newId(), name, days: EVERY, time: null, items, createdAt: Date.now() })
  return (
    <>
      <div className="page-top"><div><h1>{say('Routines')}</h1><p>{say('Flexible lists that come back on the days you choose. Missed days leave no mark.')}</p></div>
        <button type="button" className="main" onClick={() => start('', [])}><Plus aria-hidden />{say('New routine')}</button></div>
      <div className="cards">{[...routines].sort((a, b) => a.createdAt - b.createdAt).map((r) => {
        const on = r.days.includes(weekday(day))
        return <section key={r.id} className="widget w-routine">
          <div className="title-row"><h2>{r.name}</h2><button type="button" className="icon" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil aria-hidden /></button></div>
          <p>{[daysText(r.days), on && routineNote(r, itemsFor(r, level).length < r.items.length)].filter(Boolean).join(', ')}</p>
          {on ? <RoutineItems routine={r} /> : <ul className="plain">{r.items.map((i) => <li key={i.id}>{i.title}</li>)}</ul>}
        </section>
      })}</div>
      {routines.length < 3 && <section><h2>Start from one of these</h2><div className="buttons">{STARTERS.filter(([n]) => !routines.some((r) => r.name === n)).map(([n, items]) => <button key={n} type="button" onClick={() => start(n, items())}>{n}</button>)}</div></section>}
      {editing && <RoutineEditor key={editing.id} routine={editing} saved={routines.some((r) => r.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  )
}

export function RoutineEditor({ routine, saved, onClose }: { routine: Item<'routine'>; saved: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const [r, setR] = useState(routine)
  const [text, setText] = useState('')
  const set = (c: Partial<Routine>) => setR({ ...r, ...c })
  const swap = (i: number, j: number) => { const s = [...r.items]; [s[i], s[j]] = [s[j], s[i]]; set({ items: s }) }
  // Something typed but not added still counts when saving.
  const items = (text.trim() ? [...r.items, item(text.trim())] : r.items).filter((i) => i.title.trim())
  const save = () => {
    const { id, ...data } = r
    void put('routine', id, { ...data, name: r.name.trim(), items })
    toast(say('Routine saved.')); onClose()
  }
  return (
    <Dialog title={saved ? say('Edit routine') : say('New routine')} onClose={onClose} className="sheet">
      <label className="field">Name<input value={r.name} onChange={(e) => set({ name: e.target.value })} placeholder="After work" /></label>
      <fieldset className="choice days"><legend>Days</legend><div>{[1, 2, 3, 4, 5, 6, 0].map((n) => (
        <label key={n}><input type="checkbox" checked={r.days.includes(n)} onChange={() => set({ days: r.days.includes(n) ? r.days.filter((d) => d !== n) : [...r.days, n] })} /><span aria-label={WEEKDAYS[n]}>{WEEKDAYS[n].slice(0, 2)}</span></label>))}</div></fieldset>
      <label className="field short">Start time, if it has one<input type="time" value={r.time ?? ''} onChange={(e) => set({ time: e.target.value || null })} /></label>
      <section className="steps"><h3>What’s in it</h3>
        {!r.childId && <p>Tick “Low days” on the few that matter most. On a low day, only those show.</p>}
        <ul className="rows">{r.items.map((i, n) => (
          <li key={i.id} className="row">
            <input aria-label={`Item ${n + 1}`} value={i.title} onChange={(e) => set({ items: r.items.map((x) => (x.id === i.id ? { ...x, title: e.target.value } : x)) })} />
            {!r.childId && <label className="tick"><input type="checkbox" checked={i.short} onChange={() => set({ items: r.items.map((x) => (x.id === i.id ? { ...x, short: !x.short } : x)) })} />Low days</label>}
            <button type="button" className="icon" aria-label={`Move item ${n + 1} up`} disabled={n === 0} onClick={() => swap(n, n - 1)}><ArrowUp aria-hidden /></button>
            <button type="button" className="icon" aria-label={`Move item ${n + 1} down`} disabled={n === r.items.length - 1} onClick={() => swap(n, n + 1)}><ArrowDown aria-hidden /></button>
            <button type="button" className="icon" aria-label={`Remove item ${n + 1}`} onClick={() => set({ items: r.items.filter((x) => x.id !== i.id) })}><X aria-hidden /></button>
          </li>))}</ul>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { set({ items: [...r.items, item(text.trim())] }); setText('') } }}>
          <input aria-label="New item" placeholder="Add an item" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" disabled={!text.trim()}>Add</button></form>
      </section>
      <footer>
        <button type="button" className="main" disabled={!r.name.trim() || !items.length} onClick={save}>{say('Save routine')}</button>
        {saved && <button type="button" onClick={() => { const { id, ...data } = routine; void remove('routine', id); toast(say('Routine deleted.'), () => void put('routine', id, data)); onClose() }}>Delete</button>}
      </footer>
    </Dialog>
  )
}
