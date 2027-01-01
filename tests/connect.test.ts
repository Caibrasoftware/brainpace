import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Everything } from '../src/data/store'
import { DEFAULT_SETTINGS, KINDS, type Settings } from '../src/data/types'
import { agendaFor, busyEvening, clashes, dueOn, earlier, occursOn } from '../src/lib/agenda'
import { aisleOf, allowed, allRecipes, fillWeek, missingFor, parseIngredient, sameKey, showAmount, suggestDinners, unlisted } from '../src/lib/kitchen'
import { lastWeek, readListening } from '../src/lib/listening'
import { billsSoon, monthOf } from '../src/lib/money'
import { LIBRARY } from '../src/lib/recipes'
import { suggest } from '../src/lib/suggest'
import { understand } from '../src/lib/understand'

const today = '2026-12-31' // a Thursday
// Words like "tomorrow" read the real clock, so it is held still.
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 31, 12)) })
afterAll(() => { vi.useRealTimers() })
const u = (text: string) => understand(text, { today, recipes: allRecipes([]), partner: 'Sam' })
const empty = () => Object.fromEntries(KINDS.map((k) => [k, []])) as unknown as Everything

describe('understanding a line', () => {
  it.each([
    ['dentist tuesday 3pm', 'event', 'Dentist', '2027-01-05', '15:00'],
    ['School pickup tomorrow at 3:15 pm', 'event', 'School pickup', '2027-01-01', '15:15'],
    ['Maya’s birthday party Jan 16', 'event', 'Maya’s birthday party', '2027-01-16', null],
    ['call the dentist tomorrow', 'task', 'Call the dentist', '2027-01-01', null],
    ['email the school back', 'task', 'Email the school back', null, null],
    ['pick up kids at 3', 'event', 'Pick up kids', null, '15:00'],
    ['lemon orzo bowl for dinner friday', 'meal', 'Lemon orzo bowl', '2027-01-01', null],
    ['asked for help when I needed it', 'win', 'Asked for help when I needed it', null, null],
    ['that song from the car', 'thought', 'That song from the car', null, null],
    ['march break camp forms', 'thought', 'March break camp forms', null, null],
    ['the cat sat on my laptop', 'thought', 'The cat sat on my laptop', null, null],
    ['tell Sam that I loved dinner', 'note', 'I loved dinner', null, null],
  ])('%s', (text, place, title, day, time) => expect(u(text)).toMatchObject({ place, title, day, time }))
  it('splits shopping into things', () => {
    expect(u('we’re out of dish soap')).toMatchObject({ place: 'grocery', items: ['Dish soap'] })
    expect(u('milk, eggs and bread')).toMatchObject({ place: 'grocery', items: ['Milk', 'Eggs', 'Bread'] })
    expect(u('need to talk to my boss').place).not.toBe('grocery')
  })
  it('reads money', () => {
    expect(u('hydro bill $84.50 due the 15th')).toMatchObject({ place: 'bill', amount: 84.5, dueDay: 15, title: 'Hydro bill' })
    expect(u('spent $12 on lunch')).toMatchObject({ place: 'expense', amount: 12, title: 'Lunch' })
  })
  it('puts "next friday" in next week', () => { expect(u('coffee with Jo next friday').day).toBe('2027-01-08'); expect(u('meeting next monday 9am').day).toBe('2027-01-04') })
  it('ignores dates that do not exist', () => expect(u('party feb 31').day).toBeNull())
})

describe('calendar', () => {
  const e = (x = {}) => ({ id: 'e', title: 'x', day: '2026-12-31', time: null, repeat: 'none' as const, who: '', note: '', lead: 0, ...x })
  it('repeats, including on short months', () => {
    expect(occursOn(e({ repeat: 'weekly' }), '2027-01-07')).toBe(true)
    expect(occursOn(e({ repeat: 'weekly' }), '2027-01-08')).toBe(false)
    expect(occursOn(e({ repeat: 'monthly' }), '2027-02-28')).toBe(true)
    expect(occursOn(e({ repeat: 'yearly' }), '2027-12-31')).toBe(true)
    expect(occursOn(e({ repeat: 'daily' }), '2026-12-30')).toBe(false)
    expect(dueOn(31, '2027-02-28')).toBe(true)
  })
  it('gathers every module into one day, in order', () => {
    const all = empty()
    all.event = [e({ title: 'Recital', time: '17:00' }), e({ id: 'f', title: 'Pickup', time: '17:15' })]
    all.meal = [{ id: 'm', recipeId: 'chili', title: 'Chili', day: today, serves: 2, status: 'planned' }]
    all.money = [{ id: 'b', type: 'bill', name: 'Hydro', amount: 80, category: 'Home', day: null, dueDay: 31, paid: [], saved: 0 }]
    const a = agendaFor(all, DEFAULT_SETTINGS, today, [{ id: 'c', title: 'Bins', assignee: null, day: today, weekly: false, done: false }])
    expect(a.map((x) => x.title)).toEqual(['Bins', 'Hydro is due', 'Recital', 'Pickup', 'Chili'])
    expect(busyEvening(a)).toBe(true)
    expect(clashes(a).size).toBe(2)
  })
  it('works out when to start, even across midnight', () => expect([earlier('18:30', 25), earlier('00:10', 20)]).toEqual(['18:05', '23:50']))
})

