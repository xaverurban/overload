import { db } from './db'
import { getMeta, setMeta } from './meta'
import type { Exercise } from './types'

/** Bump when src/data/exercises.json gains entries; new ones are added on next launch. */
export const SEED_VERSION = 1

interface SeedExercise {
  id: string
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  defaultRestSec: number
}

/**
 * Adds any seed exercises that are not in the database yet. Existing rows are never touched,
 * so a user's edits to a built-in exercise (rest time, notes) survive seed updates.
 */
export async function ensureSeed(): Promise<void> {
  const version = (await getMeta<number>('seedVersion')) ?? 0
  if (version >= SEED_VERSION) return
  // Loaded on demand: the library is only needed on first launch or after a seed update.
  const seed = (await import('@/data/exercises.json')).default as SeedExercise[]
  await db.transaction('rw', db.exercises, db.meta, async () => {
    const existing = new Set(await db.exercises.toCollection().primaryKeys())
    const now = new Date().toISOString()
    const rows: Exercise[] = seed
      .filter((s) => !existing.has(s.id))
      .map((s) => ({ ...s, isCustom: false, notes: '', createdAt: now, updatedAt: now }))
    await db.exercises.bulkAdd(rows)
    await setMeta('seedVersion', SEED_VERSION)
  })
}
