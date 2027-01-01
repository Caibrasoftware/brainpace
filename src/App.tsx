import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { CircleEllipsis, Heart, History, House, Plus, Settings as Gear, Smile, Sparkles, Timer, UserRound, UsersRound, Utensils, Wallet } from 'lucide-react'
import { AppContext, recipesOf, type AppState } from './app-state'
import { EventDialog } from './components/EventDialog'
import { RecipeDialog } from './components/RecipeDialog'
import { Safe } from './components/Safe'
import { TopBar } from './components/TopBar'
import { Capture } from './components/Capture'
import { TaskEditor } from './components/TaskEditor'
import { Dialog } from './components/ui'
import { db, useEverything, withDefaults } from './data/store'
import { useSync } from './data/sync'
import { agendaFor, earlier } from './lib/agenda'
import { bestie } from './lib/bestie'
import { daysBetween, today, useToday } from './lib/dates'
import { elapsed, useFocus } from './lib/focus'
import { dueReminders } from './lib/reminders'
import { applyTheme } from './lib/themes'
import { say, setQuestWords } from './lib/words'
import { Scene, Trail } from './components/Scene'
import { useHomeLife } from './data/household'
import { Account } from './pages/Account'
import { Dump } from './pages/Dump'
import { Focus, timer, useTick } from './pages/Focus'
import { Home } from './pages/Home'
import { BestieLab } from './pages/BestieLab'
import { Calendar } from './pages/Calendar'
import { Family } from './pages/Family'
import { Kids } from './pages/Kids'
import { Groceries, Kitchen, Recipes } from './pages/Kitchen'
import { Money } from './pages/Money'
import { Reset, Rewind } from './pages/Rewind'
import { Together } from './pages/Together'
import { Routines } from './pages/Routines'
import { SettingsPage } from './pages/Settings'
import { Tasks } from './pages/Tasks'
import { Today } from './pages/Today'

type Icon = ComponentType<{ 'aria-hidden'?: boolean }>
interface Page { id: string; name: string; icon: Icon; page: ComponentType; /** Pages that share this entry. The first is the entry itself. */ tabs?: { id: string; name: string; page: ComponentType }[]; bar?: boolean }
/** One entry per module. Add one here and it appears in both navigations. */
const PAGES: Page[] = [
  { id: 'home', name: 'Home', icon: House, page: Home, bar: true },
  { id: 'today', name: 'Me', icon: UserRound, page: Today, bar: true, tabs: [{ id: 'today', name: 'Today', page: Today }, { id: 'tasks', name: 'Tasks', page: Tasks }, { id: 'dump', name: 'Brain dump', page: Dump }, { id: 'routines', name: 'Routines', page: Routines }, { id: 'calendar', name: 'Calendar', page: Calendar }] },
  { id: 'family', name: 'Family', icon: UsersRound, page: Family },
  { id: 'together', name: 'Together', icon: Heart, page: Together },
  { id: 'kitchen', name: 'Kitchen', icon: Utensils, page: Kitchen, bar: true, tabs: [{ id: 'kitchen', name: 'Dinners', page: Kitchen }, { id: 'recipes', name: 'Recipes', page: Recipes }, { id: 'groceries', name: 'Groceries', page: Groceries }] },
  { id: 'money', name: 'Money', icon: Wallet, page: Money },
  { id: 'kids', name: 'Kids', icon: Smile, page: Kids },
  { id: 'rewind', name: 'Rewind', icon: History, page: Rewind, tabs: [{ id: 'rewind', name: 'Rewind', page: Rewind }, { id: 'reset', name: 'Reset', page: Reset }] },
  { id: 'bestie-lab', name: 'Bestie Lab', icon: Sparkles, page: BestieLab },
  { id: 'my-settings', name: 'Settings', icon: Gear, page: SettingsPage },
]
/** Reached from the profile menu and links, not the sidebar. */
const EXTRA: Record<string, { name: string; page: ComponentType }> = { 'my-account': { name: 'Account', page: Account }, focus: { name: 'Focus', page: Focus } }
const useHash = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash.slice(1))

const stored = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') } catch { return fallback } }
const store = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage is blocked */ } }

