import { useEffect, useState } from 'react'
import { useApp, useKitchen } from '../app-state'
import { add, patch, put, remove } from '../data/store'
import type { Allergen, Recipe } from '../data/types'
import { addDays, friendlyDay } from '../lib/dates'
import { missingFor, parseIngredient, scale, showAmount, type RecipeItem } from '../lib/kitchen'
import { cash } from '../lib/money'
import { Dish } from './Dish'
import { Choice, Dialog } from './ui'

export const ALLERGENS: { value: Allergen; label: string }[] = [{ value: 'gluten', label: 'Gluten' }, { value: 'dairy', label: 'Dairy' }, { value: 'egg', label: 'Egg' }, { value: 'nuts', label: 'Nuts and peanuts' }, { value: 'soy', label: 'Soy' }, { value: 'fish', label: 'Fish' }, { value: 'shellfish', label: 'Shellfish' }, { value: 'sesame', label: 'Sesame' }]
const names = (r: Recipe) => r.contains.map((c) => ALLERGENS.find((a) => a.value === c)!.label.toLowerCase())

export function RecipeDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { recipes, settings, day, all, toast } = useApp()
  const kitchen = useKitchen()
  const r = recipes.find((x) => x.id === id)
  const [serves, setServes] = useState(settings.serves)
  const [when, setWhen] = useState(day)
  const [cooking, setCooking] = useState(false)
  const [editing, setEditing] = useState(false)
  if (!r) return null
  if (editing) return <RecipeForm recipe={r} onClose={() => setEditing(false)} />
  if (cooking) return <Cook recipe={r} serves={serves} onClose={onClose} />
  const missing = missingFor(r, kitchen.pantry)
  const clash = r.contains.filter((c) => settings.avoid.includes(c))
  const plan = async () => {
    const meal = await kitchen.planMeal(r, when)
    await patch('meal', meal.id, { serves })
    toast(`${r.title} is planned for ${friendlyDay(when).toLowerCase()}.`); onClose()
  }
  const taken = all.meal.find((m) => m.day === when && m.recipeId !== r.id)
  return (
    <Dialog title={r.title} onClose={onClose} className="sheet">
      <div className="recipe-top"><Dish recipe={r} /><div><p>{r.minutes} min, {r.pans.toLowerCase()}</p><p>About {cash(r.cost * serves, settings.currency)} for {serves}<small>, a rough guess</small></p></div></div>
      {clash.length > 0 && <p className="error">This contains {names({ ...r, contains: clash }).join(' and ')}, which you’ve said you avoid.</p>}
      <p><small>{r.checked ? (r.contains.length ? `Usually contains ${names(r).join(', ')}. ` : 'None of the usual allergens listed. ') : 'You haven’t said what’s in this one yet. '}Brands differ, so always check labels for allergies.</small></p>
      <label className="field short">For how many?<select value={serves} onChange={(e) => setServes(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
      <section className="steps"><h3>Ingredients</h3><ul className="ingredients">{r.ingredients.map((i) => { const x = scale(i, r.serves, serves); return <li key={i.name}><span>{i.name}</span><span>{showAmount(x.amount, x.unit)}{!missing.includes(i) && <em> at home</em>}</span></li> })}</ul></section>
      <section className="steps"><h3>Steps</h3><ol className="method">{r.steps.map((s) => <li key={s}>{s}</li>)}</ol></section>
      <div className="fields"><label className="field">Plan it for<select value={when} onChange={(e) => setWhen(e.target.value)}>{Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((d) => <option key={d} value={d}>{friendlyDay(d)}</option>)}</select></label></div>
      {taken && <p><small>{taken.title} is planned that day. This will take its place.</small></p>}
      <footer><button type="button" className="main" onClick={() => void plan()}>Add to dinner plan</button><button type="button" onClick={() => setCooking(true)}>Cook now</button>
        {r.mine && <><button type="button" onClick={() => setEditing(true)}>Edit</button><button type="button" onClick={() => { const { id: i, mine: _, ...data } = r; void remove('recipe', i); toast('Recipe deleted.', () => void put('recipe', i, data)); onClose() }}>Delete</button></>}</footer>
    </Dialog>
  )
}

/** One step at a time. Steps that mention minutes can start a timer. */
function Cook({ recipe: r, serves, onClose }: { recipe: RecipeItem; serves: number; onClose: () => void }) {
  const { all, day, toast } = useApp()
  const kitchen = useKitchen()
  const [n, setN] = useState(0)
  const [until, setUntil] = useState<number | null>(null)
  const [, tick] = useState(0)
  const [gone, setGone] = useState<string[]>([])
  useEffect(() => { if (!until) return; const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t) }, [until])
  const last = n === r.steps.length
  const minutes = Number(r.steps[n]?.match(/(\d+) minutes?/)?.[1] ?? 0)
  const left = until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0
  const finish = async () => {
    const planned = all.meal.find((m) => m.recipeId === r.id && m.status === 'planned' && m.day <= day)
    if (planned) await patch('meal', planned.id, { status: 'cooked', day })
    else await add('meal', { recipeId: r.id, title: r.title, day, serves, status: 'cooked' })
    if (gone.length) await kitchen.ranOut(gone)
    await add('win', { text: `Made ${r.title.toLowerCase()}`, day, createdAt: Date.now() })
    toast(gone.length ? 'Nicely done. What ran out is on the grocery list.' : 'Nicely done. It’s in your little wins.'); onClose()
  }
  return (
    <Dialog title={r.title} onClose={onClose} className="sheet cook">
      {last ? <>
        <p className="now-step">Dinner’s ready.</p>
        <p>Did anything run out? Tick it and it goes on the grocery list.</p>
        <div className="chips">{r.ingredients.map((i) => <label key={i.name} className="chip"><input type="checkbox" checked={gone.includes(i.name)} onChange={() => setGone(gone.includes(i.name) ? gone.filter((x) => x !== i.name) : [...gone, i.name])} /><span>{i.name}</span></label>)}</div>
      </> : <>
        <p>Step {n + 1} of {r.steps.length}</p><p className="now-step">{r.steps[n]}</p>
        {minutes > 0 && (until ? <p className="timer" role="timer">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Time’s up. Check on it.'}</p> : <div><button type="button" onClick={() => setUntil(Date.now() + minutes * 60_000)}>Start a {minutes}-minute timer</button></div>)}
      </>}
      <footer>{last ? <button type="button" className="main" onClick={() => void finish()}>Finish</button> : <button type="button" className="main" onClick={() => { setN(n + 1); setUntil(null) }}>{n === r.steps.length - 1 ? 'Done cooking' : 'Next step'}</button>}
        {n > 0 && <button type="button" onClick={() => { setN(n - 1); setUntil(null) }}>Back</button>}</footer>
    </Dialog>
  )
}

/** Paste a recipe in and it is read line by line. */
export function RecipeForm({ recipe, onClose }: { recipe?: RecipeItem; onClose: () => void }) {
  const { settings, toast } = useApp()
  const [title, setTitle] = useState(recipe?.title ?? '')
  const [minutes, setMinutes] = useState(recipe?.minutes ?? 30)
  const [serves, setServes] = useState(recipe?.serves ?? settings.serves)
  const [stuff, setStuff] = useState(recipe?.ingredients.map((i) => `${showAmount(i.amount, i.unit)} ${i.name}`.trim()).join('\n') ?? '')
  const [steps, setSteps] = useState(recipe?.steps.join('\n') ?? '')
  const [contains, setContains] = useState<Allergen[]>(recipe?.contains ?? [])
  const [checked, setChecked] = useState(recipe?.checked ?? false)
  const [diet, setDiet] = useState<Recipe['diet']>(recipe?.diet ?? 'meat')
  const lines = (t: string) => t.split('\n').map((l) => l.trim()).filter(Boolean)
  const save = async () => {
    const data: Recipe = { title: title.trim(), minutes, serves, pans: recipe?.pans ?? 'Your recipe', effort: minutes <= 20 ? 1 : minutes <= 40 ? 2 : 3, cost: recipe?.cost ?? 4, diet, contains, checked, ingredients: lines(stuff).map(parseIngredient), steps: lines(steps).map((s) => s.replace(/^(step\s*)?\d+[.):]\s*/i, '')) }
    if (recipe) await put('recipe', recipe.id, data); else await add('recipe', data)
    toast('Recipe saved.'); onClose()
  }
  return (
    <Dialog title={recipe ? 'Edit recipe' : 'Add a recipe'} onClose={onClose} className="sheet">
      <form onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="field">Name<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Gran’s pea soup" /></label>
        <div className="fields"><label className="field">Minutes<input type="number" min={1} max={600} required value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></label><label className="field">Serves<input type="number" min={1} max={20} required value={serves} onChange={(e) => setServes(Number(e.target.value))} /></label></div>
        <label className="field">Ingredients, one per line<textarea rows={6} required value={stuff} onChange={(e) => setStuff(e.target.value)} placeholder={'2 cups split peas\n1 onion\nsalt'} /></label>
        <label className="field">Steps, one per line<textarea rows={5} required value={steps} onChange={(e) => setSteps(e.target.value)} /></label>
        <Choice label="It’s" value={diet} onChange={setDiet} options={[{ value: 'vegan', label: 'Vegan' }, { value: 'vegetarian', label: 'Vegetarian' }, { value: 'fish', label: 'With fish' }, { value: 'meat', label: 'With meat' }]} />
        <fieldset className="choice"><legend>It contains</legend><div>{ALLERGENS.map((a) => <label key={a.value}><input type="checkbox" checked={contains.includes(a.value)} onChange={() => setContains(contains.includes(a.value) ? contains.filter((x) => x !== a.value) : [...contains, a.value])} /><span>{a.label}</span></label>)}</div></fieldset>
        <label className="tick wide"><input type="checkbox" checked={checked} onChange={() => setChecked(!checked)} />I’ve ticked everything that applies</label>
        {!checked && <p><small>Until that’s ticked, this won’t be suggested to anyone who avoids something.</small></p>}
        <footer><button type="submit" className="main">Save recipe</button></footer>
      </form>
    </Dialog>
  )
}
