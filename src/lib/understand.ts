import { addDays, dayOf, toDate, weekday } from './dates'
import { aisleOf } from './kitchen'

export type Place = 'task' | 'event' | 'grocery' | 'bill' | 'expense' | 'meal' | 'win' | 'note' | 'thought'
export interface Understood { place: Place; title: string; day: string | null; time: string | null; amount: number | null; items: string[]; recipeId: string | null; dueDay: number | null }
interface Context { today: string; recipes: { id: string; title: string }[]; partner: string }

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ACTION = /^(call|phone|email|text|message|reply|book|schedule|cancel|renew|order|return|send|submit|finish|start|write|read|clean|tidy|wash|fold|fix|find|check|ask|print|sign|fill|pack|wrap|plan|make|do|take out|put|move|sort|organi[sz]e|remember|look|research|apply|update|charge|vacuum|water|feed|walk|study|practi[sc]e|drop off|set up|pay|get|go|tell|remind)\b/i
const OCCASION = /\b(appointment|appt|dentist|doctor|meeting|party|birthday|anniversary|pick ?up|practice|class|lesson|concert|recital|game|interview|trip|flight|wedding|funeral|shower|dinner with|lunch with|coffee with|brunch|date night|checkup|check-up|therapy|parent.?teacher|field trip|holiday|visit|reservation)\b/i

