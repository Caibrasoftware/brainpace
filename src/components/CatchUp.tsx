import { useState } from 'react'
import { useApp, useTaskActions } from '../app-state'
import { patch, put } from '../data/store'
import { bestie } from '../lib/bestie'
import { leftFromBefore } from '../lib/plan'
import { say, thingWord } from '../lib/words'

/** Recovery: coming back never means facing a wall of late things. Nothing moves until the person says so. */
export function CatchUp() {
  const { tasks, day, settings, away, toast } = useApp()
  const { move, release } = useTaskActions()
  const [open, setOpen] = useState(false)
  const left = leftFromBefore(tasks, day)
  if (!left.length) return null
  const n = left.length
  const allLater = async () => {
    const before = left
    await Promise.all(before.map((t) => patch('task', t.id, { day: null, time: null })))
    toast(`Saved ${n === 1 ? 'it' : `all ${n}`} for later.`, () => before.forEach(({ id, ...t }) => void put('task', id, t)))
  }
  return (
    <section className="catchup" aria-label="From earlier days">
      <h2>{away >= 3 ? 'Welcome back' : `${thingWord(n)} from before`}</h2>
      <p>{away >= 3
        ? `${bestie('back', settings.tone, settings.swearing, day)} ${thingWord(n)} ${n === 1 ? 'is' : 'are'} waiting, and you can start fresh without opening them.`
        : `${n === 1 ? 'It' : 'They'} didn’t happen, and that’s allowed. Keep what still matters.`}</p>
      {open && <ul className="rows">{left.map((t) => (
        <li key={t.id} className="row wrap"><strong>{t.title}</strong>
          <div className="buttons"><button type="button" onClick={() => void move(t, day)}>Today</button><button type="button" onClick={() => void move(t, null)}>Later</button><button type="button" onClick={() => void release(t)}>{say('Let it go')}</button></div>
        </li>
      ))}</ul>}
      <div className="buttons">
        {!open && <button type="button" onClick={() => setOpen(true)}>Look through {n === 1 ? 'it' : 'them'}</button>}
        <button type="button" onClick={() => void allLater()}>Save {n === 1 ? 'it' : 'them all'} for later</button>
      </div>
    </section>
  )
}
