import { useState } from 'react'
import { ArrowDown, ArrowUp, Play, SlidersHorizontal } from 'lucide-react'
import { useApp, useTaskActions } from '../app-state'
import { Capacity } from '../components/Capacity'
import { CatchUp } from '../components/CatchUp'
import { Path } from '../components/Path'
import { QuestMap } from '../components/QuestMap'
import { RoutineItems, routineNote } from '../components/RoutineCard'
import { Hero } from '../components/sprites'
import { Choice, Toggle } from '../components/ui'
import { add, saveSettings } from '../data/store'
import type { Settings, WidgetId } from '../data/types'
import { bestie } from '../lib/bestie'
import { addDays, dayOf, friendlyDay, longDay, shortWeekday } from '../lib/dates'
import { startFocus } from '../lib/focus'
import { itemsFor, logId, planDay, routinesFor } from '../lib/plan'
import { REALMS, THEMES } from '../lib/themes'
import { say, taskWord, thingWord } from '../lib/words'

const NAMES: Record<WidgetId, string> = { now: 'Next up', bestie: 'Bestie', routine: 'Routine', dump: 'Brain dump', week: 'The next seven days', wins: 'What you’ve done lately' }

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

export function Home() {
  const { tasks, settings, day, level } = useApp()
  const [arranging, setArranging] = useState(false)
  const { visible, held, done } = planDay(tasks, day, level)
  const shown = settings.widgets.filter((w) => w.on)
  const move = (i: number, by: number) => { const w = [...settings.widgets]; [w[i], w[i + by]] = [w[i + by], w[i]]; void saveSettings({ widgets: w }) }
  return (
    <>
      <div className="hero">
        <div className="hero-top"><div><h1>{greeting(settings.name)}</h1><p>{longDay(day)}</p></div><Capacity /></div>
        {!settings.quiet && (settings.mode === 'rpg' ? <QuestMap done={done} ahead={visible} held={held.length} /> : <Path done={done} ahead={visible} />)}
      </div>
      {!settings.welcomed && <Welcome />}
      <CatchUp />
      <div className="widgets">{shown.map((w) => <Widget key={w.id} id={w.id} />)}</div>
      <button type="button" className="text" aria-expanded={arranging} onClick={() => setArranging(!arranging)}><SlidersHorizontal aria-hidden />{arranging ? 'Finish arranging' : say('Arrange this page')}</button>
      {arranging && <ul className="rows arrange">{settings.widgets.map((w, i) => (
        <li key={w.id} className="row">
          <Toggle label={NAMES[w.id]} on={w.on} onChange={(on) => void saveSettings({ widgets: settings.widgets.map((x) => (x.id === w.id ? { ...x, on } : x)) })} />
          <button type="button" className="icon" disabled={i === 0} aria-label={`Move ${NAMES[w.id]} up`} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></button>
          <button type="button" className="icon" disabled={i === settings.widgets.length - 1} aria-label={`Move ${NAMES[w.id]} down`} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></button>
        </li>
      ))}</ul>}
    </>
  )
}

function Welcome() {
  const { settings } = useApp()
  const [name, setName] = useState(settings.name)
  const finish = () => void saveSettings({ welcomed: true, name: name.trim() })
  return (
    <section className="welcome">
      <h2>Make it yours, or don’t</h2>
      <p>You can change all of this later, and everything works if you skip it.</p>
      <form onSubmit={(e) => { e.preventDefault(); finish() }}>
        <label className="field">What should we call you?<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label>
        <ModePicker />
        <ThemePicker />
        <div className="buttons"><button type="submit" className="main">Looks good</button><button type="button" onClick={finish}>Skip</button></div>
      </form>
    </section>
  )
}

export function ModePicker() {
  const { settings: s } = useApp()
  return <>
    <Choice<Settings['mode']> label="Mode" value={s.mode} onChange={(mode) => void saveSettings({ mode })} options={[{ value: 'regular', label: 'Regular' }, { value: 'rpg', label: 'RPG' }]} />
    {s.mode === 'rpg' && <fieldset className="heroes"><legend>Your hero</legend><div>{(['ranger', 'mage', 'knight'] as const).map((h) => (
      <label key={h}><input type="radio" name="hero" checked={s.hero === h} onChange={() => void saveSettings({ hero: h })} /><Hero kind={h} /><span>{h[0].toUpperCase() + h.slice(1)}</span></label>
    ))}</div></fieldset>}
  </>
}

/** Regular themes in regular mode, the two realms in RPG mode. Each choice is remembered separately. */
export function ThemePicker() {
  const { settings: s } = useApp()
  const rpg = s.mode === 'rpg'
  const picked = rpg ? s.realm : s.theme
  return (
    <fieldset className="themes"><legend>{rpg ? 'Realm' : 'Theme'}</legend><div>{Object.entries(rpg ? REALMS : THEMES).map(([id, t]) => (
      <label key={id} style={{ background: t.tokens.ground, color: t.tokens.ink, fontFamily: t.display, borderRadius: t.corner }}>
        <input type="radio" name="theme" checked={picked === id} onChange={() => void saveSettings(rpg ? { realm: id as Settings['realm'] } : { theme: id })} />
        <span className="swatch" aria-hidden>{[t.tokens.accent, t.tokens.now, t.tokens.dump, t.tokens.wins].map((c) => <i key={c} style={{ background: c }} />)}</span>{t.name}
      </label>
    ))}</div></fieldset>
  )
}

