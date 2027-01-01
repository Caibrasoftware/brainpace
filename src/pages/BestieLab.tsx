import { useState } from 'react'
import { useApp } from '../app-state'
import { Choice, Toggle } from '../components/ui'
import { saveSettings } from '../data/store'
import type { Settings, Tone, Topic } from '../data/types'
import { bestie, type Moment } from '../lib/bestie'
import { say } from '../lib/words'

const MOMENTS: { value: Moment; label: string }[] = [{ value: 'hello', label: 'An ordinary day' }, { value: 'low', label: 'A low day' }, { value: 'done', label: 'Finishing something' }, { value: 'nudge', label: 'A reminder' }, { value: 'back', label: 'Coming back' }]
const TOPICS: { value: Topic; label: string; hint: string }[] = [{ value: 'food', label: 'Food', hint: 'Dinner plans and groceries' }, { value: 'money', label: 'Money', hint: 'Bills and limits' }, { value: 'together', label: 'Your relationship', hint: 'Notes from your partner' }, { value: 'tasks', label: 'Tasks and getting ready', hint: 'Breaking things down, preparing for events' }, { value: 'kids', label: 'Kids', hint: 'Anything about your children' }]

/** Changes are tried here first. Nothing is different elsewhere until Save. */
export function BestieLab() {
  const { settings, toast } = useApp()
  const [d, setD] = useState<Pick<Settings, 'tone' | 'swearing' | 'greeting' | 'hush'>>({ tone: settings.tone, swearing: settings.swearing, greeting: settings.greeting, hush: settings.hush })
  const [moment, setMoment] = useState<Moment>('hello')
  const [n, setN] = useState(0)
  const set = (c: Partial<typeof d>) => setD({ ...d, ...c })
  const changed = (Object.keys(d) as (keyof typeof d)[]).some((k) => JSON.stringify(d[k]) !== JSON.stringify(settings[k]))
  return <>
    <div className="page-top"><div><h1>Bestie Lab</h1><p>Decide how you’re spoken to, and what’s off limits. Only you can see this.</p></div></div>
    <div className="split"><div className="stacked">
      <section><h2>{say('Bestie')}’s voice</h2><Choice<Tone> label="How should Bestie talk to you?" value={d.tone} onChange={(tone) => set({ tone })} options={[{ value: 'gentle', label: 'Gentle' }, { value: 'direct', label: 'Direct' }, { value: 'unhinged', label: 'Unhinged' }, { value: 'off', label: 'Off' }]} />
        {d.tone === 'unhinged' && <Toggle label="Allow swearing" on={d.swearing} onChange={(swearing) => set({ swearing })} />}
        <Choice label="Hello on Home" value={d.greeting} onChange={(greeting) => set({ greeting })} options={[{ value: 'sweet', label: 'Hey, gorgeous!' }, { value: 'name', label: 'Good morning, and my name' }, { value: 'plain', label: 'Good morning' }]} /></section>
      <section><h2>Off limits</h2><p>Switch a subject off and BrainPace stops making suggestions about it. Your data stays where it is.</p>{TOPICS.map((t) => <Toggle key={t.value} label={`Suggest things about ${t.label.charAt(0).toLowerCase() + t.label.slice(1)}`} hint={t.hint} on={!d.hush.includes(t.value)} onChange={(on) => set({ hush: on ? d.hush.filter((x) => x !== t.value) : [...d.hush, t.value] })} />)}</section></div>
      <section className="widget w-bestie preview"><h2>Try it</h2><label className="field">When?<select value={moment} onChange={(e) => setMoment(e.target.value as Moment)}>{MOMENTS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
        <blockquote>“{bestie(moment, d.tone, d.swearing, n) || 'Nothing at all.'}”</blockquote><div className="buttons"><button type="button" onClick={() => setN(n + 1)}>Another</button></div>
        <p><small>Bestie picks from lines written by people. It isn’t an AI or a person, it isn’t therapy, and it jokes about situations, never about your worth.</small></p>
        <div className="buttons"><button type="button" className="main" disabled={!changed} onClick={() => void saveSettings(d).then(() => toast('Saved.'))}>{changed ? 'Save changes' : 'Saved'}</button>{changed && <button type="button" onClick={() => setD({ tone: settings.tone, swearing: settings.swearing, greeting: settings.greeting, hush: settings.hush })}>Undo changes</button>}</div></section></div>
  </>
}