describe('kitchen', () => {
  const recipes = allRecipes([])
  const ask = (x: Partial<Parameters<typeof suggestDinners>[0]> = {}) => suggestDinners({ recipes, settings: DEFAULT_SETTINGS, meals: [], pantry: [], day: today, level: 'steady', busy: false, ...x })
  it('never suggests something avoided, whatever else matches', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, avoid: ['dairy', 'nuts'], diet: 'vegetarian' }
    const got = ask({ settings, pantry: ['pesto', 'parmesan', 'pasta', 'frozen peas'] })
    expect(got.length).toBeGreaterThan(3)
    for (const { recipe } of got) { expect(recipe.contains).not.toContain('dairy'); expect(recipe.contains).not.toContain('nuts'); expect(['vegan', 'vegetarian']).toContain(recipe.diet) }
  })
  it('holds back someone’s own recipe until they say what is in it', () => {
    const mine = { ...LIBRARY.chili, title: 'Mine', contains: [], checked: false }
    expect(allowed(mine, { diet: 'any', avoid: ['nuts'] })).toBe(false)
    expect(allowed(mine, { diet: 'any', avoid: [] })).toBe(true)
  })
  it('lists the obvious allergens in the library', () => {
    const rules: [RegExp, string][] = [[/cheddar|feta|parmesan|mozzarella|butter$|^butter|tzatziki/, 'dairy'], [/^eggs$|egg noodles/, 'egg'], [/pasta|spaghetti|orzo|^bread|naan|pitas|^tortillas|crackers|egg noodles|soy sauce/, 'gluten'], [/soy sauce|tofu/, 'soy'], [/salmon|tuna/, 'fish'], [/peanut|pesto/, 'nuts'], [/sesame|hummus/, 'sesame']]
    for (const r of Object.values(LIBRARY)) for (const i of r.ingredients) for (const [re, a] of rules) if (re.test(i.name) && !(a === 'dairy' && i.name === 'peanut butter')) expect(r.contains, `${r.title}: ${i.name}`).toContain(a)
  })
  it('follows the cupboard, a low day, and what was eaten lately', () => {
    expect(ask({ pantry: ['Lemons', 'orzo', 'spinach', 'garlic', 'feta', 'vegetable broth', 'olive oil'] })[0]).toMatchObject({ recipe: { id: 'lemon-orzo' }, why: 'You already have 7 of 7 ingredients' })
    expect(ask({ level: 'low' })[0].recipe.minutes).toBeLessThanOrEqual(20)
    const first = ask()[0].recipe.id
    expect(ask({ meals: [{ id: 'm', recipeId: first, title: '', day: '2026-12-29', serves: 2, status: 'cooked' }] })[0].recipe.id).not.toBe(first)
  })
  it('fills only the empty days, without repeats', () => {
    const plan = fillWeek({ recipes, settings: DEFAULT_SETTINGS, meals: [{ id: 'm', recipeId: 'chili', title: '', day: '2027-01-02', serves: 2, status: 'planned' }], pantry: [], day: today, busyOn: () => false })
    expect(plan).toHaveLength(6)
    expect(plan.some((p) => p.day === '2027-01-02')).toBe(false)
    expect(new Set(plan.map((p) => p.recipe.id)).size).toBe(6)
  })
  it('knows one thing by several names', () => {
    expect(sameKey('Fresh Tomatoes')).toBe(sameKey('tomato'))
    expect(missingFor(LIBRARY['egg-fried-rice'], ['Eggs', 'rice']).map((i) => i.name)).not.toContain('eggs')
    expect(missingFor(LIBRARY['egg-fried-rice'], ['ice']).map((i) => i.name)).toContain('rice')
  })
  it('does not ask twice for what is already listed', () => {
    const meal = { id: 'm', recipeId: 'chili', title: 'Chili', day: today, serves: 2, status: 'planned' as const }
    const line = { name: 'Rice', note: '', done: false, manual: true, needs: [], createdAt: 0 }
    expect(unlisted(meal, LIBRARY.chili, ['onions'], [line]).map((i) => i.name)).toEqual(['ground beef', 'kidney beans', 'canned tomatoes', 'chili powder'])
  })
  it('reads ingredient lines', () => {
    expect(parseIngredient('- 1 1/2 cups rice, rinsed')).toEqual({ amount: 1.5, unit: 'cups', name: 'rice' })
    expect(parseIngredient('200g orzo')).toEqual({ amount: 200, unit: 'g', name: 'orzo' })
    expect(parseIngredient('salt')).toEqual({ amount: null, unit: '', name: 'salt' })
    expect([showAmount(1.5, 'cups'), showAmount(0.5, ''), showAmount(270, 'g')]).toEqual(['1½ cups', '½', '270 g'])
  })
  it('sorts the shop by aisle', () => expect(['Dish soap', 'Bell peppers', 'canned tomatoes', 'milk', 'Peanut butter', 'widget'].map(aisleOf)).toEqual(['Home and body', 'Fruit and vegetables', 'Cupboard', 'Dairy and eggs', 'Cupboard', 'Everything else']))
})

