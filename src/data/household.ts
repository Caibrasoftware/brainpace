import { useCallback, useEffect, useMemo, useState } from 'react'
import { today } from '../lib/dates'
import { weekStart, type SharedChore } from '../lib/agenda'
import { backend, call } from './backend'
import { add, patch, remove, type Everything } from './store'
import { queueChore } from './sync'
import type { Settings } from './types'

export interface Household { id: string; name: string; me: string; role: 'owner' | 'member'; members: { id: string; name: string; role: 'owner' | 'member' }[]; chores: SharedChore[] }
export interface Partner { chosen: string | null; connected: string | null; askedBy: string[]; notes: { id: string; mine: boolean; kind: 'love' | 'checkin'; body: string; at: string; seen: boolean }[] }
type Member = { id: string; name: string }

/**
 * Home life, from wherever it is kept. In a connected household it is the shared copy on the server.
 * Otherwise it is a private list on this device, with the same screens and the same shape.
 */
export interface HomeLife {
  shared: boolean
  me: string
  members: Member[]
  chores: SharedChore[]
  household: Household | null | undefined
  partner: Partner | null
  error: string
  save(c: Omit<SharedChore, 'id' | 'done'> & { id?: string }): Promise<boolean>
  setDone(c: SharedChore, done: boolean): Promise<boolean>
  drop(c: SharedChore): Promise<boolean>
  act(name: string, args?: Record<string, unknown>): Promise<boolean>
}
export const ME = 'me'

export function useHomeLife(all: Everything | undefined, settings: Settings | undefined, signedIn: boolean): HomeLife {
  const on = !!backend && signedIn
  const [household, setHousehold] = useState<Household | null | undefined>()
  const [partner, setPartner] = useState<Partner | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      const home = await call<Household | null>('household_get')
      setHousehold(home)
      setPartner(home ? await call<Partner>('partner_get') : null)
      setError('')
    } catch (e) { setError((e as Error).message) }
  }, [])
  useEffect(() => {
    if (!on) { setHousehold(undefined); setPartner(null); setError(''); return }
    void load()
    const look = () => { if (!document.hidden) void load() }
    const t = setInterval(look, 20_000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [on, load])

  return useMemo(() => {
    const act = async (name: string, args?: Record<string, unknown>) => {
      try { await call(name, args); await load(); return true } catch (e) { setError((e as Error).message); return false }
    }
    if (on && household) return {
      shared: true, me: household.me, members: household.members, chores: household.chores, household, partner, error, act,
      save: (c) => act('chore_save', { chore: c.id ?? uuid(), chore_title: c.title, chore_assignee: c.assignee, chore_day: c.day, chore_weekly: c.weekly }),
      async setDone(c, done) {
        // Shown at once. If it can't be sent now it waits in the queue, and goes with the next sync.
        setHousehold((h) => h && { ...h, chores: h.chores.map((x) => (x.id === c.id ? { ...x, done } : x)) })
        await queueChore(c.id, done)
        return true
      },
      drop: (c) => act('chore_delete', { chore: c.id }),
    }
    const people = settings?.people ?? []
    const start = weekStart(today())
    return {
      shared: false, me: ME, members: [{ id: ME, name: settings?.name || 'You' }, ...people.map((name) => ({ id: name, name }))],
      chores: (all?.chore ?? []).map((c) => ({ id: c.id, title: c.title, assignee: c.assignee, day: c.day, weekly: c.weekly, done: !!c.doneOn && (!c.weekly || c.doneOn >= start) })).sort((a, b) => Number(a.done) - Number(b.done)),
      household: on ? household : undefined, partner: null, error, act,
      async save({ id, ...c }) { if (id) await patch('chore', id, c); else await add('chore', { ...c, doneOn: null, createdAt: Date.now() }); return true },
      async setDone(c, done) { await patch('chore', c.id, { doneOn: done ? today() : null }); return true },
      async drop(c) { await remove('chore', c.id); return true },
    }
  }, [on, household, partner, error, all, settings, load])
}

/** Moves the on-device list into the household that was just joined. People who aren't in it become "Anyone". */
export async function shareChores(all: Everything, home: HomeLife) {
  for (const { id, ...c } of all.chore) {
    const assignee = c.assignee === ME ? home.me : home.members.find((m) => m.name === c.assignee)?.id ?? null
    if (await home.save({ id: toUuid(id), title: c.title, assignee, day: c.day, weekly: c.weekly })) await remove('chore', id)
  }
}
const toUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
/** A UUID that also works on plain http, where crypto.randomUUID is missing. */
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  return toUuid(Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''))
}
