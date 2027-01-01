import { useState } from 'react'
import { ArrowDown, ArrowUp, Leaf, ListPlus, Play, Trash2, X } from 'lucide-react'
import { useApp, useTaskActions } from '../app-state'
import { newId, patch, put, remove, type Item } from '../data/store'
import type { Task } from '../data/types'
import { addDays } from '../lib/dates'
import { dropFocus, focusedTask, startFocus } from '../lib/focus'
import { suggestSteps } from '../lib/steps'
import { CheckButton, Dialog, Toggle } from './ui'
import { say } from '../lib/words'

/** Changes save as they are made. There is no save button to forget. */
export function TaskEditor({ task, onClose }: { task: Item<'task'>; onClose: () => void }) {
  const { day, toast } = useApp()
  const { finish, reopen, release } = useTaskActions()
  const [t, setT] = useState(task)
  const [step, setStep] = useState('')
  const [pickDay, setPickDay] = useState(!!task.day && task.day !== day && task.day !== addDays(day, 1))
  const change = (c: Partial<Task>) => {
    setT((now) => ({ ...now, ...c }))
    if (c.title !== undefined && !c.title.trim()) return
    void patch('task', task.id, c)
  }
  const steps = t.steps
  const addStep = () => { if (step.trim()) { change({ steps: [...steps, { id: newId(), title: step.trim(), done: false }] }); setStep('') } }
  const swap = (i: number, j: number) => { const s = [...steps]; [s[i], s[j]] = [s[j], s[i]]; change({ steps: s }) }
  const tomorrow = addDays(day, 1)
  const open = t.status === 'open'

  return (
    <Dialog title="Task" onClose={onClose} className="sheet">
      <label className="field">What is it?<input value={t.title} onChange={(e) => change({ title: e.target.value })} /></label>

      <fieldset className="choice"><legend>When?</legend><div>
        {([['Today', day], ['Tomorrow', tomorrow], ['Later', null]] as const).map(([label, d]) => (
          <label key={label}><input type="radio" name="when" checked={!pickDay && t.day === d} onChange={() => { setPickDay(false); change(d === null ? { day: null, time: null } : { day: d }) }} /><span>{label}</span></label>
        ))}
        <label><input type="radio" name="when" checked={pickDay} onChange={() => setPickDay(true)} /><span>Pick a day</span></label>
      </div></fieldset>
      <div className="fields">
        {pickDay && <label className="field">Day<input type="date" value={t.day ?? ''} onChange={(e) => e.target.value && change({ day: e.target.value })} /></label>}
        {t.day !== null && <label className="field">Time, if it has one<input type="time" value={t.time ?? ''} onChange={(e) => change({ time: e.target.value || null })} /></label>}
        <label className="field">Rough length
          <select value={t.minutes ?? ''} onChange={(e) => change({ minutes: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No idea</option><option value="5">5 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option>
            <option value="45">45 minutes</option><option value="60">1 hour</option><option value="120">2 hours</option>
          </select></label>
      </div>
      <Toggle label="Keep showing this on low days" hint="For things that really do need to happen." on={t.essential} onChange={(essential) => change({ essential })} />

      <section className="steps">
        <h3>{say('Steps')}</h3>
        {steps.length === 0 && <p>{say('Big or blurry tasks are easier in pieces. Add your own, or start from a suggestion and change it.')}</p>}
        <ul className="rows">{steps.map((s, i) => (
          <li key={s.id} className={s.done ? 'row done' : 'row'}>
            <CheckButton on={s.done} label={`Step: ${s.title}`} onClick={() => change({ steps: steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
            <input aria-label={`Step ${i + 1}`} value={s.title} onChange={(e) => change({ steps: steps.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })} />
            <button type="button" className="icon" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp aria-hidden /></button>
            <button type="button" className="icon" aria-label={`Move step ${i + 1} down`} disabled={i === steps.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown aria-hidden /></button>
            <button type="button" className="icon" aria-label={`Remove step ${i + 1}`} onClick={() => change({ steps: steps.filter((x) => x.id !== s.id) })}><X aria-hidden /></button>
          </li>
        ))}</ul>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); addStep() }}>
          <input aria-label="New step" placeholder={say('Add a step')} value={step} onChange={(e) => setStep(e.target.value)} />
          <button type="submit" disabled={!step.trim()}>{say('Add step')}</button>
        </form>
        {steps.length === 0 && <button type="button" onClick={() => change({ steps: suggestSteps(t.title).map((title) => ({ id: newId(), title, done: false })) })}><ListPlus aria-hidden />{say('Suggest steps')}</button>}
      </section>

      <label className="field">Notes<textarea rows={3} value={t.note} onChange={(e) => change({ note: e.target.value })} /></label>

      <footer>
        {open && <button type="button" className="main" onClick={() => { void finish(t); onClose() }}>{say('Mark done')}</button>}
        {open && <button type="button" onClick={() => { void startFocus(t, t.minutes); onClose(); location.hash = 'focus' }}><Play aria-hidden />{say('Focus')}</button>}
        {open && <button type="button" onClick={() => { void release(t); onClose() }}><Leaf aria-hidden />{say('Let it go')}</button>}
        {!open && <button type="button" className="main" onClick={() => { void reopen(t); onClose() }}>{t.status === 'done' ? 'Not done after all' : say('Bring it back')}</button>}
        {!open && <button type="button" onClick={() => {
          const { id, ...data } = t
          void remove('task', id); if (focusedTask() === id) dropFocus()
          toast('Deleted.', () => void put('task', id, data)); onClose()
        }}><Trash2 aria-hidden />Delete</button>}
      </footer>
    </Dialog>
  )
}
