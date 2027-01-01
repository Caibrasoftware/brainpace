import type { Allergen, Grocery, Ingredient, Level, Meal, Recipe, Settings } from '../data/types'
import { addDays, daysBetween } from './dates'
import { LIBRARY } from './recipes'

export type RecipeItem = Recipe & { id: string; mine?: boolean }
export const allRecipes = (mine: (Recipe & { id: string })[]): RecipeItem[] => [...mine.map((r) => ({ ...r, mine: true })), ...Object.entries(LIBRARY).map(([id, r]) => ({ ...r, id }))]

/** "Cans of Tomatoes " and "tomato" are the same thing on a shopping list. */
export const sameKey = (name: string) => name.toLowerCase().replace(/\b(fresh|frozen|canned|large|small|organic)\b/g, '').replace(/[^a-z\s-]/g, '').trim().split(/\s+/).map((w) => w.replace(/(oes)$/, 'o').replace(/ies$/, 'y').replace(/([^s])s$/, '$1')).join(' ')

const AISLES: [string, RegExp][] = [
  ['Frozen', /\bfrozen|ice cream|popsicle/i],
  ['Fruit and vegetables', /\b(apples?|bananas?|grapes|berries|strawberr\w+|blueberr\w+|lemons?|limes?|oranges?|avocados?|tomatoes|tomato|onions?|garlic|ginger|potato\w*|carrots?|celery|peppers?|cucumbers?|spinach|lettuce|salad|broccoli|cabbage|mushrooms?|corn|herbs?|cilantro|parsley|basil|vegetables|veggies|fruit|zucchini|kale)\b/i],
  ['Meat and fish', /\b(chicken|beef|pork|turkey|sausages?|bacon|ham|salmon|fish|shrimp|steak|meat)\b/i],
  ['Dairy and eggs', /\b(milk|cheese|cheddar|feta|mozzarella|parmesan|butter|yogh?urt|cream|eggs?|tzatziki|hummus|tofu)\b/i],
  ['Bakery', /\b(bread|buns?|bagels?|tortillas?|pitas?|naan|wraps?)\b/i],
  ['Home and body', /\b(soap|detergent|toilet paper|paper towels?|tissues|shampoo|conditioner|toothpaste|toothbrush\w*|deodorant|garbage bags|bin bags|sponges?|cleaner|bleach|diapers|wipes|batteries|light ?bulbs?|foil|cat food|dog food|litter|pads|tampons|razors?)\b/i],
  ['Cupboard', /\b(rice|pasta|spaghetti|orzo|noodles|flour|sugar|salt|oil|vinegar|sauce|salsa|pesto|beans|chickpeas|lentils|canned|broth|stock|spices?|cumin|paprika|oregano|powder|seasoning|cereal|oats|crackers|peanut butter|jam|honey|coffee|tea|olives|seeds|snacks?|chips|cookies|chocolate|juice|pop|water|coconut milk|tuna)\b/i],
]
export const aisleOf = (name: string) => (/canned|broth|peanut butter|coconut milk|dish soap|soy sauce|tomato sauce|pepper$/i.test(name) && !/\bbell\b/i.test(name) ? (/soap/i.test(name) ? 'Home and body' : 'Cupboard') : AISLES.find(([, re]) => re.test(name))?.[0]) ?? 'Everything else'
export const AISLE_ORDER = ['Fruit and vegetables', 'Bakery', 'Meat and fish', 'Dairy and eggs', 'Cupboard', 'Frozen', 'Home and body', 'Everything else']

const tidy = (n: number) => { const x = Math.round(n * 4) / 4; const f: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }; const part = f[String(x % 1)] ?? ''; return x >= 10 ? String(Math.round(n)) : `${Math.floor(x) || (part ? '' : 1)}${part}` }
export const showAmount = (amount: number | null, unit: string) => (amount === null ? unit : `${tidy(amount)}${unit ? ' ' + unit : ''}`)
export const scale = (i: Ingredient, from: number, to: number): Ingredient => ({ ...i, amount: i.amount === null ? null : (i.amount * to) / from })

