import { db } from './db'
import type { PersonalRecord, Workout } from './types'
import { bestsFromSessions, detectPRs, type Bests, type PRSession } from '@/lib/prs'
import { newId } from '@/lib/ids'

/** Every finished session of an exercise, with its completed sets, oldest first. */
export async function exerciseSessions(
  exerciseId: string,
  opts: { beforeIso?: string; excludeWorkoutId?: string } = {},
): Promise<PRSession[]> {
  const wes = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray()
  if (wes.length === 0) return []
  const workouts = new Map(
    (await db.workouts.bulkGet([...new Set(wes.map((w) => w.workoutId))]))
      .filter((w): w is Workout => !!w && w.status === 'done' && w.id !== opts.excludeWorkoutId)
      .filter((w) => !opts.beforeIso || w.startedAt < opts.beforeIso)
      .map((w) => [w.id, w]),
  )
  const relevant = wes.filter((we) => workouts.has(we.workoutId))
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(relevant.map((we) => we.id))
    .toArray()
  const byWorkout = new Map<string, PRSession>()
  for (const we of relevant) {
    const w = workouts.get(we.workoutId)!
    const s = byWorkout.get(w.id) ?? { workoutId: w.id, startedAt: w.startedAt, sets: [] }
    s.sets.push(
      ...sets
        .filter((x) => x.workoutExerciseId === we.id && x.completed)
        .sort((a, b) => a.order - b.order),
    )
    byWorkout.set(w.id, s)
  }
  return [...byWorkout.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
}

/** Rebuilds the PR cache for the given exercises from their full history. */
export async function recomputePRs(exerciseIds: string[]): Promise<void> {
  for (const exerciseId of new Set(exerciseIds)) {
    const assisted = (await db.exercises.get(exerciseId))?.loadType === 'assisted'
    // With assistance, a bigger number is easier: only rep PRs make sense.
    const events = detectPRs(await exerciseSessions(exerciseId)).filter(
      (e) => !assisted || e.type === 'reps-at-weight',
    )
    const rows: PersonalRecord[] = events.map((e) => ({ id: newId(), exerciseId, ...e }))
    await db.transaction('rw', db.personalRecords, async () => {
      await db.personalRecords.where('exerciseId').equals(exerciseId).delete()
      await db.personalRecords.bulkAdd(rows)
    })
  }
}

/** Rebuilds every exercise's PRs (after a backup restore or demo data load). */
export async function recomputeAllPRs(): Promise<void> {
  const ids = (await db.workoutExercises.toArray()).map((we) => we.exerciseId)
  await db.personalRecords.clear()
  await recomputePRs(ids)
}

/** Bests per exercise from sessions before `beforeIso`, for live PR badges. */
export async function historyBests(
  exerciseIds: string[],
  workout: Pick<Workout, 'id' | 'startedAt'>,
): Promise<Map<string, Bests>> {
  const out = new Map<string, Bests>()
  for (const id of new Set(exerciseIds)) {
    out.set(
      id,
      bestsFromSessions(
        await exerciseSessions(id, { beforeIso: workout.startedAt, excludeWorkoutId: workout.id }),
      ),
    )
  }
  return out
}
