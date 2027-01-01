import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { Brain, CircleEllipsis, CircleUserRound, HousePlus, CircleCheck, House, ListTodo, Plus, Repeat, Settings as Gear, Sun, Timer } from 'lucide-react'
import { AppContext, type AppState } from './app-state'
import { Capture } from './components/Capture'
import { TaskEditor } from './components/TaskEditor'
import { Dialog } from './components/ui'
import { db, useAll, useSettings } from './data/store'
import { useSync } from './data/sync'
import { bestie } from './lib/bestie'
import { daysBetween, today, useToday } from './lib/dates'
import { elapsed, useFocus } from './lib/focus'
import { dueReminders } from './lib/reminders'
import { applyTheme } from './lib/themes'
import { say, setQuestWords } from './lib/words'
import { Scene, Trail } from './components/Scene'
import { backend } from './data/backend'
import { Account } from './pages/Account'
import { Dump } from './pages/Dump'
import { Focus, timer, useTick } from './pages/Focus'
import { Home } from './pages/Home'
import { Household } from './pages/Household'
import { Progress } from './pages/Progress'
import { Routines } from './pages/Routines'
import { SettingsPage } from './pages/Settings'
import { Tasks } from './pages/Tasks'
import { Today } from './pages/Today'

type Icon = ComponentType<{ 'aria-hidden'?: boolean }>
/** One entry per module. Add a page here and it appears in both navigations. */
const PAGES: { id: string; name: string; icon: Icon; page: ComponentType; bar?: boolean }[] = [
  { id: 'home', name: 'Home', icon: House, page: Home, bar: true },
  { id: 'today', name: 'Today', icon: Sun, page: Today, bar: true },
  { id: 'dump', name: 'Brain dump', icon: Brain, page: Dump, bar: true },
  { id: 'tasks', name: 'Tasks', icon: ListTodo, page: Tasks },
  { id: 'routines', name: 'Routines', icon: Repeat, page: Routines },
  { id: 'progress', name: 'Progress', icon: CircleCheck, page: Progress },
  // Households need accounts, so the page only exists where accounts do.
  ...(backend ? [{ id: 'household', name: 'Household', icon: HousePlus, page: Household }] : []),
  { id: 'my-account', name: 'Account', icon: CircleUserRound, page: Account },
  { id: 'my-settings', name: 'Settings', icon: Gear, page: SettingsPage },
]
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
  return <svg className="logo" viewBox="0 0 44 28" aria-hidden><path d="M3 22C9 22 9 6 16 6s7 17 14 17 6-12 11-12" /><circle cx="16" cy="6" r="5" /></svg>
}

export function App() {
  const settings = useSettings()
  const tasks = useAll('task'), thoughts = useAll('thought'), routines = useAll('routine'), logs = useAll('routineLog'), focusLogs = useAll('focus')
  const day = useToday()
  const away = useAway(day)
  const hash = useHash()
  const focus = useFocus()
  const sync = useSync()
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

  const ready = settings && tasks && thoughts && routines && logs && focusLogs
  setQuestWords(settings?.mode === 'rpg')
  const level = settings?.capacity?.day === day ? settings.capacity.level : 'steady'
  const state = useMemo<AppState | null>(() => (ready ? { tasks, thoughts, routines, logs, focusLogs, settings, day, level, away, openTask: setTaskId, openCapture: () => setCapturing(true), toast } : null),
    [ready, tasks, thoughts, routines, logs, focusLogs, settings, day, level, away, toast])

  useEffect(() => {
    if (!state) return
    const check = () => {
      const sent = stored<string[]>('bp-sent', []).filter((k) => k.startsWith(today()))
      const finishedRoutines = new Set(state.logs.filter((l) => l.day === state.day && l.finishedAt).map((l) => l.routineId))
      const due = dueReminders({ ...state, finishedRoutines, sent })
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

  const current = PAGES.find((p) => p.id === hash) ?? PAGES[0]
  const inFocus = hash === 'focus'
  const Page = inFocus ? Focus : current.page
  const link = (p: (typeof PAGES)[number]) => <a key={p.id} href={'#' + p.id} aria-current={!inFocus && p === current ? 'page' : undefined}><p.icon aria-hidden /><span>{say(p.name)}</span></a>
  const editing = state.tasks.find((t) => t.id === taskId)

  return (
    <AppContext.Provider value={state}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <Scene />
      <nav className="side" aria-label="Main">
        <a className="brand" href="#home"><Logo />BrainPace</a>
        <button type="button" className="main" onClick={() => setCapturing(true)} title="Shortcut: N"><Plus aria-hidden />{say('Add something')}</button>
        {PAGES.map(link)}
        {sync.email && <p className="side-note">{{ device: '', syncing: 'Syncing…', synced: 'In sync', offline: 'Offline, saved here', 'signed-out': 'Signed out' }[sync.status]}</p>}
      </nav>
      <div className="mobile-top"><a className="brand" href="#home"><Logo />BrainPace</a><Trail flat /></div>
      <Trail />
      <div className="column"><main ref={main} tabIndex={-1} id="main"><Page /></main><footer className="foot">(C) Caibrasoft 2027</footer></div>
      {focus && !inFocus && <FocusBar />}
      <nav className="bottom" aria-label="Main">
        {link(PAGES[0])}{link(PAGES[1])}
        <button type="button" className="add" aria-label={say('Add something')} onClick={() => setCapturing(true)}><Plus aria-hidden /></button>
        {link(PAGES[2])}
        <button type="button" aria-haspopup="dialog" aria-current={!inFocus && !current.bar ? 'page' : undefined} onClick={() => setMore(true)}><CircleEllipsis aria-hidden /><span>More</span></button>
      </nav>
      {more && <Dialog title="More" onClose={() => setMore(false)} className="more"><div className="links" onClick={() => setMore(false)}>{PAGES.filter((p) => !p.bar).map(link)}</div></Dialog>}
      {capturing && <Capture onClose={() => setCapturing(false)} />}
      {editing && <TaskEditor key={editing.id} task={editing} onClose={() => setTaskId(null)} />}
      <div className="toast" role="status">{note && <div key={note.n}><span>{note.text}</span>{note.undo && <button type="button" onClick={() => { note.undo!(); setNote(null) }}>Undo</button>}</div>}</div>
    </AppContext.Provider>
  )
}

function FocusBar() {
  const f = useFocus()
  useTick(!!f?.startedAt)
  return f && <a className="focus-bar" href="#focus"><Timer aria-hidden /><span>{f.title}</span><b>{f.startedAt ? timer(elapsed(f)) : 'Paused'}</b></a>
}
