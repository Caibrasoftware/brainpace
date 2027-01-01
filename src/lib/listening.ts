import type { Item } from '../data/store'
import type { Listening } from '../data/types'
import { addDays, dayOf } from './dates'

/**
 * Adds up the listening history file that Spotify gives people on request. It understands both the short
 * ("StreamingHistory") and the long ("Streaming_History_Audio") kind. The file is read here and never uploaded.
 */
export function readListening(files: unknown[]): Listening[] {
  const months = new Map<string, Listening>()
  for (const rows of files) {
    if (!Array.isArray(rows)) throw new Error('not history')
    for (const r of rows as Record<string, unknown>[]) {
      const at = typeof r.ts === 'string' ? new Date(r.ts) : typeof r.endTime === 'string' ? new Date(r.endTime.replace(' ', 'T') + ':00Z') : null
      const artist = (r.master_metadata_album_artist_name ?? r.artistName) as string | null
      const ms = Number(r.ms_played ?? r.msPlayed)
      if (!at || Number.isNaN(at.getTime()) || !artist || !(ms > 0)) continue
      const day = dayOf(at), month = day.slice(0, 7)
      const m = months.get(month) ?? { month, days: {}, artists: {} }
      m.days[day] = (m.days[day] ?? 0) + ms / 60_000
      m.artists[artist] = (m.artists[artist] ?? 0) + ms / 60_000
      months.set(month, m)
    }
  }
  const round = (o: Record<string, number>, most = Infinity) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, most).map(([k, v]) => [k, Math.round(v * 10) / 10]))
  return [...months.values()].map((m) => ({ ...m, days: round(m.days), artists: round(m.artists, 40) }))
}
/** The last seven days the history covers, which may not be this week. */
export function lastWeek(all: Item<'listening'>[]) {
  const days: Record<string, number> = Object.assign({}, ...all.map((m) => m.days))
  const until = Object.keys(days).sort().at(-1)
  if (!until) return null
  const bars = Array.from({ length: 7 }, (_, i) => { const day = addDays(until, i - 6); return { day, minutes: days[day] ?? 0 } })
  const top = Object.entries(all.find((m) => m.month === until.slice(0, 7))!.artists).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return { until, bars, minutes: Math.round(bars.reduce((n, b) => n + b.minutes, 0)), top }
}
