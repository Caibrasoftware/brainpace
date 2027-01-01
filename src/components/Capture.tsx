import { useState } from 'react'
import { useApp, useFiling } from '../app-state'
import { friendlyDay, showTime } from '../lib/dates'
import { cash } from '../lib/money'
import { PLACE_NAMES, understand, type Place, type Understood } from '../lib/understand'
import { say } from '../lib/words'
import { Dialog } from './ui'

/** What will be saved, in a few words, so nothing is filed by surprise. */
export function Preview({ u }: { u: Understood }) {
  const { settings, day } = useApp()
  const when = u.day && !(u.place === 'task' && u.day === day && !u.time) ? friendlyDay(u.day) : null
  const facts = u.place === 'grocery' ? [u.items.join(', ')] : [u.place !== 'thought' && u.title, u.place === 'bill' ? u.dueDay && `due on day ${u.dueDay} of the month` : when, u.time && u.place !== 'meal' && showTime(u.time), u.amount !== null && cash(u.amount, settings.currency)]
  return <>{facts.filter(Boolean).join(', ')}</>
}

export function Capture({ onClose }: { onClose: () => void }) {
  const { day, recipes, settings, toast } = useApp()
  const file = useFiling()
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<Place | null>(null)
  const guess = understand(text, { today: day, recipes, partner: settings.partner })
  const place = chosen ?? (text.trim() ? guess.place : 'thought')
  const u: Understood = { ...guess, place, day: place === 'task' && !guess.day ? (chosen ? null : day) : guess.day, items: place === 'grocery' && !guess.items.length ? [guess.title] : guess.items }
  const go = async () => {
    if (!text.trim()) return
    onClose()
    if (place === 'note') { sessionStorage.setItem('bp-draft', guess.title); location.hash = 'together'; return }
    const done = await file(u)
    if (done) toast(done.text, done.undo)
  }
  const places: Place[] = ['task', 'event', 'grocery', 'meal', 'expense', 'bill', 'win', ...(settings.partner ? ['note' as const] : []), 'thought']
  return (
    <Dialog title="Get it out of your head" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void go() }}>
        <label className="field"><span className="sr">{say('What is it?')}</span><input autoFocus value={text} onChange={(e) => { setText(e.target.value); setChosen(null) }} placeholder="Dentist Tuesday 3pm, or milk and eggs, or call Mum" /></label>
        <label className="field">Goes to<select value={place} onChange={(e) => setChosen(e.target.value as Place)}>{places.map((p) => <option key={p} value={p}>{PLACE_NAMES[p]}</option>)}</select></label>
        <p className="reads" aria-live="polite">{text.trim() ? <Preview u={u} /> : 'Type it however it comes out. BrainPace works out where it goes, and you can change that.'}</p>
        <footer><button type="submit" className="main" disabled={!text.trim()}>Save</button><button type="button" disabled={!text.trim()} onClick={() => { void file({ ...guess, place: 'thought', title: text.trim() }).then(() => toast(say('Saved in Brain dump.'))); onClose() }}>Sort it later</button></footer>
      </form>
    </Dialog>
  )
}
