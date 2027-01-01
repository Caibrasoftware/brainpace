import { useState, type ComponentType } from 'react'
import { CalendarDays, Check, ChefHat, ChevronLeft, ChevronRight, EllipsisVertical, Headphones, Heart, House, ListChecks, MessageCircleHeart, NotebookPen, Plus, Repeat, ShoppingBasket, Sparkles, Star, Wallet, X } from 'lucide-react'
import { useApp, useKitchen, useTaskActions } from '../app-state'
import { Dish } from '../components/Dish'
import { RoutineItems } from '../components/RoutineCard'
import { Safe } from '../components/Safe'
import { LoveDialog } from '../components/LoveDialog'
import { CheckButton, Choice, Dialog } from '../components/ui'
import { add, patch, remove, saveSettings } from '../data/store'
import type { WidgetId } from '../data/types'
import { agendaFor, busyEvening, clashes, weekStart } from '../lib/agenda'
import { bestie } from '../lib/bestie'
import { addDays, friendlyDay, showMinutes, showTime, toDate } from '../lib/dates'
import { suggestDinners } from '../lib/kitchen'
import { lastWeek } from '../lib/listening'
import { cash, monthOf } from '../lib/money'
import { logId, planDay, routinesFor } from '../lib/plan'
import { say, thingWord } from '../lib/words'

type Icon = ComponentType<{ 'aria-hidden'?: boolean }>
interface Def { name: string; icon: Icon; href: string; body: ComponentType }
export const WIDGETS: Record<WidgetId, Def> = {
  priorities: { name: 'Today’s priorities', icon: ListChecks, href: 'today', body: Priorities },
  calendar: { name: 'Calendar overview', icon: CalendarDays, href: 'calendar', body: CalendarWidget },
  dump: { name: 'Brain dump', icon: NotebookPen, href: 'dump', body: Dump },
  home: { name: 'At home', icon: House, href: 'family', body: AtHome },
  together: { name: 'Together', icon: Heart, href: 'together', body: Together },
  dinner: { name: 'Dinner ideas', icon: ChefHat, href: 'kitchen', body: Dinner },
  repeat: { name: 'On repeat', icon: Headphones, href: 'rewind', body: OnRepeat },
  wins: { name: 'Little wins', icon: Star, href: 'rewind', body: Wins },
  bestie: { name: 'A note from Bestie', icon: Sparkles, href: 'bestie-lab', body: Note },
  routine: { name: 'Routine', icon: Repeat, href: 'routines', body: RoutineWidget },
  groceries: { name: 'Groceries', icon: ShoppingBasket, href: 'groceries', body: GroceriesWidget },
  money: { name: 'This month', icon: Wallet, href: 'money', body: MoneyWidget },
}

export function Widget({ id }: { id: WidgetId }) {
  const { settings, toast } = useApp()
  const { name, icon: I, href, body: Body } = WIDGETS[id]
  const [menu, setMenu] = useState(false)
  const shown = settings.dashboard.filter((w) => w.on), at = shown.findIndex((w) => w.id === id)
  const swap = (by: number) => { const other = shown[at + by].id; void saveSettings({ dashboard: settings.dashboard.map((w) => (w.id === id ? shown[at + by] : w.id === other ? shown[at] : w)) }); setMenu(false) }
  return (
    <section className={`widget w-${id}`} aria-labelledby={'w-' + id}>
      <header><span className="tile"><I aria-hidden /></span><h2 id={'w-' + id}><a href={'#' + href}>{say(name)}</a></h2>
        <button type="button" className="icon" aria-label={`Options for ${say(name)}`} onClick={() => setMenu(true)}><EllipsisVertical aria-hidden /></button></header>
      <Safe><Body /></Safe>
      {menu && <Dialog title={say(name)} onClose={() => setMenu(false)}><div className="stack">
        <a className="button" href={'#' + href}>Open the full page</a>
        {at > 0 && <button type="button" onClick={() => swap(-1)}>Move earlier</button>}{at < shown.length - 1 && <button type="button" onClick={() => swap(1)}>Move later</button>}
        <button type="button" onClick={() => { const before = settings.dashboard; void saveSettings({ dashboard: before.map((w) => (w.id === id ? { ...w, on: false } : w)) }); setMenu(false); toast('Hidden. Nothing in it is deleted.', () => void saveSettings({ dashboard: before })) }}>Hide from Home</button></div></Dialog>}
    </section>
  )
}

