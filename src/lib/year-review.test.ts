import { describe, expect, it } from 'vitest'
import { reviewYears, reviewYearToShow, yearReview, type ReviewWorkout } from './year-review'

const w = (
  id: string,
  startedAt: string,
  exerciseId: string,
  sets: [number, number][],
  durationSec = 3600,
): ReviewWorkout => ({
  id,
  name: `W ${id}`,
  startedAt,
  durationSec,
  exercises: [
    { exerciseId, sets: sets.map(([weightKg, reps]) => ({ type: 'working', weightKg, reps })) },
  ],
})

const muscles: Record<string, string> = { bench: 'chest', squat: 'quadriceps', dip: 'triceps' }
const opts = {
  weekStartsOn: 1 as const,
  primaryMuscleOf: (id: string) => muscles[id],
  isWeighted: (id: string) => id !== 'dip',
  isBarbell: (id: string) => id === 'squat',
  prs: [
    { type: 'weight', achievedAt: '2026-03-04T10:00:00Z' },
    { type: 'e1rm', achievedAt: '2026-05-01T10:00:00Z' },
    { type: 'volume', achievedAt: '2026-05-01T10:00:00Z' },
    { type: 'weight', achievedAt: '2025-12-01T10:00:00Z' },
  ],
}

describe('yearReview', () => {
  const data = [
    w('a', '2026-03-02T10:00:00', 'bench', [
      [60, 10],
      [70, 5],
    ]),
    w('b', '2026-03-09T10:00:00', 'bench', [[72.5, 5]]),
    w(
      'c',
      '2026-03-16T10:00:00',
      'squat',
      [
        [100, 5],
        [100, 5],
      ],
      5400,
    ),
    w('d', '2026-03-30T10:00:00', 'dip', [[110, 8]]),
    w('e', '2026-06-01T10:00:00', 'bench', [[75, 3]]),
    w('old', '2025-06-01T10:00:00', 'bench', [[50, 10]]),
  ]
  const r = yearReview(data, 2026, opts)

  it('adds up the year', () => {
    expect(r.workouts).toBe(5)
    expect(r.sets).toBe(7)
    expect(r.hours).toBe(5.5)
    expect(r.volumeKg).toBe(600 + 350 + 362.5 + 1000 + 880 + 225)
    expect(r.prCount).toBe(2)
  })

  it('finds favourites and records', () => {
    expect(r.bestMonth).toEqual({ month: 2, workouts: 4 })
    expect(r.favouriteWeekday?.weekday).toBe(1)
    expect(r.topExercise).toEqual({ exerciseId: 'bench', sessions: 3 })
    expect(r.topMuscleGroup?.group).toBe('Chest')
    // The dip's 110 kg includes bodyweight, so it doesn't count as the heaviest lift.
    expect(r.heaviest).toEqual({ exerciseId: 'squat', weightKg: 100, reps: 5 })
    // Without barbell lifts, any weighted lift will do.
    const noBar = yearReview(data, 2026, { ...opts, isBarbell: () => false })
    expect(noBar.heaviest).toEqual({ exerciseId: 'squat', weightKg: 100, reps: 5 })
    expect(r.biggestSession?.workoutId).toBe('c')
    expect(r.longestWeekStreak).toBe(3)
    expect(r.vsLastYear).toEqual({ workouts: 1, volumeKg: 500 })
  })
})

describe('when to offer a review', () => {
  it('offers this year in December and last year in January', () => {
    expect(reviewYearToShow(new Date(2026, 11, 16))).toBe(2026)
    expect(reviewYearToShow(new Date(2027, 0, 10))).toBe(2026)
    expect(reviewYearToShow(new Date(2026, 5, 1))).toBeNull()
  })

  it('needs five workouts in a year', () => {
    const d = (y: number, n: number) => Array.from({ length: n }, () => `${y}-05-01T10:00:00`)
    expect(reviewYears([...d(2026, 5), ...d(2025, 4)])).toEqual([2026])
  })
})
