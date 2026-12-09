import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { listWorkoutStats, type WorkoutStats } from '@/db/history'
import { loadContext, withEffectiveLoad } from '@/db/load-context'
import type { Exercise, PersonalRecord } from '@/db/types'
import type { ProgressWorkout } from '@/lib/progress'

export interface ProgressData {
  stats: WorkoutStats[]
  workouts: ProgressWorkout[]
  exercises: Map<string, Exercise>
  prs: PersonalRecord[]
}

export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => {
    const [stats, exercises, prs, ctx] = await Promise.all([
      listWorkoutStats(),
      db.exercises.toArray(),
      db.personalRecords.orderBy('achievedAt').reverse().toArray(),
      loadContext(),
    ])
    return {
      stats,
      workouts: stats.map((s) => ({
        id: s.workout.id,
        startedAt: s.workout.startedAt,
        exercises: s.exercises.map((e) => ({
          exerciseId: e.we.exerciseId,
          // Volume charts count bodyweight for bodyweight exercises.
          sets: withEffectiveLoad(
            e.sets.filter((x) => x.completed),
            ctx.loadType(e.we.exerciseId),
            ctx.bodyweight(s.workout.startedAt),
          ),
        })),
      })),
      exercises: new Map(exercises.map((e) => [e.id, e])),
      prs,
    }
  }, [])
}
