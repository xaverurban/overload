import { db, recordDeletions } from './db'
import type { Exercise } from './types'
import { newId, nowIso } from '@/lib/ids'

export interface NewExerciseInput {
  name: string
  primaryMuscle: string
  equipment: string
  defaultRestSec?: number
  secondaryMuscles?: string[]
  steps?: string[]
  photo?: string
  loadType?: Exercise['loadType']
  trackType?: Exercise['trackType']
}

export async function createCustomExercise(input: NewExerciseInput): Promise<Exercise> {
  const now = nowIso()
  const ex: Exercise = {
    id: newId(),
    name: input.name.trim(),
    primaryMuscle: input.primaryMuscle,
    secondaryMuscles: (input.secondaryMuscles ?? []).filter((m) => m !== input.primaryMuscle),
    equipment: input.equipment,
    isCustom: true,
    defaultRestSec: input.defaultRestSec,
    ...(input.steps?.length ? { steps: input.steps } : {}),
    ...(input.photo ? { photo: input.photo } : {}),
    ...(input.loadType && input.loadType !== 'weighted' ? { loadType: input.loadType } : {}),
    ...(input.trackType && input.trackType !== 'reps' ? { trackType: input.trackType } : {}),
    notes: '',
    createdAt: now,
    updatedAt: now,
  }
  await db.exercises.add(ex)
  return ex
}

export async function updateExercise(
  id: string,
  patch: Partial<
    Pick<
      Exercise,
      | 'name'
      | 'primaryMuscle'
      | 'equipment'
      | 'defaultRestSec'
      | 'notes'
      | 'secondaryMuscles'
      | 'steps'
      | 'photo'
      | 'loadType'
      | 'trackType'
    >
  >,
): Promise<void> {
  await db.exercises.update(id, { ...patch, updatedAt: nowIso() })
}

/**
 * Exercises used in history are archived (hidden from pickers, still shown in old workouts);
 * unused ones are deleted outright.
 */
export async function deleteExercise(id: string): Promise<'archived' | 'deleted'> {
  return db.transaction(
    'rw',
    [db.exercises, db.workoutExercises, db.templates, db.deletions],
    async () => {
      const used = (await db.workoutExercises.where('exerciseId').equals(id).count()) > 0
      // Drop it from templates either way.
      await db.templates.toCollection().modify((t) => {
        const before = t.exercises.length
        t.exercises = t.exercises.filter((e) => e.exerciseId !== id)
        if (t.exercises.length !== before) t.updatedAt = nowIso()
      })
      if (used) {
        await db.exercises.update(id, { archivedAt: nowIso(), updatedAt: nowIso() })
        return 'archived'
      }
      await db.exercises.delete(id)
      await recordDeletions('exercises', [id])
      return 'deleted'
    },
  )
}

/** Exercise ids from the most recent workouts, most recent first, de-duplicated. */
export async function recentExerciseIds(limit = 12): Promise<string[]> {
  const workouts = await db.workouts.orderBy('startedAt').reverse().limit(15).toArray()
  const seen = new Set<string>()
  for (const w of workouts) {
    const wes = await db.workoutExercises.where('workoutId').equals(w.id).sortBy('order')
    for (const we of wes) {
      if (!seen.has(we.exerciseId)) seen.add(we.exerciseId)
      if (seen.size >= limit) return [...seen]
    }
  }
  return [...seen]
}

/** Lookup that tolerates missing rows (e.g. an exercise deleted after a backup restore). */
export function exerciseName(ex: Exercise | undefined): string {
  return ex?.name ?? 'Deleted exercise'
}
