import { useState } from 'react'
import { useApp, useTaskActions } from '../app-state'
import { Capacity } from '../components/Capacity'
import { CatchUp } from '../components/CatchUp'
import { Path } from '../components/Path'
import { Suggestions } from '../components/Suggestions'
import { RoutineItems, routineNote } from '../components/RoutineCard'
import { TaskRow } from '../components/TaskRow'
import { bestie } from '../lib/bestie'
import { longDay } from '../lib/dates'
import { itemsFor, planDay, routinesFor } from '../lib/plan'
import { isQuest, say, thingWord } from '../lib/words'

export function QuickAdd({ to, label }: { to: string | null; label: string }) {
  const { addTo } = useTaskActions()
  const [text, setText] = useState('')
  return (
    <form className="inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void addTo(text, to); setText('') } }}>
      <input aria-label={say(label)} placeholder={say(label)} value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" disabled={!text.trim()}>Add</button>
    </form>
  )
}

export function Today() {
  const { tasks, routines, day, level, settings } = useApp()
  const [showHeld, setShowHeld] = useState(false)
  const { visible, held, done } = planDay(tasks, day, level)
  const due = routinesFor(routines.filter((r) => !r.childId), day)
  return (
    <>
      <div className="page-top"><div><h1>{isQuest() ? 'Today’s quests' : 'Today'}</h1><p>{longDay(day)}</p></div><Capacity /></div>
      {!settings.quiet && settings.mode !== 'rpg' && <Path done={done} ahead={visible} />}
      <Suggestions topics={['tasks', 'inbox']} />
      <CatchUp />
      <div className="split">
        <section>
          <h2>{say('To do')}</h2>
          {level === 'low' && visible.length > 0 && <p>{bestie('low', settings.tone, settings.swearing, day)}</p>}
          {visible.length ? <ul className="rows">{visible.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
            : <p>{bestie(done.length ? 'allDone' : 'empty', settings.tone, settings.swearing, day)}</p>}
          <QuickAdd to={day} label="Add something for today" />
          {held.length > 0 && <div className="held">
            <button type="button" className="text" aria-expanded={showHeld} onClick={() => setShowHeld(!showHeld)}>{showHeld ? 'Hide' : 'Show'} {isQuest() ? `${thingWord(held.length)} resting in the mist` : `${held.length} more kept out of the way`}</button>
            {showHeld && <ul className="rows">{held.map((t) => <TaskRow key={t.id} task={t} />)}</ul>}
          </div>}
          {done.length > 0 && <><h2>{say('Done')}</h2><ul className="rows">{done.map((t) => <TaskRow key={t.id} task={t} />)}</ul></>}
        </section>
        <section>
          <h2>{say('Routines')}</h2>
          {due.length === 0 && <p>None for today. <a href="#routines">{routines.length ? say('See all routines') : 'Make one'}</a></p>}
          {due.map((r) => { const note = routineNote(r, itemsFor(r, level).length < r.items.length); return <div key={r.id} className="widget w-routine"><h3>{r.name}</h3>{note && <p>{note}</p>}<RoutineItems routine={r} /></div> })}
        </section>
      </div>
    </>
  )
}
