import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { useApp, useTaskActions } from '../app-state'
import { CheckButton, Choice } from '../components/ui'
import { patch } from '../data/store'
import { bestie } from '../lib/bestie'
import { elapsed, endFocus, pauseFocus, resumeFocus, setPlanned, useFocus } from '../lib/focus'
import { say } from '../lib/words'

export function useTick(on: boolean) { const [, set] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(t) }, [on]) }
export const timer = (ms: number) => { const s = Math.floor(Math.max(0, ms) / 1000); const h = Math.floor(s / 3600); return `${h ? h + ':' : ''}${String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}` }

export function Focus() {
  const f = useFocus()
  const { tasks, settings } = useApp()
  const { finish } = useTaskActions()
  useTick(!!f?.startedAt)
  const t = tasks.find((x) => x.id === f?.taskId)
  if (!f || !t) return <div className="focus"><h1>{say('Nothing in focus')}</h1><p>{say('Pick something from Today and press play.')}</p><a className="button main" href="#today">{say('Go to Today')}</a></div>
  const spent = elapsed(f)
  const left = f.planned ? f.planned * 60_000 - spent : null
  const step = t.steps.find((s) => !s.done)
  const over = left !== null && left <= 0
  return (
    <div className="focus">
      <p>{bestie('focus', settings.tone, settings.swearing, f.taskId)}</p>
      <h1>{step ? step.title : t.title}</h1>
      {step && <p>Part of: {t.title}</p>}
      <div className="clock" role="timer" aria-label={left !== null && !over ? 'Time left' : 'Time spent'}>{timer(left !== null && !over ? left : spent)}</div>
      <p role="status">{over ? say('That’s the time you planned. Stop here, or keep going.') : f.startedAt ? '' : say('Paused')}</p>
      {f.planned !== null && <div className="meter" aria-hidden><i style={{ width: `${Math.min(100, (spent / (f.planned * 60_000)) * 100)}%` }} /></div>}
      <div className="buttons">
        {step ? <button type="button" className="main" onClick={() => void patch('task', t.id, (now) => ({ steps: now.steps.map((s) => (s.id === step.id ? { ...s, done: true } : s)) }))}>{say('Step done')}</button>
          : <button type="button" className="main" onClick={() => { void finish(t); location.hash = 'today' }}>{say('Mark done')}</button>}
        {f.startedAt ? <button type="button" onClick={pauseFocus}><Pause aria-hidden />{say('Pause')}</button> : <button type="button" onClick={resumeFocus}><Play aria-hidden />{say('Keep going')}</button>}
        <button type="button" onClick={() => { void endFocus(); location.hash = 'today' }}>{say('Stop for now')}</button>
      </div>
      <Choice label="Timer" value={f.planned ?? 0} onChange={(v) => setPlanned(v || null)} options={[...new Set([5, 15, 25, ...(f.planned ? [f.planned] : [])])].sort((a, b) => a - b).map((n) => ({ value: n, label: `${n} min` })).concat({ value: 0, label: 'Just count up' })} />
      {t.steps.length > 0 && <ul className="rows">{t.steps.map((s) => <li key={s.id} className={s.done ? 'row done' : 'row'}><CheckButton on={s.done} label={s.title} onClick={() => void patch('task', t.id, (now) => ({ steps: now.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) }))} /><span className="row-main">{s.title}</span></li>)}</ul>}
    </div>
  )
}