function Priorities() {
  const { tasks, day, level, openTask, settings } = useApp()
  const { finish, reopen, addTo } = useTaskActions()
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const { visible, held, done } = planDay(tasks, day, level)
  const rows = [...visible, ...done.slice(-2)]
  return <>
    <p>{rows.length ? say('What would make today feel good?') : say('What’s one thing that would make today easier?')}</p>
    {rows.length > 0 && <ul className="lines">{rows.map((t) => { const d = t.status === 'done'; const next = !d && t.steps.find((s) => !s.done); return <li key={t.id} className={d ? 'done' : ''}><CheckButton on={d} label={`${t.title}: mark ${d ? 'not done' : 'done'}`} onClick={() => void (d ? reopen(t) : finish(t))} /><button type="button" className="line" onClick={() => openTask(t.id)}><span>{t.title}</span>{next && <small>Next: {next.title}</small>}</button>{t.time && <small>{showTime(t.time)}</small>}</li> })}</ul>}
    {!visible.length && done.length > 0 && <p>{bestie('allDone', settings.tone, settings.swearing, day)}</p>}
    {held.length > 0 && <p><small>{thingWord(held.length)} out of the way for now. <a href="#today">See {held.length === 1 ? 'it' : 'them'}</a></small></p>}
    {adding ? <form className="inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void addTo(text, day); setText(''); setAdding(false) }}><input autoFocus aria-label="New priority" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit">Add</button></form>
      : <button type="button" className="quiet-add" onClick={() => setAdding(true)}><Plus aria-hidden />{say('Add a priority')}</button>}
  </>
}

const SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
function CalendarWidget() {
  const { all, settings, day, home, openEvent, openTask } = useApp()
  const [from, setFrom] = useState(weekStart(day))
  const [pick, setPick] = useState(day)
  const [view, setView] = useState<'day' | 'week'>('week')
  const on = (d: string) => agendaFor(all, settings, d, home.chores)
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i))
  const items = on(pick), bad = clashes(items)
  const go = (n: number) => { if (view === 'day') { const d = addDays(pick, n); setPick(d); setFrom(weekStart(d)) } else { setFrom(addDays(from, n * 7)); setPick(addDays(pick, n * 7)) } }
  const fmt = (d: string, month = true) => new Intl.DateTimeFormat(undefined, month ? { month: 'short', day: 'numeric' } : { day: 'numeric' }).format(toDate(d))
  const range = view === 'day' ? friendlyDay(pick) : `${fmt(from)} – ${fmt(week[6], week[6].slice(0, 7) !== from.slice(0, 7))}`
  const open = (i: (typeof items)[number]) => { if (i.kind === 'event') openEvent({ id: i.id }); else if (i.kind === 'task') openTask(i.id); else location.hash = { meal: 'kitchen', bill: 'money', chore: 'family' }[i.kind] }
  return <>
    <div className="cal-top"><span>{range}</span><button type="button" className="icon" aria-label="Earlier" onClick={() => go(-1)}><ChevronLeft aria-hidden /></button><button type="button" className="icon" aria-label="Later" onClick={() => go(1)}><ChevronRight aria-hidden /></button>
      <Choice label="Show" hideLabel value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} /></div>
    {view === 'week' && <ol className="days-row">{week.map((d) => { const n = on(d).length; return <li key={d}><button type="button" aria-pressed={d === pick} aria-label={`${friendlyDay(d)}, ${n} ${n === 1 ? 'thing' : 'things'}`} className={d === day ? 'is-today' : ''} onClick={() => setPick(d)}><small>{SHORT[toDate(d).getDay()]}</small><b>{toDate(d).getDate()}</b><i className={n ? 'has' : ''} /></button></li> })}</ol>}
    {items.length ? <ul className="agenda">{items.slice(0, view === 'day' ? 8 : 4).map((i) => <li key={i.key} className={`a-${i.kind}${i.done ? ' done' : ''}`}><button type="button" onClick={() => open(i)}><span>{i.title}{i.detail && <small> {i.detail}</small>}{bad.has(i.key) && <small> overlaps</small>}</span><span>{i.time ? showTime(i.time) : 'Any time'}</span></button></li>)}</ul>
      : <p>{pick === day ? 'Nothing scheduled today.' : 'Nothing scheduled.'}</p>}
    {items.length > 4 && view === 'week' && <p><small><a href="#calendar">{items.length - 4} more</a></small></p>}
    <button type="button" className="quiet-add" onClick={() => openEvent({ day: pick })}><Plus aria-hidden />Add to {friendlyDay(pick).toLowerCase() === 'today' ? 'today' : friendlyDay(pick)}</button>
  </>
}

