import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Accounts run on Supabase. Without these two values the app still works, saving on the device only.
 * The key is the publishable one. It is meant to be public: the database rules protect the data, not the key.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined
export const backend: SupabaseClient | null = url && key && !__PREVIEW__ ? createClient(url, key) : null

export class BackendError extends Error {
  kind: 'offline' | 'signed-out' | 'refused'
  constructor(message: string, kind: 'offline' | 'signed-out' | 'refused') { super(message); this.kind = kind }
}

/** Calls one of the functions in supabase/migrations. */
export async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error, status } = await backend!.rpc(name, args)
  if (!error) return data as T
  if (status === 401 || status === 403) throw new BackendError('Sign in again first.', 'signed-out')
  // P0001 is a message written for people, in our own SQL.
  if (error.code === 'P0001') throw new BackendError(error.message, 'refused')
  if (error.code === '23514') throw new BackendError('That’s empty or too long. Shorten it and try again.', 'refused')
  throw new BackendError('Can’t reach your account right now. Check your connection and try again.', 'offline')
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match an account.',
  email_not_confirmed: 'Open the link in your confirmation email first, then sign in.',
  user_already_exists: 'That email already has an account. Sign in instead.',
  email_exists: 'That email already has an account.',
  weak_password: 'That password is too easy to guess. Use a longer one, or a few unrelated words.',
  same_password: 'That’s already your password. Choose a different one.',
  email_address_invalid: 'Enter an email address like name@example.com.',
  email_address_not_authorized: 'This site can’t send email to that address yet.',
  over_email_send_rate_limit: 'Too many emails were sent just now. Wait an hour, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  signup_disabled: 'New accounts are closed right now.',
}
export function authProblem(error: { code?: string; status?: number } | null) {
  if (!error) return
  const text = AUTH_MESSAGES[error.code ?? ''] ?? (error.status ? 'That didn’t work. Try again in a minute.' : 'Can’t reach your account right now. Check your connection and try again.')
  throw new BackendError(text, 'refused')
}
/** Where links in emails come back to. */
export const returnUrl = () => location.origin + location.pathname
