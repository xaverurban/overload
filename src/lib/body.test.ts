import { describe, expect, it } from 'vitest'
import {
  bmi,
  bmiCategory,
  emaTrend,
  expectedWeight,
  goalDirection,
  goalFromSettings,
  goalWarnings,
  planDelta,
  plannedGoalDate,
  prefillWeight,
  projectGoalDate,
  weeklyRate,
  weightForBmi,
  type Goal,
} from './body'

describe('emaTrend', () => {
  it('starts at the first weigh-in and smooths with alpha 0.1', () => {
    const t = emaTrend([
      { date: '2026-01-01', weightKg: 80 },
      { date: '2026-01-02', weightKg: 82 },
    ])
    expect(t.map((p) => p.trendKg)).toEqual([80, 80.2])
  })

  it('steps day by day, carrying the trend over gaps', () => {
    const t = emaTrend([
      { date: '2026-01-01', weightKg: 80 },
      { date: '2026-01-04', weightKg: 79 },
    ])
    expect(t.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'])
    expect(t[1]).toEqual({ date: '2026-01-02', weightKg: null, trendKg: 80 })
    expect(t[3]!.trendKg).toBeCloseTo(79.9)
  })

  it('sorts input and can extend to a later date', () => {
    const t = emaTrend(
      [
        { date: '2026-01-02', weightKg: 81 },
        { date: '2026-01-01', weightKg: 80 },
      ],
      0.1,
      '2026-01-05',
    )
    expect(t).toHaveLength(5)
    expect(t.at(-1)!.trendKg).toBeCloseTo(80.1)
  })

  it('returns nothing for no data', () => {
    expect(emaTrend([])).toEqual([])
  })
})

const cut: Goal = {
  startDate: '2026-01-01',
  startWeightKg: 84,
  goalWeightKg: 80,
  rateKgPerWeek: 0.5,
}

describe('goal plan', () => {
  it('knows the direction', () => {
    expect(goalDirection(cut)).toBe(-1)
    expect(goalDirection({ startWeightKg: 70, goalWeightKg: 75 })).toBe(1)
    expect(goalDirection({ startWeightKg: 70, goalWeightKg: 70 })).toBe(0)
  })

  it('draws a straight line that stops at the goal', () => {
    expect(expectedWeight(cut, '2025-12-25')).toBe(84)
    expect(expectedWeight(cut, '2026-01-15')).toBeCloseTo(83)
    expect(expectedWeight(cut, '2026-06-01')).toBe(80)
    const bulk = { ...cut, startWeightKg: 70, goalWeightKg: 72, rateKgPerWeek: 0.25 }
    expect(expectedWeight(bulk, '2026-01-29')).toBeCloseTo(71)
    expect(expectedWeight(bulk, '2027-01-01')).toBe(72)
  })

  it('dates the end of the plan', () => {
    expect(plannedGoalDate(cut)).toBe('2026-02-26') // 8 weeks
    expect(plannedGoalDate({ ...cut, rateKgPerWeek: 0 })).toBeNull()
  })

  it('reports ahead/behind relative to the direction', () => {
    // Plan says 83 on Jan 15.
    expect(planDelta(cut, 82.5, '2026-01-15')).toBeCloseTo(0.5) // lighter = ahead on a cut
    expect(planDelta(cut, 83.8, '2026-01-15')).toBeCloseTo(-0.8)
    const bulk = { ...cut, startWeightKg: 70, goalWeightKg: 72, rateKgPerWeek: 0.25 }
    expect(planDelta(bulk, 71.4, '2026-01-29')).toBeCloseTo(0.4) // heavier = ahead on a bulk
    const maintain = { ...cut, goalWeightKg: 84 }
    expect(planDelta(maintain, 85, '2026-02-01')).toBeCloseTo(-1)
  })
})

describe('weeklyRate', () => {
  const days = (n: number, perDay: number) =>
    Array.from({ length: n }, (_, i) => ({
      date: `d${i}`,
      weightKg: null,
      trendKg: 80 + i * perDay,
    }))

  it('averages the last 4 weeks of trend', () => {
    expect(weeklyRate(days(60, -0.05))).toBeCloseTo(-0.35)
  })

  it('uses a shorter window when there is less history, but needs a week', () => {
    expect(weeklyRate(days(15, 0.02))).toBeCloseTo(0.14)
    expect(weeklyRate(days(7, 0.02))).toBeNull()
  })
})

describe('projectGoalDate', () => {
  it('projects at the current rate', () => {
    expect(projectGoalDate(82, 80, -0.5, '2026-01-01', -1)).toEqual({
      kind: 'date',
      date: '2026-01-29',
    })
  })

  it('handles reached, wrong-way and flat trends', () => {
    expect(projectGoalDate(79.9, 80, -0.5, '2026-01-01', -1)).toEqual({ kind: 'reached' })
    expect(projectGoalDate(82, 80, 0.2, '2026-01-01', -1)).toEqual({ kind: 'none' })
    expect(projectGoalDate(82, 80, 0, '2026-01-01', -1)).toEqual({ kind: 'none' })
    expect(projectGoalDate(82, 80, null, '2026-01-01', -1)).toEqual({ kind: 'none' })
    expect(projectGoalDate(100, 60, -0.01, '2026-01-01', -1)).toEqual({ kind: 'none' })
  })
})

describe('BMI', () => {
  it('computes and categorises (WHO)', () => {
    expect(bmi(81, 180)).toBeCloseTo(25)
    expect(bmiCategory(18.4)).toBe('underweight')
    expect(bmiCategory(18.5)).toBe('healthy')
    expect(bmiCategory(24.9)).toBe('healthy')
    expect(bmiCategory(25)).toBe('overweight')
    expect(bmiCategory(30)).toBe('obese')
    expect(weightForBmi(18.5, 180)).toBeCloseTo(59.94)
  })
})

describe('goalWarnings', () => {
  it('flags a loss rate above 1% of body weight a week', () => {
    expect(goalWarnings({ currentKg: 80, goalKg: 75, rateKgPerWeek: 0.8 })).toEqual([])
    expect(goalWarnings({ currentKg: 80, goalKg: 75, rateKgPerWeek: 1 })).toEqual([
      { kind: 'fast-loss', maxKgPerWeek: 0.8 },
    ])
    // Gaining fast is not this warning's business.
    expect(goalWarnings({ currentKg: 80, goalKg: 85, rateKgPerWeek: 1 })).toEqual([])
  })

  it('flags a goal below BMI 18.5', () => {
    const w = goalWarnings({ currentKg: 65, goalKg: 58, rateKgPerWeek: 0.25, heightCm: 180 })
    expect(w).toHaveLength(1)
    expect(w[0]!.kind).toBe('low-bmi')
  })
})

describe('prefillWeight', () => {
  const entries = [
    { date: '2026-01-01', weightKg: 80 },
    { date: '2026-01-03', weightKg: 79.6 },
    { date: '2026-01-09', weightKg: 79 },
  ]
  it("uses today's entry, else the latest before today", () => {
    expect(prefillWeight(entries, '2026-01-03')).toBe(79.6)
    expect(prefillWeight(entries, '2026-01-05')).toBe(79.6)
    expect(prefillWeight([], '2026-01-05')).toBeNull()
  })
})

describe('goalFromSettings', () => {
  it('needs every part, and normalises a signed rate', () => {
    expect(goalFromSettings({ goalWeightKg: 78 })).toBeNull()
    expect(
      goalFromSettings({
        goalStartDate: '2026-01-01',
        goalStartWeightKg: 84,
        goalWeightKg: 78,
        targetRateKgPerWeek: -0.35,
      }),
    ).toEqual({ startDate: '2026-01-01', startWeightKg: 84, goalWeightKg: 78, rateKgPerWeek: 0.35 })
  })
})
