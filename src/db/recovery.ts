import { db } from './db'
import type { RecoverySet } from '@/lib/recovery'

const WINDOW_MS = 7 * 86_400_000

/** Working sets ticked in the last 7 days (the workout in progress too), with their muscles. */
export async function recentRecoverySets(now: Date): Promise<RecoverySet[]> {
  const since = new Date(now.getTime() - WINDOW_MS).toISOString()
  const workouts = await db.workouts.where('startedAt').aboveOrEqual(since).toArray()
  if (workouts.length === 0) return []
  const wes = await db.workoutExercises
    .where('workoutId')
    .anyOf(workouts.map((w) => w.id))
    .toArray()
  const [sets, exercises] = await Promise.all([
    db.sets
      .where('workoutExerciseId')
      .anyOf(wes.map((we) => we.id))
      .toArray(),
    db.exercises.bulkGet([...new Set(wes.map((we) => we.exerciseId))]),
  ])
  const startOf = new Map(workouts.map((w) => [w.id, w.startedAt]))
  const weById = new Map(wes.map((we) => [we.id, we]))
  const exById = new Map(exercises.filter((e) => !!e).map((e) => [e!.id, e!]))
  const out: RecoverySet[] = []
  for (const s of sets) {
    if (!s.completed || s.type === 'warmup') continue
    const we = weById.get(s.workoutExerciseId)
    const ex = we && exById.get(we.exerciseId)
    if (!we || !ex) continue
    out.push({
      at: s.completedAt ?? startOf.get(we.workoutId)!,
      primary: ex.primaryMuscle,
      secondary: ex.secondaryMuscles,
    })
  }
  return out
}
