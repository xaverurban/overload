export interface RestTimerState {
  startedAt: string
  endsAt: string
  durationSec: number
  workoutExerciseId?: string
  /** What comes after the rest, e.g. "Bench Press · set 2 · 65 × 9". */
  nextLabel?: string
}

/**
 * The rest timer is stored as an absolute end time rather than a counter, so it stays correct
 * when the phone throttles background tabs or the page is reloaded.
 */
export function startRest(
  durationSec: number,
  now: Date,
  workoutExerciseId?: string,
): RestTimerState {
  return {
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + durationSec * 1000).toISOString(),
    durationSec,
    workoutExerciseId,
  }
}

export function remainingSec(t: RestTimerState, now: Date): number {
  return Math.max(0, Math.ceil((Date.parse(t.endsAt) - now.getTime()) / 1000))
}

/** 0 → 1 as the rest elapses. */
export function restProgress(t: RestTimerState, now: Date): number {
  const total = Date.parse(t.endsAt) - Date.parse(t.startedAt)
  if (total <= 0) return 1
  return Math.min(1, Math.max(0, (now.getTime() - Date.parse(t.startedAt)) / total))
}

/** Adds (or removes) time. Never ends before now; total duration grows/shrinks to match. */
export function adjustRest(t: RestTimerState, deltaSec: number, now: Date): RestTimerState {
  const end = Math.max(now.getTime(), Date.parse(t.endsAt) + deltaSec * 1000)
  return {
    ...t,
    endsAt: new Date(end).toISOString(),
    durationSec: Math.max(0, Math.round((end - Date.parse(t.startedAt)) / 1000)),
  }
}

/** Rest for an exercise: template/workout override → per-exercise choice → global default. */
export function resolveRestSec(
  workoutExerciseRest: number | undefined,
  exerciseRest: number | undefined,
  defaultRest: number,
): number {
  return workoutExerciseRest ?? exerciseRest ?? defaultRest
}
