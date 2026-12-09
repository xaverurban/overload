import type { Reminders } from '@/db/types'

/** A repeating local notification: weekly when `weekday` is set, else daily. */
export interface ReminderSpec {
  id: number
  title: string
  body: string
  /** Capacitor weekday: 1 = Sunday … 7 = Saturday. */
  weekday?: number
  hour: number
  minute: number
  route: string
}

/** Notification ids owned by reminders (so they can be cancelled together). */
export const REMINDER_IDS = [2001, 2002, 2003, 2004, 2005, 2006, 2007, 3001]

export const DEFAULT_REMINDERS: Required<Reminders> = {
  workout: { enabled: false, days: [1, 3, 5], time: '18:00' },
  weighIn: { enabled: false, time: '07:30' },
}

export function parseTime(time: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  return hour < 24 && minute < 60 ? { hour, minute } : null
}

/** Everything that should be scheduled for these settings (empty when all are off). */
export function reminderSpecs(reminders: Reminders | undefined): ReminderSpec[] {
  const out: ReminderSpec[] = []
  const w = reminders?.workout
  const wt = w?.enabled ? parseTime(w.time) : null
  if (w && wt)
    for (const day of [...new Set(w.days)].filter((d) => d >= 0 && d <= 6).sort())
      out.push({
        id: 2001 + day,
        title: 'Training day',
        body: 'Your workout is waiting. Tap to start.',
        weekday: day + 1,
        ...wt,
        route: '/train',
      })
  const b = reminders?.weighIn
  const bt = b?.enabled ? parseTime(b.time) : null
  if (bt)
    out.push({
      id: 3001,
      title: 'Morning weigh-in',
      body: 'Step on the scale before breakfast to keep your trend accurate.',
      ...bt,
      route: '/body',
    })
  return out
}
