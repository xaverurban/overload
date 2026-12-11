import type { Unit, KgIncrement } from '@/lib/units'
import type { WeekStartsOn } from '@/lib/dates'
import type { LoadType } from '@/lib/load'
import type { TrackType } from '@/lib/track'
import type { WarmupStep } from '@/lib/warmups'

/**
 * Every row has a string UUID id plus createdAt/updatedAt ISO timestamps, and every delete
 * writes a tombstone to `deletions`. That is what a later sync layer (Dexie Cloud, Supabase)
 * needs, without making today's local queries filter out soft-deleted rows.
 * All weights are stored in kg at full precision; convert only for display.
 */
export interface Row {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Exercise extends Row {
  name: string
  primaryMuscle: string
  secondaryMuscles: string[]
  equipment: string
  isCustom: boolean
  /** Set only when the user picks a rest time for this exercise; else Settings' default applies. */
  defaultRestSec?: number
  /** Unused since v2 (pinned notes live in `exerciseNotes`); kept so old rows stay valid. */
  notes: string
  /** Set instead of deleting when history still references the exercise. */
  archivedAt?: string
  /** Custom exercises only: the user's own how-to steps. */
  steps?: string[]
  /** Custom exercises only: a compressed photo as a data URL. */
  photo?: string
  /** How the weight field is read; absent means 'weighted'. */
  loadType?: LoadType
  /** What a set records besides weight; absent means 'reps'. */
  trackType?: TrackType
}

export interface TemplateExercise {
  exerciseId: string
  order: number
  targetSets: number
  repRangeMin?: number
  repRangeMax?: number
  restSec?: number
  /** Exercises sharing an id form a superset (done back to back, rest after the last). */
  supersetId?: string
}

export interface Template extends Row {
  name: string
  colour: string
  emoji?: string
  exercises: TemplateExercise[]
  lastUsedAt?: string
}

export type WorkoutStatus = 'active' | 'done'

export interface Workout extends Row {
  name: string
  templateId?: string
  startedAt: string
  finishedAt?: string
  notes: string
  status: WorkoutStatus
}

export interface WorkoutExercise extends Row {
  workoutId: string
  exerciseId: string
  order: number
  notes: string
  /** Copied from the template when started from one; drives progression hints. */
  repRangeMin?: number
  repRangeMax?: number
  restSec?: number
  /** Exercises sharing an id form a superset (done back to back, rest after the last). */
  supersetId?: string
}

export type SetType = 'warmup' | 'working' | 'drop' | 'failure'

export interface WorkoutSet extends Row {
  workoutExerciseId: string
  order: number
  type: SetType
  weightKg: number | null
  reps: number | null
  rir?: number | null
  /** Timed sets (planks) and cardio. */
  durationSec?: number | null
  /** Carries and cardio, in metres. */
  distanceM?: number | null
  completed: boolean
  completedAt?: string
  /** True while values were copied from last time and not yet touched or confirmed. */
  prefilled?: boolean
}

export interface BodyWeight extends Row {
  /** Local calendar date "yyyy-MM-dd"; unique, so re-logging a day overwrites it. */
  date: string
  weightKg: number
  note: string
}

export type MeasurementType = 'waist'

export interface Measurement extends Row {
  type: MeasurementType
  date: string
  valueCm: number
}

export type Theme = 'dark' | 'light' | 'system'

export interface Settings {
  id: 'settings'
  updatedAt: string
  unit: Unit
  heightCm?: number
  goalWeightKg?: number
  goalStartDate?: string
  goalStartWeightKg?: number
  targetRateKgPerWeek?: number
  weeklyWorkoutGoal: number
  defaultRestSec: number
  kgIncrement: KgIncrement
  showRir: boolean
  theme: Theme
  weekStartsOn: WeekStartsOn
  restTimerSound: boolean
  /** Plate calculator, in the display unit. Absent = the standard set for that unit. */
  plateBar?: number
  plateSet?: number[]
  /** Warm-up generator steps. Absent = bar × 10, 50% × 5, 70% × 3, 85% × 1. */
  warmupSteps?: WarmupStep[]
  /** Android app only. Off unless the user turns them on. */
  reminders?: Reminders
}

export interface Reminders {
  workout?: { enabled: boolean; /** 0 = Sunday … 6 = Saturday */ days: number[]; time: string }
  weighIn?: { enabled: boolean; time: string }
}

export type PRType = 'weight' | 'reps-at-weight' | 'e1rm' | 'volume' | 'duration' | 'distance'

/** Derived cache, always rebuildable from sets. */
export interface PersonalRecord {
  id: string
  exerciseId: string
  type: PRType
  value: number
  /** For reps-at-weight: the weight the rep record was set at. */
  weightKg?: number
  setId: string
  workoutId: string
  achievedAt: string
}

export interface Deletion {
  id: string
  table: string
  deletedAt: string
}

export interface Meta {
  key: string
  value: unknown
}

/** The user's own note and favourite flag for any exercise. `id` is the exercise id. */
export interface ExerciseNote extends Row {
  note: string
  favourite: boolean
  /** The user's weight step for this exercise, in the unit it was chosen in. */
  weightStep?: { value: number; unit: Unit }
}
