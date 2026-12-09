import type {
  BodyWeight,
  Exercise,
  ExerciseNote,
  Measurement,
  Settings,
  Template,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '@/db/types'

export const BACKUP_FORMAT = 1

export interface BackupTables {
  exercises: Exercise[]
  templates: Template[]
  workouts: Workout[]
  workoutExercises: WorkoutExercise[]
  sets: WorkoutSet[]
  bodyWeights: BodyWeight[]
  measurements: Measurement[]
  settings: Settings[]
  /** Added in v2; absent from older backups. */
  exerciseNotes: ExerciseNote[]
}

export interface Backup {
  app: 'overload'
  format: typeof BACKUP_FORMAT
  /** Dexie schema version the data was written with. */
  schemaVersion: number
  appVersion: string
  exportedAt: string
  tables: BackupTables
}

export const BACKUP_TABLES = [
  'exercises',
  'templates',
  'workouts',
  'workoutExercises',
  'sets',
  'bodyWeights',
  'measurements',
  'settings',
  'exerciseNotes',
] as const satisfies readonly (keyof BackupTables)[]

export interface BackupSummary {
  exportedAt: string
  workouts: number
  sets: number
  templates: number
  bodyWeights: number
  customExercises: number
  /** Rows dropped because what they pointed at was missing. */
  orphansDropped: number
}

export type ValidationResult =
  { ok: true; backup: Backup; summary: BackupSummary } | { ok: false; error: string }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (o: Obj, k: string) => typeof o[k] === 'string'
const num = (o: Obj, k: string) => typeof o[k] === 'number' && Number.isFinite(o[k])
const numOrNull = (o: Obj, k: string) => o[k] === null || num(o, k)

/** Minimal shape checks per table: enough that the app can't crash on the data. */
const ROW_CHECKS: Record<keyof BackupTables, (r: Obj) => boolean> = {
  exercises: (r) => str(r, 'name') && str(r, 'primaryMuscle') && Array.isArray(r.secondaryMuscles),
  templates: (r) => str(r, 'name') && Array.isArray(r.exercises),
  workouts: (r) =>
    str(r, 'name') && str(r, 'startedAt') && (r.status === 'done' || r.status === 'active'),
  workoutExercises: (r) => str(r, 'workoutId') && str(r, 'exerciseId') && num(r, 'order'),
  sets: (r) =>
    str(r, 'workoutExerciseId') &&
    num(r, 'order') &&
    str(r, 'type') &&
    numOrNull(r, 'weightKg') &&
    numOrNull(r, 'reps') &&
    typeof r.completed === 'boolean',
  bodyWeights: (r) =>
    str(r, 'date') && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date)) && num(r, 'weightKg'),
  measurements: (r) => str(r, 'type') && str(r, 'date') && num(r, 'valueCm'),
  settings: (r) => r.id === 'settings' && (r.unit === 'kg' || r.unit === 'lb'),
  exerciseNotes: (r) => typeof r.note === 'string' && typeof r.favourite === 'boolean',
}

/**
 * Validates a parsed backup file. Shape errors reject the whole file (nothing is half-restored);
 * rows whose parent is missing (a set without its workout) are dropped and counted.
 * `knownExerciseIds` are exercises that exist anyway (the built-in library).
 */
