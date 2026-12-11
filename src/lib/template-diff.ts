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

export interface TemplateUpdate {
  /** Exercises done today that the template doesn't have, in workout order. */
  added: string[]
  /** The exercises both have are in a different order. */
  reordered: boolean
  /** Superset grouping differs (compared over the merged list). */
  supersets: boolean
  changed: boolean
  /** The template as it would be saved. */
  exercises: TemplateExercise[]
}

/**
 * What saving today's workout back to its template would change. Template exercises that
 * weren't done today (skipped, or the session was cut short) are never removed: they keep
 * their place after the exercise they followed in the template. Removing an exercise for good
 * is done in the template editor.
 */
export function templateUpdate(
  template: TemplateExercise[],
  workout: WorkoutExerciseShape[],
): TemplateUpdate {
  const ordered = [...template].sort((a, b) => a.order - b.order)
  const inTemplate = new Set(ordered.map((t) => t.exerciseId))
  const doneIds = new Set(workout.map((w) => w.exerciseId))
  const added = workout.map((w) => w.exerciseId).filter((id) => !inTemplate.has(id))

  const keptOrderTemplate = ordered.map((t) => t.exerciseId).filter((id) => doneIds.has(id))
  const keptOrderWorkout = workout.map((w) => w.exerciseId).filter((id) => inTemplate.has(id))
  const reordered = keptOrderTemplate.some((id, i) => id !== keptOrderWorkout[i])

  // Workout order, then each skipped template exercise slotted in after its template neighbour.
  const shape: WorkoutExerciseShape[] = [...workout]
  // A skipped exercise rejoins its superset under the id today's partner carries.
  const supersetIdFor = (t: TemplateExercise): string | undefined => {
    if (!t.supersetId) return undefined
    const partner = ordered.find(
      (o) =>
        o.supersetId === t.supersetId && o.exerciseId !== t.exerciseId && doneIds.has(o.exerciseId),
    )
    if (!partner) return t.supersetId
    return workout.find((w) => w.exerciseId === partner.exerciseId)?.supersetId
  }
  ordered.forEach((t, i) => {
    if (doneIds.has(t.exerciseId)) return
    const supersetId = supersetIdFor(t)
    const before = ordered[i - 1]?.exerciseId
    const at = before === undefined ? 0 : shape.findIndex((s) => s.exerciseId === before) + 1
    shape.splice(at, 0, {
      exerciseId: t.exerciseId,
      workingSets: t.targetSets,
      restSec: t.restSec,
      ...(supersetId ? { supersetId } : {}),
    })
  })
  const exercises = mergeTemplate(ordered, shape)
  const supersets = supersetsChanged(ordered, exercises)
  return {
    added,
    reordered,
    supersets,
    changed: added.length > 0 || reordered || supersets,
    exercises,
  }
}
