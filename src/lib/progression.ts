import { isWorkingSet, topWeight, type CalcSet } from './calc'

export interface ProgressionHint {
  /** Reps hit on every working set last time (the top of the range). */
  reps: number
  /** Suggested new weight, in kg. */
  suggestKg: number
}

/**
 * Double progression: if every working set last time reached the top of the rep range,
 * suggest the next weight on the exercise's step grid (`stepKg` is the step converted to kg),
 * so a 22 kg dumbbell on a 2 kg grid goes to 24, never 24.5.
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
  const next = (Math.floor(top / stepKg + 1e-6) + 1) * stepKg
  return { reps: repRangeMax, suggestKg: next }
}
