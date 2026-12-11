import type { SetType } from '@/db/types'

export interface CalcSet {
  type: SetType
  weightKg: number | null
  reps: number | null
  durationSec?: number | null
  distanceM?: number | null
}

/** Epley estimated 1RM. Only meaningful for ≤ 12 reps; returns null otherwise. */
export function e1rm(weightKg: number, reps: number): number | null {
  if (reps <= 0 || reps > 12 || weightKg <= 0) return null
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

/** Everything except warm-ups counts as work (drop sets and failure sets included). */
export function isWorkingSet(s: Pick<CalcSet, 'type'>): boolean {
  return s.type !== 'warmup'
}

export function setVolume(s: CalcSet): number {
  return (s.weightKg ?? 0) * (s.reps ?? 0)
}

/** kg × reps over working sets. */
export function volume(sets: CalcSet[]): number {
  return sets.filter(isWorkingSet).reduce((sum, s) => sum + setVolume(s), 0)
}

export function workingSetCount(sets: CalcSet[]): number {
  return sets.filter(isWorkingSet).length
}

export function totalReps(sets: CalcSet[]): number {
  return sets.filter(isWorkingSet).reduce((sum, s) => sum + (s.reps ?? 0), 0)
}

export function topWeight(sets: CalcSet[]): number {
  return sets.filter(isWorkingSet).reduce((m, s) => Math.max(m, s.weightKg ?? 0), 0)
}

export function bestE1rm(sets: CalcSet[]): number | null {
  let best: number | null = null
  for (const s of sets.filter(isWorkingSet)) {
    const v = e1rm(s.weightKg ?? 0, s.reps ?? 0)
    if (v !== null && (best === null || v > best)) best = v
  }
  return best
}

/**
 * The heaviest working set (ties broken by reps). Timed and distance sets (no reps): the
 * farthest, else the longest.
 */
export function bestSet<T extends CalcSet>(sets: T[]): T | null {
  let best: T | null = null
  const timed = (s: CalcSet) => s.reps == null && (s.durationSec != null || s.distanceM != null)
  const score = (s: CalcSet) => (s.distanceM ?? 0) * 1e6 + (s.durationSec ?? 0)
  for (const s of sets.filter(isWorkingSet)) {
    if (timed(s)) {
      if (!best || score(s) > score(best)) best = s
      continue
    }
    if (
      !best ||
      (s.weightKg ?? 0) > (best.weightKg ?? 0) ||
      ((s.weightKg ?? 0) === (best.weightKg ?? 0) && (s.reps ?? 0) > (best.reps ?? 0))
    )
      best = s
  }
  return best
}