/** Takes the day and time out of a sentence, and hands back what is left. */
export function readWhen(text: string, today: string) {
  let rest = ` ${text} `, day: string | null = null, time: string | null = null
  const cut = (re: RegExp, use: (m: RegExpMatchArray) => boolean | void) => { const m = rest.match(re); if (m && use(m) !== false) rest = rest.replace(m[0], ' ') }
  const clock = (h: number, m: number, half?: string) => {
    if (h > 23 || m > 59) return false
    if (half) { if (h > 12 || h < 1) return false; h = (h % 12) + (half[0].toLowerCase() === 'p' ? 12 : 0) } else if (h >= 1 && h <= 7) h += 12
    time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }
  cut(/\s(?:at\s+|@\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?=[\s,.]|$)/i, (m) => clock(Number(m[1]), Number(m[2] ?? 0), m[3]))
  if (!time) cut(/\s(?:at\s+|@\s*)?(\d{1,2}):(\d{2})(?=[\s,.]|$)/, (m) => clock(Number(m[1]), Number(m[2])))
  if (!time) cut(/\s(?:at|@)\s*(\d{1,2})(?=[\s,.]|$)/i, (m) => clock(Number(m[1]), 0))
  if (!time) cut(/\s(?:at\s+)?noon\b/i, () => { time = '12:00' })
  cut(/\s(?:on\s+)?(\d{4}-\d{2}-\d{2})\b/, (m) => { if (dayOf(toDate(m[1])) !== m[1]) return false; day = m[1] })
  const date = (month: number, d: number) => { const y = toDate(today).getFullYear(); const on = (yy: number) => { const x = new Date(yy, month, d); return x.getMonth() === month ? dayOf(x) : null }; const x = on(y); day = x && x >= today ? x : on(y + 1); return !!day }
  const months = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
  if (!day) cut(new RegExp(`\\s(?:on\\s+)?${months}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'), (m) => date(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), Number(m[2])))
  if (!day) cut(new RegExp(`\\s(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${months}\\b`, 'i'), (m) => date(MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), Number(m[1])))
  if (!day) cut(/\s(day after tomorrow)\b/i, () => { day = addDays(today, 2) })
  if (!day) cut(/\s(tomorrow|tmrw)(?:\s+(?:morning|afternoon|night|evening))?\b/i, () => { day = addDays(today, 1) })
  if (!day) cut(/\s(today|tonight|this (?:morning|afternoon|evening))\b/i, () => { day = today })
  if (!day) cut(/\s(?:on\s+|this\s+)?(next\s+)?(sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?s?(?:\s+(?:morning|afternoon|evening|night))?(?=[\s,.!]|$)/i, (m) => {
    const want = DAYS.findIndex((d) => d.startsWith(m[2].slice(0, 3).toLowerCase()))
    // "sat" and "sun" are also ordinary words, so those need the whole name, "on", or a time beside them.
    if (/^(sun|sat)$/i.test(m[2]) && !/day/i.test(m[0]) && !/\b(on|this|next)\b/i.test(m[0]) && !time) return false
    const ahead = (want - weekday(today) + 7) % 7 || 7
    day = addDays(today, ahead + (m[1] && ahead + ((weekday(today) + 6) % 7) < 7 ? 7 : 0))
  })
  return { day, time, rest: rest.replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,.-]+$/g, '').replace(/\s+(at|on|by|for|the|to)$/i, '').trim() }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const list = (s: string) => s.split(/,|\band\b|&|\+/i).map((x) => x.replace(/^\s*(some|more|a|an|any|the)\s+/i, '').replace(/[.!]+$/, '').trim()).filter(Boolean)

/** A best guess at where a line belongs, from plain word rules. It is always shown before anything is filed. */
export function understand(text: string, c: Context): Understood {
  const line = text.trim().replace(/\s+/g, ' ')
  const { day, time, rest } = readWhen(line, c.today)
  const out = (place: Place, x: Partial<Understood> = {}): Understood => ({ place, title: cap(rest || line), day, time, amount: null, items: [], recipeId: null, dueDay: null, ...x })
  const money = line.match(/\$\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:dollars|bucks|\$)/i)
  const amount = money ? Number((money[1] ?? money[2]).replace(',', '.')) : null
  const plain = (s: string) => s.replace(money?.[0] ?? '', '').replace(/\s+/g, ' ').trim()

  const known = c.recipes.find((r) => line.toLowerCase().includes(r.title.toLowerCase()))
  const dinner = rest.match(/^(?:make|cook|have|let'?s have|try)?\s*(.+?)\s+for (?:dinner|supper)$/i) ?? rest.match(/^(?:dinner|supper):?\s+(?!with)(.+)$/i)
  if (known && (dinner || !ACTION.test(line) || /^(make|cook|have|try)/i.test(line))) return out('meal', { title: known.title, recipeId: known.id })
  if (dinner) return out('meal', { title: cap(dinner[1]) })

  if (amount !== null) {
    const due = line.match(/\b(?:on|by|due)?\s*(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i)
    const dueDay = day ? toDate(day).getDate() : due ? Number(due[1]) : null
    if (/^(spent|paid|bought|cost)\b/i.test(line)) return out('expense', { amount, title: cap(plain(rest).replace(/^(i\s+)?(spent|paid|bought|cost)\s*(on|for)?\s*/i, '').replace(/^(on|for)\s+/i, '') || 'Spending') })
    if (/\b(bill|rent|mortgage|due|subscription|insurance|hydro|internet|phone)\b/i.test(line) || (/^pay\b/i.test(line) && dueDay))
      return out('bill', { amount, dueDay: dueDay && dueDay <= 31 ? dueDay : null, title: cap(plain(due && !day ? rest.replace(due[0], '') : rest).replace(/^pay\s+(the\s+)?/i, '').replace(/\b(is\s+)?due\b/i, '').replace(/\s+(on|by|the)$/i, '').trim() || 'Bill') })
  }
  const shop = rest.match(/^(buy|out of|we'?re out of|we’re out of|i'?m out of|running low on|low on|almost out of|need more)\s+(.+)$/i)
  if (shop) return out('grocery', { items: list(plain(shop[2])).map(cap) })
  const maybe = rest.match(/^(?:we |i )?(?:need|get|grab|pick up)\s+(.+)$/i)
  if (maybe && list(maybe[1]).every((x) => x.split(' ').length <= 4 && aisleOf(x) !== 'Everything else')) return out('grocery', { items: list(maybe[1]).map(cap) })
  const words = list(line)
  if (!day && !time && words.length > 1 && words.every((x) => x.split(' ').length <= 3 && aisleOf(x) !== 'Everything else')) return out('grocery', { items: words.map(cap) })

  if (/^(i\s+|finally\s+|i finally\s+)?(did|finished|managed|remembered|asked for|stood up|made it|got through|survived|rested|ate|drank|went|cleaned|called|handled|completed|showed up)\b/i.test(line) && !time) return out('win', { title: cap(line.replace(/^(i\s+)/i, '')) })
  if (c.partner && new RegExp(`^(tell|thank|remind|ask)\\s+${c.partner.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b`, 'iu').test(line)) return out('note', { title: cap(line.replace(/^(tell|remind|ask)\s+\S+\s*/i, '').replace(/^that\s+/i, '') || line) })

  if (ACTION.test(rest)) return out('task')
  if (time || (day && OCCASION.test(rest))) return out('event')
  if (day) return out('task')
  return out('thought')
}
export const PLACE_NAMES: Record<Place, string> = { task: 'To do', event: 'Calendar', grocery: 'Groceries', bill: 'Bills', expense: 'Spending', meal: 'Dinner plan', win: 'Little wins', note: 'Note for your partner', thought: 'Brain dump' }
