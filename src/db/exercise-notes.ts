import { db } from './db'
import type { ExerciseNote } from './types'
import { nowIso } from '@/lib/ids'

async function upsert(
  exerciseId: string,
  patch: Partial<Pick<ExerciseNote, 'note' | 'favourite' | 'weightStep'>>,
) {
  await db.transaction('rw', db.exerciseNotes, async () => {
    const now = nowIso()
    const existing = await db.exerciseNotes.get(exerciseId)
    await db.exerciseNotes.put({
      id: exerciseId,
      note: '',
      favourite: false,
      createdAt: now,
      ...existing,
      ...patch,
      updatedAt: now,
    })
  })
}

/** Saves the pinned note for an exercise (shown in its guide and on its workout card). */
export function setExerciseNote(exerciseId: string, note: string): Promise<void> {
  return upsert(exerciseId, { note: note.trim() })
}

export async function toggleFavourite(exerciseId: string): Promise<boolean> {
  const next = !(await db.exerciseNotes.get(exerciseId))?.favourite
  await upsert(exerciseId, { favourite: next })
  return next
}

export async function favouriteIds(): Promise<Set<string>> {
  return new Set((await db.exerciseNotes.toArray()).filter((n) => n.favourite).map((n) => n.id))
}

/** Sets (or clears, with undefined) the weight step used by this exercise's steppers and hints. */
export function setWeightStep(
  exerciseId: string,
  weightStep: ExerciseNote['weightStep'],
): Promise<void> {
  return upsert(exerciseId, { weightStep })
}
