import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useApp } from '../app-state'
import { Form } from '../components/Form'
import { CheckButton, Choice, Dialog } from '../components/ui'
import { call } from '../data/backend'
import { useHousehold, uuid, type Chore, type Household as Home } from '../data/household'
import { add, newTask, patch } from '../data/store'
import { useSync } from '../data/sync'
import { friendlyDay } from '../lib/dates'
import { isQuest, say } from '../lib/words'

export function Household() {
  const { settings } = useApp()
  const sync = useSync()
  const on = !!sync.email && sync.status !== 'signed-out'
  const { home, error, act } = useHousehold(on)
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const top = <div className="page-top"><div><h1>{home ? home.name : say('Household')}</h1><p>{say('Shared chores, without sharing how they’re going.')}</p></div></div>
  const problem = error && <p className="error" role="alert">{error}</p>
  if (!on) return <>{top}<p>A household needs an account for each person, so everyone keeps their own private space.</p><div><a className="button main" href="#my-account">Sign in or make an account</a></div></>
  if (home === undefined) return <>{top}{problem || <p>Loading…</p>}</>
  if (home === null) return <>{top}
    <section className="welcome"><Choice label="Household" hideLabel value={mode} onChange={setMode} options={[{ value: 'create', label: 'Start one' }, { value: 'join', label: 'Join with a code' }]} />
      <Form key={mode} button={mode === 'create' ? 'Start household' : 'Join household'} start={{ name: settings.name }}
        fields={[mode === 'create' ? { id: 'home', label: 'What’s it called?', max: 60 } : { id: 'home', label: 'Invite code' }, { id: 'name', label: 'What should they call you?', auto: 'given-name', max: 40 }]}
        run={(v) => mode === 'create' ? act('household_create', { household_name: v.home, my_name: v.name }) : act('household_join', { invite: v.home, my_name: v.name })} />{problem}</section></>
  return <>{top}{problem}<div className="split"><Chores home={home} act={act} /><People home={home} act={act} /></div></>
}

type Act = ReturnType<typeof useHousehold>['act']

function Chores({ home, act }: { home: Home; act: Act }) {
  const { tasks, day, toast } = useApp()
  const [title, setTitle] = useState(''), [who, setWho] = useState(home.me), [when, setWhen] = useState('')
  const name = (id: string | null) => (id === home.me ? 'You' : home.members.find((m) => m.id === id)?.name ?? 'Anyone')
  const take = async (c: Chore) => {
    await add('task', newTask(c.title, { day: c.day && c.day > day ? c.day : day, choreId: c.id }))
    if (!c.assignee) await act('chore_save', { chore: c.id, chore_title: c.title, chore_assignee: home.me, chore_day: c.day })
    toast(say('It’s in your own list now. Finishing it there finishes it here.'))
  }
  const tick = async (c: Chore) => {
    if (!(await act('chore_done', { chore: c.id, is_done: !c.done }))) return
    // Keep the private copy, if there is one, in step.
    const mine = tasks.find((t) => t.choreId === c.id)
    if (mine) await patch('task', mine.id, c.done ? { status: 'open', closedAt: null } : { status: 'done', closedAt: Date.now(), day })
  }
  return (
    <section><h2>{say('Shared chores')}</h2>
      {home.chores.length === 0 && <p>Nothing shared yet. Add something you’ve agreed on together.</p>}
      <ul className="rows">{home.chores.map((c) => (
        <li key={c.id} className={c.done ? 'row done' : 'row'}>
          <CheckButton on={c.done} label={`${c.title}: mark ${c.done ? 'not done' : 'done'}`} onClick={() => void tick(c)} />
          <div className="row-main"><strong>{c.title}</strong><small>{[name(c.assignee), c.day && friendlyDay(c.day)].filter(Boolean).join(', ')}</small></div>
          {!c.done && (c.assignee === home.me || !c.assignee) && !tasks.some((t) => t.choreId === c.id) && <button type="button" onClick={() => void take(c)}>Add to my day</button>}
          <button type="button" className="icon" aria-label={`Delete ${c.title}`} onClick={() => void act('chore_delete', { chore: c.id })}><Trash2 aria-hidden /></button>
        </li>))}</ul>
      <form className="welcome chore-form" onSubmit={(e) => { e.preventDefault(); void act('chore_save', { chore: uuid(), chore_title: title, chore_assignee: who || null, chore_day: when || null }).then((ok) => { if (ok) { setTitle(''); setWhen('') } }) }}>
        <label className="field">What needs doing?<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="fields"><label className="field">Who has it?<select value={who} onChange={(e) => setWho(e.target.value)}>{home.members.map((m) => <option key={m.id} value={m.id}>{m.id === home.me ? 'You' : m.name}</option>)}<option value="">Anyone</option></select></label>
          <label className="field">Day, if it has one<input type="date" value={when} onChange={(e) => setWhen(e.target.value)} /></label></div>
        <button type="submit" className="main" disabled={!title.trim()}>{say('Share chore')}</button>
      </form>
      <p>Steps, notes and focus time on your own copy stay with you.</p>
    </section>
  )
}

function People({ home, act }: { home: Home; act: Act }) {
  const { toast } = useApp()
  const [code, setCode] = useState('')
  const [going, setGoing] = useState<{ id: string; name: string } | null>(null)
  const me = going?.id === home.me
  const invite = async () => { try { setCode(await call<string>('household_invite')) } catch (e) { toast((e as Error).message) } }
  return (
    <section><h2>{isQuest() ? 'Your party' : 'People'}</h2>
      <ul className="rows">{home.members.map((m) => <li key={m.id} className="row"><div className="row-main"><strong>{m.name}{m.id === home.me ? ' (you)' : ''}</strong>{m.role === 'owner' && <small>Can invite and remove people</small>}</div>
        {home.role === 'owner' && m.id !== home.me && <button type="button" onClick={() => setGoing(m)}>Remove</button>}</li>)}</ul>
      {code && <div className="welcome"><p>Send this to one person. It works once, for 7 days.</p><p className="code">{code.slice(0, 5)}-{code.slice(5)}</p>
        <div className="buttons"><button type="button" onClick={() => void navigator.clipboard.writeText(code).then(() => toast('Code copied.'), () => toast('Couldn’t copy. Select the code instead.'))}>Copy code</button></div></div>}
      <div className="buttons">{home.role === 'owner' && <button type="button" onClick={() => void invite()}>{code ? 'Make a new code' : 'Invite someone'}</button>}
        <button type="button" onClick={() => setGoing({ id: home.me, name: 'you' })}>Leave household</button></div>
      {going && <Dialog title={me ? 'Leave this household?' : `Remove ${going.name}?`} onClose={() => setGoing(null)}>
        <p>{me ? (home.members.length === 1 ? 'You’re the only one here, so the household and its shared chores will be deleted. ' : 'The others keep the shared chores. ') + 'Your own things stay with you.' : 'They lose the shared chores and keep everything of their own.'}</p>
        <footer><button type="button" className="main" onClick={() => { void act(me ? 'household_leave' : 'household_remove', me ? {} : { member: going.id }); setGoing(null) }}>{me ? 'Leave household' : `Remove ${going.name}`}</button><button type="button" onClick={() => setGoing(null)}>Cancel</button></footer></Dialog>}
    </section>
  )
}
