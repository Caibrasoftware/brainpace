import { useState } from 'react'
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../app-state'
import { Banner } from '../components/Banner'
import { CatchUp } from '../components/CatchUp'
import { QuestMap } from '../components/QuestMap'
import { Hero } from '../components/sprites'
import { Choice, Dialog, Toggle } from '../components/ui'
import { saveSettings } from '../data/store'
import { DEFAULT_SETTINGS, type Settings, type WidgetId } from '../data/types'
import { planDay } from '../lib/plan'
import { REALMS, THEMES } from '../lib/themes'
import { Widget, WIDGETS } from '../widgets'

const ESSENTIAL: WidgetId[] = ['priorities', 'calendar', 'dump']

export function Home() {
  const { tasks, settings: s, day, level } = useApp()
  const [arranging, setArranging] = useState(false)
  const { visible, held, done } = planDay(tasks, day, level)
  const move = (i: number, by: number) => { const w = [...s.dashboard]; [w[i], w[i + by]] = [w[i + by], w[i]]; void saveSettings({ dashboard: w }) }
  return (
    <>
      <Banner />
      {s.mode === 'rpg' && !s.quiet && <QuestMap done={done} ahead={visible} held={held.length} />}
      {!s.welcomed && <Welcome />}
      <CatchUp />
      <div className="day-head"><h2>Your day, your way</h2><p>Make room for what matters.</p>
        <button type="button" className="pill" onClick={() => setArranging(true)}><SlidersHorizontal aria-hidden />Customize widgets</button></div>
      <div className="widgets">{s.dashboard.filter((w) => w.on && WIDGETS[w.id]).map((w) => <Widget key={w.id} id={w.id} />)}</div>
      {arranging && <Dialog title="Customize widgets" onClose={() => setArranging(false)} className="sheet">
        <p>Changes show right away. Hiding a widget never deletes what’s in it.</p>
        <div className="buttons"><button type="button" onClick={() => void saveSettings({ dashboard: s.dashboard.map((w) => ({ ...w, on: ESSENTIAL.includes(w.id) })) })}>Just the essentials</button><button type="button" onClick={() => void saveSettings({ dashboard: DEFAULT_SETTINGS.dashboard })}>Restore defaults</button></div>
        <ul className="rows">{s.dashboard.map((w, i) => WIDGETS[w.id] && (
          <li key={w.id} className="row"><Toggle label={WIDGETS[w.id].name} on={w.on} onChange={(on) => void saveSettings({ dashboard: s.dashboard.map((x) => (x.id === w.id ? { ...x, on } : x)) })} />
            <button type="button" className="icon" disabled={i === 0} aria-label={`Move ${WIDGETS[w.id].name} up`} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></button>
            <button type="button" className="icon" disabled={i === s.dashboard.length - 1} aria-label={`Move ${WIDGETS[w.id].name} down`} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></button></li>))}</ul>
      </Dialog>}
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

