/**
 * Which local tables sync, and which rows in them. Built-in exercises ship with the app and
 * aren't synced; only the "milestones celebrated" flag syncs from `meta`. PRs are derived and
 * recomputed after a pull instead of being synced.
 */
export interface SyncTableSpec {
  /** Primary key property. */
  key: 'id' | 'key'
  /** Whether a row of this table should sync. */
  syncs: (row: Record<string, unknown>) => boolean
}

const always = () => true

export const SYNC_TABLES: Record<string, SyncTableSpec> = {
  exercises: { key: 'id', syncs: (r) => r.isCustom === true },
  templates: { key: 'id', syncs: always },
  workouts: { key: 'id', syncs: always },
  workoutExercises: { key: 'id', syncs: always },
  sets: { key: 'id', syncs: always },
  bodyWeights: { key: 'id', syncs: always },
  measurements: { key: 'id', syncs: always },
  settings: { key: 'id', syncs: always },
  exerciseNotes: { key: 'id', syncs: always },
  meta: { key: 'key', syncs: (r) => r.key === 'milestones' },
}

export const SYNC_TABLE_NAMES = Object.keys(SYNC_TABLES)

/** Local-only bookkeeping fields, stripped before upload. */
export const DIRTY = '_dirty'
export const REV = '_rev'

/** Photos above this stay on the device (a backup file still includes them). */
export const MAX_SYNCED_PHOTO_BYTES = 200 * 1024
