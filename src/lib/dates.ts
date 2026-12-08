import {
  addWeeks,
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  parseISO,
  startOfWeek,
} from 'date-fns'

export type WeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Local calendar day, "yyyy-MM-dd". Grouping is always by the user's local date. */
export function localDateKey(d: Date | string): string {
  return format(typeof d === 'string' ? parseISO(d) : d, 'yyyy-MM-dd')
}

/** Parses "yyyy-MM-dd" as local midnight (not UTC, which `new Date(str)` would do). */
export function parseLocalDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y!, (m ?? 1) - 1, d ?? 1)
}

/** Key of the week containing `d`: the local date its week starts on. */
export function weekKey(d: Date | string, weekStartsOn: WeekStartsOn): string {
  const date = typeof d === 'string' ? parseISO(d) : d
  return localDateKey(startOfWeek(date, { weekStartsOn }))
}

/** Week-start dates from the week containing `from` through the week containing `to`. */
export function weeksBetween(from: Date, to: Date, weekStartsOn: WeekStartsOn): Date[] {
  const out: Date[] = []
  let w = startOfWeek(from, { weekStartsOn })
  const end = startOfWeek(to, { weekStartsOn })
  while (w <= end) {
    out.push(w)
    w = addWeeks(w, 1)
  }
  return out
}

export function daysAgo(iso: string, now = new Date()): number {
  return differenceInCalendarDays(now, parseISO(iso))
}

/** "today", "yesterday", "4 days ago", "3 weeks ago". */
export function relativeDay(iso: string, now = new Date()): string {
  const days = daysAgo(iso, now)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return formatDistanceToNowStrict(parseISO(iso), { addSuffix: true, roundingMethod: 'floor' })
}

/** h:mm:ss or m:ss. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`
}

/** "1h 12m" or "45m". */
export function formatDurationShort(totalSeconds: number): string {
  const mins = Math.round(Math.max(0, totalSeconds) / 60)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}
