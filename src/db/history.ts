import { db } from './db'
import type { PersonalRecord, Workout, WorkoutExercise, WorkoutSet } from './types'
import { totalReps, volume, workingSetCount } from '@/lib/calc'
import { loadContext, withEffectiveLoad, type LoadContext } from './load-context'
import { compareWorkouts, pickComparisonWorkout, type WorkoutComparison } from '@/lib/compare'
import { newId, nowIso } from '@/lib/ids'

export interface WorkoutDetailsExercise {
  we: WorkoutExercise
  sets: WorkoutSet[]
}

export interface WorkoutStats {
  workout: Workout
  durationSec: number
  workingSets: number
  reps: number
  volume: number
  exerciseCount: number
  prs: PersonalRecord[]
  exercises: WorkoutDetailsExercise[]
}

export function durationSec(w: Pick<Workout, 'startedAt' | 'finishedAt'>): number {
  if (!w.finishedAt) return 0
  return Math.max(0, (Date.parse(w.finishedAt) - Date.parse(w.startedAt)) / 1000)
}

function statsOf(
  workout: Workout,
  exercises: WorkoutDetailsExercise[],
  prs: PersonalRecord[],
  ctx: LoadContext,
): WorkoutStats {
  const sets = exercises.flatMap((e) => e.sets.filter((s) => s.completed))
  // Bodyweight exercises count bodyweight (± added or assisted weight) towards volume.
  const bw = ctx.bodyweight(workout.startedAt)
  const vol = exercises.reduce(
    (sum, e) =>
      sum +
      volume(
        withEffectiveLoad(
          e.sets.filter((s) => s.completed),
          ctx.loadType(e.we.exerciseId),
          bw,
        ),
      ),
    0,
  )
  return {
    workout,
    durationSec: durationSec(workout),
    workingSets: workingSetCount(sets),
    reps: totalReps(sets),
    volume: vol,
    exerciseCount: exercises.length,
    prs,
    exercises,
  }
}

/** All finished workouts with their stats, newest first. */
export async function listWorkoutStats(): Promise<WorkoutStats[]> {
  const workouts = (await db.workouts.where('status').equals('done').toArray()).sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  )
  const [wes, sets, prs, ctx] = await Promise.all([
    db.workoutExercises.toArray(),
    db.sets.toArray(),
    db.personalRecords.toArray(),
    loadContext(),
  ])
  const setsByWe = new Map<string, WorkoutSet[]>()
  for (const s of sets)
    setsByWe.set(s.workoutExerciseId, [...(setsByWe.get(s.workoutExerciseId) ?? []), s])
  const wesByWorkout = new Map<string, WorkoutExercise[]>()
  for (const we of wes)
    wesByWorkout.set(we.workoutId, [...(wesByWorkout.get(we.workoutId) ?? []), we])
  const prsByWorkout = new Map<string, PersonalRecord[]>()
  for (const p of prs) prsByWorkout.set(p.workoutId, [...(prsByWorkout.get(p.workoutId) ?? []), p])

  return workouts.map((w) => {
    const exercises = (wesByWorkout.get(w.id) ?? [])
      .sort((a, b) => a.order - b.order)
      .map((we) => ({ we, sets: (setsByWe.get(we.id) ?? []).sort((a, b) => a.order - b.order) }))
    return statsOf(w, exercises, prsByWorkout.get(w.id) ?? [], ctx)
  })
}

export async function workoutStats(workoutId: string): Promise<WorkoutStats | null> {
  const workout = await db.workouts.get(workoutId)
  if (!workout) return null
  const wes = await db.workoutExercises.where('workoutId').equals(workoutId).sortBy('order')
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(wes.map((w) => w.id))
    .toArray()
  const prs = await db.personalRecords.where('workoutId').equals(workoutId).toArray()
  const exercises = wes.map((we) => ({
    we,
    sets: sets.filter((s) => s.workoutExerciseId === we.id).sort((a, b) => a.order - b.order),
  }))
  return statsOf(workout, exercises, prs, await loadContext())
}

export interface ComparisonResult {
  previous: Workout
  comparison: WorkoutComparison
}

/** Compares a workout with the previous one from the same template (or with similar exercises). */
export async function comparisonFor(workoutId: string): Promise<ComparisonResult | null> {
  const current = await workoutStats(workoutId)
  if (!current) return null
  const all = await listWorkoutStats()
  const candidates = all
    .filter((s) => s.workout.id !== workoutId && s.workout.startedAt < current.workout.startedAt)
    .map((s) => ({
      id: s.workout.id,
      templateId: s.workout.templateId,
      exerciseIds: s.exercises.map((e) => e.we.exerciseId),
      stats: s,
    }))
  const picked = pickComparisonWorkout(
    {
      templateId: current.workout.templateId,
      exerciseIds: current.exercises.map((e) => e.we.exerciseId),
    },
    candidates,
  )
  if (!picked) return null
  const shape = (s: WorkoutStats) =>
    s.exercises.map((e) => ({
      exerciseId: e.we.exerciseId,
      sets: e.sets.filter((x) => x.completed),
    }))
  return {
    previous: picked.stats.workout,
    comparison: compareWorkouts(shape(current), shape(picked.stats)),
  }
}

/** Adds an already-completed set while editing a past workout. */
export async function addCompletedSet(workoutExerciseId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await db.sets.where('workoutExerciseId').equals(workoutExerciseId).sortBy('order')
    const last = sets.filter((s) => s.type !== 'warmup').at(-1) ?? sets.at(-1)
    const now = nowIso()
    await db.sets.add({
      id: newId(),
      workoutExerciseId,
      order: sets.length,
      type: 'working',
      weightKg: last?.weightKg ?? null,
      reps: last?.reps ?? null,
      completed: true,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    })
  })
}
