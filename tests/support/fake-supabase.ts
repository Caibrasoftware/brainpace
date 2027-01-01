import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { openDatabase } from './database'

/** Stands in for Supabase in browser tests: its sign-in endpoints, over a real database running our real SQL. */
const d = await openDatabase()
const refresh = new Map<string, string>()
let lastLink = ''

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
const find = async (where: string, v: unknown) => (await d.db.query<any>(`select * from auth.users where ${where} = $1`, [v])).rows[0]
const shown = (u: any) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() })
const session = (u: any) => {
  const exp = Math.floor(Date.now() / 1000) + 3600, refresh_token = randomUUID()
  refresh.set(refresh_token, u.id)
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated', session_id: refresh_token })}.sig`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token, user: shown(u) }
}
const link = (to: string, u: any, type: string) => { const s = session(u); lastLink = `${to}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=3600&refresh_token=${s.refresh_token}&token_type=bearer&type=${type}` }

createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://x')
  const send = (status: number, body?: unknown) => { res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }); res.end(body === undefined ? '' : JSON.stringify(body)) }
  const no = (status: number, code: string) => send(status, { code, error_code: code, msg: code })
  if (req.method === 'OPTIONS') return send(204)
  let raw = ''; for await (const c of req) raw += c
  const body = raw ? JSON.parse(raw) : {}
  const bearer = req.headers.authorization?.split(' ')[1]?.split('.')[1]
  const uid = bearer ? JSON.parse(Buffer.from(bearer, 'base64url').toString()).sub : null
  const to = url.searchParams.get('redirect_to') ?? ''
  try {
    switch (url.pathname) {
      case '/': return send(200, 'ok')
      case '/last-link': return send(200, lastLink)
      case '/auth/v1/signup': { if (await find('email', body.email)) return send(200, shown({ id: randomUUID(), email: body.email })); await d.addUser(body.email, body.password); const u = await find('email', body.email); link(to, u, 'signup'); await d.db.query('update auth.users set confirmed = true where id = $1', [u.id]); return send(200, shown(u)) }
      case '/auth/v1/token': {
        if (url.searchParams.get('grant_type') === 'refresh_token') { const u = await find('id', refresh.get(body.refresh_token)); return u ? send(200, session(u)) : no(400, 'refresh_token_not_found') }
        const u = await find('email', body.email); return u && u.password === body.password ? send(200, session(u)) : no(400, 'invalid_credentials') }
      case '/auth/v1/recover': { const u = await find('email', body.email); if (u) link(to, u, 'recovery'); return send(200, {}) }
      case '/auth/v1/user': { if (body.password) await d.db.query('update auth.users set password = $1 where id = $2', [body.password, uid]); const u = await find('id', uid); return u ? send(200, shown(u)) : no(403, 'user_not_found') }
      case '/auth/v1/logout': return send(204)
    }
    const fn = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1]
    if (!fn) return send(404, {})
    send(200, (await d.rpc(uid, fn, body)) ?? null)
  } catch (e: any) { send(e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }) }
}).listen(4198, () => console.log('fake Supabase on 4198'))