it('adds up a month of money', () => {
  const m = (x: object) => ({ id: 'x', name: '', amount: 0, category: 'Other', day: null, dueDay: null, paid: [], saved: 0, ...x }) as never
  const money = [m({ type: 'income', amount: 2000, day: '2026-12-01' }), m({ type: 'expense', amount: 50, category: 'Fun', day: '2026-12-30' }), m({ type: 'expense', amount: 99, day: '2026-11-30' }), m({ id: 'r', type: 'bill', name: 'Rent', amount: 900, dueDay: 1, paid: ['2026-12'] }), m({ type: 'bill', name: 'Hydro', amount: 80, dueDay: 31 })]
  expect(monthOf(money, '2026-12')).toMatchObject({ income: 2000, out: 950, billsLeft: 80, left: 970 })
  expect(billsSoon(money, today, 5).map((b) => [b.bill.name, b.day])).toEqual([['Hydro', '2026-12-31'], ['Rent', '2027-01-01']])
})

it('adds up real listening history, and nothing else', () => {
  const months = readListening([[{ endTime: '2026-05-20 10:00', artistName: 'A', trackName: 't', msPlayed: 600000 }, { ts: '2026-05-21T10:00:00Z', master_metadata_album_artist_name: 'B', ms_played: 1200000 }, { ts: '2026-05-21T10:00:00Z', master_metadata_album_artist_name: null, ms_played: 99 }]])
  expect(lastWeek(months.map((m) => ({ ...m, id: m.month })))).toMatchObject({ until: '2026-05-21', minutes: 30, top: 'B' })
  expect(lastWeek([])).toBeNull()
  expect(() => readListening([{ nope: 1 }])).toThrow()
})

describe('suggestions', () => {
  const state = (all: Everything, settings: Partial<Settings> = {}) => ({ all, settings: { ...DEFAULT_SETTINGS, ...settings }, day: today, recipes: allRecipes([]), home: { me: 'me', members: [], chores: [{ id: 'c', title: 'Bins', assignee: 'me', day: today, weekly: false, done: false }], partner: null } }) as never
  const kitchen = { stillNeeds: () => LIBRARY.chili.ingredients, shopFor: async () => {}, putAway: async () => {} }
  const full = () => { const all = empty(); all.event = [{ id: 'e', title: 'Maya’s birthday', day: '2027-01-02', time: null, repeat: 'yearly', who: '', note: '', lead: 0 }]; all.meal = [{ id: 'm', recipeId: 'chili', title: 'Weeknight chili', day: today, serves: 2, status: 'planned' }]; all.money = [{ id: 'b', type: 'bill', name: 'Hydro', amount: 80, category: 'Home', day: null, dueDay: 2, paid: [], saved: 0 }]; all.thought = [{ id: 't', text: 'buy milk', createdAt: 0, kept: false }]; return all }
  it('connects what was entered, and says why', () => {
    const got = suggest(state(full()), kitchen)
    expect(got.map((s) => s.text)).toEqual(['1 brain dump thought looks ready to file', 'Weeknight chili still needs 6 things', 'Hydro is due on Saturday', 'Get ready for Maya’s birthday?', 'Bins is yours today'])
    expect(got.every((s) => s.why)).toBe(true)
  })
  it('stays quiet about subjects someone turned off or dismissed', () => {
    const got = suggest(state(full(), { hush: ['money', 'food'], dismissed: ['prepe2027-01-02'] }), kitchen)
    expect(got.map((s) => s.topic)).toEqual(['inbox', 'tasks'])
  })
  it('says nothing when there is nothing to say', () => expect(suggest({ ...(state(empty()) as object), home: { me: 'me', members: [], chores: [], partner: null } } as never, kitchen)).toEqual([]))
})
