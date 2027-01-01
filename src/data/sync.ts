import type { User } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { dropFocus } from '../lib/focus'
import { authProblem, backend, BackendError, call, returnUrl } from './backend'
import { clearDevice, db, onLocalChange } from './store'
import type { Rec, WireRecord } from './types'

/** `email` is whose data this device holds. It stays set when a session ends, so nobody else's data gets mixed in. */
export type SyncState = {
  email: string | null
  status: 'device' | 'syncing' | 'synced' | 'offline' | 'signed-out'
  /** Set after opening a password reset link. */
  recovering: boolean
  /** Something to tell the person that didn't come from a button they just pressed. */
  notice: string | null
}
let state: SyncState = { email: null, status: 'device', recovering: false, notice: null }
const subs = new Set<() => void>()
const set = (s: Partial<SyncState>) => { state = { ...state, ...s }; subs.forEach((f) => f()) }
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const clearNotice = () => set({ notice: null })

type Owner = { id: string; email: string }
const meta = async <T,>(key: string) => (await db.meta.get(key))?.value as T | undefined

/** Newest edit wins, record by record. */
export async function applyRemote(changes: WireRecord[]) {
  await db.transaction('rw', db.records, async () => {
    for (const c of changes) {
      const mine = await db.records.get(c.id)
      if (mine && mine.updatedAt >= c.updatedAt) continue
      await db.records.put({ id: c.id, kind: c.kind, data: c.data, updatedAt: c.updatedAt, deleted: c.deleted ? 1 : 0, dirty: 0 } as Rec)
    }
  })
}

async function pushAndPull() {
  for (;;) {
    const dirty = await db.records.where('dirty').equals(1).limit(200).toArray()
    const since = (await meta<number>('cursor')) ?? 0
    const res = await call<{ cursor: number; more: boolean; changes: WireRecord[] }>('sync', {
      since, changes: dirty.map((r) => ({ id: r.id, kind: r.kind, data: r.data, updatedAt: r.updatedAt, deleted: !!r.deleted })),
    })
    await db.transaction('rw', db.records, async () => {
      for (const sent of dirty) {
        const now = await db.records.get(sent.id)
        // Edited again while this was in flight: leave it marked, the next round sends it.
        if (now && now.updatedAt === sent.updatedAt) await db.records.update(sent.id, { dirty: 0 })
      }
    })
    await applyRemote(res.changes)
    await db.meta.put({ key: 'cursor', value: res.cursor })
    if (!res.more && dirty.length < 200) return
  }
}

/** Chores finished from someone's own list, waiting to be reported to the household. */
async function reportChores() {
  for (;;) {
    const queue = (await meta<Record<string, boolean>>('chores')) ?? {}
    const [id] = Object.keys(queue)
    if (!id) return
    try { await call('chore_done', { chore: id, is_done: queue[id] }) } catch (e) { if (!(e instanceof BackendError && e.kind === 'refused')) throw e }
    await db.transaction('rw', db.meta, async () => {
      const { [id]: latest, ...rest } = (await meta<Record<string, boolean>>('chores')) ?? {}
      if (latest === queue[id]) await db.meta.put({ key: 'chores', value: rest })
    })
  }
}
export async function queueChore(id: string, done: boolean) {
  await db.transaction('rw', db.meta, async () => db.meta.put({ key: 'chores', value: { ...(await meta<object>('chores')), [id]: done } }))
  void syncNow()
}

let signedIn = false
let running: Promise<void> | null = null
let again = false
export function syncNow(): Promise<void> {
  if (!signedIn) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    try {
      do { again = false; set({ status: 'syncing' }); await pushAndPull(); await reportChores() } while (again)
      set({ status: 'synced' })
    } catch (e) {
      set({ status: e instanceof BackendError && e.kind === 'signed-out' ? 'signed-out' : 'offline' })
    } finally { running = null }
  })()
  return running
}

