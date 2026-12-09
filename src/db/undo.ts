import { db } from './db'
import { recomputePRs } from './prs'
import type { Workout, WorkoutExercise, WorkoutSet } from './types'

/**
 * Everything needed to put a deletion back exactly as it was: the deleted rows plus their
 * siblings (whose order numbers the delete rewrote), and the ids whose tombstones to remove.
 */
export interface UndoSnapshot {
  workouts: Workout[]
  workoutExercises: WorkoutExercise[]
  sets: WorkoutSet[]
  deletedIds: string[]
  /** Exercises whose PR history needs rebuilding after the restore. */
  prExerciseIds: string[]
}

export async function snapshotSet(setId: string): Promise<UndoSnapshot | null> {
  const s = await db.sets.get(setId)
  if (!s) return null
  const siblings = await db.sets.where('workoutExerciseId').equals(s.workoutExerciseId).toArray()
  return {
    workouts: [],
    workoutExercises: [],
    sets: siblings,
    deletedIds: [setId],
    prExerciseIds: [],
  }
}

export async function snapshotWorkoutExercise(weId: string): Promise<UndoSnapshot | null> {
  const we = await db.workoutExercises.get(weId)
  if (!we) return null
  const siblings = await db.workoutExercises.where('workoutId').equals(we.workoutId).toArray()
  const sets = await db.sets.where('workoutExerciseId').equals(weId).toArray()
  return {
    workouts: [],
    workoutExercises: siblings,
    sets,
    deletedIds: [weId, ...sets.map((s) => s.id)],
    prExerciseIds: [],
  }
}

export async function snapshotWorkout(workoutId: string): Promise<UndoSnapshot | null> {
  const w = await db.workouts.get(workoutId)
  if (!w) return null
  const wes = await db.workoutExercises.where('workoutId').equals(workoutId).toArray()
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(wes.map((we) => we.id))
    .toArray()
  return {
    workouts: [w],
    workoutExercises: wes,
    sets,
    deletedIds: [w.id, ...wes.map((we) => we.id), ...sets.map((s) => s.id)],
    prExerciseIds: w.status === 'done' ? [...new Set(wes.map((we) => we.exerciseId))] : [],
  }
}

/** Puts the snapshot's rows back (same ids and order) and forgets their tombstones. */
export async function restoreSnapshot(snap: UndoSnapshot): Promise<void> {
  await db.transaction(
    'rw',
    [db.workouts, db.workoutExercises, db.sets, db.deletions],
    async () => {
      await db.workouts.bulkPut(snap.workouts)
      await db.workoutExercises.bulkPut(snap.workoutExercises)
      await db.sets.bulkPut(snap.sets)
      await db.deletions.bulkDelete(snap.deletedIds)
    },
  )
  if (snap.prExerciseIds.length) await recomputePRs(snap.prExerciseIds)
}
