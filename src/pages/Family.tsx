import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { useApp } from '../app-state'
import { Form } from '../components/Form'
import { CheckButton, Choice, Dialog, Toggle } from '../components/ui'
import { backend, call } from '../data/backend'
import { shareChores } from '../data/household'
import { add, newTask, patch, saveSettings } from '../data/store'
import { useSync } from '../data/sync'
import { agendaFor, type SharedChore } from '../lib/agenda'
import { addDays, friendlyDay, showTime } from '../lib/dates'
import { isQuest, say } from '../lib/words'

export function Family() {
  const { home, all, settings, day, openEvent } = useApp()
  const names = [...home.members.filter((m) => m.id !== home.me).map((m) => m.name), ...all.child.map((c) => c.name)]
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i)).flatMap((d) => agendaFor(all, settings, d).filter((i) => i.kind === 'event' && i.detail && names.some((n) => i.detail.includes(n))).map((i) => ({ ...i, d })))
  return <>
    <div className="page-top"><div><h1>{home.household?.name ?? say('Family')}</h1><p>{say('Shared chores, without sharing how they’re going.')}</p></div></div>
    {home.error && <p className="error" role="alert">{home.error}</p>}
    <div className="split"><Chores /><div className="stacked"><People />
      <section><h2>Coming up for them</h2>{week.length ? <ul className="agenda">{week.map((i) => <li key={i.key + i.d} className="a-event"><button type="button" onClick={() => openEvent({ id: i.id })}><span>{i.title} <small>{i.detail}</small></span><span>{friendlyDay(i.d)}{i.time && `, ${showTime(i.time)}`}</span></button></li>)}</ul> : <p>Events with someone’s name on them show up here.</p>}</section></div></div>
  </>
}

function Chores() {
  const { home, tasks, day, toast } = useApp()
  const [title, setTitle] = useState(''), [picked, setWho] = useState<string | null>(null), [when, setWhen] = useState(''), [weekly, setWeekly] = useState(false)
  // Joining a household swaps everyone's ids, so a choice only counts while that person is listed.
  const who = picked === '' || home.members.some((m) => m.id === picked) ? picked! : home.me
  const name = (id: string | null) => (id === home.me ? 'You' : home.members.find((m) => m.id === id)?.name ?? 'Anyone')
  const take = async (c: SharedChore) => {
    await add('task', newTask(c.title, { day: c.day && c.day > day ? c.day : day, choreId: c.id }))
    if (!c.assignee) await home.save({ ...c, assignee: home.me })
    toast(say('It’s in your own list now. Finishing it there finishes it here.'))
  }
  const tick = async (c: SharedChore) => {
    await home.setDone(c, !c.done)
    const mine = tasks.find((t) => t.choreId === c.id)
    if (mine) await patch('task', mine.id, c.done ? { status: 'open', closedAt: null } : { status: 'done', closedAt: Date.now(), day })
  }
  return (
    <section><h2>{say('Shared responsibilities')}</h2>
      {home.chores.length === 0 && <p>Nothing here yet. Add something you’ve agreed on together.</p>}
      <ul className="rows">{home.chores.map((c) => (
        <li key={c.id} className={c.done ? 'row done' : 'row'}>
          <CheckButton on={c.done} label={`${c.title}: mark ${c.done ? 'not done' : 'done'}`} onClick={() => void tick(c)} />
          <div className="row-main"><strong>{c.title}</strong><small>{[name(c.assignee), c.weekly ? 'every week' : c.day && friendlyDay(c.day)].filter(Boolean).join(', ')}</small></div>
          {!c.done && (c.assignee === home.me || !c.assignee) && !tasks.some((t) => t.choreId === c.id && t.status === 'open') && <button type="button" onClick={() => void take(c)}>{c.assignee ? 'Add to my day' : 'I’ll take it'}</button>}
          <button type="button" className="icon" aria-label={`Delete ${c.title}`} onClick={() => void home.drop(c)}><Trash2 aria-hidden /></button>
        </li>))}</ul>
      <form className="welcome chore-form" onSubmit={(e) => { e.preventDefault(); void home.save({ title: title.trim(), assignee: who || null, day: weekly ? null : when || null, weekly }).then((ok) => { if (ok) { setTitle(''); setWhen('') } }) }}>
        <label className="field">What needs doing?<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Put the bins out" /></label>
        <div className="fields"><label className="field">Who has it?<select value={who} onChange={(e) => setWho(e.target.value)}>{home.members.map((m) => <option key={m.id} value={m.id}>{m.id === home.me ? 'You' : m.name}</option>)}<option value="">Anyone</option></select></label>
          {!weekly && <label className="field">Day, if it has one<input type="date" value={when} onChange={(e) => setWhen(e.target.value)} /></label>}</div>
        <Toggle label="Every week" on={weekly} onChange={setWeekly} />
        <button type="submit" className="main" disabled={!title.trim()}>{say('Add chore')}</button>
      </form>
      <p><small>{home.shared ? 'Everyone here sees the chore, who has it and whether it’s done. Steps, notes and focus time on your own copy stay with you.' : 'This list is only on your side for now.'}</small></p>
    </section>
  )
}