/** Connects this device's data to the person who just signed in. */
async function attach(user: User) {
  const owner = await meta<Owner>('owner')
  const email = user.email ?? ''
  // Never pour one person's private data into another person's account.
  if (owner && owner.id !== user.id) {
    signedIn = false
    await backend!.auth.signOut({ scope: 'local' })
    set({ email: owner.email, status: 'signed-out', recovering: false, notice: `This device still holds data for ${owner.email}. Sign out of that account first.` })
    return
  }
  if (!owner) {
    await db.transaction('rw', db.records, db.meta, async () => {
      // What was made here before signing in moves into the account.
      await db.records.toCollection().modify({ dirty: 1 })
      // This device's settings are dated to the start of time, so the ones already in the account win.
      await db.records.update('settings', { updatedAt: 1 })
      await db.meta.bulkDelete(['cursor', 'email'])
      await db.meta.put({ key: 'owner', value: { id: user.id, email } })
    })
  } else if (owner.email !== email) await db.meta.put({ key: 'owner', value: { id: user.id, email } })
  signedIn = true
  set({ email })
  await syncNow()
}

let timer: ReturnType<typeof setTimeout> | undefined
export async function startAccounts() {
  if (!backend) return
  let byLink = location.hash.includes('access_token=')
  const problem = new URLSearchParams(location.hash.slice(1)).get('error_code')
  if (problem) { set({ notice: 'That email link has expired or was already used. Ask for a new one.' }); location.hash = 'my-account' }
  const owner = await meta<Owner>('owner')
  if (owner) set({ email: owner.email, status: 'signed-out' })
  backend.auth.onAuthStateChange((event, session) => {
    // Supabase holds a lock during this callback, so anything that talks to it has to wait a beat.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { set({ recovering: true }); location.hash = 'my-account' }
      // After a link in an email, show that it worked.
      if (session && byLink) { byLink = false; location.hash = 'my-account' }
      if (event === 'SIGNED_OUT') { signedIn = false; if (state.email) set({ status: 'signed-out' }) }
      else if (session && (!signedIn || event === 'USER_UPDATED')) void attach(session.user).catch(() => set({ status: 'offline' }))
    }, 0)
  })
  onLocalChange(() => { clearTimeout(timer); timer = setTimeout(syncNow, 1200) })
  addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => void syncNow())
  setInterval(() => { if (!document.hidden) void syncNow() }, 30_000)
}

async function checkOwner(email: string) {
  const owner = await meta<Owner>('owner')
  if (owner && owner.email !== email.trim().toLowerCase()) throw new BackendError(`This device still holds data for ${owner.email}. Sign out of that account first.`, 'refused')
}
/** Returns false when the person has to open a confirmation email first. */
export async function signUp(email: string, password: string) {
  await checkOwner(email)
  const { data, error } = await backend!.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: returnUrl() } })
  authProblem(error)
  return !!data.session
}
export async function signIn(email: string, password: string) {
  await checkOwner(email)
  const { error } = await backend!.auth.signInWithPassword({ email: email.trim(), password })
  authProblem(error)
}
export async function forgotPassword(email: string) {
  const { error } = await backend!.auth.resetPasswordForEmail(email.trim(), { redirectTo: returnUrl() })
  authProblem(error)
}
export async function finishRecovery(password: string) {
  const { error } = await backend!.auth.updateUser({ password })
  authProblem(error)
  set({ recovering: false })
  await backend!.auth.signOut({ scope: 'others' })
}
const confirmPassword = async (password: string) => {
  const { error } = await backend!.auth.signInWithPassword({ email: state.email!, password })
  if (error?.code === 'invalid_credentials') throw new BackendError('That password isn’t right.', 'refused')
  authProblem(error)
}
export async function changePassword(current: string, next: string) {
  await confirmPassword(current)
  const { error } = await backend!.auth.updateUser({ password: next })
  authProblem(error)
  await backend!.auth.signOut({ scope: 'others' })
}
export async function changeEmail(password: string, email: string) {
  await confirmPassword(password)
  const { error } = await backend!.auth.updateUser({ email: email.trim() }, { emailRedirectTo: returnUrl() })
  authProblem(error)
}
export async function signOutOthers() {
  const { error } = await backend!.auth.signOut({ scope: 'others' })
  authProblem(error)
}

export const unsentCount = () => db.records.where('dirty').equals(1).count()
async function forgetDevice() {
  signedIn = false
  clearTimeout(timer)
  await running?.catch(() => undefined)
  await backend!.auth.signOut({ scope: 'local' }).catch(() => undefined)
  set({ email: null, status: 'device', recovering: false, notice: null })
  await clearDevice()
  dropFocus()
}
/** Removes this account's data from the device. Callers warn first when something is unsent. */
export const leave = forgetDevice
export async function deleteAccount(password: string) {
  await confirmPassword(password)
  await call('delete_my_account')
  await forgetDevice()
}