export function validateBackup(
  input: unknown,
  knownExerciseIds: ReadonlySet<string> = new Set(),
): ValidationResult {
  if (!isObj(input) || input.app !== 'overload')
    return { ok: false, error: "This isn't an Urban Workout backup file." }
  if (input.format !== BACKUP_FORMAT)
    return {
      ok: false,
      error: `This backup uses format ${String(input.format)}; this version of the app reads format ${BACKUP_FORMAT}. Update the app and try again.`,
    }
  if (!isObj(input.tables)) return { ok: false, error: 'The backup has no data in it.' }
  const raw = input.tables
  const tables = {} as Record<keyof BackupTables, Obj[]>
  for (const name of BACKUP_TABLES) {
    const rows = raw[name] ?? []
    if (!Array.isArray(rows)) return { ok: false, error: `"${name}" should be a list.` }
    for (const [i, row] of rows.entries()) {
      if (!isObj(row) || !str(row, 'id') || !ROW_CHECKS[name](row))
        return { ok: false, error: `Row ${i + 1} of "${name}" is damaged or incomplete.` }
    }
    const ids = new Set(rows.map((r: Obj) => r.id))
    if (ids.size !== rows.length) return { ok: false, error: `"${name}" has duplicate ids.` }
    tables[name] = rows as Obj[]
  }
  if (tables.settings.length > 1)
    return { ok: false, error: 'The backup has more than one settings row.' }

  // Referential integrity: drop orphans rather than reject.
  const exerciseIds = new Set([...knownExerciseIds, ...tables.exercises.map((e) => e.id as string)])
  const workoutIds = new Set(tables.workouts.map((w) => w.id as string))
  const wes = tables.workoutExercises.filter(
    (we) => workoutIds.has(we.workoutId as string) && exerciseIds.has(we.exerciseId as string),
  )
  const weIds = new Set(wes.map((we) => we.id as string))
  const sets = tables.sets.filter((s) => weIds.has(s.workoutExerciseId as string))
  const orphansDropped =
    tables.workoutExercises.length - wes.length + (tables.sets.length - sets.length)
  // At most one active workout: keep the newest.
  const active = tables.workouts
    .filter((w) => w.status === 'active')
    .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
  const workouts = tables.workouts.map((w) =>
    w.status === 'active' && w !== active[0]
      ? { ...w, status: 'done', finishedAt: w.startedAt }
      : w,
  )

  const backup: Backup = {
    app: 'overload',
    format: BACKUP_FORMAT,
    schemaVersion: num(input, 'schemaVersion') ? (input.schemaVersion as number) : 1,
    appVersion: str(input, 'appVersion') ? (input.appVersion as string) : 'unknown',
    exportedAt: str(input, 'exportedAt') ? (input.exportedAt as string) : '',
    tables: {
      ...(tables as unknown as BackupTables),
      workouts: workouts as unknown as Workout[],
      workoutExercises: wes as unknown as WorkoutExercise[],
      sets: sets as unknown as WorkoutSet[],
    },
  }
  return {
    ok: true,
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      workouts: backup.tables.workouts.filter((w) => w.status === 'done').length,
      sets: backup.tables.sets.filter((s) => s.completed).length,
      templates: backup.tables.templates.length,
      bodyWeights: backup.tables.bodyWeights.length,
      customExercises: backup.tables.exercises.filter((e) => e.isCustom).length,
      orphansDropped,
    },
  }
}

/** Parses file text; JSON errors become a friendly message. */
export function parseBackupText(
  text: string,
  knownExerciseIds?: ReadonlySet<string>,
): ValidationResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: "That file isn't valid JSON, so it can't be a backup." }
  }
  return validateBackup(json, knownExerciseIds)
}

/** Whole days since the last backup, or null if never. */
export function daysSinceBackup(lastBackupAt: string | undefined, now: Date): number | null {
  if (!lastBackupAt) return null
  return Math.floor((now.getTime() - new Date(lastBackupAt).getTime()) / 86_400_000)
}

/**
 * Remind after 14 days without a backup (or none at all), once there is something worth losing,
 * unless snoozed.
 */
export function shouldNudgeBackup({
  lastBackupAt,
  snoozedUntil,
  workouts,
  now,
}: {
  lastBackupAt?: string
  snoozedUntil?: string
  workouts: number
  now: Date
}): boolean {
  if (workouts < 3) return false
  if (snoozedUntil && new Date(snoozedUntil) > now) return false
  const days = daysSinceBackup(lastBackupAt, now)
  return days === null || days >= 14
}