function Dump() {
  const { thoughts, toast } = useApp()
  const [text, setText] = useState(() => { try { return sessionStorage.getItem('bp-dump') ?? '' } catch { return '' } })
  const keep = (t: string) => { setText(t); try { sessionStorage.setItem('bp-dump', t) } catch { /* the field still works */ } }
  const waiting = thoughts.filter((t) => !t.kept).length
  const save = async () => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
    if (!lines.length) return
    // The field only clears once everything is really saved.
    try { for (const t of lines) await add('thought', { text: t, createdAt: Date.now(), kept: false }); keep(''); toast(say('Saved in Brain dump.')) } catch { toast('That didn’t save. It’s still here, so try again.') }
  }
  return <form onSubmit={(e) => { e.preventDefault(); void save() }}>
    <p>Get it out of your head. Sort it later.</p>
    <textarea rows={4} aria-label={say('Brain dump')} placeholder="What’s floating around up there?" value={text} onChange={(e) => keep(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void save() }} />
    <div className="between"><small>{waiting ? <a href="#dump">{waiting} to sort</a> : 'Just for you'}</small><button type="submit" className="soft" disabled={!text.trim()}>{say('Save thought')}</button></div>
  </form>
}

function AtHome() {
  const { home, tasks } = useApp()
  const name = (id: string | null) => (id === home.me ? (home.members.find((m) => m.id === id)?.name ?? 'You') : home.members.find((m) => m.id === id)?.name ?? 'Anyone')
  const list = [...home.chores].sort((a, b) => Number(a.done) - Number(b.done)).slice(0, 4)
  return <>
    <div className="between"><p>{say('Shared responsibilities')}</p><span className="tag">This week</span></div>
    {list.length ? <ul className="lines">{list.map((c) => <li key={c.id} className={c.done ? 'done' : ''}><CheckButton on={c.done} label={`${c.title}: mark ${c.done ? 'not done' : 'done'}`} onClick={() => { void home.setDone(c, !c.done); const mine = tasks.find((t) => t.choreId === c.id); if (mine) void patch('task', mine.id, c.done ? { status: 'open', closedAt: null } : { status: 'done', closedAt: Date.now() }) }} /><span className="line">{c.title}</span><span className={c.assignee === home.me ? 'tag me' : 'tag'}>{name(c.assignee)}</span></li>)}</ul>
      : <p>Nothing on the list. Add what you’ve agreed on, and who has it.</p>}
    <a className="quiet-add" href="#family"><Plus aria-hidden />{list.length ? 'Add or change' : say('Add a chore')}</a>
  </>
}

