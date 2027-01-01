import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useApp } from '../app-state'
import { Suggestions } from '../components/Suggestions'
import { CheckButton, Choice } from '../components/ui'
import { add, patch, put, remove, saveSettings, type Item } from '../data/store'
import type { Money as M } from '../data/types'
import { weekStart } from '../lib/agenda'
import { addDays, friendlyDay } from '../lib/dates'
import { CATEGORIES, cash, guessCategory, monthOf } from '../lib/money'

const blank = (type: M['type'], name: string, amount: number, x: Partial<M> = {}): M => ({ type, name, amount, category: 'Other', day: null, dueDay: null, paid: [], saved: 0, ...x })
const number = (t: string) => { const n = Number(t.replace(/[^\d.,]/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0 }

export function Money() {
  const { all, settings, day, recipes, toast } = useApp()
  const c = settings.currency, month = day.slice(0, 7), m = monthOf(all.money, month)
  const [kind, setKind] = useState<M['type']>('expense')
  const [name, setName] = useState(''), [amount, setAmount] = useState(''), [cat, setCat] = useState(''), [due, setDue] = useState('1'), [when, setWhen] = useState(day)
  const from = weekStart(day)
  const meals = all.meal.filter((x) => x.status === 'planned' && x.day >= day && x.day <= addDays(from, 6)).reduce((n, x) => n + (recipes.find((r) => r.id === x.recipeId)?.cost ?? 0) * x.serves, 0)
  const save = async () => {
    const n = number(amount)
    if (!n || !name.trim()) return
    await add('money', blank(kind, name.trim(), n, { category: cat || guessCategory(name), day: kind === 'expense' || kind === 'income' ? when : null, dueDay: kind === 'bill' ? Number(due) : null }))
    setName(''); setAmount(''); setCat(''); toast({ expense: 'Spending added.', income: 'Income added.', bill: 'Bill added. It’s on your calendar too.', goal: 'Goal added.' }[kind])
  }
  const drop = ({ id, ...x }: Item<'money'>) => { void remove('money', id); toast('Deleted.', () => void put('money', id, x)) }
  const bills = all.money.filter((x) => x.type === 'bill').sort((a, b) => (a.dueDay ?? 32) - (b.dueDay ?? 32))
  const goals = all.money.filter((x) => x.type === 'goal')
  const recent = all.money.filter((x) => (x.type === 'expense' || x.type === 'income') && x.day?.startsWith(month)).sort((a, b) => b.day!.localeCompare(a.day!))
  const cats = [...new Set([...Object.keys(m.spent), ...Object.keys(settings.budget).filter((k) => settings.budget[k] > 0), 'Groceries'])]
  return <>
    <div className="page-top"><div><h1>Money</h1><p>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(day + 'T12:00'))}. Typed in by you, and private to you.</p></div></div>
    <dl className="figures"><div><dt>In</dt><dd>{cash(m.income, c)}</dd></div><div><dt>Out</dt><dd>{cash(m.out, c)}</dd></div><div><dt>Bills still to pay</dt><dd>{cash(m.billsLeft, c)}</dd></div>{m.income > 0 && <div><dt>{m.left < 0 ? 'Short by' : 'Left after bills'}</dt><dd>{cash(Math.abs(m.left), c)}</dd></div>}</dl>
    <Suggestions topics={['money']} />
    <form className="welcome" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <Choice label="Add" value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Spending' }, { value: 'bill', label: 'Monthly bill' }, { value: 'income', label: 'Income' }, { value: 'goal', label: 'Savings goal' }]} />
      <div className="fields"><label className="field">What for?<input required value={name} onChange={(e) => setName(e.target.value)} placeholder={{ expense: 'Lunch', bill: 'Hydro', income: 'Pay', goal: 'New winter boots' }[kind]} /></label><label className="field">How much?<input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="12.50" /></label>
        {kind === 'bill' && <label className="field">Due each month on day<select value={due} onChange={(e) => setDue(e.target.value)}>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>}
        {(kind === 'expense' || kind === 'income') && <label className="field">When?<input type="date" required value={when} max={day} onChange={(e) => e.target.value && setWhen(e.target.value)} /></label>}
        {kind === 'expense' && <label className="field">Category<select value={cat || guessCategory(name)} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((x) => <option key={x}>{x}</option>)}</select></label>}</div>
      <div><button type="submit" className="main" disabled={!name.trim() || !number(amount)}>Add it</button></div></form>
    <div className="split even">
      <section><h2>Bills</h2>{bills.length ? <ul className="lines">{bills.map((b) => { const paid = b.paid.includes(month); return <li key={b.id} className={paid ? 'done' : ''}><CheckButton on={paid} label={`${b.name}: mark ${paid ? 'not paid' : 'paid'}`} onClick={() => void patch('money', b.id, (x) => ({ paid: paid ? x.paid.filter((p) => p !== month) : [...x.paid, month] }))} /><span className="line">{b.name}<small>{paid ? 'Paid this month' : b.dueDay ? `Due on day ${b.dueDay}` : 'No due date yet'}</small></span><b>{cash(b.amount, c)}</b><button type="button" className="icon" aria-label={`Delete ${b.name}`} onClick={() => drop(b)}><Trash2 aria-hidden /></button></li> })}</ul> : <p>Add a monthly bill and it shows up on your calendar, with a heads-up before it’s due.</p>}</section>
      <section><h2>Where it goes</h2><ul className="cats">{cats.map((k) => { const spent = m.spent[k] ?? 0, limit = settings.budget[k] ?? 0; return <li key={k}><div className="between"><span>{k}</span><span>{cash(spent, c)}{limit > 0 && ` of ${cash(limit, c)}`}</span></div>{limit > 0 && <div className="meter" aria-hidden><i style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} /></div>}
        {k === 'Groceries' && meals > 0 && <small>Dinners planned this week might add about {cash(meals, c)}.</small>}
        <label className="limit">Monthly limit<input inputMode="decimal" aria-label={`Monthly limit for ${k}`} defaultValue={limit || ''} placeholder="None" onBlur={(e) => void saveSettings({ budget: { ...settings.budget, [k]: number(e.target.value) } })} /></label></li> })}</ul></section>
      {goals.length > 0 && <section><h2>Saving for</h2><ul className="cats">{goals.map((g) => <li key={g.id}><div className="between"><span>{g.name}</span><span>{cash(g.saved, c)} of {cash(g.amount, c)}</span></div><div className="meter" aria-hidden><i style={{ width: `${Math.min(100, (g.saved / g.amount) * 100)}%` }} /></div>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, n = number(String(new FormData(f).get('n'))); if (n) void patch('money', g.id, (x) => ({ saved: x.saved + n })); f.reset() }}><input name="n" inputMode="decimal" aria-label={`Put aside for ${g.name}`} placeholder="Put aside" /><button type="submit">Add</button><button type="button" className="icon" aria-label={`Delete ${g.name}`} onClick={() => drop(g)}><Trash2 aria-hidden /></button></form></li>)}</ul></section>}
      {recent.length > 0 && <section><h2>This month</h2><ul className="lines">{recent.slice(0, 30).map((x) => <li key={x.id}><span className="line">{x.name}<small>{friendlyDay(x.day!)}{x.type === 'expense' ? `, ${x.category}` : ', income'}</small></span><b>{x.type === 'income' ? '+' : ''}{cash(x.amount, c)}</b><button type="button" className="icon" aria-label={`Delete ${x.name}`} onClick={() => drop(x)}><Trash2 aria-hidden /></button></li>)}</ul></section>}
    </div>
    <label className="field short">Currency<select value={c} onChange={(e) => void saveSettings({ currency: e.target.value })}>{['CAD', 'USD', 'GBP', 'EUR', 'AUD', 'NZD'].map((x) => <option key={x}>{x}</option>)}</select></label>
  </>
}
