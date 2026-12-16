/**
 * Strength levels for five barbell lifts, as a multiple of bodyweight (estimated 1RM ÷
 * bodyweight). The thresholds are rounded from widely used bodyweight-ratio standards; sources
 * differ, and age, height and training age all matter, so the app presents them as a rough
 * guide, never a verdict.
 */

export type StandardsSet = 'men' | 'women'

export const LEVELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const
export type Level = (typeof LEVELS)[number]

export const STRENGTH_LIFTS = [
  { id: 'seed-back-squat-barbell', name: 'Squat' },
  { id: 'seed-bench-press-barbell', name: 'Bench press' },
  { id: 'seed-deadlift-barbell', name: 'Deadlift' },
  { id: 'seed-overhead-press-barbell', name: 'Overhead press' },
  { id: 'seed-bent-over-row-barbell', name: 'Barbell row' },
] as const

type Ratios = readonly [number, number, number, number, number]

const STANDARDS: Record<StandardsSet, Record<string, Ratios>> = {
  men: {
    'seed-back-squat-barbell': [0.75, 1.25, 1.5, 2.25, 2.75],
    'seed-bench-press-barbell': [0.5, 0.75, 1.0, 1.5, 2.0],
    'seed-deadlift-barbell': [1.0, 1.5, 2.0, 2.5, 3.0],
    'seed-overhead-press-barbell': [0.35, 0.55, 0.75, 1.0, 1.35],
    'seed-bent-over-row-barbell': [0.5, 0.75, 1.0, 1.5, 1.75],
  },
  women: {
    'seed-back-squat-barbell': [0.5, 0.75, 1.25, 1.5, 2.0],
    'seed-bench-press-barbell': [0.25, 0.5, 0.75, 1.0, 1.5],
    'seed-deadlift-barbell': [0.5, 1.0, 1.25, 1.75, 2.5],
    'seed-overhead-press-barbell': [0.2, 0.35, 0.5, 0.75, 1.0],
    'seed-bent-over-row-barbell': [0.25, 0.4, 0.65, 0.9, 1.2],
  },
}

export interface StrengthLevel {
  /** e1RM ÷ bodyweight. */
  ratio: number
  /** Highest level reached, or null below Beginner. */
  level: Level | null
  /** The next level and how much more e1RM (kg) it takes; null at Elite. */
  next: { level: Level; kgNeeded: number } | null
  /** 0–1 through the current band (towards the next level). */
  progress: number
}

export function hasStandards(exerciseId: string): boolean {
  return exerciseId in STANDARDS.men
}

export function strengthLevel(
  exerciseId: string,
  e1rmKg: number,
  bodyweightKg: number,
  set: StandardsSet,
): StrengthLevel | null {
  const r = STANDARDS[set][exerciseId]
  if (!r || bodyweightKg <= 0 || e1rmKg <= 0) return null
  const ratio = e1rmKg / bodyweightKg
  let i = -1
  while (i + 1 < r.length && ratio >= r[i + 1]! - 1e-9) i++
  const level = i >= 0 ? LEVELS[i]! : null
  if (i === r.length - 1) return { ratio, level, next: null, progress: 1 }
  const from = i >= 0 ? r[i]! : 0
  const to = r[i + 1]!
  return {
    ratio,
    level,
    next: { level: LEVELS[i + 1]!, kgNeeded: Math.max(0, to * bodyweightKg - e1rmKg) },
    progress: Math.min(1, Math.max(0, (ratio - from) / (to - from))),
  }
}