function Together() {
  const { settings, home } = useApp()
  const [open, setOpen] = useState<'love' | 'checkin' | null>(null)
  const connected = home.members.find((m) => m.id === home.partner?.connected)?.name
  const who = connected ?? settings.partner
  const unread = home.partner?.notes.filter((n) => !n.mine && !n.seen).length ?? 0
  if (!who) return <><p className="lead">A little closer to someone</p><p>Add a partner to send love or check in, without a big conversation.</p><a className="button soft" href="#together">Set it up</a></>
  return <>
    <p className="lead">A little closer to {who}</p><p>{unread ? <a href="#together">{who} sent you something.</a> : 'No big conversation required.'}</p>
    <div className="buttons"><button type="button" className="soft" onClick={() => setOpen('love')}><Heart aria-hidden />Send love</button><button type="button" onClick={() => setOpen('checkin')}><MessageCircleHeart aria-hidden />Check in</button></div>
    <p><small>A small moment of connection.</small></p>
    {open && <LoveDialog kind={open} onClose={() => setOpen(null)} />}
  </>
}

function Dinner() {
  const { all, recipes, settings, day, level, home, openRecipe, toast } = useApp()
  const kitchen = useKitchen()
  const agenda = agendaFor(all, settings, day, home.chores)
  const planned = all.meal.find((m) => m.day === day)
  const r = planned && recipes.find((x) => x.id === planned.recipeId)
  if (planned) {
    const missing = planned.status === 'planned' ? kitchen.stillNeeds(planned).length : 0
    return <><div className="dinner"><div><p className="eyebrow">{planned.status === 'cooked' ? 'Tonight, done' : 'On the plan tonight'}</p><p className="lead">{planned.title}</p>{r && <p>{r.minutes} min, {r.pans.toLowerCase()}</p>}</div>{r && <Dish recipe={r} />}</div>
      <p>{planned.status === 'cooked' ? 'Made it. That counts.' : missing ? `${missing} ${missing === 1 ? 'thing' : 'things'} to buy first.` : 'You should have everything.'}</p>
      {planned.status === 'planned' && <div className="buttons">{missing > 0 ? <button type="button" className="soft" onClick={() => void kitchen.shopFor([planned])}>Add to groceries</button> : r && <button type="button" className="soft" onClick={() => openRecipe(r.id)}>Open recipe</button>}<button type="button" onClick={() => void kitchen.unplan(planned)}>Change it</button></div>}</>
  }
  const no = settings.declined?.day === day ? settings.declined.ids : []
  const pick = suggestDinners({ recipes, settings, meals: all.meal, pantry: kitchen.pantry, day, level, busy: busyEvening(agenda), skip: no })[0]
  if (!pick) return <><p className="lead">{no.length ? 'That’s every idea for tonight' : 'No ideas that fit'}</p><p>{no.length ? 'Leftovers, toast and takeout all count.' : 'Your food settings rule out every recipe here. Add one of your own, or change them.'}</p><div className="buttons">{no.length > 0 && <button type="button" onClick={() => void saveSettings({ declined: null })}>Start again</button>}<a className="button" href="#recipes">See recipes</a></div></>
  const { recipe, why } = pick
  return <>
    <div className="dinner"><div><p className="eyebrow">Tonight’s pick</p><p className="lead"><button type="button" className="link" onClick={() => openRecipe(recipe.id)}>{recipe.title}</button></p><p>{recipe.minutes} min, {recipe.pans.toLowerCase()}</p></div><Dish recipe={recipe} /></div>
    <p><small>{why}.</small></p>
    <div className="buttons"><button type="button" className="soft" onClick={() => void kitchen.planMeal(recipe, day).then((m) => toast(`${recipe.title} is on for tonight.`, () => void remove('meal', m.id)))}><Check aria-hidden />Yes, please</button><button type="button" onClick={() => void saveSettings({ declined: { day, ids: [...no, recipe.id] } })}><X aria-hidden />Not tonight</button></div>
  </>
}

