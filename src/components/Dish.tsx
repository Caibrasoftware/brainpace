import type { Recipe } from '../data/types'

const COLOURS: [RegExp, string][] = [[/spinach|peas|avocado|cucumber|green|cabbage|celery|lime/i, '#7ba35f'], [/tomato|pepper|salsa|paprika|chili/i, '#d96a4e'], [/carrot|sweet potato|cheddar|orange/i, '#e79a46'], [/corn|lemon|egg|cheese|pasta|orzo|noodle|spaghetti/i, '#f1cf6b'], [/bean|beef|mushroom|lentil|sausage|turkey/i, '#8d5f49'], [/salmon|ham|onion|radish/i, '#e59b8c'], [/feta|tofu|rice|coconut|parmesan|mozzarella|tzatziki/i, '#fbf4e2']]

/** A little bowl drawn from a recipe's own ingredients, so there is never a wrong or missing photo. */
export function Dish({ recipe }: { recipe: Pick<Recipe, 'title' | 'ingredients'> }) {
  const found = recipe.ingredients.flatMap((i) => COLOURS.find(([re]) => re.test(i.name))?.[1] ?? [])
  const bits = found.length ? found : ['#f1cf6b', '#7ba35f', '#d96a4e']
  let h = [...recipe.title].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 9)
  const rand = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 13) >>> 0; return h / 4294967296 }
  return (
    <svg className="dish" viewBox="0 0 120 84" aria-hidden>
      <rect width="120" height="84" fill="color-mix(in srgb, var(--dump) 70%, var(--panel))" />
      <ellipse cx="60" cy="46" rx="50" ry="32" fill="#00000014" /><ellipse cx="60" cy="42" rx="48" ry="31" fill="#fffdf7" stroke="#d9cfc0" strokeWidth="1.5" /><ellipse cx="60" cy="42" rx="38" ry="23" fill={bits[0]} />
      {Array.from({ length: 30 }, (_, i) => { const a = rand() * 6.28, r = Math.sqrt(rand()); return <ellipse key={i} cx={60 + Math.cos(a) * r * 33} cy={42 + Math.sin(a) * r * 18} rx={3 + rand() * 4.5} ry={2.4 + rand() * 2.6} transform={`rotate(${rand() * 90} 60 42)`} fill={bits[i % bits.length]} stroke="#0000001f" strokeWidth=".8" /> })}
    </svg>
  )
}
