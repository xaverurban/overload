import type { TemplateExercise } from '@/db/types'

/** True if the workout's exercises (in order) differ from the template's. */
export function templateChanged(
  template: TemplateExercise[],
  workoutExerciseIds: string[],
): boolean {
  const t = [...template].sort((a, b) => a.order - b.order).map((e) => e.exerciseId)
  return t.length !== workoutExerciseIds.length || t.some((id, i) => id !== workoutExerciseIds[i])
}

export interface WorkoutExerciseShape {
  exerciseId: string
  workingSets: number
  restSec?: number
}

/**
 * New template exercise list matching the workout. Exercises already in the template keep
 * their settings; new ones take the number of working sets done today.
 */
export function mergeTemplate(
  template: TemplateExercise[],
  workout: WorkoutExerciseShape[],
): TemplateExercise[] {
  const pool = [...template].sort((a, b) => a.order - b.order)
  return workout.map((w, order) => {
    const i = pool.findIndex((t) => t.exerciseId === w.exerciseId)
    if (i !== -1) {
      const [kept] = pool.splice(i, 1)
      return { ...kept!, order }
    }
    return {
      exerciseId: w.exerciseId,
      order,
      targetSets: Math.max(1, w.workingSets),
      restSec: w.restSec,
    }
  })
}
