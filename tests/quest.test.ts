import { afterEach, describe, expect, it } from 'vitest'
import type { Task } from '../src/data/types'
import { bestie } from '../src/lib/bestie'
import { experience, landmarkFor, layoutMap, regionFor } from '../src/lib/quest'
import { say, setQuestWords, taskWord } from '../src/lib/words'

afterEach(() => setQuestWords(false))
const task = (x: Partial<Task>): Task => ({ title: '', note: '', status: 'open', day: null, time: null, minutes: null, essential: false, steps: [], createdAt: 0, closedAt: null, ...x })

it('changes wording only in RPG mode', () => {
  expect([say('Tasks'), taskWord(2)]).toEqual(['Tasks', '2 tasks'])
  const regular = bestie('hello', 'gentle', false, 1)
  setQuestWords(true)
  expect([say('Tasks'), taskWord(1), say('anything else')]).toEqual(['Quest log', '1 quest', 'anything else'])
  expect(bestie('hello', 'gentle', false, 1)).not.toBe(regular)
})

it('picks a fitting place for a quest', () => {
  expect(['Email the landlord', 'Dentist', 'Clean the kitchen', 'Buy milk', 'Ponder'].map(landmarkFor)).toEqual(['post', 'healer', 'dungeon', 'market', 'tent'])
})

it('gives every weekday its own land', () => {
  expect(new Set(Array.from({ length: 7 }, (_, i) => regionFor(`2027-01-0${i + 1}`).name)).size).toBe(7)
})

describe('map', () => {
  it('keeps every stop inside the map and apart, at any width', () => {
    for (const width of [300, 328, 400, 560, 700, 1050, 1200]) for (let stops = 2; stops <= 14; stops++) {
      const { points, height } = layoutMap(stops, width, 'x')
      for (const [i, p] of points.entries()) {
        expect(p.x).toBeGreaterThanOrEqual(45); expect(p.x).toBeLessThanOrEqual(width - 45)
        expect(p.y).toBeGreaterThan(85); expect(p.y).toBeLessThan(height - 44)
        for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y), `${stops} stops at ${width}`).toBeGreaterThan(95)
      }
    }
  })
  it('draws the same map for the same day', () => expect(layoutMap(6, 900, 'a')).toEqual(layoutMap(6, 900, 'a')))
})

describe('experience', () => {
  const many = (n: number) => Array.from({ length: n }, () => task({ status: 'done' }))
  it('starts at level one and rises at the stated points', () => {
    expect([0, 3, 4, 11, 12].map((n) => experience(many(n), [], []).level)).toEqual([1, 1, 2, 2, 3])
  })
  it('counts letting go, and never depends on dates', () => {
    expect(experience([task({ status: 'released' })], [], []).xp).toBe(5)
    expect(experience([task({ status: 'done', closedAt: 1 })], [], []).xp).toBe(10)
  })
})
