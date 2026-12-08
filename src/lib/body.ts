import { addDays, differenceInCalendarDays } from 'date-fns'
import { localDateKey, parseLocalDate } from './dates'

/** One weigh-in per local calendar date ("yyyy-MM-dd"). */
export interface WeighIn {
  date: string
  weightKg: number
}

export interface TrendPoint {
  date: string
  /** The weigh-in that day, or null on a day without one. */
  weightKg: number | null
  trendKg: number
}

export const TREND_ALPHA = 0.1

/**
 * Exponentially smoothed trend (the Hacker's Diet method). Steps one calendar day at a time
 * from the first weigh-in to `until` (default: the last weigh-in). A day without a weigh-in
 * carries the trend forward unchanged, so gaps neither drag the trend nor invent data.
 */
export function emaTrend(entries: WeighIn[], alpha = TREND_ALPHA, until?: string): TrendPoint[] {
  if (entries.length === 0) return []
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  const byDate = new Map(sorted.map((e) => [e.date, e.weightKg]))
  const first = parseLocalDate(sorted[0]!.date)
  const lastKey = until && until > sorted.at(-1)!.date ? until : sorted.at(-1)!.date
  const days = differenceInCalendarDays(parseLocalDate(lastKey), first)
  const out: TrendPoint[] = []
  let trend = sorted[0]!.weightKg
  for (let i = 0; i <= days; i++) {
    const date = localDateKey(addDays(first, i))
    const w = byDate.get(date) ?? null
    if (w !== null && i > 0) trend = trend + alpha * (w - trend)
    out.push({ date, weightKg: w, trendKg: trend })
  }
  return out
}

export interface Goal {
  startDate: string
  startWeightKg: number
  goalWeightKg: number
  /** Planned rate, always positive; direction comes from start → goal. */
  rateKgPerWeek: number
}

/** Builds a Goal from settings, or null if any part is missing. */
export function goalFromSettings(s: {
  goalStartDate?: string
  goalStartWeightKg?: number
  goalWeightKg?: number
  targetRateKgPerWeek?: number
}): Goal | null {
  if (
    !s.goalStartDate ||
    s.goalStartWeightKg === undefined ||
    s.goalWeightKg === undefined ||
    s.targetRateKgPerWeek === undefined
  )
    return null
  return {
    startDate: s.goalStartDate,
    startWeightKg: s.goalStartWeightKg,
    goalWeightKg: s.goalWeightKg,
    rateKgPerWeek: Math.abs(s.targetRateKgPerWeek),
  }
}

/** -1 losing, +1 gaining, 0 maintaining. */
export function goalDirection(goal: Pick<Goal, 'startWeightKg' | 'goalWeightKg'>): -1 | 0 | 1 {
  const d = goal.goalWeightKg - goal.startWeightKg
  return Math.abs(d) < 1e-9 ? 0 : d > 0 ? 1 : -1
}

/** Where the plan says you should be on `date`: a straight line from start, held at the goal. */
export function expectedWeight(goal: Goal, date: string): number {
  const dir = goalDirection(goal)
  const days = differenceInCalendarDays(parseLocalDate(date), parseLocalDate(goal.startDate))
  if (days <= 0 || dir === 0) return goal.startWeightKg
  const moved = goal.startWeightKg + dir * Math.abs(goal.rateKgPerWeek) * (days / 7)
  return dir < 0 ? Math.max(moved, goal.goalWeightKg) : Math.min(moved, goal.goalWeightKg)
}

/** The date the plan line reaches the goal, or null when the rate is zero. */
export function plannedGoalDate(goal: Goal): string | null {
  const rate = Math.abs(goal.rateKgPerWeek)
  if (goalDirection(goal) === 0) return goal.startDate
  if (rate === 0) return null
  const weeks = Math.abs(goal.goalWeightKg - goal.startWeightKg) / rate
  return localDateKey(addDays(parseLocalDate(goal.startDate), Math.ceil(weeks * 7)))
}

