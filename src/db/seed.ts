import { db } from './db'
import { getMeta, setMeta } from './meta'
import type { Exercise } from './types'

/**
 * Bump when src/data/exercises.json changes. New entries are added on next launch; for
 * existing rows only fields the user can't edit and that are still unset are filled in.
 * v2: `loadType` for bodyweight and assisted exercises.
 */
export const SEED_VERSION = 2

interface SeedExercise {
  id: string
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  loadType?: Exercise['loadType']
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
    // Backfill load types on built-in rows that predate them.
    for (const s of seed) {
      if (!s.loadType || !existing.has(s.id)) continue
      const row = await db.exercises.get(s.id)
      if (row && !row.loadType) await db.exercises.update(s.id, { loadType: s.loadType })
    }
    await setMeta('seedVersion', SEED_VERSION)
  })
}
