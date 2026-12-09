import { db } from './db'
import { USER_DATA_TABLES } from './demo'
import { setMeta } from './meta'
import { markMilestonesSeen } from './milestones'
import { recomputeAllPRs } from './prs'
import { BACKUP_FORMAT, type Backup } from '@/lib/backup'

/** Everything needed to rebuild the app's data. PRs are derived, so they're recomputed instead. */
export async function createBackup(now = new Date()): Promise<Backup> {
  const [
    exercises,
    templates,
    workouts,
    workoutExercises,
    sets,
    bodyWeights,
    measurements,
    settings,
    exerciseNotes,
  ] = await Promise.all([
    db.exercises.toArray(),
    db.templates.toArray(),
    db.workouts.toArray(),
    db.workoutExercises.toArray(),
    db.sets.toArray(),
    db.bodyWeights.toArray(),
    db.measurements.toArray(),
    db.settings.toArray(),
    db.exerciseNotes.toArray(),
  ])
  return {
    app: 'overload',
    format: BACKUP_FORMAT,
    schemaVersion: db.verno,
    appVersion: __APP_VERSION__,
    exportedAt: now.toISOString(),
    tables: {
      exercises,
      templates,
      workouts,
      workoutExercises,
      sets,
      bodyWeights,
      measurements,
      settings,
      exerciseNotes,
    },
  }
}

/** Records that the user saved a backup (drives the "last backup" line and the reminder). */
export async function markBackedUp(now = new Date()): Promise<void> {
  await setMeta('lastBackupAt', now.toISOString())
}

/** Ids of exercises that exist regardless of any backup (the built-in library). */
export async function builtInExerciseIds(): Promise<Set<string>> {
  return new Set(await db.exercises.filter((e) => !e.isCustom).primaryKeys())
}

/**
 * Replaces all data with a validated backup in one transaction (all or nothing). Custom
 * exercises are replaced; built-in exercises in the backup overwrite the local copies, and any
 * the backup lacks are kept. Then PRs are rebuilt and existing milestones marked as seen.
 */
export async function restoreBackup(backup: Backup): Promise<void> {
  const t = backup.tables
  await db.transaction('rw', [...USER_DATA_TABLES, 'exercises', 'settings', 'meta'], async () => {
    for (const name of USER_DATA_TABLES) await db.table(name).clear()
    await db.exercises.filter((e) => e.isCustom).delete()
    await db.exercises.bulkPut(t.exercises)
    await db.templates.bulkAdd(t.templates)
    await db.workouts.bulkAdd(t.workouts)
    await db.workoutExercises.bulkAdd(t.workoutExercises)
    await db.sets.bulkAdd(t.sets)
    await db.bodyWeights.bulkAdd(t.bodyWeights)
    await db.measurements.bulkAdd(t.measurements)
    await db.exerciseNotes.bulkAdd(t.exerciseNotes)
    if (t.settings[0]) await db.settings.put(t.settings[0])
    await db.meta.delete('restTimer')
  })
  await recomputeAllPRs()
  await markMilestonesSeen()
}

/** Wipes the whole database. The caller reloads the app, which re-seeds the library. */
export async function deleteAllData(): Promise<void> {
  db.close()
  await db.delete()
  try {
    localStorage.removeItem('overload-theme')
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
