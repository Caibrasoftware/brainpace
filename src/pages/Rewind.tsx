import { useRef, useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { useApp } from '../app-state'
import { Choice, CheckButton } from '../components/ui'
import { add, patch, put, remove, saveSettings } from '../data/store'
import type { Interest } from '../data/types'
import { addDays, dayOf, daysBetween, friendlyDay, showMinutes } from '../lib/dates'
import { lastWeek, readListening } from '../lib/listening'
import { isQuest, say } from '../lib/words'

const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
const TYPES: { value: Interest['type']; label: string }[] = [{ value: 'music', label: 'Music' }, { value: 'show', label: 'Show or film' }, { value: 'book', label: 'Book' }, { value: 'game', label: 'Game' }, { value: 'hobby', label: 'Hobby' }, { value: 'project', label: 'Project' }]

/** Only what happened. No streaks, scores, targets, or comparison with any other stretch of time. */
export function Rewind() {
  const { all, tasks, logs, focusLogs, day, settings } = useApp()
  const [span, setSpan] = useState<7 | 30>(7)
  const since = addDays(day, 1 - span)
  const inSpan = (at: number | null) => at !== null && dayOf(at) >= since
  const quest = isQuest()
  const done = tasks.filter((t) => t.status === 'done' && inSpan(t.closedAt)), released = tasks.filter((t) => t.status === 'released' && inSpan(t.closedAt))
  const routines = logs.filter((l) => l.day >= since && l.doneItemIds.length > 0), focus = focusLogs.filter((f) => f.day >= since)
  const wins = all.win.filter((w) => w.day >= since), meals = all.meal.filter((m) => m.status === 'cooked' && m.day >= since && m.day <= day), notes = all.note.filter((n) => n.day >= since)
  const minutes = focus.reduce((n, f) => n + f.minutes, 0)
  const partial = tasks.filter((t) => t.status === 'open').reduce((n, t) => n + t.steps.filter((s) => s.done).length, 0)
  const facts = [
    wins.length && count(wins.length, 'little win'), done.length && count(done.length, quest ? 'quest' : 'task') + (quest ? ' completed' : ' finished'),
    routines.length && count(routines.length, quest ? 'ritual' : 'routine') + ' started or finished', meals.length && count(meals.length, 'dinner') + ' made', minutes && showMinutes(minutes) + (quest ? ' on the road' : ' of focus'),
    partial && count(partial, quest ? 'stage' : 'step') + ` done on ${quest ? 'quests' : 'things'} still underway`, notes.length && count(notes.length, 'note') + ' written to someone you love',
    released.length && (quest ? count(released.length, 'quest') + ' released on purpose' : count(released.length, 'thing') + ' let go on purpose'),
  ].filter(Boolean) as string[]
  const days = Array.from({ length: span }, (_, i) => addDays(day, -i)).map((d) => ({ d, items: [
    ...wins.filter((w) => w.day === d).map((w) => ({ id: w.id, text: w.text })), ...done.filter((t) => dayOf(t.closedAt!) === d).map((t) => ({ id: t.id, text: t.title })),
    ...routines.filter((l) => l.day === d).map((l) => ({ id: l.id, text: l.finishedAt ? l.name : `Part of ${l.name}` })), ...focus.filter((f) => f.day === d).map((f) => ({ id: f.id, text: `${showMinutes(f.minutes)} ${quest ? 'on the road for' : 'of focus on'} ${f.title}` })),
  ] })).filter((x) => x.items.length)
  return <>
    <div className="page-top"><h1>{facts.length ? say('Look what you did') : say('Rewind')}</h1><Choice label="Show" hideLabel value={span} onChange={setSpan} options={[{ value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }]} /></div>
    {facts.length === 0 ? <p>{say('Nothing recorded in this stretch. That says nothing about how hard it was. Whatever you finish next will show up here.')}</p> : <ul className="facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
    <div className="split"><div className="stacked"><div className="trail">{days.map(({ d, items }) => <section key={d}><h2>{friendlyDay(d)}</h2><ul>{items.map((i) => <li key={i.id}>{i.text}</li>)}</ul></section>)}</div>
      <section className="welcome"><h2>Is this still working for you?</h2><p>{settings.resetOn ? `You last looked back ${friendlyDay(settings.resetOn).toLowerCase()}.` : 'A short, optional look at what to keep, change or let go.'}</p><div><a className="button" href="#reset">Start a reset</a></div></section></div>
      <div className="stacked"><Music /><Interests /></div></div>
  </>
}

function Music() {
  const { all, toast } = useApp()
  const file = useRef<HTMLInputElement>(null)
  const week = lastWeek(all.listening)
  const totals: Record<string, number> = {}
  for (const m of all.listening) for (const [a, n] of Object.entries(m.artists)) totals[a] = (totals[a] ?? 0) + n
  const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const load = async (files: FileList | null) => {
    if (!files?.length) return
    try {
      const months = readListening(await Promise.all([...files].map(async (f) => JSON.parse(await f.text()) as unknown)))
      if (!months.length) throw new Error('empty')
      for (const m of months) await put('listening', `listen-${m.month}`, m)
      toast(`Added ${count(months.length, 'month')} of listening.`)
    } catch { toast('That isn’t a Spotify listening history file. Nothing was changed.') }
    file.current!.value = ''
  }
  const days = all.listening.reduce((n, m) => n + Object.values(m.days).reduce((a, b) => a + b, 0), 0)
  return <section><h2>Music</h2>
    {week ? <><p className="lead">{showMinutes(Math.round(days))} in all</p><ol className="method">{top.map(([a, n]) => <li key={a}>{a}, {showMinutes(Math.round(n))}</li>)}</ol><p><small>Up to {friendlyDay(week.until)}. Add a newer file to bring it up to date.</small></p></> : <p>See what you really listened to. Ask Spotify for your data under Account, Privacy, then choose the StreamingHistory files it sends you.</p>}
    <div className="buttons"><button type="button" onClick={() => file.current!.click()}>Choose Spotify files</button>{week && <button type="button" onClick={() => { for (const m of all.listening) void remove('listening', m.id) }}>Remove listening data</button>}</div>
    <p><small>The files are added up on this device. BrainPace isn’t connected to Spotify or Apple Music.</small></p>
    <input ref={file} type="file" accept=".json,application/json" multiple hidden onChange={(e) => void load(e.target.files)} /></section>
}

function Interests() {
  const { all } = useApp()
  const [title, setTitle] = useState(''), [type, setType] = useState<Interest['type']>('music')
  const by = (s: Interest['status']) => all.interest.filter((i) => i.status === s).sort((a, b) => b.createdAt - a.createdAt)
  const label = (t: Interest['type']) => TYPES.find((x) => x.value === t)!.label
  return <section><h2>What you’re into</h2>
    <ul className="lines">{by('current').map((i) => <li key={i.id}><span className="line">{i.title}<small>{label(i.type)}</small></span><button type="button" onClick={() => void patch('interest', i.id, { status: 'resting' })}>Rest it</button><button type="button" className="icon" aria-label={`Finished ${i.title}`} onClick={() => void patch('interest', i.id, { status: 'finished' })}><Check aria-hidden /></button></li>)}</ul>
    <form className="welcome" onSubmit={(e) => { e.preventDefault(); if (title.trim()) void add('interest', { title: title.trim(), type, status: 'current', note: '', createdAt: Date.now() }); setTitle('') }}><label className="field">Add something<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The Japanese House" /></label><label className="field">It’s a<select value={type} onChange={(e) => setType(e.target.value as Interest['type'])}>{TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label><div><button type="submit" disabled={!title.trim()}>Add</button></div></form>
    {by('resting').length > 0 && <><h3>Hyperfocus graveyard</h3><p>Resting, not failed. Dig one up whenever you like.</p><ul className="lines">{by('resting').map((i) => <li key={i.id}><span className="line">{i.title}<small>{label(i.type)}</small></span><button type="button" onClick={() => void patch('interest', i.id, { status: 'current', createdAt: Date.now() })}>Bring it back</button><button type="button" className="icon" aria-label={`Delete ${i.title}`} onClick={() => void remove('interest', i.id)}><Trash2 aria-hidden /></button></li>)}</ul></>}</section>
}

/** The weekly reset. It looks at what has and hasn't been used and proposes changes. Nothing changes unless it's ticked. */
export function Reset() {
  const { tasks, routines, logs, all, day, toast } = useApp()
  const [feel, setFeel] = useState(''), [picked, setPicked] = useState<string[]>([])
  const [proud, setProud] = useState('')
  const idle = routines.filter((r) => !r.childId && r.days.length && daysBetween(dayOf(r.createdAt), day) >= 14 && !logs.some((l) => l.routineId === r.id && l.doneItemIds.length && daysBetween(l.day, day) < 14))
  const old = tasks.filter((t) => t.status === 'open' && t.day === null && daysBetween(dayOf(t.createdAt), day) >= 30).slice(0, 12)
  const quiet = all.interest.filter((i) => i.status === 'current' && daysBetween(dayOf(i.createdAt), day) >= 60)
  const ideas = [
    ...idle.map((r) => ({ id: r.id, text: `Pause “${r.name}”`, why: 'Not used in two weeks. It keeps its items.', run: () => patch('routine', r.id, { days: [] }) })),
    ...old.map((t) => ({ id: t.id, text: `Let go of “${t.title}”`, why: 'Untouched for a month. You can bring it back.', run: () => patch('task', t.id, { status: 'released', closedAt: Date.now() }) })),
    ...quiet.map((i) => ({ id: i.id, text: `Rest “${i.title}”`, why: 'Added two months ago.', run: () => patch('interest', i.id, { status: 'resting' }) })),
  ]
  const finish = async () => {
    for (const i of ideas) if (picked.includes(i.id)) await i.run()
    if (proud.trim()) await add('win', { text: proud.trim(), day, createdAt: Date.now() })
    await saveSettings({ resetOn: day })
    toast(picked.length ? `Done. ${count(picked.length, 'change')} made.` : 'Done. Nothing needed changing.'); location.hash = 'home'
  }
  return <>
    <div className="page-top"><div><h1>A short reset</h1><p>Skip any of it. Missing one never adds up.</p></div></div>
    <section className="welcome"><Choice label="How did this week feel?" value={feel} onChange={setFeel} options={['Good', 'Fine', 'Heavy', 'A blur'].map((v) => ({ value: v, label: v }))} />
      {(feel === 'Heavy' || feel === 'A blur') && <p>Then less is the plan. Choose “Not much” on Home whenever you need to, and only essentials will show.</p>}
      <label className="field">Anything you’re glad about?<input value={proud} onChange={(e) => setProud(e.target.value)} placeholder="It goes in your little wins" /></label></section>
    <section><h2>Worth changing?</h2>{ideas.length ? <ul className="rows">{ideas.map((i) => <li key={i.id} className="row"><CheckButton on={picked.includes(i.id)} label={i.text} onClick={() => setPicked(picked.includes(i.id) ? picked.filter((x) => x !== i.id) : [...picked, i.id])} /><div className="row-main"><strong>{i.text}</strong><small>{i.why}</small></div></li>)}</ul> : <p>Everything you’ve set up is being used, or is still new. Leave it be.</p>}</section>
    <div className="buttons"><button type="button" className="main" onClick={() => void finish()}>{picked.length ? `Make ${count(picked.length, 'change')}` : 'Finish'}</button><a className="button" href="#home">Not now</a></div>
  </>
}
