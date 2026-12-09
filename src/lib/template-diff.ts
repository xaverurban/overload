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
  supersetId?: string
}

/**
 * Supersets as positions, independent of their ids: for each exercise, the index of the first
 * exercise in its superset (or its own index when it isn't in one).
 */
function supersetPattern(items: { supersetId?: string }[]): number[] {
  return items.map((it, i) => {
    if (!it.supersetId) return i
    const first = items.findIndex((x) => x.supersetId === it.supersetId)
    const size = items.filter((x) => x.supersetId === it.supersetId).length
    return size > 1 ? first : i
  })
}

/** True if the workout groups exercises into supersets differently from the template. */
export function supersetsChanged(
  template: TemplateExercise[],
  workout: { supersetId?: string }[],
): boolean {
  const t = supersetPattern([...template].sort((a, b) => a.order - b.order))
  const w = supersetPattern(workout)
  return t.length !== w.length || t.some((v, i) => v !== w[i])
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
      const { supersetId: _old, ...rest } = kept!
      return { ...rest, order, ...(w.supersetId ? { supersetId: w.supersetId } : {}) }
    }
    return {
      exerciseId: w.exerciseId,
      order,
      targetSets: Math.max(1, w.workingSets),
      restSec: w.restSec,
      ...(w.supersetId ? { supersetId: w.supersetId } : {}),
    }
  })
}