/** "2 cups rice", "200g orzo", "a lemon" or just "salt". */
export function parseIngredient(line: string): Ingredient {
  const text = line.replace(/^[-*•]\s*/, '').replace(/½/g, '.5').replace(/¼/g, '.25').replace(/¾/g, '.75').replace(/^(\d+)\s+(\d)\/(\d)/, (_, a, b, c) => String(Number(a) + b / c)).replace(/^(\d)\/(\d)/, (_, a, b) => String(a / b)).replace(/^an? /i, '1 ').trim()
  const m = text.match(/^(\d*\.?\d+)\s*(kg|g|mg|ml|l|oz|lbs?|cups?|tbsps?|tsps?|tablespoons?|teaspoons?|cans?|tins?|cloves?|slices?|sticks?|handfuls?|pinch(?:es)?)?\b\.?\s*(?:of\s+)?(.+)$/i)
  return m ? { amount: Number(m[1]), unit: (m[2] ?? '').toLowerCase(), name: m[3].split(',')[0].trim() } : { amount: null, unit: '', name: text.split(',')[0].trim() }
}

const have = (names: string[], name: string) => { const k = sameKey(name); return names.some((n) => { const x = sameKey(n); return x === k || (x.length > 3 && (k.endsWith(' ' + x) || x.endsWith(' ' + k))) }) }
export const missingFor = (r: Recipe, pantry: string[]) => r.ingredients.filter((i) => !have(pantry, i.name))
/** What a planned meal still needs that is neither at home nor already listed for it. */
export const unlisted = (meal: Meal & { id: string }, r: Recipe, pantry: string[], list: Grocery[]) =>
  missingFor(r, pantry).filter((i) => !list.some((g) => sameKey(g.name) === sameKey(i.name) && (g.needs.some((n) => n.mealId === meal.id) || (g.manual && !g.done))))

const UNSAFE_DIET: Record<Settings['diet'], Recipe['diet'][]> = { any: [], vegetarian: ['meat', 'fish'], vegan: ['meat', 'fish', 'vegetarian'] }
/** Never suggests something the person avoids, or their own recipe before they've said what's in it. */
export const allowed = (r: Recipe, s: Pick<Settings, 'diet' | 'avoid'>) =>
  !UNSAFE_DIET[s.diet].includes(r.diet) && !r.contains.some((a: Allergen) => s.avoid.includes(a)) && (r.checked || !s.avoid.length)

export interface Idea { recipe: RecipeItem; why: string }
/** Dinner ideas for a day, best first. Every pick carries the reason it was picked. */
export function suggestDinners(o: { recipes: RecipeItem[]; settings: Settings; meals: (Meal & { id: string })[]; pantry: string[]; day: string; level: Level; busy: boolean; skip?: string[] }): Idea[] {
  const near = new Set(o.meals.filter((m) => Math.abs(daysBetween(m.day, o.day)) <= 6).map((m) => m.recipeId))
  const seed = [...o.day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const easy = o.level === 'low' || o.busy
  return o.recipes.filter((r) => allowed(r, o.settings) && !o.skip?.includes(r.id)).map((recipe) => {
    const total = recipe.ingredients.length, got = total - missingFor(recipe, o.pantry).length
    const liked = o.meals.filter((m) => m.recipeId === recipe.id && m.status === 'cooked').length
    let score = (got / total) * 6 + Math.min(liked, 3) + (recipe.mine ? 1.5 : 0) - (near.has(recipe.id) ? 9 : 0)
    if (easy) score += recipe.minutes <= 20 && recipe.effort === 1 ? 4 : recipe.minutes > 25 ? -4 : 0
    score += (((seed ^ [...recipe.id].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5)) >>> 0) % 100) / 50
    const why = got > 0 && got / total >= 0.4 ? `You already have ${got} of ${total} ingredients`
      : easy && recipe.minutes <= 25 ? (o.busy && o.level !== 'low' ? 'Quick, because your evening looks busy' : 'Easy, because it’s a low day')
        : liked ? 'You’ve cooked this before' : near.size && !near.has(recipe.id) ? 'Something different from this week' : 'A simple place to start'
    return { recipe, why, score }
  }).sort((a, b) => b.score - a.score)
}
/** One idea for each empty day, without repeats. */
export function fillWeek(o: Omit<Parameters<typeof suggestDinners>[0], 'busy' | 'level'> & { busyOn: (day: string) => boolean }) {
  const used: string[] = []
  return Array.from({ length: 7 }, (_, i) => addDays(o.day, i)).filter((d) => !o.meals.some((m) => m.day === d)).flatMap((day) => {
    const pick = suggestDinners({ ...o, day, level: 'steady', busy: o.busyOn(day), skip: [...(o.skip ?? []), ...used] })[0]
    if (!pick) return []
    used.push(pick.recipe.id)
    return [{ day, ...pick }]
  })
}
