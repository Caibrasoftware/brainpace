import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useApp, useKitchen } from '../app-state'
import { Dish } from '../components/Dish'
import { ALLERGENS, RecipeForm } from '../components/RecipeDialog'
import { Suggestions } from '../components/Suggestions'
import { CheckButton, Choice } from '../components/ui'
import { add, patch, remove, saveSettings } from '../data/store'
import { agendaFor, busyEvening } from '../lib/agenda'
import { addDays, friendlyDay } from '../lib/dates'
import { AISLE_ORDER, aisleOf, allowed, fillWeek, missingFor, showAmount, suggestDinners } from '../lib/kitchen'
import { cash } from '../lib/money'

export function Kitchen() {
  const { all, recipes, settings, day, level, home, openRecipe, toast } = useApp()
  const kitchen = useKitchen()
  const [ideas, setIdeas] = useState<Record<string, string>>({})
  const busyOn = (d: string) => busyEvening(agendaFor(all, settings, d, home.chores))
  const base = { recipes, settings, meals: all.meal, pantry: kitchen.pantry }
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i))
  const planned = days.flatMap((d) => all.meal.filter((m) => m.day === d && m.status === 'planned'))
  const cost = planned.reduce((n, m) => n + (recipes.find((r) => r.id === m.recipeId)?.cost ?? 0) * m.serves, 0)
  const needed = planned.filter((m) => kitchen.stillNeeds(m).length)
  const keep = async (d: string) => { const r = recipes.find((x) => x.id === ideas[d]); if (r) await kitchen.planMeal(r, d); setIdeas(({ [d]: _, ...rest }) => rest) }
  const another = (d: string) => { const now = ideas[d]; const list = suggestDinners({ ...base, day: d, level: d === day ? level : 'steady', busy: busyOn(d), skip: Object.entries(ideas).filter(([k]) => k !== d).map(([, v]) => v) }); const at = list.findIndex((x) => x.recipe.id === now); const pick = list[(at + 1) % list.length]; if (pick) setIdeas({ ...ideas, [d]: pick.recipe.id }); else toast('No recipe fits your food settings. Add one of your own.') }
  const empty = days.filter((d) => !all.meal.some((m) => m.day === d))
  return <>
    <div className="page-top"><div><h1>This week’s dinners</h1><p>Ideas follow your cupboard, your calendar and how much you’ve got in you.</p></div>
      {empty.length > 0 && <button type="button" className="main" onClick={() => setIdeas(Object.fromEntries(fillWeek({ ...base, day, busyOn }).map((x) => [x.day, x.recipe.id])))}>Suggest a week</button>}</div>
    <Suggestions topics={['food']} />
    <ul className="meal-week">{days.map((d) => {
      const m = all.meal.find((x) => x.day === d), r = recipes.find((x) => x.id === (m?.recipeId ?? ideas[d]))
      return <li key={d} className={m ? 'set' : r ? 'idea' : ''}><h2>{friendlyDay(d)}</h2>
        {r ? <><Dish recipe={r} /><div className="meal-main"><button type="button" className="link lead" onClick={() => openRecipe(r.id)}>{r.title}</button><p>{m?.status === 'cooked' ? 'Cooked' : `${r.minutes} min`}{busyOn(d) && !m ? ', busy evening' : ''}{m && kitchen.stillNeeds(m).length > 0 && m.status === 'planned' ? `, ${kitchen.stillNeeds(m).length} to buy` : ''}</p></div>
          <div className="buttons">{m ? m.status === 'planned' && <><button type="button" onClick={() => void patch('meal', m.id, { status: 'cooked' })}>Cooked it</button><button type="button" onClick={() => void kitchen.unplan(m)}>Take off</button></> : <><button type="button" className="soft" onClick={() => void keep(d)}>Yes, please</button><button type="button" onClick={() => another(d)}>Another</button></>}</div></>
          : m ? <p>{m.title}</p> : <div className="buttons"><button type="button" onClick={() => another(d)}>Suggest something</button></div>}
      </li>
    })}</ul>
    <div className="buttons">{Object.keys(ideas).length > 1 && <button type="button" className="main" onClick={() => void (async () => { for (const d of Object.keys(ideas)) await keep(d); setIdeas({}) })()}>Keep all {Object.keys(ideas).length}</button>}
      {needed.length > 0 && <button type="button" className={Object.keys(ideas).length > 1 ? '' : 'main'} onClick={() => void kitchen.shopFor(needed)}>Put what’s missing on the grocery list</button>}</div>
    {cost > 0 && <p>Planned dinners come to about {cash(cost, settings.currency)}. That’s a rough guess, not a price.</p>}
    <section className="welcome"><h2>Food settings</h2>
      <div className="fields"><label className="field">Usually cooking for<select value={settings.serves} onChange={(e) => void saveSettings({ serves: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></label><label className="field">Dinner time<input type="time" value={settings.dinnerTime} onChange={(e) => e.target.value && void saveSettings({ dinnerTime: e.target.value })} /></label></div>
      <Choice label="We eat" value={settings.diet} onChange={(diet) => void saveSettings({ diet })} options={[{ value: 'any', label: 'Anything' }, { value: 'vegetarian', label: 'Vegetarian' }, { value: 'vegan', label: 'Vegan' }]} />
      <fieldset className="choice"><legend>Never suggest anything with</legend><div>{ALLERGENS.map((a) => <label key={a.value}><input type="checkbox" checked={settings.avoid.includes(a.value)} onChange={() => void saveSettings({ avoid: settings.avoid.includes(a.value) ? settings.avoid.filter((x) => x !== a.value) : [...settings.avoid, a.value] })} /><span>{a.label}</span></label>)}</div></fieldset>
      <p><small>This steers the suggestions. It isn’t a safety check: for an allergy, always read the labels.</small></p></section>
  </>
}

export function Recipes() {
  const { recipes, settings, openRecipe } = useApp()
  const { pantry } = useKitchen()
  const [find, setFind] = useState('')
  const [show, setShow] = useState<'fits' | 'quick' | 'mine' | 'all'>('fits')
  const [adding, setAdding] = useState(false)
  const q = find.trim().toLowerCase()
  const list = recipes.filter((r) => (show === 'all' || (show === 'mine' ? r.mine : allowed(r, settings) && (show !== 'quick' || r.minutes <= 20))) && (!q || `${r.title} ${r.ingredients.map((i) => i.name).join(' ')}`.toLowerCase().includes(q)))
    .map((r) => ({ r, got: r.ingredients.length - missingFor(r, pantry).length })).sort((a, b) => b.got / b.r.ingredients.length - a.got / a.r.ingredients.length)
  return <>
    <div className="page-top"><div><h1>Recipes</h1><p>Search by name, or by what needs using up.</p></div><button type="button" className="main" onClick={() => setAdding(true)}><Plus aria-hidden />Add a recipe</button></div>
    <div className="tools"><input type="search" aria-label="Find a recipe" placeholder="Spinach, curry, eggs…" value={find} onChange={(e) => setFind(e.target.value)} />
      <Choice label="Show" hideLabel value={show} onChange={setShow} options={[{ value: 'fits', label: 'Fits us' }, { value: 'quick', label: '20 min or less' }, { value: 'mine', label: 'Yours' }, { value: 'all', label: 'All' }]} /></div>
    {list.length === 0 && <p>{show === 'mine' && !q ? 'Paste in a recipe your people already like. It joins the dinner ideas.' : 'Nothing matches that.'}</p>}
    <ul className="recipe-grid">{list.map(({ r, got }) => <li key={r.id}><button type="button" onClick={() => openRecipe(r.id)}><Dish recipe={r} /><strong>{r.title}</strong><small>{r.minutes} min{got ? `, ${got} of ${r.ingredients.length} at home` : ''}</small></button></li>)}</ul>
    {adding && <RecipeForm onClose={() => setAdding(false)} />}
  </>
}

export function Groceries() {
  const { all, toast } = useApp()
  const kitchen = useKitchen()
  const [text, setText] = useState(''), [stock, setStock] = useState('')
  const split = (t: string) => t.split(/,|\n|\band\b/i).map((x) => x.trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1))
  const aisles = AISLE_ORDER.map((a) => [a, all.grocery.filter((g) => aisleOf(g.name) === a).sort((x, y) => Number(x.done) - Number(y.done) || x.createdAt - y.createdAt)] as const).filter(([, l]) => l.length)
  const amounts = (g: (typeof all.grocery)[number]) => [...new Set(g.needs.map((n) => `${[showAmount(n.amount, n.unit), `for ${n.meal}`].filter(Boolean).join(' ')}`))].join(', ')
  const done = all.grocery.filter((g) => g.done)
  return <>
    <div className="page-top"><div><h1>Groceries</h1><p>Sorted by where things are in the store.</p></div></div>
    <form className="inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void kitchen.addManual(split(text)); setText('') }}><input aria-label="Add groceries" placeholder="Milk, eggs, dish soap" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" className="main" disabled={!text.trim()}>Add</button></form>
    <Suggestions topics={['food']} />
    {!aisles.length && <p>The list is empty. Plan a dinner and what’s missing can land here, or type things in above.</p>}
    <div className="aisles">{aisles.map(([name, list]) => <section key={name}><h2>{name}</h2><ul className="lines">{list.map((g) => <li key={g.id} className={g.done ? 'done' : ''}><CheckButton on={g.done} label={g.name} onClick={() => void patch('grocery', g.id, { done: !g.done })} /><span className="line">{g.name}{g.needs.length > 0 && <small>{amounts(g)}</small>}</span><button type="button" className="icon" aria-label={`Remove ${g.name}`} onClick={() => void remove('grocery', g.id)}><Trash2 aria-hidden /></button></li>)}</ul></section>)}</div>
    {done.length > 0 && <div className="buttons"><button type="button" className="main" onClick={() => void kitchen.putAway()}>Put away what’s ticked</button><a className="button" href="#money">Log what you spent</a></div>}
    <section className="welcome"><h2>At home already</h2><p>Dinner ideas look here first. Groceries you put away are added for you.</p>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); void (async () => { for (const n of split(stock)) if (!kitchen.pantry.some((p) => p.toLowerCase() === n.toLowerCase())) await add('pantry', { name: n }) })(); setStock('') }}><input aria-label="Add to what’s at home" placeholder="Rice, pasta, olive oil, garlic" value={stock} onChange={(e) => setStock(e.target.value)} /><button type="submit" disabled={!stock.trim()}>Add</button></form>
      <div className="chips">{[...all.pantry].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <button key={p.id} type="button" className="chip" aria-label={`${p.name}: ran out`} title="Ran out? Press to move it to the grocery list" onClick={() => void kitchen.ranOut([p.name]).then(() => toast(`${p.name} is on the grocery list.`))}>{p.name}</button>)}</div>
      {all.pantry.length > 0 && <p><small>Press something when it runs out, and it goes on the list.</small></p>}</section>
  </>
}
