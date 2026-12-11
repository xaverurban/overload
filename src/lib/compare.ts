import { formatWeight, type Unit } from './units'
import { formatDistance, formatSeconds } from './track'
import { isWorkingSet, topWeight, totalReps, volume, workingSetCount, type CalcSet } from './calc'

export type Trend = 'up' | 'same' | 'down'

export interface SetComparison {
  trend: Trend
  label: string
}

const EPS = 1e-6

/**
 * Badge text for a ticked set vs the same set last time: weight change first ("+2.5 kg"),
 * then rep change ("+1 rep"), else "= same". Null when there is nothing to compare with.
 */
export function compareSet(
  current: Pick<CalcSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'>,
  previous: Pick<CalcSet, 'weightKg' | 'reps' | 'durationSec' | 'distanceM'> | null,
  unit: Unit,
): SetComparison | null {
  if (!previous) return null
  const trend = (d: number): Trend => (d > 0 ? 'up' : d < 0 ? 'down' : 'same')
  const sign = (d: number) => (d > 0 ? '+' : '−')
  // Distance and time sets: compare the distance, else the time.
  if (current.reps == null && previous.reps == null) {
    const dd = (current.distanceM ?? 0) - (previous.distanceM ?? 0)
    if (current.distanceM && previous.distanceM && Math.abs(dd) > EPS)
      return { trend: trend(dd), label: `${sign(dd)}${formatDistance(Math.abs(dd), unit)}` }
    const dt = (current.durationSec ?? 0) - (previous.durationSec ?? 0)
    if (current.durationSec && previous.durationSec && dt !== 0)
      return { trend: trend(dt), label: `${sign(dt)}${formatSeconds(Math.abs(dt))}` }
    if (current.distanceM || current.durationSec) return { trend: 'same', label: '= same' }
    return null
  }
  if (previous.reps === null || current.reps === null) return null
  const dw = (current.weightKg ?? 0) - (previous.weightKg ?? 0)
  if (Math.abs(dw) > EPS) {
    return {
      trend: dw > 0 ? 'up' : 'down',
      label: `${sign(dw)}${formatWeight(Math.abs(dw), unit)} ${unit}`,
    }
  }
  const dr = current.reps - previous.reps
  if (dr === 0) return { trend: 'same', label: '= same' }
  const n = Math.abs(dr)
  return {
    trend: dr > 0 ? 'up' : 'down',
    label: `${sign(dr)}${n} rep${n === 1 ? '' : 's'}`,
  }
}

export interface ExerciseSets {
  exerciseId: string
  sets: CalcSet[]
}

export interface WorkoutComparison {
  /** Percentage change in total working volume over the shared exercises; null if no baseline. */
  volumeChangePct: number | null
  volumeNow: number
  volumePrev: number
  /** Net change in working reps over shared exercises. */
  repsGained: number
  /** Exercises whose top working weight went up. */
  weightIncreases: { exerciseId: string; fromKg: number; toKg: number }[]
  sharedExercises: number
  /**
   * True when at least one exercise had fewer working sets than last time: those exercises are
   * compared set for set (last time's extra sets are left out), so cutting a session short isn't
   * shown as a drop.
   */
  setForSet: boolean
}

/** Last time's sets with the working sets trimmed to the first `n` (warm-ups are kept). */
function firstWorkingSets(sets: CalcSet[], n: number): CalcSet[] {
  let left = n
  return sets.filter((s) => !isWorkingSet(s) || left-- > 0)
}

/** Compares a finished workout with a previous one over the exercises both contain. */
export function compareWorkouts(
  current: ExerciseSets[],
  previous: ExerciseSets[],
): WorkoutComparison {
  const prevBy = new Map<string, CalcSet[]>()
  for (const p of previous)
    prevBy.set(p.exerciseId, [...(prevBy.get(p.exerciseId) ?? []), ...p.sets])
  const curBy = new Map<string, CalcSet[]>()
  for (const c of current) curBy.set(c.exerciseId, [...(curBy.get(c.exerciseId) ?? []), ...c.sets])

  let vNow = 0
  let vPrev = 0
  let reps = 0
  const increases: WorkoutComparison['weightIncreases'] = []
  let shared = 0
  let setForSet = false
  for (const [id, sets] of curBy) {
    const allPrev = prevBy.get(id)
    if (!allPrev) continue
    shared++
    const done = workingSetCount(sets)
    const prev = done < workingSetCount(allPrev) ? firstWorkingSets(allPrev, done) : allPrev
    if (prev !== allPrev) setForSet = true
    vNow += volume(sets)
    vPrev += volume(prev)
    reps += totalReps(sets) - totalReps(prev)
    const a = topWeight(prev)
    const b = topWeight(sets)
    if (b > a + EPS) increases.push({ exerciseId: id, fromKg: a, toKg: b })
  }
  return {
    volumeChangePct: shared && vPrev > 0 ? ((vNow - vPrev) / vPrev) * 100 : null,
    volumeNow: vNow,
    volumePrev: vPrev,
    repsGained: reps,
    weightIncreases: increases,
    sharedExercises: shared,
    setForSet,
  }
}

/**
 * Picks the workout to compare against: the last one from the same template, else the most
 * recent one sharing at least half of this workout's exercises.
 */
export function pickComparisonWorkout<
  T extends { id: string; templateId?: string; exerciseIds: string[] },
>(current: { templateId?: string; exerciseIds: string[] }, candidatesNewestFirst: T[]): T | null {
  if (current.templateId) {
    const same = candidatesNewestFirst.find((w) => w.templateId === current.templateId)
    if (same) return same
  }
  const mine = new Set(current.exerciseIds)
  if (mine.size === 0) return null
  return (
    candidatesNewestFirst.find((w) => {
      const overlap = new Set(w.exerciseIds.filter((id) => mine.has(id))).size
      return overlap >= Math.ceil(mine.size / 2)
    }) ?? null
  )
}
