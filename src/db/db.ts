import { Dexie, type EntityTable } from 'dexie'
import { syncTracking } from '@/sync/tracking'
import type {
  BodyWeight,
  Deletion,
  Exercise,
  ExerciseNote,
  Measurement,
  Meta,
  PersonalRecord,
  Settings,
  Template,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from './types'

export class OverloadDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  templates!: EntityTable<Template, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>
  sets!: EntityTable<WorkoutSet, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'id'>
  measurements!: EntityTable<Measurement, 'id'>
  settings!: EntityTable<Settings, 'id'>
  personalRecords!: EntityTable<PersonalRecord, 'id'>
  deletions!: EntityTable<Deletion, 'id'>
  meta!: EntityTable<Meta, 'key'>
  exerciseNotes!: EntityTable<ExerciseNote, 'id'>

  constructor(name = 'overload') {
    super(name)
    /*
     * Schema history. NEVER edit a shipped version: add a new `this.version(n + 1)` with the
     * changed stores (and an `.upgrade()` if existing rows need rewriting). Dexie migrates in
     * place, so user data survives every update.
     */
    this.version(1).stores({
      exercises: 'id, name, primaryMuscle, isCustom, updatedAt',
      templates: 'id, name, lastUsedAt, updatedAt',
      workouts: 'id, status, startedAt, templateId, updatedAt',
      workoutExercises: 'id, workoutId, exerciseId, updatedAt',
      sets: 'id, workoutExerciseId, updatedAt',
      bodyWeights: 'id, &date, updatedAt',
      measurements: 'id, [type+date], updatedAt',
      settings: 'id',
      personalRecords: 'id, exerciseId, [exerciseId+type], workoutId, setId, achievedAt',
      deletions: 'id, table, deletedAt',
      meta: 'key',
    })
    // v2: per-exercise notes and favourites (for built-in exercises too).
    this.version(2)
      .stores({ exerciseNotes: 'id, updatedAt' })
      .upgrade(async (tx) => {
        const now = new Date().toISOString()
        const rows = (await tx.table<Exercise>('exercises').toArray())
          .filter((e) => e.notes?.trim())
          .map((e) => ({
            id: e.id,
            note: e.notes,
            favourite: false,
            createdAt: now,
            updatedAt: now,
          }))
        await tx.table('exerciseNotes').bulkPut(rows)
      })
    // v3: an index on the sync "not yet uploaded" flag (sparse: clean rows don't carry it).
    this.version(3).stores({
      exercises: 'id, name, primaryMuscle, isCustom, updatedAt, _dirty',
      templates: 'id, name, lastUsedAt, updatedAt, _dirty',
      workouts: 'id, status, startedAt, templateId, updatedAt, _dirty',
      workoutExercises: 'id, workoutId, exerciseId, updatedAt, _dirty',
      sets: 'id, workoutExerciseId, updatedAt, _dirty',
      bodyWeights: 'id, &date, updatedAt, _dirty',
      measurements: 'id, [type+date], updatedAt, _dirty',
      settings: 'id, _dirty',
      exerciseNotes: 'id, updatedAt, _dirty',
      meta: 'key, _dirty',
    })
    this.use(syncTracking)
  }
}

export const db = new OverloadDB()

export type TableName =
  | 'exercises'
  | 'templates'
  | 'workouts'
  | 'workoutExercises'
  | 'sets'
  | 'bodyWeights'
  | 'measurements'
  | 'exerciseNotes'

/** Records a tombstone so a future sync layer can propagate the delete. */
export async function recordDeletions(table: TableName, ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const deletedAt = new Date().toISOString()
  await db.deletions.bulkPut(ids.map((id) => ({ id, table, deletedAt })))
}
