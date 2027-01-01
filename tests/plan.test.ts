import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Routine, type Task } from '../src/data/types'
import { itemsFor, leftFromBefore, planDay } from '../src/lib/plan'
import { dueReminders } from '../src/lib/reminders'
import { addDays, daysBetween } from '../src/lib/dates'
import { suggestSteps } from '../src/lib/steps'
import { ALL_LINES } from '../src/lib/bestie'

const day = '2026-12-31'
let n = 0
const task = (title: string, x: Partial<Task> = {}) => ({ id: title, title, note: '', status: 'open' as const, day, time: null, minutes: null, essential: false, steps: [], createdAt: n++, closedAt: null, ...x })

describe('capacity', () => {
  const many = [...'abcdefg'].map((t) => task(t))
  it('shows five on a steady day, and never loses the rest', () => {
    const p = planDay(many, day, 'steady')
    expect(p.visible).toHaveLength(5)
    expect(p.held.map((t) => t.title)).toEqual(['f', 'g'])
  })
  it('shows everything on a plentiful day', () => expect(planDay(many, day, 'plenty').visible).toHaveLength(7))
  it('shows essentials and timed things on a low day', () => {
    const p = planDay([...many, task('meds', { essential: true }), task('dentist', { time: '14:00' })], day, 'low')
    expect(p.visible.map((t) => t.title)).toEqual(['meds', 'dentist'])
    expect(p.held).toHaveLength(7)
  })
  it('shows one thing on a low day with no essentials', () => expect(planDay(many, day, 'low').visible).toHaveLength(1))
  it('never holds back essentials, even past the limit', () => {
    expect(planDay(many.map((t) => ({ ...t, essential: true })), day, 'steady').visible).toHaveLength(7)
  })
  it('shortens a routine only when it has a short version', () => {
    const r = (short: boolean): Routine => ({ name: '', days: [], time: null, createdAt: 0, items: [{ id: '1', title: 'x', short }, { id: '2', title: 'y', short: false }] })
    expect(itemsFor(r(true), 'low')).toHaveLength(1)
    expect(itemsFor(r(false), 'low')).toHaveLength(2)
    expect(itemsFor(r(true), 'steady')).toHaveLength(2)
  })
})

it('finds open tasks from earlier days only', () => {
  const t = [task('old', { day: '2026-12-01' }), task('later', { day: null }), task('now'), task('finished', { day: '2026-12-01', status: 'done' })]
  expect(leftFromBefore(t, day).map((x) => x.title)).toEqual(['old'])
})

it('counts days across the clock changes and the new year', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
  expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2)
})

describe('reminders', () => {
  const on = { ...DEFAULT_SETTINGS, remindTasks: true, remindLead: 10 }
  const base = { tasks: [task('call', { time: '14:00' })], routines: [], finishedRoutines: new Set<string>(), settings: on, level: 'steady' as const, day, sent: [] as string[] }
  const at = (now: string, x = {}) => dueReminders({ ...base, now, ...x }).length
  it('fires once, in its window', () => {
    expect(at('13:49')).toBe(0)
    expect(at('13:50')).toBe(1)
    expect(at('13:55', { sent: dueReminders({ ...base, now: '13:50' }).map((r) => r.key) })).toBe(0)
    expect(at('14:30')).toBe(0)
  })
  it('is off by default', () => expect(at('13:50', { settings: DEFAULT_SETTINGS })).toBe(0))
  it('respects quiet hours that cross midnight', () => {
    expect(at('22:50', { tasks: [task('late', { time: '23:00' })] })).toBe(0)
    expect(at('06:50', { tasks: [task('early', { time: '07:00' })] })).toBe(0)
  })
  it('stops at the daily limit', () => expect(at('13:50', { settings: { ...on, remindMax: 1 }, sent: [`${day}/x/1`] })).toBe(0))
})

it('always has starter steps', () => {
  expect(suggestSteps('Clean the kitchen')[2]).toMatch(/dishes/)
  expect(suggestSteps('zzz').length).toBeGreaterThan(2)
})

it('keeps swearing out of every voice except the one that allows it', () => {
  const clean = ALL_LINES.flatMap((voices) => Object.values(voices)).flatMap(({ unhingedSwearing: _, ...v }) => Object.values(v).flat()).join(' ')
  expect(clean).not.toMatch(/\b(shit|damn|hell|ass|piss|fuck|bitch|bullshit)/i)
})
