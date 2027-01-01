import type { Item } from '../data/store'
import { addDays } from './dates'
import { dueOn } from './agenda'

export const CATEGORIES = ['Groceries', 'Eating out', 'Home', 'Transport', 'Kids', 'Health', 'Fun', 'Other']
const GUESS: [RegExp, string][] = [
  [/grocer|supermarket|food shop/i, 'Groceries'], [/lunch|dinner|coffee|takeout|take-out|restaurant|pizza|snack/i, 'Eating out'], [/gas|bus|uber|taxi|parking|transit|car\b/i, 'Transport'],
  [/daycare|school|kids?|diapers|toys/i, 'Kids'], [/pharmacy|dentist|doctor|meds|prescription|therapy|glasses/i, 'Health'], [/movie|game|book|concert|hobby|music|gift/i, 'Fun'], [/rent|mortgage|hydro|internet|furniture|cleaning|repair|insurance/i, 'Home'],
]
export const guessCategory = (name: string) => GUESS.find(([re]) => re.test(name))?.[1] ?? 'Other'
export const cash = (n: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n)

export function monthOf(money: Item<'money'>[], month: string) {
  const inMonth = (m: Item<'money'>) => m.day?.startsWith(month)
  const bills = money.filter((m) => m.type === 'bill')
  const sum = (l: Item<'money'>[]) => l.reduce((n, m) => n + m.amount, 0)
  const spent: Record<string, number> = {}
  for (const m of money) if (m.type === 'expense' && inMonth(m)) spent[m.category] = (spent[m.category] ?? 0) + m.amount
  const paid = bills.filter((b) => b.paid.includes(month)), unpaid = bills.filter((b) => !b.paid.includes(month))
  const income = sum(money.filter((m) => m.type === 'income' && inMonth(m)))
  const out = Object.values(spent).reduce((a, b) => a + b, 0) + sum(paid)
  return { income, out, spent, unpaid, billsLeft: sum(unpaid), left: income - out - sum(unpaid) }
}
/** Unpaid bills coming up, soonest first. */
export function billsSoon(money: Item<'money'>[], today: string, days: number) {
  return Array.from({ length: days + 1 }, (_, i) => addDays(today, i)).flatMap((day) => money.filter((b) => b.type === 'bill' && b.dueDay && dueOn(b.dueDay, day) && !b.paid.includes(day.slice(0, 7))).map((bill) => ({ bill, day })))
}
