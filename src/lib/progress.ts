import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  format,
  parseISO,
  startOfDay,
  startOfWeek,
} from 'date-fns'
import { isWorkingSet, setVolume, bestE1rm, bestSet, volume, type CalcSet } from './calc'
import { localDateKey, weekKey, weeksBetween, type WeekStartsOn } from './dates'
import { muscleGroup, MUSCLE_GROUPS, type MuscleGroup } from './muscles'

export const RANGES = ['4W', '3M', '6M', '1Y', 'All'] as const
export type Range = (typeof RANGES)[number]

/** Start of the selected range, or null for "All". */
export function rangeStart(range: Range, now: Date): Date | null {
  const d = startOfDay(now)
  switch (range) {
    case '4W':
      return addWeeks(d, -4)
    case '3M':
      return addMonths(d, -3)
    case '6M':
      return addMonths(d, -6)
    case '1Y':
      return addYears(d, -1)
    case 'All':
      return null
  }
}

/** Minimal workout shape for aggregation. */
export interface ProgressWorkout {
  id: string
  startedAt: string
  exercises: { exerciseId: string; sets: CalcSet[] }[]
}

export function inRange<T extends { startedAt: string }>(items: T[], start: Date | null): T[] {
  if (!start) return items
  const iso = start.toISOString()
  return items.filter((w) => w.startedAt >= iso)
}

export interface WeekBucket {
  weekKey: string
  label: string
  workouts: number
  volume: number
}

/**
 * One bucket per week from the first week in range (or first workout, for "All") through
 * the current week, including empty weeks so gaps are visible.
 */
export function weeklyBuckets(
  workouts: ProgressWorkout[],
  start: Date | null,
  now: Date,
  weekStartsOn: WeekStartsOn,
): WeekBucket[] {
  const first =
    start ??
    (workouts.length
      ? parseISO(
          workouts.reduce((a, w) => (w.startedAt < a ? w.startedAt : a), workouts[0]!.startedAt),
        )
      : now)
  const weeks = weeksBetween(first, now, weekStartsOn)
  const buckets = new Map<string, WeekBucket>(
    weeks.map((w) => {
      const k = localDateKey(w)
      return [k, { weekKey: k, label: format(w, 'MMM d'), workouts: 0, volume: 0 }]
    }),
  )
  for (const w of workouts) {
    const b = buckets.get(weekKey(w.startedAt, weekStartsOn))
    if (!b) continue
    b.workouts++
    b.volume += w.exercises.reduce((sum, e) => sum + volume(e.sets), 0)
  }
  return [...buckets.values()]
}

export interface MuscleRow {
  group: MuscleGroup
  setsPerWeek: number
  totalSets: number
}

/**
 * Average working sets per week for each muscle group (by the exercise's primary muscle),
 * over the weeks in range. Groups with no sets are included so imbalances are visible.
 */
export function setsPerMuscleGroup(
  workouts: ProgressWorkout[],
  primaryMuscleOf: (exerciseId: string) => string | undefined,
  weekCount: number,
): MuscleRow[] {
  const totals = new Map<MuscleGroup, number>(MUSCLE_GROUPS.map((g) => [g, 0]))
  for (const w of workouts)
    for (const e of w.exercises) {
      const g = muscleGroup(primaryMuscleOf(e.exerciseId) ?? '')
      if (!g) continue
      totals.set(g, totals.get(g)! + e.sets.filter(isWorkingSet).length)
    }
  const weeks = Math.max(1, weekCount)
  return MUSCLE_GROUPS.map((group) => ({
    group,
    totalSets: totals.get(group)!,
    setsPerWeek: Math.round((totals.get(group)! / weeks) * 10) / 10,
  })).sort((a, b) => b.setsPerWeek - a.setsPerWeek)
}

export interface HeatDay {
  date: string
  count: number
  /** Day index within its week column (0 = first day of the week). */
  row: number
  col: number
  future: boolean
}

/** GitHub-style calendar: `weeks` columns ending with the current week. */
export function consistencyCalendar(
  startedAts: string[],
  now: Date,
  weekStartsOn: WeekStartsOn,
  weeks = 26,
): HeatDay[] {
  const counts = new Map<string, number>()
  for (const iso of startedAts) {
    const k = localDateKey(iso)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const today = localDateKey(now)
  const firstWeek = addWeeks(startOfWeek(now, { weekStartsOn }), -(weeks - 1))
  const out: HeatDay[] = []
  for (let col = 0; col < weeks; col++)
    for (let row = 0; row < 7; row++) {
      const d = addDays(firstWeek, col * 7 + row)
      const key = localDateKey(d)
      out.push({ date: key, count: counts.get(key) ?? 0, row, col, future: key > today })
    }
  return out
}

export interface ExerciseSessionPoint {
  workoutId: string
  date: string
  e1rm: number | null
  bestWeightKg: number
  bestReps: number
  /** Timed and distance exercises: the session's longest time and farthest distance. */
  bestDurationSec: number
  bestDistanceM: number
  volume: number
  sets: number
}

/** One point per session of an exercise, oldest first. */
export function exerciseSeries(
  sessions: { workoutId: string; startedAt: string; sets: CalcSet[] }[],
): ExerciseSessionPoint[] {
  return [...sessions]
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((s) => {
      const work = s.sets.filter(isWorkingSet)
      const top = bestSet(work)
      return {
        workoutId: s.workoutId,
        date: s.startedAt,
        e1rm: bestE1rm(work),
        bestWeightKg: top?.weightKg ?? 0,
        bestReps: top?.reps ?? 0,
        bestDurationSec: Math.max(0, ...work.map((x) => x.durationSec ?? 0)),
        bestDistanceM: Math.max(0, ...work.map((x) => x.distanceM ?? 0)),
        volume: work.reduce((sum, x) => sum + setVolume(x), 0),
        sets: work.length,
      }
    })
    .filter((p) => p.sets > 0)
}

/** % change from `prev` to `cur`; null when there's no baseline. */
export function pctChange(cur: number, prev: number): number | null {
  if (prev <= 0) return null
  return ((cur - prev) / prev) * 100
}

/**
 * Volume this week so far vs last week up to the same moment, so a half-finished week is
 * compared like for like (Tuesday morning vs last Monday–Tuesday morning, not all of last week).
 */
export function weekToDateVolume(
  workouts: ProgressWorkout[],
  now: Date,
  weekStartsOn: WeekStartsOn,
): { current: number; previous: number } {
  const thisStart = startOfWeek(now, { weekStartsOn })
  const lastStart = addWeeks(thisStart, -1)
  const lastSameMoment = addWeeks(now, -1)
  let current = 0
  let previous = 0
  for (const w of workouts) {
    const t = parseISO(w.startedAt)
    const v = w.exercises.reduce((sum, e) => sum + volume(e.sets), 0)
    if (t >= thisStart && t <= now) current += v
    else if (t >= lastStart && t <= lastSameMoment) previous += v
  }
  return { current, previous }
}
