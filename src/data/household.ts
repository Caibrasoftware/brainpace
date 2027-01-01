import { useCallback, useEffect, useState } from 'react'
import { call } from './backend'

export interface Chore { id: string; title: string; assignee: string | null; day: string | null; done: boolean }
export interface Household { id: string; name: string; me: string; role: 'owner' | 'member'; members: { id: string; name: string; role: 'owner' | 'member' }[]; chores: Chore[] }

/** The household as the server has it. Undefined while loading, null when there isn't one. */
export function useHousehold(on: boolean) {
  const [home, setHome] = useState<Household | null | undefined>()
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try { setHome(await call<Household | null>('household_get')); setError('') } catch (e) { setError((e as Error).message) }
  }, [])
  useEffect(() => {
    if (!on) return
    void load()
    const look = () => { if (!document.hidden) void load() }
    const t = setInterval(look, 20_000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [on, load])
  /** Runs a change, then shows the result. Errors are shown on the page, not thrown. */
  const act = async (name: string, args?: Record<string, unknown>) => {
    try { await call(name, args); await load(); return true } catch (e) { setError((e as Error).message); return false }
  }
  return { home, error, act }
}
/** A UUID that also works on plain http, where crypto.randomUUID is missing. */
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