/**
 * Positive = ahead of plan, negative = behind, in kg. Direction-aware: when losing, being
 * lighter than planned is ahead; when gaining, being heavier is. When maintaining, it is the
 * negative distance from the target (never "ahead").
 */
export function planDelta(goal: Goal, trendKg: number, date: string): number {
  const expected = expectedWeight(goal, date)
  const dir = goalDirection(goal)
  if (dir === 0) return -Math.abs(trendKg - expected)
  return (trendKg - expected) * dir
}

/**
 * Average change per week of the trend over the last `weeks` weeks (kg/week; negative = losing).
 * Uses a shorter window if there is less history, but at least 7 days; otherwise null.
 */
export function weeklyRate(trend: TrendPoint[], weeks = 4): number | null {
  if (trend.length < 8) return null
  const last = trend.at(-1)!
  const span = Math.min(weeks * 7, trend.length - 1)
  const from = trend[trend.length - 1 - span]!
  return ((last.trendKg - from.trendKg) / span) * 7
}

export type Projection =
  | { kind: 'reached' }
  | { kind: 'date'; date: string }
  /** Trend is flat or heading away from the goal. */
  | { kind: 'none' }

/** When the goal is reached at the current rate. Over ~3 years away counts as "none". */
export function projectGoalDate(
  trendKg: number,
  goalKg: number,
  ratePerWeek: number | null,
  from: string,
  direction: -1 | 0 | 1,
): Projection {
  const remaining = goalKg - trendKg
  if (direction === 0 || remaining * direction <= 0.05 || Math.abs(remaining) <= 0.05)
    return { kind: 'reached' }
  if (ratePerWeek === null || ratePerWeek * direction <= 0.01) return { kind: 'none' }
  const days = Math.ceil((remaining / ratePerWeek) * 7)
  if (days > 3 * 365) return { kind: 'none' }
  return { kind: 'date', date: localDateKey(addDays(parseLocalDate(from), days)) }
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

export type BmiCategory = 'underweight' | 'healthy' | 'overweight' | 'obese'

/** WHO adult categories. */
export function bmiCategory(value: number): BmiCategory {
  if (value < 18.5) return 'underweight'
  if (value < 25) return 'healthy'
  if (value < 30) return 'overweight'
  return 'obese'
}

export const BMI_LABEL: Record<BmiCategory, string> = {
  underweight: 'Underweight',
  healthy: 'Healthy',
  overweight: 'Overweight',
  obese: 'Obese',
}

/** Weight (kg) at a given BMI for this height. */
export function weightForBmi(value: number, heightCm: number): number {
  const m = heightCm / 100
  return value * m * m
}

export type GuardrailWarning =
  | { kind: 'fast-loss'; maxKgPerWeek: number }
  | { kind: 'low-bmi'; goalBmi: number; minHealthyKg: number }

/**
 * Warnings (never blocks): losing faster than ~1% of body weight a week, or a goal that works
 * out below BMI 18.5.
 */
export function goalWarnings({
  currentKg,
  goalKg,
  rateKgPerWeek,
  heightCm,
}: {
  currentKg: number
  goalKg: number
  rateKgPerWeek: number
  heightCm?: number
}): GuardrailWarning[] {
  const out: GuardrailWarning[] = []
  const maxKgPerWeek = currentKg * 0.01
  if (goalKg < currentKg && Math.abs(rateKgPerWeek) > maxKgPerWeek + 1e-9)
    out.push({ kind: 'fast-loss', maxKgPerWeek })
  if (heightCm) {
    const goalBmi = bmi(goalKg, heightCm)
    if (goalBmi < 18.5)
      out.push({ kind: 'low-bmi', goalBmi, minHealthyKg: weightForBmi(18.5, heightCm) })
  }
  return out
}

/** Value to pre-fill "Log today's weight": today's entry if any, else the latest before it. */
export function prefillWeight(entries: WeighIn[], today: string): number | null {
  let best: WeighIn | null = null
  for (const e of entries) if (e.date <= today && (!best || e.date > best.date)) best = e
  return best?.weightKg ?? null
}
