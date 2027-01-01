import { useState } from 'react'
import { useApp, useFiling } from '../app-state'
import { Preview } from '../components/Capture'
import { add, patch, put, remove, type Item } from '../data/store'
import { PLACE_NAMES, understand, type Place } from '../lib/understand'
import { say } from '../lib/words'

export function Dump() {
  const { thoughts, day, toast, recipes, settings } = useApp()
  const file = useFiling()
  const [text, setText] = useState('')
  const newest = [...thoughts].sort((a, b) => b.createdAt - a.createdAt)
  const waiting = newest.filter((t) => !t.kept)
  const read = (t: Item<'thought'>) => understand(t.text, { today: day, recipes, partner: settings.partner })
  const clear = waiting.filter((t) => !['thought', 'note'].includes(read(t).place))
  const kept = newest.filter((t) => t.kept)

  const save = () => {
    const lines = text.split('\n').map((l) => l.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean)
    if (!lines.length) return
    lines.forEach((t, i) => void add('thought', { text: t, createdAt: Date.now() - i, kept: false }))
    setText('')
    toast(lines.length === 1 ? say('Saved. You can stop holding it now.') : `Saved ${lines.length} things. You can stop holding them now.`)
  }
  const discard = ({ id, ...data }: Item<'thought'>) => { void remove('thought', id); toast('Gone.', () => void put('thought', id, data)) }
  const put1 = async (t: Item<'thought'>, place: Place) => {
    const g = read(t)
    if (place === 'thought') return void patch('thought', t.id, { kept: true })
    if (place === 'note') { sessionStorage.setItem('bp-draft', g.title); location.hash = 'together'; return }
    const done = await file({ ...g, place, items: place === 'grocery' && !g.items.length ? [g.title] : g.items, day: place === 'task' && place !== g.place ? null : g.day }, t)
    if (done) toast(done.text, done.undo)
  }
  const sortAll = async (list: Item<'thought'>[]) => { for (const t of list) await file(read(t), t); toast(`Filed ${list.length}. Anything unclear is still here.`) }

  return (
    <>
      <div className="page-top"><div><h1>{say('Brain dump')}</h1><p>{say('Type everything. One thought per line. Order, spelling and sense are optional.')}</p></div></div>
      <form className="dump" onSubmit={(e) => { e.preventDefault(); save() }}>
        <textarea rows={6} aria-label="Everything on your mind" placeholder={'email the school back\nwe’re out of dish soap\nthat song from the car'} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save() }} />
        <button type="submit" className="main" disabled={!text.trim()}>{say('Put it down')}</button>
      </form>
      {waiting.length > 0 && <section><div className="title-row"><h2>{say('Sort when you feel like it')}</h2>{clear.length > 1 && <button type="button" className="main" onClick={() => void sortAll(clear)}>File {clear.length} as suggested</button>}</div>
        <ul className="rows">{waiting.map((t) => { const u = read(t); return <li key={t.id} className="row wrap"><div className="row-main"><strong>{t.text}</strong>{u.place !== 'thought' && <small>{PLACE_NAMES[u.place]}: <Preview u={u} /></small>}</div>
          <div className="buttons">{u.place !== 'thought' && <button type="button" className="soft" onClick={() => void put1(t, u.place)}>{PLACE_NAMES[u.place]}</button>}
            <select aria-label={`Put “${t.text}” somewhere else`} value="" onChange={(e) => void put1(t, e.target.value as Place)}><option value="" disabled>{u.place === 'thought' ? 'Put it in…' : 'Somewhere else…'}</option>{(['task', 'event', 'grocery', 'win', 'thought'] as Place[]).filter((p) => p !== u.place || p === 'thought').map((p) => <option key={p} value={p}>{p === 'thought' ? say('Keep as a note') : PLACE_NAMES[p]}</option>)}</select>
            <button type="button" onClick={() => discard(t)}>Toss it</button></div></li> })}</ul></section>}
      {kept.length > 0 && <section><h2>{say('Kept notes')}</h2>
        <ul className="rows">{kept.map((t) => <li key={t.id} className="row wrap"><strong>{t.text}</strong>
          <div className="buttons"><button type="button" onClick={() => void patch('thought', t.id, { kept: false })}>Sort again</button><button type="button" onClick={() => discard(t)}>Toss it</button></div></li>)}</ul></section>}
    </>
  )
}
