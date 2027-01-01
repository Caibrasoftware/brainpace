import { useState } from 'react'
import { useApp, useTaskActions } from '../app-state'
import { add, patch, put, remove, type Item } from '../data/store'
import { say } from '../lib/words'

export function Dump() {
  const { thoughts, day, toast } = useApp()
  const { addTo } = useTaskActions()
  const [text, setText] = useState('')
  const newest = [...thoughts].sort((a, b) => b.createdAt - a.createdAt)
  const waiting = newest.filter((t) => !t.kept)
  const kept = newest.filter((t) => t.kept)

  const save = () => {
    const lines = text.split('\n').map((l) => l.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean)
    if (!lines.length) return
    lines.forEach((t, i) => void add('thought', { text: t, createdAt: Date.now() - i, kept: false }))
    setText('')
    toast(lines.length === 1 ? say('Saved. You can stop holding it now.') : `Saved ${lines.length} things. You can stop holding them now.`)
  }
  const discard = ({ id, ...data }: Item<'thought'>) => { void remove('thought', id); toast('Gone.', () => void put('thought', id, data)) }
  const toTask = (t: Item<'thought'>, to: string | null) => { void addTo(t.text, to); void remove('thought', t.id) }

  return (
    <>
      <div className="page-top"><div><h1>{say('Brain dump')}</h1><p>{say('Type everything. One thought per line. Order, spelling and sense are optional.')}</p></div></div>
      <form className="dump" onSubmit={(e) => { e.preventDefault(); save() }}>
        <textarea rows={6} aria-label="Everything on your mind" placeholder={'email the school back\nwe’re out of dish soap\nthat song from the car'} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save() }} />
        <button type="submit" className="main" disabled={!text.trim()}>{say('Put it down')}</button>
      </form>
      {waiting.length > 0 && <section><h2>{say('Sort when you feel like it')}</h2>
        <ul className="rows">{waiting.map((t) => <li key={t.id} className="row wrap"><strong>{t.text}</strong>
          <div className="buttons"><button type="button" onClick={() => toTask(t, day)}>{say('Do today')}</button><button type="button" onClick={() => toTask(t, null)}>{say('Do later')}</button>
            <button type="button" onClick={() => void patch('thought', t.id, { kept: true })}>{say('Keep as a note')}</button><button type="button" onClick={() => discard(t)}>Toss it</button></div></li>)}</ul></section>}
      {kept.length > 0 && <section><h2>{say('Kept notes')}</h2>
        <ul className="rows">{kept.map((t) => <li key={t.id} className="row wrap"><strong>{t.text}</strong>
          <div className="buttons"><button type="button" onClick={() => void patch('thought', t.id, { kept: false })}>Sort again</button><button type="button" onClick={() => discard(t)}>Toss it</button></div></li>)}</ul></section>}
    </>
  )
}
