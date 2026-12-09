import { db } from './db'
import type { WorkoutSet } from './types'
import { localDateKey } from '@/lib/dates'
import { bodyweightOn, effectiveLoadKg, type LoadType } from '@/lib/load'

export interface LoadContext {
  loadType: (exerciseId: string) => LoadType | undefined
  /** Bodyweight (kg) to use on the day of `iso`, or null without any weigh-ins. */
  bodyweight: (iso: string) => number | null
}

/** Exercise load types and weigh-ins, for counting bodyweight in volume. */
export async function loadContext(): Promise<LoadContext> {
  const [exercises, weighIns] = await Promise.all([
    db.exercises.filter((e) => !!e.loadType && e.loadType !== 'weighted').toArray(),
    db.bodyWeights.toArray(),
  ])
  const types = new Map(exercises.map((e) => [e.id, e.loadType]))
  return {
    loadType: (id) => types.get(id),
    bodyweight: (iso) => bodyweightOn(weighIns, localDateKey(iso)),
  }
}

/**
 * Sets with `weightKg` replaced by the load actually moved (bodyweight ± the typed weight)
 * for bodyweight and assisted exercises. For volume only; displayed values are unchanged.
 */
export function withEffectiveLoad<T extends Pick<WorkoutSet, 'weightKg'>>(
  sets: T[],
  loadType: LoadType | undefined,
  bodyweightKg: number | null,
): T[] {
  if (!loadType || loadType === 'weighted' || !bodyweightKg) return sets
  return sets.map((s) => ({ ...s, weightKg: effectiveLoadKg(s.weightKg, loadType, bodyweightKg) }))
}
