/** Every saved thing is a record of one kind. Add a module by adding a kind here. */
export type Level = 'low' | 'steady' | 'plenty'
export type Tone = 'off' | 'gentle' | 'direct' | 'unhinged'
export type WidgetId = 'now' | 'routine' | 'dump' | 'week' | 'wins' | 'bestie'

export interface Step { id: string; title: string; done: boolean }

export interface Task {
  title: string
  note: string
  /** 'released' means let go on purpose. It is kept, so it can come back. */
  status: 'open' | 'done' | 'released'
  /** Local date (YYYY-MM-DD), or null for "later". */
  day: string | null
  /** Local time (HH:MM), or null. */
  time: string | null
  minutes: number | null
  /** Still shown on low-capacity days. */
  essential: boolean
  steps: Step[]
  createdAt: number
  closedAt: number | null
  /** Set when this is someone's own copy of a household chore. */
  choreId?: string
}

export interface Thought { text: string; createdAt: number; kept: boolean }

/** `short` items make up the short version of a routine. */
export interface RoutineItem { id: string; title: string; short: boolean }
export interface Routine { name: string; days: number[]; time: string | null; items: RoutineItem[]; createdAt: number }
export interface RoutineLog { routineId: string; name: string; day: string; doneItemIds: string[]; finishedAt: number | null }

export interface FocusLog { taskId: string; title: string; day: string; minutes: number; endedAt: number }

export interface Settings {
  name: string
  welcomed: boolean
  mode: 'regular' | 'rpg'
  realm: 'day' | 'night'
  hero: 'ranger' | 'mage' | 'knight'
  showLevel: boolean
  theme: string
  textSize: 100 | 115 | 130
  density: 'roomy' | 'compact'
  reduceMotion: boolean
  highContrast: boolean
  quiet: boolean
  widgets: { id: WidgetId; on: boolean }[]
  capacity: { day: string; level: Level } | null
  tone: Tone
  swearing: boolean
  remindTasks: boolean
  remindRoutines: boolean
  remindLead: number
  remindMax: number
  quietFrom: string
  quietTo: string
}

export interface KindMap {
  task: Task
  thought: Thought
  routine: Routine
  routineLog: RoutineLog
  focus: FocusLog
  settings: Settings
}
export type Kind = keyof KindMap
export const KINDS: Kind[] = ['task', 'thought', 'routine', 'routineLog', 'focus', 'settings']

/** What travels between devices. */
export interface WireRecord { id: string; kind: Kind; data: unknown; updatedAt: number; deleted: boolean }

export interface Rec<K extends Kind = Kind> {
  id: string
  kind: K
  data: KindMap[K]
  updatedAt: number
  deleted: 0 | 1
  dirty: 0 | 1
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  welcomed: false,
  mode: 'regular',
  realm: 'day',
  hero: 'ranger',
  showLevel: true,
  theme: 'lavender',
  textSize: 100,
  density: 'roomy',
  reduceMotion: false,
  highContrast: false,
  quiet: false,
  widgets: [
    { id: 'now', on: true },
    { id: 'bestie', on: true },
    { id: 'routine', on: true },
    { id: 'dump', on: true },
    { id: 'week', on: true },
    { id: 'wins', on: true },
  ],
  capacity: null,
  tone: 'gentle',
  swearing: false,
  remindTasks: false,
  remindRoutines: false,
  remindLead: 10,
  remindMax: 5,
  quietFrom: '21:00',
  quietTo: '08:00',
}
