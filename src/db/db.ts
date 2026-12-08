import { Dexie, type EntityTable } from 'dexie'
import type {
  BodyWeight,
  Deletion,
  Exercise,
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

/** Records a tombstone so a future sync layer can propagate the delete. */
export async function recordDeletions(table: TableName, ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const deletedAt = new Date().toISOString()
  await db.deletions.bulkPut(ids.map((id) => ({ id, table, deletedAt })))
}
