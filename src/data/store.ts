import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS, KINDS, type Kind, type KindMap, type Rec, type Settings, type Task } from './types'

/** Everything is saved on the device first. Sync (sync.ts) copies it to an account when there is one. */
class Store extends Dexie {
  records!: Table<Rec, string>
  meta!: Table<{ key: string; value: unknown }, string>
  constructor() {
    super('brainpace')
    this.version(1).stores({ records: 'id, kind, dirty', meta: 'key' })
  }
}
export const db = new Store()

const listeners = new Set<() => void>()
/** Called after each local change. */
export const onLocalChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
const changed = () => listeners.forEach((fn) => fn())

/** crypto.randomUUID only exists on https and localhost, so a phone on home Wi-Fi would not have it. */
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Always later than the version being replaced, even if this device's clock runs behind. */
const stamp = (before?: Rec) => Math.max(Date.now(), (before?.updatedAt ?? 0) + 1)

async function write<K extends Kind>(kind: K, id: string, next: (current: KindMap[K] | undefined) => KindMap[K] | undefined, deleted: 0 | 1 = 0) {
  await db.transaction('rw', db.records, async () => {
    const before = (await db.records.get(id)) as Rec<K> | undefined
    const data = next(before && !before.deleted ? before.data : undefined)
    if (data === undefined) return
    await db.records.put({ id, kind, data, updatedAt: stamp(before), deleted, dirty: 1 })
  })
  changed()
}

export const put = <K extends Kind>(kind: K, id: string, data: KindMap[K]) => write(kind, id, () => data)
export const patch = <K extends Kind>(kind: K, id: string, change: Partial<KindMap[K]> | ((now: KindMap[K]) => Partial<KindMap[K]>)) =>
  write(kind, id, (now) => (now ? { ...now, ...(typeof change === 'function' ? change(now) : change) } : undefined))
/** Deletion leaves a marker so other devices delete it too. The content itself is dropped. */
export const remove = (kind: Kind, id: string) => write(kind, id, () => ({}) as never, 1)

export async function add<K extends Kind>(kind: K, data: KindMap[K]) {
  const id = newId()
  await put(kind, id, data)
  return id
}

export const newTask = (title: string, extra: Partial<Task> = {}): Task => ({
  title: title.trim(), note: '', status: 'open', day: null, time: null, minutes: null,
  essential: false, steps: [], createdAt: Date.now(), closedAt: null, ...extra,
})

export type Item<K extends Kind> = KindMap[K] & { id: string }

export const rawLog = async (id: string) => { const r = await db.records.get(id); return r && !r.deleted ? r : undefined }

export const withDefaults = (saved?: Partial<Settings>): Settings => {
  const s = { ...DEFAULT_SETTINGS, ...saved }
  const missing = DEFAULT_SETTINGS.dashboard.filter((w) => !s.dashboard.some((x) => x.id === w.id))
  return missing.length ? { ...s, dashboard: [...s.dashboard, ...missing] } : s
}
export type Everything = { [K in Kind]: Item<K>[] }
/** Every saved thing, by kind, kept live. Undefined only while the first read is running. */
export const useEverything = () => useLiveQuery(async () => {
  const all = Object.fromEntries(KINDS.map((k) => [k, [] as unknown[]])) as unknown as Everything
  // Kinds from a newer version are left alone.
  for (const r of await db.records.toArray()) if (!r.deleted) (all[r.kind] as unknown[] | undefined)?.push({ ...r.data, id: r.id })
  return all
})
export const getSettings = async () => {
  const row = await db.records.get('settings')
  return withDefaults(row && !row.deleted ? (row.data as Settings) : undefined)
}
export const useSettings = () => useLiveQuery(getSettings)
export const saveSettings = (change: Partial<Settings>) => write('settings', 'settings', (now) => ({ ...withDefaults(now), ...change }))

export async function exportAll() {
  const rows = await db.records.toArray()
  return {
    app: 'BrainPace', version: 1, exportedAt: new Date().toISOString(),
    records: rows.filter((r) => !r.deleted).map(({ id, kind, data }) => ({ id, kind, data })),
  }
}

/** The fields the screens can't do without, so a damaged file can't break the app. */
const SHAPE: Record<Kind, (d: Record<string, unknown>) => boolean> = {
  task: (d) => typeof d.title === 'string' && Array.isArray(d.steps) && ['open', 'done', 'released'].includes(d.status as string),
  thought: (d) => typeof d.text === 'string',
  routine: (d) => typeof d.name === 'string' && Array.isArray(d.days) && Array.isArray(d.items),
  routineLog: (d) => typeof d.day === 'string' && Array.isArray(d.doneItemIds),
  focus: (d) => typeof d.title === 'string' && typeof d.minutes === 'number',
  settings: (d) => d.dashboard === undefined || Array.isArray(d.dashboard),
  event: (d) => typeof d.title === 'string' && typeof d.day === 'string',
  recipe: (d) => typeof d.title === 'string' && Array.isArray(d.ingredients) && Array.isArray(d.steps) && Array.isArray(d.contains),
  meal: (d) => typeof d.recipeId === 'string' && typeof d.day === 'string',
  grocery: (d) => typeof d.name === 'string' && Array.isArray(d.needs),
  pantry: (d) => typeof d.name === 'string',
  money: (d) => typeof d.name === 'string' && typeof d.amount === 'number' && Array.isArray(d.paid),
  child: (d) => typeof d.name === 'string',
  interest: (d) => typeof d.title === 'string',
  win: (d) => typeof d.text === 'string' && typeof d.day === 'string',
  note: (d) => typeof d.body === 'string',
  listening: (d) => !!d.days && !!d.artists,
  chore: (d) => typeof d.title === 'string',
}

/** Adds what is in the file. Items with the same id are replaced; nothing else is touched. */
export async function importAll(file: unknown) {
  const f = file as { app?: string; records?: { id?: unknown; kind?: unknown; data?: unknown }[] }
  if (f?.app !== 'BrainPace' || !Array.isArray(f.records)) throw new Error("That file isn't a BrainPace export.")
  const ok = f.records.every((r) => typeof r?.id === 'string' && KINDS.includes(r.kind as Kind) && !!r.data && typeof r.data === 'object' && SHAPE[r.kind as Kind](r.data as Record<string, unknown>))
  if (!ok) throw new Error('That export is damaged, so nothing was imported.')
  await db.transaction('rw', db.records, async () => {
    for (const r of f.records!) {
      const before = await db.records.get(r.id as string)
      await db.records.put({ id: r.id as string, kind: r.kind as Kind, data: r.data as never, updatedAt: stamp(before), deleted: 0, dirty: 1 })
    }
  })
  changed()
  return f.records.length
}

export async function clearDevice() {
  await db.transaction('rw', db.records, db.meta, async () => { await db.records.clear(); await db.meta.clear() })
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('bp-')) localStorage.removeItem(k) } catch { /* storage is blocked */ }
}
