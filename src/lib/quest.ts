import type { FocusLog, RoutineLog, Task } from '../data/types'
import { weekday } from './dates'

export type Landmark = 'tavern' | 'market' | 'post' | 'bell' | 'library' | 'vault' | 'healer' | 'dungeon' | 'mill' | 'wagon' | 'tent'

const PLACES: [RegExp, Landmark][] = [
  [/\b(doctor|dentist|meds?|medication|pharmacy|therap\w*|vet|prescription|shower|bath)\b/i, 'healer'],
  [/\b(call|phone|ring|book|appointment|meeting)\b/i, 'bell'],
  [/\b(e-?mail|reply|respond|message|text|letter|post|mail|parcel|package)\b/i, 'post'],
  [/\b(laundry|clothes|wash|dishes|dishwasher)\b/i, 'mill'],
  [/\b(clean|tidy|declutter|garbage|trash|recycling|bathroom|bedroom|vacuum|kitchen)\b/i, 'dungeon'],
  [/\b(grocer\w*|shop|shopping|store|buy|order|errands?|pick up)\b/i, 'market'],
  [/\b(cook|dinner|lunch|breakfast|meal|bake|eat|food)\b/i, 'tavern'],
  [/\b(essay|paper|assignment|homework|study|report|write|read|library|class|exam)\b/i, 'library'],
  [/\b(bills?|pay|tax|taxes|budget|bank|insurance|form|paperwork|rent)\b/i, 'vault'],
  [/\b(car|drive|travel|trip|pack|bus|train|flight|move|moving)\b/i, 'wagon'],
]
/** The place on the map that suits a quest, from simple word matching. */
export const landmarkFor = (title: string): Landmark => PLACES.find(([re]) => re.test(title))?.[1] ?? 'tent'

export type Scenery = 'pine' | 'oak' | 'hill' | 'mountain' | 'reeds' | 'rock' | 'flowers' | 'snowpine' | 'pond'
export interface Region { name: string; land: string; shade: string; scenery: Scenery[] }
/** A different land for each day of the week. */
const REGIONS: Region[] = [
  { name: 'the Hearthmeadow', land: '#a8d07c', shade: '#8fbb64', scenery: ['oak', 'flowers', 'flowers', 'hill'] },
  { name: 'the Mossfen', land: '#93c48c', shade: '#78ad74', scenery: ['reeds', 'pond', 'oak', 'reeds'] },
  { name: 'Pinewatch', land: '#8dbd80', shade: '#73a568', scenery: ['pine', 'pine', 'hill', 'rock'] },
  { name: 'the Copper Hills', land: '#dfbb7c', shade: '#c9a063', scenery: ['hill', 'rock', 'oak', 'hill'] },
  { name: 'the Amber Steppe', land: '#e5cd7a', shade: '#cfb35e', scenery: ['reeds', 'rock', 'flowers', 'hill'] },
  { name: 'the Lantern Coast', land: '#b9d98d', shade: '#9dc272', scenery: ['oak', 'flowers', 'pond', 'rock'] },
  { name: 'Frostpeak', land: '#dce8ea', shade: '#bdd0d6', scenery: ['mountain', 'snowpine', 'snowpine', 'rock'] },
]
export const regionFor = (day: string) => REGIONS[weekday(day)]

/** Repeatable randomness, so the same day always draws the same map. */
export function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

export interface Point { x: number; y: number }
/** Places stops along a winding road: left to right, then back. Always inside the width it is given. */
export function layoutMap(stops: number, width: number, seed: string) {
  const small = width < 560
  const most = Math.max(2, Math.min(6, Math.floor(width / (small ? 104 : 168))))
  const rows = Math.ceil(stops / most)
  // Share stops out evenly, so a wide map isn't one full row and a straggler.
  const perRow = small ? most : Math.ceil(stops / rows)
  const rowHeight = small ? 162 : 196
  const rand = seeded(seed)
  const points: Point[] = Array.from({ length: stops }, (_, i) => {
    const row = Math.floor(i / perRow)
    const count = Math.min(perRow, stops - row * perRow)
    const col = i % perRow
    // A short last row on a phone keeps the same spacing, hugging the side the road arrives on.
    const slot = (col + 0.5) / (small && count !== stops ? perRow : count)
    const sway = (col % 2 ? -1 : 1) * (small ? 9 : 24)
    return { x: Math.round((row % 2 ? 1 - slot : slot) * width), y: Math.round(row * rowHeight + (small ? 122 : 136) + sway + (rand() - 0.5) * 10) }
  })
  return { points, height: rows * rowHeight + (small ? 24 : 14), slot: width / Math.min(perRow, stops) }
}

/** One smooth road section between two neighbouring stops, as bezier points. */
export function roadSection(p: Point[], i: number): [Point, Point, Point, Point] {
  const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]
  return [b, { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 }, { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 }, c]
}
export function along([a, b, c, d]: [Point, Point, Point, Point], t: number): Point {
  const u = 1 - t, f = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
  return { x: f('x'), y: f('y') }
}

const TITLES = ['Wanderer', 'Pathfinder', 'Trailkeeper', 'Ranger', 'Knight-errant', 'Lorekeeper', 'Dragon-friend', 'Living legend']
/**
 * Experience comes only from what is already recorded. There are no daily bonuses, multipliers, unlocks or losses
 * for time away, so there is nothing to gain from ticking things off untruthfully and nothing to lose by resting.
 */
export function experience(tasks: Task[], logs: RoutineLog[], focus: FocusLog[]) {
  let xp = 0
  for (const t of tasks) xp += (t.status === 'done' ? 10 : t.status === 'released' ? 5 : 0) + t.steps.filter((s) => s.done).length * 2
  for (const l of logs) xp += l.doneItemIds.length * 2
  for (const f of focus) xp += Math.floor(f.minutes / 5)
  // Level n starts at 20 * n * (n - 1): 0, 40, 120, 240...
  const level = Math.floor((1 + Math.sqrt(1 + xp / 5)) / 2)
  const from = 20 * level * (level - 1), to = 20 * level * (level + 1)
  return { xp, level, into: xp - from, needed: to - from, title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 2))] }
}
