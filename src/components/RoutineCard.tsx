import { useApp } from '../app-state'
import { patch, put, rawLog, type Item } from '../data/store'
import { showTime } from '../lib/dates'
import { itemsFor, logId } from '../lib/plan'
import { CheckButton } from './ui'

export function useRoutineItems(r: Item<'routine'>) {
  const { logs, day, level } = useApp()
  const id = logId(r.id, day)
  const log = logs.find((l) => l.id === id)
  const items = itemsFor(r, level)
  const done = log?.doneItemIds ?? []
  const toggle = async (itemId: string) => {
    if (!(await rawLog(id))) await put('routineLog', id, { routineId: r.id, name: r.name, day, doneItemIds: [], finishedAt: null })
    await patch('routineLog', id, (now) => {
      const next = now.doneItemIds.includes(itemId) ? now.doneItemIds.filter((x) => x !== itemId) : [...now.doneItemIds, itemId]
      return { doneItemIds: next, finishedAt: items.every((i) => next.includes(i.id)) ? (now.finishedAt ?? Date.now()) : null }
    })
  }
  return { items, done, toggle }
}

export function RoutineItems({ routine }: { routine: Item<'routine'> }) {
  const { items, done, toggle } = useRoutineItems(routine)
  return (
    <ul className="rows">{items.map((i) => (
      <li key={i.id} className={done.includes(i.id) ? 'row done' : 'row'}>
        <CheckButton on={done.includes(i.id)} label={i.title} onClick={() => void toggle(i.id)} /><span className="row-main" onClick={() => void toggle(i.id)}>{i.title}</span>
      </li>
    ))}</ul>
  )
}

export function routineNote(r: Item<'routine'>, short: boolean) {
  return [r.time && showTime(r.time), short && 'short version'].filter(Boolean).join(', ')
}
