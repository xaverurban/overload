import { MUSCLE_GROUPS, muscleGroup, type MuscleGroup } from './muscles'

/**
 * A rough muscle recovery estimate, in the spirit of Fitbod's: each working set adds fatigue
 * to the muscles it works (the main one fully, secondary ones half), and fatigue fades
 * exponentially. About 10 hard sets on one muscle reads as 0% just after; two days later
 * that is about 74% recovered, three days about 86%. Only the last 7 days count. It's an
 * estimate: sleep, food and effort aren't in it, so the app labels it as one.
 */

export interface RecoverySet {
  /** When the set was done (ISO). */
  at: string
  primary: string
  secondary: string[]
}

const TAU_HOURS = 36
const FULL_FATIGUE = 10
const WINDOW_MS = 7 * 86_400_000
const SECONDARY_SHARE = 0.5

/** Recovery per muscle, 0 (just trained hard) to 100 (fresh). Muscles not trained are 100. */
export function muscleRecovery(sets: RecoverySet[], now: Date): Map<string, number> {
  const fatigue = new Map<string, number>()
  const add = (m: string, v: number) => fatigue.set(m, (fatigue.get(m) ?? 0) + v)
  for (const s of sets) {
    const age = now.getTime() - Date.parse(s.at)
    if (age < 0 || age > WINDOW_MS) continue
    const decay = Math.exp(-age / 3_600_000 / TAU_HOURS)
    add(s.primary, decay)
    for (const m of s.secondary) if (m !== s.primary) add(m, decay * SECONDARY_SHARE)
  }
  return new Map(
    [...fatigue].map(([m, f]) => [m, Math.round(100 * (1 - Math.min(1, f / FULL_FATIGUE)))]),
  )
}

export type RecoveryLevel = 'recovering' | 'nearly' | 'fresh'

export function recoveryLevel(pct: number): RecoveryLevel {
  return pct < 60 ? 'recovering' : pct < 85 ? 'nearly' : 'fresh'
}

export interface GroupRecovery {
  group: MuscleGroup
  pct: number
  level: RecoveryLevel
}

/** Per muscle group: its least recovered muscle decides. Least recovered first. */
export function groupRecovery(byMuscle: Map<string, number>): GroupRecovery[] {
  const pct = new Map<MuscleGroup, number>(MUSCLE_GROUPS.map((g) => [g, 100]))
  for (const [m, p] of byMuscle) {
    const g = muscleGroup(m)
    if (g) pct.set(g, Math.min(pct.get(g)!, p))
  }
  return MUSCLE_GROUPS.map((group) => ({
    group,
    pct: pct.get(group)!,
    level: recoveryLevel(pct.get(group)!),
  })).sort(
    (a, b) => a.pct - b.pct || MUSCLE_GROUPS.indexOf(a.group) - MUSCLE_GROUPS.indexOf(b.group),
  )
}
