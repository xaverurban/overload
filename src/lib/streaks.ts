import { addWeeks, parseISO, startOfWeek } from 'date-fns'
import { localDateKey, weekKey, type WeekStartsOn } from './dates'

/** Workouts per week key ("yyyy-MM-dd" of the week start), from workout start timestamps. */
export function countByWeek(startedAts: string[], weekStartsOn: WeekStartsOn): Map<string, number> {
  const m = new Map<string, number>()
  for (const iso of startedAts) {
    const k = weekKey(iso, weekStartsOn)
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

export function workoutsThisWeek(
  startedAts: string[],
  now: Date,
  weekStartsOn: WeekStartsOn,
): number {
  return countByWeek(startedAts, weekStartsOn).get(weekKey(now, weekStartsOn)) ?? 0
}

/**
 * Consecutive weeks hitting the weekly goal. Rest days are normal, so this is weekly, not daily.
 * The current week counts once the goal is met; while it is still in progress and short of the
 * goal it neither adds to nor breaks the streak.
 */
export function weeklyStreak(
  startedAts: string[],
  goal: number,
  now: Date,
  weekStartsOn: WeekStartsOn,
): number {
  if (goal <= 0) return 0
  const counts = countByWeek(startedAts, weekStartsOn)
  const thisWeek = startOfWeek(now, { weekStartsOn })
  let streak = (counts.get(localDateKey(thisWeek)) ?? 0) >= goal ? 1 : 0
  let w = addWeeks(thisWeek, -1)
  while ((counts.get(localDateKey(w)) ?? 0) >= goal) {
    streak++
    w = addWeeks(w, -1)
  }
  return streak
}

/** Days since the most recent workout, or null if none. */
export function daysSinceLast(startedAts: string[], now: Date): number | null {
  if (startedAts.length === 0) return null
  const last = startedAts.reduce((a, b) => (a > b ? a : b))
  const d0 = parseISO(localDateKey(last))
  const d1 = parseISO(localDateKey(now))
  return Math.round((d1.getTime() - d0.getTime()) / 86_400_000)
}
