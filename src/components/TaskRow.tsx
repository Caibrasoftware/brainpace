import { Play } from 'lucide-react'
import { useApp, useTaskActions } from '../app-state'
import type { Item } from '../data/store'
import { friendlyDay, showMinutes, showTime } from '../lib/dates'
import { startFocus } from '../lib/focus'
import { isQuest } from '../lib/words'
import { CheckButton } from './ui'

export function TaskRow({ task: t, showDay }: { task: Item<'task'>; showDay?: boolean }) {
  const { openTask } = useApp()
  const { finish, reopen } = useTaskActions()
  const done = t.status === 'done'
  const next = t.steps.find((s) => !s.done)
  const facts = [
    isQuest() && t.essential && 'Main quest',
    showDay && t.day && friendlyDay(t.day),
    t.time && showTime(t.time),
    t.minutes && showMinutes(t.minutes),
    t.steps.length > 0 && `${t.steps.filter((s) => s.done).length} of ${t.steps.length} ${isQuest() ? 'stages' : 'steps'}`,
  ].filter(Boolean)
  return (
    <li className={done ? 'row done' : 'row'}>
      {t.status !== 'released' && <CheckButton on={done} label={done ? `${t.title}: mark not done` : `${t.title}: mark done`} onClick={() => void (done ? reopen(t) : finish(t))} />}
      <button type="button" className="row-main" onClick={() => openTask(t.id)}>
        <strong>{t.title}</strong>
        {!done && next && <span>Next {isQuest() ? 'stage' : 'step'}: {next.title}</span>}
        {facts.length > 0 && <small>{facts.join(', ')}</small>}
      </button>
      {t.status === 'open' && <button type="button" className="icon" aria-label={`Focus on ${t.title}`} title="Focus on this" onClick={() => { void startFocus(t, t.minutes); location.hash = 'focus' }}><Play aria-hidden /></button>}
    </li>
  )
}
