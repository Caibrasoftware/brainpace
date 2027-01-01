import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'

/** Real PostgreSQL in memory, with just enough of Supabase around it to run our migrations as they are. */
export async function openDatabase() {
  const db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text, confirmed boolean default false);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    -- Supabase grants new tables and functions to both roles by default. Copy that, so a missing revoke shows up here.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`)
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))

  const as = <T>(user: string | null, run: (q: (sql: string, args?: unknown[]) => Promise<T[]>) => Promise<unknown>) => db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [user ?? ''])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return run(async (sql, args) => (await tx.query<T>(sql, args)).rows)
  })
  /** What PostgREST does for POST /rpc/name. */
  const rpc = async (user: string | null, name: string, args: Record<string, unknown> = {}) => {
    if (!/^\w+$/.test(name) || Object.keys(args).some((k) => !/^\w+$/.test(k))) throw new Error('bad name')
    const keys = Object.keys(args)
    return as<{ out: unknown }>(user, async (q) => (await q(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as out`,
      keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))))[0].out) as Promise<any>
  }
  const addUser = async (email: string, password = '') => (await db.query<{ id: string }>('insert into auth.users (email, password) values ($1, $2) returning id', [email, password])).rows[0].id
  return { db, as, rpc, addUser }
}
