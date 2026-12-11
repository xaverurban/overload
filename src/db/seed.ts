import { db } from './db'
import { getMeta, setMeta } from './meta'
import type { Exercise } from './types'

/**
 * Bump when src/data/exercises.json changes. New entries are added on next launch; for
 * existing rows only fields the user can't edit and that are still unset are filled in.
 * v2: `loadType` for bodyweight and assisted exercises.
 * v3: `trackType` for timed and distance exercises (plank, farmer's walk).
 */
export const SEED_VERSION = 3

interface SeedExercise {
  id: string
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  loadType?: Exercise['loadType']
  trackType?: Exercise['trackType']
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
    // Backfill load and track types on built-in rows that predate them.
    for (const s of seed) {
      if ((!s.loadType && !s.trackType) || !existing.has(s.id)) continue
      const row = await db.exercises.get(s.id)
      if (!row) continue
      const patch: Partial<Exercise> = {}
      if (s.loadType && !row.loadType) patch.loadType = s.loadType
      if (s.trackType && !row.trackType) patch.trackType = s.trackType
      if (Object.keys(patch).length) await db.exercises.update(s.id, patch)
    }
    await setMeta('seedVersion', SEED_VERSION)
  })
}
