import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { previousPerformance } from '@/db/workouts'
import { historyBests } from '@/db/prs'
import type { Bests } from '@/lib/prs'
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from '@/db/types'

export interface WorkoutItem {
  we: WorkoutExercise
  exercise: Exercise | undefined
  sets: WorkoutSet[]
}

export interface WorkoutView {
  workout: Workout
  items: WorkoutItem[]
}

/** Workout + ordered exercises + ordered sets, live. null = not found; undefined = loading. */
export function useWorkoutView(workoutId: string | undefined): WorkoutView | null | undefined {
  return useLiveQuery(async () => {
    if (!workoutId) return null
    const workout = await db.workouts.get(workoutId)
    if (!workout) return null
    const wes = await db.workoutExercises.where('workoutId').equals(workoutId).sortBy('order')
    const [exercises, sets] = await Promise.all([
      db.exercises.bulkGet(wes.map((w) => w.exerciseId)),
      db.sets
        .where('workoutExerciseId')
        .anyOf(wes.map((w) => w.id))
        .toArray(),
    ])
    const items = wes.map((we, i) => ({
      we,
      exercise: exercises[i],
      sets: sets.filter((s) => s.workoutExerciseId === we.id).sort((a, b) => a.order - b.order),
    }))
    return { workout, items }
  }, [workoutId])
}

/**
 * Completed sets from the last session of each exercise, before this workout started.
 * Keyed by exerciseId. Doesn't change during a workout, so it only re-runs when the
 * set of exercises changes.
 */
export function usePreviousSets(
  exerciseIds: string[],
  workout: Pick<Workout, 'id' | 'startedAt'> | undefined,
): Map<string, WorkoutSet[]> | undefined {
  const key = [...new Set(exerciseIds)].sort().join(',')
  return useLiveQuery(async () => {
    const map = new Map<string, WorkoutSet[]>()
    if (!workout) return map
    for (const id of key ? key.split(',') : []) {
      const prev = await previousPerformance(id, {
        excludeWorkoutId: workout.id,
        beforeIso: workout.startedAt,
      })
      map.set(id, prev?.sets ?? [])
    }
    return map
  }, [key, workout?.id, workout?.startedAt])
}

/** Per-exercise bests from history before this workout, for live PR badges. */
export function useHistoryBests(
  exerciseIds: string[],
  workout: Pick<Workout, 'id' | 'startedAt'> | undefined,
): Map<string, Bests> | undefined {
  const key = [...new Set(exerciseIds)].sort().join(',')
  return useLiveQuery(
    async () => (workout && key ? historyBests(key.split(','), workout) : new Map<string, Bests>()),
    [key, workout?.id, workout?.startedAt],
  )
}
