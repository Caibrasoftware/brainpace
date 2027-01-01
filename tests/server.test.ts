import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from './support/database'

let d: Awaited<ReturnType<typeof openDatabase>>
let a: string, b: string, c: string
beforeEach(async () => { d = await openDatabase(); [a, b, c] = [await d.addUser('a@x.co'), await d.addUser('b@x.co'), await d.addUser('c@x.co')] })

const rec = (id: string, updatedAt: number, text = id, deleted = false) => ({ id, kind: 'thought', data: { text }, updatedAt, deleted })
const sync = (who: string | null, changes: unknown[] = [], since = 0) => d.rpc(who, 'sync', { since, changes })

describe('private data', () => {
  it('needs an account', async () => { await expect(sync(null)).rejects.toThrow(/permission denied/) })
  it('cannot be read or written except through the functions', async () => {
    await sync(a, [rec('x', 1)])
    for (const t of ['records', 'sync_state', 'households', 'household_members', 'household_invites', 'chores', 'notes'])
      for (const who of [a, null]) await expect(d.as(who, (q) => q(`select * from public.${t}`)), t).rejects.toThrow(/permission denied/)
  })
  it('offers signed-in people only the intended functions, and strangers none', async () => {
    const list = async (role: string) => (await d.db.query<{ n: string }>(`select proname n from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('${role}', oid, 'execute') order by 1`)).rows.map((r) => r.n)
    expect(await list('anon')).toEqual([])
    expect(await list('authenticated')).toEqual(['chore_delete', 'chore_done', 'chore_save', 'delete_my_account', 'household_create', 'household_get', 'household_invite', 'household_join', 'household_leave', 'household_remove', 'me', 'note_send', 'notes_seen', 'partner_choose', 'partner_get', 'sync'])
  })
  it('keeps people apart, even when items share an id', async () => {
    await sync(a, [rec('same', 5, 'private to a')])
    expect((await sync(b)).changes).toEqual([])
    await sync(b, [rec('same', 9, 'b')])
    expect((await sync(a)).changes[0].data.text).toBe('private to a')
  })
  it('keeps the newest edit and returns it to a device that pushed an older one', async () => {
    await sync(a, [rec('x', 10, 'new')])
    expect((await sync(a, [rec('x', 5, 'old')])).changes[0].data.text).toBe('new')
  })
  it('sends only what changed since last time, in pages', async () => {
    for (let p = 0; p < 3; p++) await sync(a, Array.from({ length: 200 }, (_, i) => rec(`r${p}-${i}`, 1)), 600)
    const first = await sync(a)
    expect([first.changes.length, first.more]).toEqual([500, true])
    const rest = await sync(a, [], first.cursor)
    expect([rest.changes.length, rest.more]).toEqual([100, false])
    expect((await sync(a, [], rest.cursor)).cursor).toBe(rest.cursor)
  })
  it('passes deletions on without their content, and refuses nonsense', async () => {
    await sync(a, [rec('x', 1, 'secret', true)])
    expect((await sync(a)).changes[0]).toMatchObject({ deleted: true, data: {} })
    await expect(sync(a, [{ ...rec('y', 1), kind: 'not a kind!' }])).rejects.toThrow()
    await expect(sync(a, Array.from({ length: 201 }, (_, i) => rec(`${i}`, 1)))).rejects.toThrow()
  })
})