function People() {
  const { home, all, settings, toast } = useApp()
  const sync = useSync()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [text, setText] = useState(''), [code, setCode] = useState('')
  const [going, setGoing] = useState<{ id: string; name: string } | null>(null)
  const signedIn = !!sync.email && sync.status !== 'signed-out'
  const h = home.household
  const add1 = () => { const n = text.trim(); if (n && !settings.people.includes(n)) void saveSettings({ people: [...settings.people, n] }); setText('') }
  if (!h) return <section><h2>{isQuest() ? 'Your party' : 'People at home'}</h2>
    <div className="chips">{settings.people.map((p) => <span key={p} className="chip">{p}<button type="button" aria-label={`Remove ${p}`} onClick={() => void saveSettings({ people: settings.people.filter((x) => x !== p) })}><X aria-hidden /></button></span>)}</div>
    <form className="inline" onSubmit={(e) => { e.preventDefault(); add1() }}><input aria-label="Add a person" placeholder="Add a name" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" disabled={!text.trim()}><Plus aria-hidden />Add</button></form>
    <div className="welcome"><h3>Share it for real</h3>
      {!backend ? <p>With accounts, each person gets their own private BrainPace and this list becomes shared. Accounts aren’t switched on here yet.</p>
        : !signedIn ? <><p>With an account each, everyone keeps their own private space and this list becomes shared.</p><div><a className="button main" href="#my-account">Sign in or make an account</a></div></>
          : h === undefined ? <p>Loading…</p> : <><Choice label="Household" hideLabel value={mode} onChange={setMode} options={[{ value: 'create', label: 'Start one' }, { value: 'join', label: 'Join with a code' }]} />
            <Form key={mode} button={mode === 'create' ? 'Start household' : 'Join household'} start={{ name: settings.name }} fields={[mode === 'create' ? { id: 'home', label: 'What’s it called?', max: 60 } : { id: 'home', label: 'Invite code' }, { id: 'name', label: 'What should they call you?', auto: 'given-name', max: 40 }]}
              run={(v) => (mode === 'create' ? home.act('household_create', { household_name: v.home, my_name: v.name }) : home.act('household_join', { invite: v.home, my_name: v.name }))} /></>}</div></section>
  const me = going?.id === home.me
  const invite = async () => { try { setCode(await call<string>('household_invite')) } catch (e) { toast((e as Error).message) } }
  return <section><h2>{isQuest() ? 'Your party' : 'People'}</h2>
    <ul className="rows">{h.members.map((m) => <li key={m.id} className="row"><div className="row-main"><strong>{m.name}{m.id === home.me ? ' (you)' : ''}</strong>{m.role === 'owner' && <small>Can invite and remove people</small>}</div>{h.role === 'owner' && m.id !== home.me && <button type="button" onClick={() => setGoing(m)}>Remove</button>}</li>)}</ul>
    {all.chore.length > 0 && <div className="welcome"><p>{all.chore.length} {all.chore.length === 1 ? 'chore is' : 'chores are'} still only on your side.</p><div><button type="button" onClick={() => void shareChores(all, home).then(() => toast('Shared with your household.'))}>Share {all.chore.length === 1 ? 'it' : 'them'}</button></div></div>}
    {code && <div className="welcome"><p>Send this to one person. It works once, for 7 days.</p><p className="code">{code.slice(0, 5)}-{code.slice(5)}</p><div className="buttons"><button type="button" onClick={() => void navigator.clipboard.writeText(code).then(() => toast('Code copied.'), () => toast('Couldn’t copy. Select the code instead.'))}>Copy code</button></div></div>}
    <div className="buttons">{h.role === 'owner' && <button type="button" onClick={() => void invite()}>{code ? 'Make a new code' : 'Invite someone'}</button>}<button type="button" onClick={() => setGoing({ id: home.me, name: 'you' })}>Leave household</button></div>
    {going && <Dialog title={me ? 'Leave this household?' : `Remove ${going.name}?`} onClose={() => setGoing(null)}>
      <p>{me ? (h.members.length === 1 ? 'You’re the only one here, so the household and its shared chores will be deleted. ' : 'The others keep the shared chores. ') + 'Your own things stay with you.' : 'They lose the shared chores and keep everything of their own.'}</p>
      <footer><button type="button" className="main" onClick={() => { void home.act(me ? 'household_leave' : 'household_remove', me ? {} : { member: going.id }); setGoing(null) }}>{me ? 'Leave household' : `Remove ${going.name}`}</button><button type="button" onClick={() => setGoing(null)}>Cancel</button></footer></Dialog>}
  </section>
}