function OnRepeat() {
  const { all, day } = useApp()
  const week = lastWeek(all.listening)
  const song = all.interest.filter((i) => i.type === 'music' && i.status === 'current').sort((a, b) => b.createdAt - a.createdAt)[0]
  if (!week) return song ? <><p className="number">{song.title}</p><p>On repeat lately</p><a className="quiet-add" href="#rewind">Add your real listening time</a></>
    : <><p>What have you been listening to? Add a song or artist, or bring in your Spotify history.</p><a className="button" href="#rewind">Add some music</a></>
  const most = Math.max(...week.bars.map((b) => b.minutes), 1)
  return <>
    <div className="between"><div><p className="number">{week.minutes >= 60 ? `${Math.floor(week.minutes / 60)}h ` : ''}{week.minutes % 60}m</p><p>{week.until >= addDays(day, -1) ? 'listened this week' : `listened, week to ${friendlyDay(week.until)}`}</p></div>
      <div className="bars" role="img" aria-label={week.bars.map((b) => `${friendlyDay(b.day)}: ${showMinutes(Math.round(b.minutes))}`).join(', ')}>{week.bars.map((b) => <i key={b.day} style={{ height: `${Math.max(6, (b.minutes / most) * 100)}%` }} />)}</div></div>
    {week.top && <p className="strip"><Headphones aria-hidden />Most played: {week.top}</p>}
  </>
}

function Wins() {
  const { all, day, toast } = useApp()
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const since = addDays(day, -6)
  const wins = all.win.filter((w) => w.day >= since).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3)
  return <>
    {wins.length ? <ul className="ticks">{wins.map((w) => <li key={w.id}><Check aria-hidden />{w.text}</li>)}</ul> : <p>Resting, asking for help, drinking some water. It all counts here.</p>}
    {adding ? <form className="inline" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) void add('win', { text: t, day, createdAt: Date.now() }).then(() => toast('Saved. Well done, you.')); setText(''); setAdding(false) }}><input autoFocus aria-label="Your win" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit">Save</button></form>
      : <button type="button" className="quiet-add" onClick={() => setAdding(true)}><Plus aria-hidden />Save a little win</button>}
  </>
}

function Note() {
  const { settings: s, level, day, tasks } = useApp()
  const [n, setN] = useState(0)
  if (s.tone === 'off') return <><p>Bestie is off. Everything else still works.</p><a className="button" href="#bestie-lab">Open Bestie Lab</a></>
  const { visible, done } = planDay(tasks, day, level)
  const moment = level === 'low' ? 'low' : visible.length || !done.length ? 'hello' : 'allDone'
  return <>
    <blockquote>“{bestie(moment, s.tone, s.swearing, `${day}${n}`)}”</blockquote>
    <div className="between"><small><Heart aria-hidden /> In your corner, always.</small><button type="button" className="link" onClick={() => setN(n + 1)}>Another one</button></div>
  </>
}

function RoutineWidget() {
  const { routines, logs, day } = useApp()
  const due = routinesFor(routines.filter((r) => !r.childId), day)
  const r = due.find((x) => !logs.find((l) => l.id === logId(x.id, day))?.finishedAt)
  return r ? <><p className="lead">{r.name}</p><RoutineItems routine={r} /></> : <><p>{due.length ? say('Routines done for today') : say('No routine today')}</p><a className="button" href="#routines">{say('See routines')}</a></>
}
function GroceriesWidget() {
  const { all } = useApp()
  const open = all.grocery.filter((g) => !g.done)
  return <><p>{open.length ? `${open.length} to get` : 'Nothing to get'}</p><ul className="lines">{open.slice(0, 4).map((g) => <li key={g.id}><CheckButton on={false} label={`${g.name}: got it`} onClick={() => void patch('grocery', g.id, { done: true })} /><span className="line">{g.name}</span></li>)}</ul><a className="quiet-add" href="#groceries"><Plus aria-hidden />Open the list</a></>
}
function MoneyWidget() {
  const { all, settings, day } = useApp()
  const m = monthOf(all.money, day.slice(0, 7)), c = settings.currency
  return <><p className="number">{cash(m.out, c)}</p><p>out so far this month</p><p>{m.unpaid.length ? `${m.unpaid.length} ${m.unpaid.length === 1 ? 'bill' : 'bills'} left, ${cash(m.billsLeft, c)}` : 'No bills left to pay.'}</p><a className="quiet-add" href="#money">Open Money</a></>
}
