import { useState } from 'react'
import { useApp } from '../app-state'
import { add, newTask, patch, put, remove } from '../data/store'
import type { CalendarEvent } from '../data/types'
import { friendlyDay } from '../lib/dates'
import { prepFor } from '../lib/prep'
import { Choice, Dialog } from './ui'

export function EventDialog({ id, day, onClose }: { id?: string; day?: string; onClose: () => void }) {
  const { all, toast, day: today, home } = useApp()
  const saved = all.event.find((e) => e.id === id)
  const [e, setE] = useState<CalendarEvent>(saved ? (({ id: _, ...x }) => x)(saved) : { title: '', day: day ?? today, time: null, repeat: 'none', who: '', note: '', lead: 0 })
  const [prep, setPrep] = useState(false)
  const set = (c: Partial<CalendarEvent>) => setE({ ...e, ...c })
  const ideas = saved ? null : prepFor(e.title)
  const names = [...new Set([...home.members.map((m) => m.name), ...all.child.map((c) => c.name)])].filter((n) => n !== 'You')
  const save = async () => {
    const next = { ...e, title: e.title.trim() }
    if (saved) await patch('event', saved.id, next); else await add('event', next)
    if (prep && ideas) for (const p of ideas) await add('task', newTask(p, { day: today, note: `For ${next.title}` }))
    toast(saved ? 'Event saved.' : `On your calendar: ${friendlyDay(e.day)}.`); onClose()
  }
  return (
    <Dialog title={saved ? 'Event' : 'New event'} onClose={onClose} className="sheet">
      <form onSubmit={(x) => { x.preventDefault(); void save() }}>
        <label className="field">What’s happening?<input value={e.title} onChange={(x) => set({ title: x.target.value })} required placeholder="School pickup" /></label>
        <div className="fields"><label className="field">Day<input type="date" required value={e.day} onChange={(x) => x.target.value && set({ day: x.target.value })} /></label>
          <label className="field">Time, if it has one<input type="time" value={e.time ?? ''} onChange={(x) => set({ time: x.target.value || null })} /></label></div>
        <Choice label="Repeats" value={e.repeat} onChange={(repeat) => set({ repeat })} options={[{ value: 'none', label: 'No' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} />
        <div className="fields"><label className="field">Who’s it for?<input value={e.who} list="people" onChange={(x) => set({ who: x.target.value })} placeholder="Just me" /><datalist id="people">{names.map((n) => <option key={n}>{n}</option>)}</datalist></label>
          {e.time && <label className="field">Getting ready or travel<select value={e.lead} onChange={(x) => set({ lead: Number(x.target.value) })}>{[0, 10, 15, 30, 45, 60, 90].map((n) => <option key={n} value={n}>{n ? `${n} minutes` : 'None'}</option>)}</select></label>}</div>
        <label className="field">Notes<textarea rows={2} value={e.note} onChange={(x) => set({ note: x.target.value })} /></label>
        {ideas && <label className="tick wide"><input type="checkbox" checked={prep} onChange={() => setPrep(!prep)} />Also add to my tasks: {ideas.join(', ').toLowerCase()}</label>}
        <footer><button type="submit" className="main" disabled={!e.title.trim()}>Save event</button>
          {saved && <button type="button" onClick={() => { const { id: i, ...data } = saved; void remove('event', i); toast(saved.repeat === 'none' ? 'Event deleted.' : 'Every repeat of it is deleted.', () => void put('event', i, data)); onClose() }}>Delete</button>}</footer>
      </form>
    </Dialog>
  )
}
