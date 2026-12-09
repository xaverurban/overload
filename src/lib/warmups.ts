/** One warm-up step: a percentage of the first working weight (0 = empty bar) and reps. */
export interface WarmupStep {
  pct: number
  reps: number
}

export const DEFAULT_WARMUP: WarmupStep[] = [
  { pct: 0, reps: 10 },
  { pct: 50, reps: 5 },
  { pct: 70, reps: 3 },
  { pct: 85, reps: 1 },
]

/**
 * Warm-up sets leading up to a working weight. Weights round to the nearest `stepKg`
 * (e.g. 2.5 kg). Steps that come out at or below the bar (or zero, for exercises without a
 * bar), at or above the working weight, or equal to the previous step are dropped, so light
 * working weights get fewer warm-ups.
 */
export function warmupSets(
  workingKg: number,
  steps: WarmupStep[],
  opts: { barKg: number; stepKg: number },
): { weightKg: number; reps: number }[] {
  if (!(workingKg > 0)) return []
  const out: { weightKg: number; reps: number }[] = []
  for (const s of [...steps].sort((a, b) => a.pct - b.pct)) {
    const raw = s.pct === 0 ? opts.barKg : (workingKg * s.pct) / 100
    const weightKg = Math.round(raw / opts.stepKg) * opts.stepKg
    if (s.pct === 0 && opts.barKg <= 0) continue
    if (s.pct > 0 && weightKg <= opts.barKg) continue
    if (weightKg <= 0 || weightKg >= workingKg) continue
    if (out.length && weightKg <= out.at(-1)!.weightKg) continue
    out.push({ weightKg: Math.round(weightKg * 100) / 100, reps: s.reps })
  }
  return out
}

/** "50% × 5, 70% × 3" ⇄ steps, for the Settings text field. "bar" means the empty bar. */
export function formatWarmup(steps: WarmupStep[]): string {
  return steps.map((s) => `${s.pct === 0 ? 'bar' : `${s.pct}%`} × ${s.reps}`).join(', ')
}

export function parseWarmup(text: string): WarmupStep[] | null {
  const parts = text
    .split(/[,;\n]/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return []
  const steps: WarmupStep[] = []
  for (const p of parts) {
    const m = /^(bar|\d{1,3})\s*%?\s*[x×*]\s*(\d{1,2})$/i.exec(p)
    if (!m) return null
    const pct = m[1]!.toLowerCase() === 'bar' ? 0 : Number(m[1])
    const reps = Number(m[2])
    if (pct < 0 || pct >= 100 || reps < 1) return null
    steps.push({ pct, reps })
  }
  return steps.sort((a, b) => a.pct - b.pct)
}
