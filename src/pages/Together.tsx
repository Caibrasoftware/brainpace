import { useEffect, useState } from 'react'
import { Heart, MessageCircleHeart } from 'lucide-react'
import { useApp } from '../app-state'
import { LoveDialog } from '../components/LoveDialog'
import { add, newTask, remove, saveSettings } from '../data/store'
import { agendaFor, busyEvening } from '../lib/agenda'
import { addDays, dayOf, friendlyDay, weekday } from '../lib/dates'

const DATES: { text: string; cost: 0 | 1 | 2; energy: 'low' | 'any' }[] = [
  { text: 'Tea on the couch, phones in another room', cost: 0, energy: 'low' }, { text: 'Trade songs: one each, until you run out', cost: 0, energy: 'low' }, { text: 'Breakfast for dinner', cost: 1, energy: 'low' }, { text: 'A walk with no destination', cost: 0, energy: 'any' },
  { text: 'Cook something neither of you has made', cost: 1, energy: 'any' }, { text: 'Puzzle or a board game', cost: 0, energy: 'low' }, { text: 'Bookshop, one book each for the other', cost: 2, energy: 'any' }, { text: 'Dessert out, dinner in', cost: 1, energy: 'any' }, { text: 'Look through old photos', cost: 0, energy: 'low' }, { text: 'Somewhere new for lunch', cost: 2, energy: 'any' },
]

export function Together() {
  const { all, home, settings, day, level, toast } = useApp()
  const p = home.partner
  const connected = home.members.find((m) => m.id === p?.connected)?.name
  const who = connected ?? settings.partner
  const [name, setName] = useState(settings.partner)
  const [draft] = useState(() => { try { const d = sessionStorage.getItem('bp-draft') ?? ''; sessionStorage.removeItem('bp-draft'); return d } catch { return '' } })
  const [open, setOpen] = useState<'love' | 'checkin' | null>(draft && who ? 'love' : null)
  const [turn, setTurn] = useState(0)
  useEffect(() => { if (p?.notes.some((n) => !n.mine && !n.seen)) { const t = setTimeout(() => void home.act('notes_seen'), 1500); return () => clearTimeout(t) } }, [p, home])
  // The next evening with room in it, so the idea comes with somewhere to put it.
  const free = Array.from({ length: 7 }, (_, i) => addDays(day, i + 1)).sort((a, b) => Number(![5, 6].includes(weekday(a))) - Number(![5, 6].includes(weekday(b)))).find((d) => !busyEvening(agendaFor(all, settings, d, home.chores)))
  const ideas = DATES.filter((d) => level !== 'low' || d.energy === 'low')
  const idea = ideas[(turn + day.charCodeAt(9)) % ideas.length]
  const plan = async () => { await add('event', { title: `Time with ${who}: ${idea.text.toLowerCase()}`, day: free!, time: '19:30', repeat: 'none', who, note: '', lead: 0 }); toast(`On your calendar for ${friendlyDay(free!)}.`) }
  const sent = [...all.note].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8)

  return <>
    <div className="page-top"><div><h1>{who ? `You and ${who}` : 'Together'}</h1><p>Small moments. No scores, no streaks, no replies owed.</p></div></div>
    {who ? <div className="buttons big-buttons"><button type="button" className="main" onClick={() => setOpen('love')}><Heart aria-hidden />Send love</button><button type="button" onClick={() => setOpen('checkin')}><MessageCircleHeart aria-hidden />Check in</button></div>
      : <form className="welcome" onSubmit={(e) => { e.preventDefault(); void saveSettings({ partner: name.trim() }) }}><label className="field short">Who’s your person?<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Their name" /></label><div><button type="submit" className="main" disabled={!name.trim()}>Save</button></div></form>}
    <div className="split">
      <section><h2>{connected ? 'Between you' : 'What you’ve written'}</h2>
        {connected ? p!.notes.length ? <ul className="notes">{p!.notes.map((n) => <li key={n.id} className={n.mine ? 'mine' : ''}><p>{n.body}</p><small>{n.mine ? 'You' : connected}, {friendlyDay(dayOf(new Date(n.at)))}{n.mine && n.seen && ', seen'}</small>
          {!n.mine && /help with something/.test(n.body) && <button type="button" onClick={() => void add('task', newTask(`Ask ${connected} what would help`, { day })).then(() => toast('Added to today.'))}>Add “ask what would help” to my day</button>}</li>)}</ul> : <p>Nothing yet. One line is plenty.</p>
          : sent.length ? <ul className="notes">{sent.map((n) => <li key={n.id} className="mine"><p>{n.body}</p><small>For {n.to}, {friendlyDay(n.day)}. {n.via === 'sent' ? 'Sent.' : 'Copied to send yourself.'}</small><button type="button" className="link" onClick={() => void remove('note', n.id)}>Delete</button></li>)}</ul> : <p>Notes you write are kept here, just for you.</p>}</section>
      <div className="stacked">
        {who && <section className="welcome"><h2>Something to do together</h2><p className="lead">{idea.text}</p><p>{['Free', 'Low cost', 'Costs a bit'][idea.cost]}{free && `. ${friendlyDay(free)} evening looks open`}.</p><div className="buttons">{free && <button type="button" className="soft" onClick={() => void plan()}>Put it on my calendar</button>}<button type="button" onClick={() => setTurn(turn + 1)}>Another idea</button></div></section>}
        <section className="welcome"><h2>Connection</h2>
          {home.shared ? connected ? <><p>You’re connected with {connected}. Either of you can stop at any time, and notes disappear from both sides while you’re not connected.</p><div><button type="button" onClick={() => void home.act('partner_choose', { member: null })}>Disconnect</button></div></>
            : <><p>Notes only pass once you’ve both chosen each other. Nobody is told if you don’t.</p><ul className="rows">{home.members.filter((m) => m.id !== home.me).map((m) => <li key={m.id} className="row"><div className="row-main"><strong>{m.name}</strong><small>{p?.askedBy.includes(m.id) ? 'Has chosen you' : p?.chosen === m.id ? 'Waiting for them to choose you' : ''}</small></div><button type="button" onClick={() => void home.act('partner_choose', { member: p?.chosen === m.id ? null : m.id })}>{p?.chosen === m.id ? 'Undo' : 'Choose'}</button></li>)}</ul></>
            : <><p>{who ? `${who} isn’t connected here, so notes go out through your own messages app.` : 'You can use this on your own, or connect through a shared household.'} To connect, join the same household in <a href="#family">Family</a>.</p>{who && <div><button type="button" onClick={() => void saveSettings({ partner: '' }).then(() => setName(''))}>Change who it’s for</button></div>}</>}</section></div>
    </div>
    {open && <LoveDialog kind={open} draft={open === 'love' ? draft : ''} onClose={() => setOpen(null)} />}
  </>
}