function Widget({ id }: { id: WidgetId }) {
  const W = { now: Now, bestie: Bestie, routine: RoutineWidget, dump: Dump, week: Week, wins: Wins }[id]
  return <section className={`widget w-${id}`}><W /></section>
}

function Now() {
  const { tasks, day, level, openTask, openCapture, settings } = useApp()
  const { finish } = useTaskActions()
  const [skip, setSkip] = useState(0)
  const { visible, done } = planDay(tasks, day, level)
  if (!visible.length) return (
    <><h2>{done.length ? say('That’s today done') : say('Nothing planned for today')}</h2>
      <p>{done.length ? bestie('allDone', settings.tone, settings.swearing, day) : say('What’s one thing that would make today easier?')}</p>
      <div className="buttons"><button type="button" className={done.length ? '' : 'main'} onClick={openCapture}>{done.length ? say('Add something anyway') : say('Add one thing')}</button></div></>
  )
  const t = visible[skip % visible.length]
  const step = t.steps.find((s) => !s.done)
  return (
    <><p>{skip % visible.length === 0 ? say('Next up') : say('Or this one')}</p>
      <h2 className="big"><button type="button" onClick={() => openTask(t.id)}>{t.title}</button></h2>
      {step && <p>{say('Start with:')} {step.title}</p>}
      <div className="buttons">
        <button type="button" className="main" onClick={() => { void startFocus(t, t.minutes); location.hash = 'focus' }}><Play aria-hidden />{say('Start')}</button>
        <button type="button" onClick={() => void finish(t)}>{say('Mark done')}</button>
        {visible.length > 1 && <button type="button" onClick={() => setSkip(skip + 1)}>{say('Something else')}</button>}
      </div></>
  )
}

function Bestie() {
  const { settings, level, day, tasks } = useApp()
  const [n, setN] = useState(0)
  if (settings.tone === 'off') return <><h2>Bestie is off</h2><p>Turn it back on in <a href="#my-settings">Settings</a>, or hide this box with Arrange.</p></>
  const { visible, done } = planDay(tasks, day, level)
  const moment = level === 'low' ? 'low' : visible.length ? 'hello' : done.length ? 'allDone' : 'empty'
  return <><h2>{say('Bestie')}</h2><p className="says">{bestie(moment, settings.tone, settings.swearing, n)}</p>
    <div className="buttons">{moment !== 'empty' && moment !== 'allDone' && <button type="button" onClick={() => setN(n + 1)}>Say something else</button>}<a className="button" href="#my-settings">Change the tone</a></div></>
}

function RoutineWidget() {
  const { routines, logs, day, level } = useApp()
  const due = routinesFor(routines, day)
  const r = due.find((x) => !logs.find((l) => l.id === logId(x.id, day))?.finishedAt)
  if (!r) return <><h2>{due.length ? say('Routines done for today') : say('No routine today')}</h2><p>{due.length ? 'All of them. Lovely.' : say('A routine here is a flexible list. Miss a day and nothing breaks.')}</p><div className="buttons"><a className="button" href="#routines">{routines.length ? say('See routines') : say('Make a routine')}</a></div></>
  const note = routineNote(r, itemsFor(r, level).length < r.items.length)
  return <><h2>{r.name}</h2>{note && <p>{note}</p>}<RoutineItems routine={r} /></>
}

function Dump() {
  const { thoughts, toast } = useApp()
  const [text, setText] = useState('')
  const waiting = thoughts.filter((t) => !t.kept).length
  const save = () => { const t = text.trim(); if (t) { void add('thought', { text: t, createdAt: Date.now(), kept: false }); setText(''); toast(say('Saved in Brain dump.')) } }
  return <><h2>{say('Brain dump')}</h2>
    <form onSubmit={(e) => { e.preventDefault(); save() }}>
      <textarea rows={2} aria-label={say('Brain dump')} placeholder={say('Whatever’s taking up space')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save() }} />
      <div className="buttons"><button type="submit" disabled={!text.trim()}>{say('Put it down')}</button>{waiting > 0 && <a className="button" href="#dump">Sort {waiting}</a>}</div>
    </form></>
}

function Week() {
  const { tasks } = useApp()
  const { day } = useApp()
  return <><h2>{say('The next seven days')}</h2><ol className="week">{Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((d) => {
    const n = tasks.filter((t) => t.status === 'open' && t.day === d).length
    return <li key={d}><a href="#tasks" aria-label={`${friendlyDay(d)}: ${taskWord(n)}`}><span>{d === day ? 'Today' : shortWeekday(d)}</span><span className="beads" aria-hidden>{Array.from({ length: Math.min(n, 5) }, (_, k) => <i key={k} />)}</span><b>{n || ''}</b></a></li>
  })}</ol></>
}

function Wins() {
  const { tasks, day } = useApp()
  const since = addDays(day, -6)
  const wins = tasks.filter((t) => t.status === 'done' && t.closedAt && dayOf(t.closedAt) >= since).sort((a, b) => b.closedAt! - a.closedAt!)
  if (!wins.length) return <><h2>{say('What you’ve done lately')}</h2><p>{say('Finished things collect here, so you can see them instead of forgetting them.')}</p></>
  return <><h2>{`${thingWord(wins.length)} finished this week`}</h2><ul className="wins">{wins.slice(0, 3).map((t) => <li key={t.id}>{t.title}</li>)}</ul><div className="buttons"><a className="button" href="#progress">{say('See everything')}</a></div></>
}
