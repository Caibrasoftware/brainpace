import { useRef, useState } from 'react'
import { useApp } from '../app-state'
import { Choice, Dialog, Toggle } from '../components/ui'
import { clearDevice, exportAll, importAll, saveSettings } from '../data/store'
import { useSync } from '../data/sync'
import type { Tone } from '../data/types'
import { bestie } from '../lib/bestie'
import { ModePicker, ThemePicker } from './Home'
import { say } from '../lib/words'

export function SettingsPage() {
  const { settings: s } = useApp()
  const [name, setName] = useState(s.name)
  return (
    <>
      <div className="page-top"><h1>Settings</h1></div>
      <div className="settings">
        <section><h2>Mode</h2>
          <p>{s.mode === 'rpg' ? 'Your day is a quest map. Everything you’ve saved is the same underneath, so you can switch back any time.' : 'RPG mode turns your day into a quest map, with a hero, quest markers and a bard for a Bestie. Nothing you’ve saved changes.'}</p>
          <ModePicker />
          {s.mode === 'rpg' && <Toggle label="Show level and experience" hint="It only ever counts what you’ve done. Time away costs nothing." on={s.showLevel} onChange={(showLevel) => void saveSettings({ showLevel })} />}
        </section>
        <section><h2>Look and feel</h2>
          <label className="field">Your name<input value={name} autoComplete="given-name" onChange={(e) => { setName(e.target.value); void saveSettings({ name: e.target.value.trim() }) }} /></label>
          <ThemePicker />
          <Choice label="Text size" value={s.textSize} onChange={(textSize) => void saveSettings({ textSize })} options={[{ value: 100, label: 'Regular' }, { value: 115, label: 'Large' }, { value: 130, label: 'Largest' }]} />
          <Choice label="Spacing" value={s.density} onChange={(density) => void saveSettings({ density })} options={[{ value: 'roomy', label: 'Roomy' }, { value: 'compact', label: 'Compact' }]} />
          <Toggle label="Quiet screen" hint={s.mode === 'rpg' ? 'Plain boxes, no map, no movement.' : 'Plain boxes, no path, no movement.'} on={s.quiet} onChange={(quiet) => void saveSettings({ quiet })} />
          <Toggle label="High contrast" on={s.highContrast} onChange={(highContrast) => void saveSettings({ highContrast })} />
          <Toggle label="Reduce motion" hint="Your device’s own setting is always followed too." on={s.reduceMotion} onChange={(reduceMotion) => void saveSettings({ reduceMotion })} />
        </section>
        <section><h2>{say('Bestie')}</h2>
          <Choice<Tone> label="How should Bestie talk to you?" value={s.tone} onChange={(tone) => void saveSettings({ tone })} options={[{ value: 'gentle', label: 'Gentle' }, { value: 'direct', label: 'Direct' }, { value: 'unhinged', label: 'Unhinged' }, { value: 'off', label: 'Off' }]} />
          {s.tone === 'unhinged' && <Toggle label="Allow swearing" on={s.swearing} onChange={(swearing) => void saveSettings({ swearing })} />}
          {s.tone !== 'off' && <p className="says">{bestie('hello', s.tone, s.swearing, 1)}</p>}
        </section>
        {!__PREVIEW__ && <Reminders />}
        <YourData />
      </div>
    </>
  )
}

function Reminders() {
  const { settings: s } = useApp()
  const supported = 'Notification' in window
  const [allowed, setAllowed] = useState(supported ? Notification.permission : 'denied')
  return (
    <section><h2>Reminders</h2>
      <p>Off unless you turn them on. They arrive while BrainPace is open on this device, including in a background tab. They can’t reach you when it’s fully closed.</p>
      <Toggle label="Tasks with a time" on={s.remindTasks} onChange={(remindTasks) => void saveSettings({ remindTasks })} />
      <Toggle label="Routines with a start time" on={s.remindRoutines} onChange={(remindRoutines) => void saveSettings({ remindRoutines })} />
      {(s.remindTasks || s.remindRoutines) && <>
        {supported && allowed === 'default' && <button type="button" onClick={() => void Notification.requestPermission().then(setAllowed)}>Show them as device notifications</button>}
        {allowed === 'granted' && <p>Device notifications are on for this device.</p>}
        {allowed === 'denied' && <p>{supported ? 'Notifications are blocked in this browser’s settings, so reminders only show inside BrainPace.' : 'This browser can’t show notifications here, so reminders only show inside BrainPace.'}</p>}
        <div className="fields">
          <label className="field">Tell me this early<select value={s.remindLead} onChange={(e) => void saveSettings({ remindLead: Number(e.target.value) })}>{[0, 5, 10, 15, 30, 60].map((n) => <option key={n} value={n}>{n ? `${n} minutes before` : 'Right on time'}</option>)}</select></label>
          <label className="field">At most per day<select value={s.remindMax} onChange={(e) => void saveSettings({ remindMax: Number(e.target.value) })}>{[1, 3, 5, 10, 20].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label className="field">Stay quiet from<input type="time" value={s.quietFrom} onChange={(e) => e.target.value && void saveSettings({ quietFrom: e.target.value })} /></label>
          <label className="field">until<input type="time" value={s.quietTo} onChange={(e) => e.target.value && void saveSettings({ quietTo: e.target.value })} /></label>
        </div></>}
    </section>
  )
}

function YourData() {
  const { toast } = useApp()
  const sync = useSync()
  const file = useRef<HTMLInputElement>(null)
  const [erase, setErase] = useState(false)
  const download = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'brainpace-export.json' })
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const load = async (f?: File) => {
    if (!f) return
    try { const n = await importAll(JSON.parse(await f.text())); toast(`Imported ${n} items.`) }
    catch (e) { toast(e instanceof SyntaxError ? 'That file isn’t a BrainPace export.' : (e as Error).message) }
    file.current!.value = ''
  }
  return (
    <section><h2>Your data</h2>
      <p>{__PREVIEW__ ? 'This is a preview. What you type stays in this browser only.' : 'It’s yours. Take a copy whenever you like.'}</p>
      <div className="buttons">
        {!__PREVIEW__ && <><button type="button" onClick={() => void download()}>Export everything</button><button type="button" onClick={() => file.current!.click()}>Import an export</button></>}
        {!sync.email ? <button type="button" onClick={() => setErase(true)}>Erase this device</button> : <a className="button" href="#my-account">Manage your account</a>}
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.target.files?.[0])} />
      {erase && <Dialog title="Erase everything on this device?" onClose={() => setErase(false)}><p>Tasks, notes, routines and settings here are deleted for good. There’s no other copy unless you exported one.</p>
        <footer><button type="button" className="main" onClick={() => void clearDevice().then(() => { setErase(false); toast('Erased.') })}>Erase everything</button><button type="button" onClick={() => setErase(false)}>Keep it</button></footer></Dialog>}
    </section>
  )
}
