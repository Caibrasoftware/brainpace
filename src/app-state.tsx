import { createContext, useContext } from 'react'
import { add, newId, newTask, patch, put, remove, type Everything, type Item } from './data/store'
import type { HomeLife } from './data/household'
import type { Level, Settings, Task } from './data/types'
import { bestie } from './lib/bestie'
import { addDays, today } from './lib/dates'
import { dropFocus, endFocus, focusedTask } from './lib/focus'
import { allRecipes, sameKey, scale, unlisted, type RecipeItem } from './lib/kitchen'
import type { Understood } from './lib/understand'
import { say } from './lib/words'

export interface AppState {
  all: Everything
  tasks: Item<'task'>[]; thoughts: Item<'thought'>[]; routines: Item<'routine'>[]
  logs: Item<'routineLog'>[]; focusLogs: Item<'focus'>[]
  recipes: RecipeItem[]
  home: HomeLife
  settings: Settings; day: string; level: Level
  /** Full days since the last visit on this device. */
  away: number
  openTask(id: string): void
  openCapture(): void
  /** Opens an event to edit, or a new one on a day. */
  openEvent(e: { id?: string; day?: string }): void
  openRecipe(id: string): void
  toast(text: string, undo?: () => void): void
}
export const AppContext = createContext<AppState>(null!)
export const useApp = () => useContext(AppContext)
export const recipesOf = (all: Everything) => allRecipes(all.recipe)

const bare = <T extends { id: string }>({ id: _id, ...rest }: T) => rest

