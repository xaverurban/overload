import { isWorkingSet, topWeight, type CalcSet } from './calc'

export interface ProgressionHint {
  /** Reps hit on every working set last time (the top of the range). */
  reps: number
  /** Suggested new weight, in kg. */
  suggestKg: number
}

/**
 * Double progression: if every working set last time reached the top of the rep range,
 * suggest adding one weight step. `stepKg` is the stepper increment converted to kg.
 */
export function progressionHint(
  lastSessionSets: CalcSet[],
  repRangeMax: number | undefined,
  stepKg: number,
): ProgressionHint | null {
  if (!repRangeMax || stepKg <= 0) return null
  const work = lastSessionSets.filter(isWorkingSet)
  if (work.length === 0) return null
  if (!work.every((s) => (s.reps ?? 0) >= repRangeMax)) return null
  const top = topWeight(work)
  if (top <= 0) return null
  return { reps: repRangeMax, suggestKg: top + stepKg }
}
