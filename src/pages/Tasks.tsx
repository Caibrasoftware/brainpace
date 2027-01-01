import { useState } from 'react'
import { useApp } from '../app-state'
import { TaskRow } from '../components/TaskRow'
import { Choice } from '../components/ui'
import type { Item } from '../data/store'
import { friendlyDay } from '../lib/dates'
import { QuickAdd } from './Today'
import { say } from '../lib/words'

export function Tasks() {
  const { tasks, day } = useApp()
  const [view, setView] = useState<'open' | 'done' | 'released'>('open')
  const [find, setFind] = useState('')
  const q = find.trim().toLowerCase()
  const list = tasks.filter((t) => t.status === view && (!q || `${t.title} ${t.note} ${t.steps.map((s) => s.title).join(' ')}`.toLowerCase().includes(q)))
  const groups = new Map<string, Item<'task'>[]>()
  if (view === 'open') {
    const key = (t: Item<'task'>) => (t.day === null ? 'Later, no day set' : t.day < day ? say('From before') : friendlyDay(t.day))
    const when = (t: Item<'task'>) => (t.day === null ? '9999' : t.day < day ? '0' : t.day) + (t.time ?? '99')
    for (const t of [...list].sort((a, b) => when(a).localeCompare(when(b)) || a.createdAt - b.createdAt)) groups.set(key(t), [...(groups.get(key(t)) ?? []), t])
  } else if (list.length) groups.set('', [...list].sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0)))
  const empty = q ? `Nothing matches “${find.trim()}”.` : { open: say('Nothing here yet. Add something above, or sort your Brain dump.'), done: say('Finished tasks will show up here.'), released: say('When something stops mattering, let it go and it rests here. You can bring it back.') }[view]
  return (
    <>
      <div className="page-top"><h1>{say('Tasks')}</h1>
        <Choice label="Show" hideLabel value={view} onChange={setView} options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }, { value: 'released', label: 'Let go' }]} /></div>
      <div className="tools">{view === 'open' && <QuickAdd to={null} label="Add something for later" />}<input type="search" aria-label={say('Find a task')} placeholder={say('Find a task')} value={find} onChange={(e) => setFind(e.target.value)} /></div>
      {groups.size === 0 && <p>{empty}</p>}
      {[...groups].map(([name, items]) => <section key={name}>{name && <h2>{name}</h2>}<ul className="rows">{items.map((t) => <TaskRow key={t.id} task={t} showDay={view !== 'open' || name === say('From before')} />)}</ul></section>)}
    </>
  )
}
