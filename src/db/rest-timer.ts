import { deleteMeta, getMeta, setMeta } from './meta'
import { adjustRest, startRest, type RestTimerState } from '@/lib/rest'

export async function getRestTimer(): Promise<RestTimerState | null> {
  return (await getMeta<RestTimerState>('restTimer')) ?? null
}

export async function startRestTimer(
  durationSec: number,
  workoutExerciseId?: string,
  /** "Bench Press · set 2 · 65 × 9", for the notification. */
  nextLabel?: string,
): Promise<void> {
  if (durationSec <= 0) return deleteMeta('restTimer')
  await setMeta('restTimer', {
    ...startRest(durationSec, new Date(), workoutExerciseId),
    ...(nextLabel ? { nextLabel } : {}),
  })
}

export async function adjustRestTimer(deltaSec: number): Promise<void> {
  const t = await getRestTimer()
  if (t) await setMeta('restTimer', adjustRest(t, deltaSec, new Date()))
}

export async function clearRestTimer(): Promise<void> {
  await deleteMeta('restTimer')
}
