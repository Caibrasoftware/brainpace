/** Every saved thing is a record of one kind. Add a module by adding a kind here. */
export type Level = 'low' | 'steady' | 'plenty'
export type Tone = 'off' | 'gentle' | 'direct' | 'unhinged'
export type WidgetId = 'priorities' | 'calendar' | 'dump' | 'home' | 'together' | 'dinner' | 'repeat' | 'wins' | 'bestie' | 'routine' | 'groceries' | 'money'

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
export interface Routine { name: string; days: number[]; time: string | null; items: RoutineItem[]; createdAt: number; /** Set when it belongs to a child. */ childId?: string }
export interface RoutineLog { routineId: string; name: string; day: string; doneItemIds: string[]; finishedAt: number | null }

export interface FocusLog { taskId: string; title: string; day: string; minutes: number; endedAt: number }

export interface CalendarEvent {
  title: string; day: string; time: string | null
  repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  /** Names, as typed. */
  who: string; note: string
  /** Minutes needed beforehand, for getting ready or travelling. */
  lead: number
}
export interface Ingredient { name: string; amount: number | null; unit: string }
export type Allergen = 'gluten' | 'dairy' | 'egg' | 'nuts' | 'soy' | 'fish' | 'shellfish' | 'sesame'
export interface Recipe {
  title: string; minutes: number; pans: string; effort: 1 | 2 | 3; serves: number
  /** A rough guess per serving, in the person's own currency. */
  cost: number
  diet: 'vegan' | 'vegetarian' | 'meat' | 'fish'
  contains: Allergen[]
  ingredients: Ingredient[]; steps: string[]
  /** For someone's own recipes: false until they have said what is in it. */
  checked: boolean
}
export interface Meal { recipeId: string; title: string; day: string; serves: number; status: 'planned' | 'cooked' }
/** `manual` items were typed in and are never removed by a change to a meal. */
export interface Grocery { name: string; note: string; done: boolean; manual: boolean; needs: { mealId: string; meal: string; amount: number | null; unit: string }[]; createdAt: number }
export interface Pantry { name: string }
export interface Money {
  type: 'bill' | 'income' | 'expense' | 'goal'
  name: string; amount: number; category: string
  /** Income and expenses happen on a day. Bills are due on a day of the month. */
  day: string | null; dueDay: number | null
  /** Months (YYYY-MM) a bill was paid in. */
  paid: string[]
  saved: number
}
export interface Child { name: string; createdAt: number }
export interface Interest { title: string; type: 'music' | 'show' | 'book' | 'game' | 'hobby' | 'project'; status: 'current' | 'resting' | 'finished'; note: string; createdAt: number }
export interface Win { text: string; day: string; createdAt: number }
/** Something written for a partner. `via` says honestly what happened to it. */
export interface LoveNote { to: string; kind: 'love' | 'checkin'; body: string; day: string; createdAt: number; via: 'copied' | 'sent' }
/** A month of listening, added up on this device from a file the person chose. */
export interface Listening { month: string; days: Record<string, number>; artists: Record<string, number> }
/** The on-device version of a shared chore, for people who aren't in a connected household. */
export interface LocalChore { title: string; assignee: string | null; day: string | null; weekly: boolean; doneOn: string | null; createdAt: number }

export type Topic = 'food' | 'money' | 'together' | 'tasks' | 'kids'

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
  dashboard: { id: WidgetId; on: boolean }[]
  greeting: 'sweet' | 'name' | 'plain'
  /** Subjects Bestie and suggestions leave alone. */
  hush: Topic[]
  dismissed: string[]
  partner: string
  /** Other people at home, by name. */
  people: string[]
  diet: 'any' | 'vegetarian' | 'vegan'
  avoid: Allergen[]
  serves: number
  dinnerTime: string
  declined: { day: string; ids: string[] } | null
  budget: Record<string, number>
  currency: string
  resetOn: string | null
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
  event: CalendarEvent
  recipe: Recipe
  meal: Meal
  grocery: Grocery
  pantry: Pantry
  money: Money
  child: Child
  interest: Interest
  win: Win
  note: LoveNote
  listening: Listening
  chore: LocalChore
}
export type Kind = keyof KindMap
export const KINDS: Kind[] = ['task', 'thought', 'routine', 'routineLog', 'focus', 'settings', 'event', 'recipe', 'meal', 'grocery', 'pantry', 'money', 'child', 'interest', 'win', 'note', 'listening', 'chore']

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
  dashboard: [
    ...(['priorities', 'calendar', 'dump', 'home', 'together', 'dinner', 'repeat', 'wins', 'bestie'] as WidgetId[]).map((id) => ({ id, on: true })),
    ...(['routine', 'groceries', 'money'] as WidgetId[]).map((id) => ({ id, on: false })),
  ],
  greeting: 'sweet',
  hush: [],
  dismissed: [],
  partner: '',
  people: [],
  diet: 'any',
  avoid: [],
  serves: 2,
  dinnerTime: '18:30',
  declined: null,
  budget: {},
  currency: 'CAD',
  resetOn: null,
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
