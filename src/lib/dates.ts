import { useSyncExternalStore } from 'react'

const pad = (n: number) => String(n).padStart(2, '0')
/** Days are local dates, never UTC, so "today" is the person's own today. */
export const dayOf = (d: Date | number) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` }
export const today = () => dayOf(Date.now())
export const toDate = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (day: string, n: number) => { const d = toDate(day); d.setDate(d.getDate() + n); return dayOf(d) }
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000)
export const weekday = (day: string) => toDate(day).getDay()
export const clock = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const minutesOf = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, o)
export const showTime = (time: string) => { const [h, m] = time.split(':').map(Number); return fmt({ hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, h, m)) }
export const longDay = (day: string) => fmt({ weekday: 'long', month: 'long', day: 'numeric' }).format(toDate(day))
export const shortWeekday = (day: string) => fmt({ weekday: 'short' }).format(toDate(day))
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function friendlyDay(day: string) {
  const n = daysBetween(today(), day)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return n > 1 && n < 7 ? WEEKDAYS[weekday(day)] : fmt({ weekday: 'short', month: 'short', day: 'numeric' }).format(toDate(day))
}
export const showMinutes = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`)

/** Re-renders at midnight, and when a sleeping tab wakes on a new day. */
export const useToday = () => useSyncExternalStore((f) => {
  const t = setInterval(f, 20_000)
  document.addEventListener('visibilitychange', f)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
}, today)
