import { e1rm } from './calc'

/**
 * Estimated weights for 1–12 reps from an estimated one-rep max (Epley, the same formula the
 * app uses everywhere): weight = 1RM / (1 + reps / 30), with 1 rep = the 1RM itself.
 */
export function repMaxTable(
  oneRepMaxKg: number,
  maxReps = 12,
): { reps: number; weightKg: number }[] {
  if (!(oneRepMaxKg > 0)) return []
  return Array.from({ length: maxReps }, (_, i) => {
    const reps = i + 1
    return { reps, weightKg: reps === 1 ? oneRepMaxKg : oneRepMaxKg / (1 + reps / 30) }
  })
}

/** The best estimated 1RM among sets done since `sinceIso` (all sets if none qualify). */
export function bestRecentE1rm(
  sessions: {
    startedAt: string
    sets: { type: string; weightKg: number | null; reps: number | null }[]
  }[],
  sinceIso: string,
): { e1rmKg: number; from: { weightKg: number; reps: number; startedAt: string } } | null {
  const pick = (list: typeof sessions) => {
    let best: {
      e1rmKg: number
      from: { weightKg: number; reps: number; startedAt: string }
    } | null = null
    for (const s of list)
      for (const set of s.sets) {
        if (set.type === 'warmup' || !set.weightKg || !set.reps) continue
        const est = e1rm(set.weightKg, set.reps)
        if (est && (!best || est > best.e1rmKg))
          best = {
            e1rmKg: est,
            from: { weightKg: set.weightKg, reps: set.reps, startedAt: s.startedAt },
          }
      }
    return best
  }
  return pick(sessions.filter((s) => s.startedAt >= sinceIso)) ?? pick(sessions)
}
