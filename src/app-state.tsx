import { createContext, useContext } from 'react'
import { add, newTask, patch, put, type Item } from './data/store'
import { queueChore } from './data/sync'
import type { Level, Settings, Task } from './data/types'
import { bestie } from './lib/bestie'
import { addDays, today } from './lib/dates'
import { dropFocus, endFocus, focusedTask } from './lib/focus'
import { say } from './lib/words'

export interface AppState {
  tasks: Item<'task'>[]; thoughts: Item<'thought'>[]; routines: Item<'routine'>[]
  logs: Item<'routineLog'>[]; focusLogs: Item<'focus'>[]
  settings: Settings; day: string; level: Level
  /** Full days since the last visit on this device. */
  away: number
  openTask(id: string): void
  openCapture(): void
  toast(text: string, undo?: () => void): void
}
export const AppContext = createContext<AppState>(null!)
export const useApp = () => useContext(AppContext)

const plain = ({ id: _id, ...task }: Item<'task'>): Task => task

/** Everything that changes a task's place goes through here, so each one can be undone. */
export function useTaskActions() {
  const { toast, settings, day } = useApp()
  const report = (t: Item<'task'>, done: boolean) => { if (t.choreId) void queueChore(t.choreId, done) }
  const undo = (t: Item<'task'>) => () => { void put('task', t.id, plain(t)); report(t, t.status === 'done') }
  return {
    async finish(t: Item<'task'>) {
      // Finished today, whatever day it was planned for.
      await patch('task', t.id, { status: 'done', closedAt: Date.now(), day: today() })
      report(t, true)
      if (focusedTask() === t.id) await endFocus()
      toast(bestie('done', settings.tone, settings.swearing, t.id), undo(t))
    },
    async reopen(t: Item<'task'>) {
      await patch('task', t.id, { status: 'open', closedAt: null })
      if (t.status === 'done') report(t, false)
    },
    async move(t: Item<'task'>, to: string | null) {
      await patch('task', t.id, { day: to, status: 'open', closedAt: null })
      toast(to === null ? say('Saved for later.') : to === day ? say('Moved to today.') : to === addDays(day, 1) ? say('Moved to tomorrow.') : 'Moved.', undo(t))
    },
    async release(t: Item<'task'>) {
      await patch('task', t.id, { status: 'released', closedAt: Date.now() })
      if (focusedTask() === t.id) dropFocus()
      toast(say('Let go. It’s in Tasks if you ever want it back.'), undo(t))
    },
    async addTo(title: string, to: string | null) {
      const id = await add('task', newTask(title, { day: to }))
      toast(to === null ? say('Saved for later.') : say('Added to today.'))
      return id
    },
  }
}