/** Everything that changes a task's place goes through here, so each one can be undone. */
export function useTaskActions() {
  const { toast, settings, day, home } = useApp()
  const report = (t: Item<'task'>, done: boolean) => { const c = t.choreId && home.chores.find((x) => x.id === t.choreId); if (c) void home.setDone(c, done) }
  const undo = (t: Item<'task'>) => () => { void put('task', t.id, bare(t) as Task); report(t, t.status === 'done') }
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

/** Shopping: one line per thing, however many meals want it. */
export function useKitchen() {
  const { all, recipes, toast, settings } = useApp()
  const list = all.grocery
  const pantry = all.pantry.map((p) => p.name)
  const addManual = async (names: string[]) => {
    for (const name of names) {
      const same = list.find((g) => sameKey(g.name) === sameKey(name))
      if (same) await patch('grocery', same.id, { manual: true, done: false })
      else await add('grocery', { name, note: '', done: false, manual: true, needs: [], createdAt: Date.now() })
    }
  }
  const stillNeeds = (meal: Item<'meal'>) => { const r = recipes.find((x) => x.id === meal.recipeId); return r ? unlisted(meal, r, pantry, list) : [] }
  return {
    pantry, addManual, stillNeeds,
    async shopFor(meals: Item<'meal'>[]) {
      // Built up in memory first, so two meals needing the same thing share a line.
      const lines = new Map(list.map((g) => [sameKey(g.name), { ...g }]))
      const touched = new Set<string>()
      for (const meal of meals) {
        const r = recipes.find((x) => x.id === meal.recipeId)
        if (r) for (const i of unlisted(meal, r, pantry, [...lines.values()])) {
          const k = sameKey(i.name), { amount, unit } = scale(i, r.serves, meal.serves)
          const line = lines.get(k) ?? { id: newId(), name: i.name.charAt(0).toUpperCase() + i.name.slice(1), note: '', done: false, manual: false, needs: [], createdAt: Date.now() }
          lines.set(k, { ...line, done: false, needs: [...line.needs, { mealId: meal.id, meal: meal.title, amount, unit }] })
          touched.add(k)
        }
      }
      const before = list
      for (const k of touched) { const g = lines.get(k)!; await put('grocery', g.id, bare(g)) }
      toast(`Added ${touched.size} ${touched.size === 1 ? 'thing' : 'things'} to groceries.`, () => { for (const k of touched) { const g = lines.get(k)!; const old = before.find((b) => b.id === g.id); if (old) void put('grocery', g.id, bare(old)); else void remove('grocery', g.id) } })
    },
    async planMeal(r: { id: string; title: string }, day: string) {
      const old = all.meal.filter((m) => m.day === day && m.status === 'planned')
      for (const m of old) await dropMeal(all, m)
      const id = await add('meal', { recipeId: r.id, title: r.title, day, serves: settings.serves, status: 'planned' })
      return { id, recipeId: r.id, title: r.title, day, serves: settings.serves, status: 'planned' as const }
    },
    async unplan(meal: Item<'meal'>) {
      const lines = list.filter((g) => g.needs.some((n) => n.mealId === meal.id))
      await dropMeal(all, meal)
      toast('Taken off the plan. Anything only it needed is off the grocery list too.', () => { void put('meal', meal.id, bare(meal)); for (const g of lines) void put('grocery', g.id, bare(g)) })
    },
    /** Ticked things move into the cupboard, which future dinner ideas read. */
    async putAway() {
      const got = list.filter((g) => g.done)
      const added: string[] = []
      for (const g of got) {
        if (!pantry.some((p) => sameKey(p) === sameKey(g.name))) added.push(await add('pantry', { name: g.name }))
        await remove('grocery', g.id)
      }
      toast(`Put away ${got.length} ${got.length === 1 ? 'thing' : 'things'}.`, () => { for (const g of got) void put('grocery', g.id, bare(g)); for (const id of added) void remove('pantry', id) })
    },
    async ranOut(names: string[]) {
      for (const p of all.pantry) if (names.some((n) => sameKey(n) === sameKey(p.name))) await remove('pantry', p.id)
      await addManual(names)
    },
  }
}
async function dropMeal(all: Everything, meal: Item<'meal'>) {
  for (const g of all.grocery) if (g.needs.some((n) => n.mealId === meal.id)) {
    const needs = g.needs.filter((n) => n.mealId !== meal.id)
    if (needs.length || g.manual || g.done) await patch('grocery', g.id, { needs })
    else await remove('grocery', g.id)
  }
  await remove('meal', meal.id)
}

/** Puts an understood line where it belongs. Returns what to say, where it went, and how to undo it. */
export function useFiling() {
  const { day, recipes } = useApp()
  const kitchen = useKitchen()
  return async (u: Understood, from?: Item<'thought'>): Promise<{ text: string; href: string; undo?: () => void } | null> => {
    const back = (kind: Parameters<typeof remove>[0], id: string) => () => { void remove(kind, id); if (from) void put('thought', from.id, bare(from)) }
    const done = (text: string, href: string, undo?: () => void) => { if (from) void remove('thought', from.id); return { text, href, undo } }
    switch (u.place) {
      case 'task': { const id = await add('task', newTask(u.title, { day: u.day, time: u.day ? u.time : null })); return done(u.day === day ? say('Added to today.') : u.day ? 'Added to your tasks.' : say('Saved for later.'), 'tasks', back('task', id)) }
      case 'event': { const id = await add('event', { title: u.title, day: u.day ?? day, time: u.time, repeat: 'none', who: '', note: '', lead: 0 }); return done('Added to your calendar.', 'calendar', back('event', id)) }
      case 'grocery': { await kitchen.addManual(u.items.length ? u.items : [u.title]); return done(`Added to groceries: ${(u.items.length ? u.items : [u.title]).join(', ')}.`, 'groceries') }
      case 'bill': { const id = await add('money', { type: 'bill', name: u.title, amount: u.amount ?? 0, category: 'Home', day: null, dueDay: u.dueDay, paid: [], saved: 0 }); return done('Added to your bills.', 'money', back('money', id)) }
      case 'expense': { const { guessCategory } = await import('./lib/money'); const id = await add('money', { type: 'expense', name: u.title, amount: u.amount ?? 0, category: guessCategory(u.title), day: u.day && u.day <= day ? u.day : day, dueDay: null, paid: [], saved: 0 }); return done('Added to your spending.', 'money', back('money', id)) }
      case 'meal': { const r = recipes.find((x) => x.id === u.recipeId); if (!r) { const id = await add('task', newTask(`Make ${u.title.toLowerCase()}`, { day: u.day ?? day })); return done('That recipe isn’t saved yet, so it’s in your tasks.', 'today', back('task', id)) } const m = await kitchen.planMeal(r, u.day ?? day); return done(`${r.title} is on the plan.`, 'kitchen', back('meal', m.id)) }
      case 'win': { const id = await add('win', { text: u.title, day, createdAt: Date.now() }); return done('Saved in Little wins.', 'rewind', back('win', id)) }
      case 'note': return { text: '', href: 'together' }
      case 'thought': { if (from) return null; const id = await add('thought', { text: u.title, createdAt: Date.now(), kept: false }); return { text: say('Saved in Brain dump.'), href: 'dump', undo: () => void remove('thought', id) } }
    }
  }
}