/** Days since someone last looked at BrainPace here. A tab left open in the background doesn't count as a visit. */
function useAway(day: string) {
  const [away, setAway] = useState(0)
  useLayoutEffect(() => {
    const visit = () => {
      if (document.hidden) return
      const gap = daysBetween(stored('bp-seen', day), day)
      if (gap > 0) setAway(gap)
      store('bp-seen', day)
    }
    visit()
    document.addEventListener('visibilitychange', visit)
    return () => document.removeEventListener('visibilitychange', visit)
  }, [day])
  return away
}

function Logo() {
  return <svg className="logo" viewBox="0 0 40 40" aria-hidden><rect width="40" height="40" rx="11" /><path d="M20 8q1.6 10.400 12 12-10.400 1.600-12 12-1.600-10.400-12-12 10.400-1.600 12-12Z" /></svg>
}

export function App() {
  const all = useEverything()
  const settings = useMemo(() => all && withDefaults(all.settings[0]), [all])
  const day = useToday()
  const away = useAway(day)
  const hash = useHash()
  const focus = useFocus()
  const sync = useSync()
  const home = useHomeLife(all, settings, !!sync.email && sync.status !== 'signed-out')
  const [event, setEvent] = useState<{ id?: string; day?: string } | null>(null)
  const [recipe, setRecipe] = useState<string | null>(null)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [more, setMore] = useState(false)
  const [note, setNote] = useState<{ text: string; undo?: () => void; n: number } | null>(null)
  const [broken, setBroken] = useState(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => { db.open().catch(() => setBroken(true)) }, [])
  useLayoutEffect(() => { if (settings) applyTheme(settings) }, [settings])
  useEffect(() => { setMore(false); scrollTo(0, 0); main.current?.focus({ preventScroll: true }) }, [hash])

  const toast = useCallback((text: string, undo?: () => void) => setNote({ text, undo, n: Math.random() }), [])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), note.undo ? 9000 : 5000); return () => clearTimeout(t) }, [note])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'n' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input,textarea,select,dialog')) return
      e.preventDefault(); setCapturing(true)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  setQuestWords(settings?.mode === 'rpg')
  const level = settings?.capacity?.day === day ? settings.capacity.level : 'steady'
  const state = useMemo<AppState | null>(() => (all && settings ? { all, tasks: all.task, thoughts: all.thought, routines: all.routine, logs: all.routineLog, focusLogs: all.focus, recipes: recipesOf(all), home, settings, day, level, away, openTask: setTaskId, openCapture: () => setCapturing(true), openEvent: setEvent, openRecipe: setRecipe, toast } : null),
    [all, settings, home, day, level, away, toast])

  useEffect(() => {
    if (!state) return
    const check = () => {
      const sent = stored<string[]>('bp-sent', []).filter((k) => k.startsWith(today()))
      const finishedRoutines = new Set(state.logs.filter((l) => l.day === state.day && l.finishedAt).map((l) => l.routineId))
      const starts = agendaFor(state.all, state.settings, state.day).flatMap((i) => {
        if (i.done || !i.time || (i.kind !== 'event' && i.kind !== 'meal')) return []
        const need = i.kind === 'event' ? state.all.event.find((e) => e.id === i.id)?.lead ?? 0 : state.recipes.find((r) => r.id === state.all.meal.find((m) => m.id === i.id)?.recipeId)?.minutes ?? 30
        return [{ id: i.id, title: i.kind === 'meal' ? `Start ${i.title}` : i.title, time: earlier(i.time, need) }]
      })
      const due = dueReminders({ ...state, finishedRoutines, sent, starts })
      if (!due.length) return
      store('bp-sent', [...sent, ...due.map((d) => d.key)])
      for (const d of due) {
        const body = bestie(d.kind, state.settings.tone, state.settings.swearing, d.key)
        toast(`${d.title}. ${body}`)
        if ('Notification' in window && Notification.permission === 'granted') {
          const options = { body, icon: import.meta.env.BASE_URL + 'icon-192.png', tag: d.key }
          void navigator.serviceWorker?.getRegistration().then(async (r) => { if (r) await r.showNotification(d.title, options); else new Notification(d.title, options) }).catch(() => undefined)
        }
      }
    }
    check()
    const t = setInterval(check, 20_000)
    return () => clearInterval(t)
  }, [state, toast])

  if (broken) return <main className="stuck"><h1>BrainPace can’t save here</h1><p>This browser is blocking storage, often because of a private window. Open BrainPace in a normal window and it will work.</p></main>
  if (!state) return null

  const extra = EXTRA[hash]
  const current = extra ? undefined : PAGES.find((p) => p.id === hash || p.tabs?.some((t) => t.id === hash)) ?? PAGES[0]
  const tab = current?.tabs?.find((t) => t.id === hash) ?? current?.tabs?.[0]
  const Shown = (extra ?? tab ?? current)!.page
  const inFocus = hash === 'focus'
  const link = (p: Page) => <a key={p.id} href={'#' + p.id} aria-current={p === current ? 'page' : undefined}><p.icon aria-hidden /><span>{say(p.name)}</span></a>
  const editing = state.tasks.find((t) => t.id === taskId)

  return (
    <AppContext.Provider value={state}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <Scene />
      <nav className="side" aria-label="Main">
        <a className="brand" href="#home"><Logo />BrainPace</a>
        <button type="button" className="main" onClick={() => setCapturing(true)} title="Shortcut: N"><Plus aria-hidden />{say('Add something')}</button>
        {PAGES.slice(0, -1).map(link)}<hr />{link(PAGES.at(-1)!)}
        <p className="motto"><Heart aria-hidden />Your life. Your brain. Your pace.</p>
      </nav>
      <div className="mobile-top"><a className="brand" href="#home"><Logo />BrainPace</a><Trail flat /></div>
      <Trail />
      <div className="column"><TopBar title={current?.id === 'home' ? 'My dashboard' : say(extra?.name ?? current!.name)} />
        {current?.tabs && <nav className="tabs" aria-label={say(current.name)}>{current.tabs.map((t) => <a key={t.id} href={'#' + t.id} aria-current={t === tab ? 'page' : undefined} ref={t === tab ? (el) => { el?.scrollIntoView({ inline: 'center', block: 'nearest' }) } : undefined}>{say(t.name)}</a>)}</nav>}
        <main ref={main} tabIndex={-1} id="main"><Safe key={hash}><Shown /></Safe></main>
        <footer className="foot"><span><Heart aria-hidden />A little counts.</span><span>(C) Caibrasoft 2027</span><span>BrainPace / a space of your own</span></footer></div>
      {focus && !inFocus && <FocusBar />}
      <nav className="bottom" aria-label="Main">
        {PAGES.filter((p) => p.bar).slice(0, 2).map(link)}
        <button type="button" className="add" aria-label={say('Add something')} onClick={() => setCapturing(true)}><Plus aria-hidden /></button>
        {link(PAGES.find((p) => p.id === 'kitchen')!)}
        <button type="button" aria-haspopup="dialog" aria-current={current && !current.bar ? 'page' : undefined} onClick={() => setMore(true)}><CircleEllipsis aria-hidden /><span>More</span></button>
      </nav>
      {more && <Dialog title="More" onClose={() => setMore(false)} className="more"><div className="links" onClick={() => setMore(false)}>{PAGES.filter((p) => !p.bar).map(link)}<a href="#my-account"><UserRound aria-hidden /><span>Account</span></a></div></Dialog>}
      {capturing && <Capture onClose={() => setCapturing(false)} />}
      {editing && <TaskEditor key={editing.id} task={editing} onClose={() => setTaskId(null)} />}
      {event && <EventDialog key={event.id ?? 'new'} {...event} onClose={() => setEvent(null)} />}
      {recipe && <RecipeDialog key={recipe} id={recipe} onClose={() => setRecipe(null)} />}
      <div className="toast" role="status">{note && <div key={note.n}><span>{note.text}</span>{note.undo && <button type="button" onClick={() => { note.undo!(); setNote(null) }}>Undo</button>}</div>}</div>
    </AppContext.Provider>
  )
}

function FocusBar() {
  const f = useFocus()
  useTick(!!f?.startedAt)
  return f && <a className="focus-bar" href="#focus"><Timer aria-hidden /><span>{f.title}</span><b>{f.startedAt ? timer(elapsed(f)) : 'Paused'}</b></a>
}