describe('households', () => {
  const chore = '00000000-0000-4000-8000-000000000001'
  const start = async () => { await d.rpc(a, 'household_create', { household_name: 'Home', my_name: 'Ann' }); const invite = await d.rpc(a, 'household_invite'); await d.rpc(b, 'household_join', { invite: invite.toLowerCase().replace(/(.{5})/, '$1-'), my_name: 'Ben' }); return invite }
  const get = (who: string) => d.rpc(who, 'household_get')
  const save = (who: string, title: string, assignee: string | null = null) => d.rpc(who, 'chore_save', { chore, chore_title: title, chore_assignee: assignee, chore_day: null, chore_weekly: false })

  it('lets someone in once per code', async () => {
    const invite = await start()
    expect((await get(b)).members.map((m: any) => m.name)).toEqual(['Ann', 'Ben'])
    await expect(d.rpc(c, 'household_join', { invite, my_name: 'Cy' })).rejects.toThrow(/wrong, used or expired/)
    expect(await get(c)).toBeNull()
  })
  it('refuses expired codes', async () => {
    await d.rpc(a, 'household_create', { household_name: 'Home', my_name: 'Ann' })
    const invite = await d.rpc(a, 'household_invite')
    await d.db.exec(`update public.household_invites set expires_at = now() - interval '1 second'`)
    await expect(d.rpc(b, 'household_join', { invite, my_name: 'Ben' })).rejects.toThrow(/expired/)
  })
  it('shares a chore’s title, person, day and status, and nothing else', async () => {
    await start(); await save(a, 'Kitchen', b); await d.rpc(b, 'chore_done', { chore, is_done: true })
    expect((await get(a)).chores).toEqual([{ id: chore, title: 'Kitchen', assignee: b, day: null, weekly: false, done: true }])
  })
  it('keeps outsiders away from chores, even when they know the id', async () => {
    await start(); await save(a, 'Kitchen')
    await expect(d.rpc(c, 'chore_done', { chore, is_done: true })).rejects.toThrow(/not in a household/)
    await d.rpc(c, 'household_create', { household_name: 'Other', my_name: 'Cy' })
    await d.rpc(c, 'chore_done', { chore, is_done: true }); await d.rpc(c, 'chore_delete', { chore }); await save(c, 'Taken over')
    expect((await get(a)).chores[0]).toMatchObject({ title: 'Kitchen', done: false })
    await expect(save(a, 'x', c)).rejects.toThrow(/not in your household/)
    await expect(d.rpc(c, 'household_remove', { member: b })).rejects.toThrow(/not in your household/)
  })
  it('lets only the owner invite and remove', async () => {
    await start()
    await expect(d.rpc(b, 'household_invite')).rejects.toThrow(/Only the household owner/)
    await expect(d.rpc(b, 'household_remove', { member: a })).rejects.toThrow(/Only the household owner/)
    await d.rpc(a, 'household_remove', { member: b })
    expect(await get(b)).toBeNull()
  })
  it('passes ownership on, and ends with the last person', async () => {
    await start(); await save(a, 'Kitchen', a)
    await d.rpc(a, 'household_leave')
    expect(await get(b)).toMatchObject({ role: 'owner', chores: [{ assignee: null }] })
    await d.rpc(b, 'household_leave')
    expect((await d.db.query('select 1 from public.households')).rows).toEqual([])
  })
  it('erases everything of someone’s when they delete their account', async () => {
    await start(); await sync(a, [rec('x', 1)])
    await d.rpc(a, 'delete_my_account')
    expect((await d.db.query('select 1 from public.records')).rows).toEqual([])
    expect((await d.db.query<{ email: string }>('select email from auth.users order by 1')).rows.map((r) => r.email)).toEqual(['b@x.co', 'c@x.co'])
    expect((await get(b)).role).toBe('owner')
  })
  it('opens weekly chores again each Monday', async () => {
    await start(); await d.rpc(a, 'chore_save', { chore, chore_title: 'Bins', chore_assignee: null, chore_day: null, chore_weekly: true })
    await d.rpc(a, 'chore_done', { chore, is_done: true })
    expect((await get(a)).chores[0].done).toBe(true)
    await d.db.exec(`update public.chores set done_at = date_trunc('week', now()) - interval '1 minute'`)
    expect((await get(a)).chores[0].done).toBe(false)
  })
  it('passes notes only between two people who chose each other', async () => {
    await start()
    const send = (who: string, body: string, n: number) => d.rpc(who, 'note_send', { note: `00000000-0000-4000-8000-00000000000${n}`, note_kind: 'love', note_body: body })
    await d.rpc(a, 'partner_choose', { member: b })
    await expect(send(a, 'hi', 1)).rejects.toThrow(/was not sent/)
    expect(await d.rpc(b, 'partner_get')).toMatchObject({ connected: null, askedBy: [a], notes: [] })
    await d.rpc(b, 'partner_choose', { member: a })
    await send(a, 'hi', 2)
    expect((await d.rpc(b, 'partner_get')).notes).toMatchObject([{ body: 'hi', mine: false, seen: false }])
    await d.rpc(b, 'notes_seen')
    expect((await d.rpc(a, 'partner_get')).notes).toMatchObject([{ mine: true, seen: true }])
    // A third person in the same household sees nothing, and can't choose their way in.
    const code = await d.rpc(a, 'household_invite'); await d.rpc(c, 'household_join', { invite: code, my_name: 'Cy' }); await d.rpc(c, 'partner_choose', { member: a })
    expect(await d.rpc(c, 'partner_get')).toMatchObject({ connected: null, notes: [] })
    await expect(send(c, 'hi', 3)).rejects.toThrow(/was not sent/)
    await d.rpc(b, 'partner_choose', { member: null })
    expect((await d.rpc(a, 'partner_get')).notes).toEqual([])
    await expect(send(a, 'hi', 4)).rejects.toThrow(/was not sent/)
  })
})
