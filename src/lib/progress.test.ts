import { describe, expect, it } from 'vitest'
import {
  exerciseTrends,
  consistencyCalendar,
  exerciseSeries,
  pctChange,
  rangeStart,
  setsPerMuscleGroup,
  weeklyBuckets,
  weekToDateVolume,
  type ProgressWorkout,
} from './progress'

const now = new Date(2026, 11, 8, 12) // Tue
const set = (weightKg: number, reps: number, type: 'working' | 'warmup' = 'working') => ({
  type,
  weightKg,
  reps,
})
const wk = (id: string, d: Date, exerciseId = 'bench', sets = [set(60, 10)]): ProgressWorkout => ({
  id,
  startedAt: d.toISOString(),
  exercises: [{ exerciseId, sets }],
})

describe('ranges', () => {
  it('computes range starts', () => {
    expect(rangeStart('4W', now)?.toDateString()).toBe(new Date(2026, 10, 10).toDateString())
    expect(rangeStart('All', now)).toBeNull()
  })
})

describe('weeklyBuckets', () => {
  it('includes empty weeks and sums working volume', () => {
    const ws = [
      wk('a', new Date(2026, 10, 24), 'bench', [set(20, 10, 'warmup'), set(60, 10)]),
      wk('b', new Date(2026, 11, 7)),
      wk('c', new Date(2026, 11, 8)),
    ]
    const b = weeklyBuckets(ws, rangeStart('4W', now), now, 1)
    expect(b.map((x) => x.workouts)).toEqual([0, 0, 1, 0, 2])
    expect(b[2]!.volume).toBe(600)
    expect(b.at(-1)!.label).toBe('Dec 7')
  })

  it('starts at the first workout for All', () => {
    const b = weeklyBuckets([wk('a', new Date(2026, 10, 24))], null, now, 1)
    expect(b).toHaveLength(3)
  })
})

describe('setsPerMuscleGroup', () => {
  it('averages working sets per week by primary muscle group', () => {
    const ws = [
      wk('a', now, 'bench', [set(60, 10), set(60, 10), set(20, 10, 'warmup')]),
      wk('b', now, 'row', [set(50, 10)]),
    ]
    const muscle = (id: string) =>
      id === 'bench' ? 'chest' : id === 'row' ? 'middle back' : undefined
    const rows = setsPerMuscleGroup(ws, muscle, 2)
    expect(rows[0]).toEqual({ group: 'Chest', setsPerWeek: 1, totalSets: 2 })
    expect(rows.find((r) => r.group === 'Back')?.setsPerWeek).toBe(0.5)
    expect(rows).toHaveLength(11)
  })
})

describe('consistencyCalendar', () => {
  it('lays out weeks × days with counts and future days', () => {
    const cal = consistencyCalendar([new Date(2026, 11, 7, 18).toISOString()], now, 1, 2)
    expect(cal).toHaveLength(14)
    const mon = cal.find((d) => d.date === '2026-12-07')!
    expect(mon).toMatchObject({ count: 1, row: 0, col: 1, future: false })
    expect(cal.find((d) => d.date === '2026-12-09')?.future).toBe(true)
  })
})

describe('exerciseSeries', () => {
  it('summarises each session', () => {
    const pts = exerciseSeries([
      { workoutId: 'b', startedAt: '2026-02-01', sets: [set(65, 8), set(60, 10)] },
      { workoutId: 'a', startedAt: '2026-01-01', sets: [set(60, 10)] },
      { workoutId: 'z', startedAt: '2026-01-15', sets: [set(20, 10, 'warmup')] },
    ])
    expect(pts.map((p) => p.workoutId)).toEqual(['a', 'b'])
    expect(pts[1]).toMatchObject({ bestWeightKg: 65, bestReps: 8, volume: 1120, sets: 2 })
    expect(pts[0]!.e1rm).toBeCloseTo(80)
  })
})

describe('pctChange', () => {
  it('handles a zero baseline', () => {
    expect(pctChange(110, 100)).toBeCloseTo(10)
    expect(pctChange(10, 0)).toBeNull()
  })
})

describe('weekToDateVolume', () => {
  it('compares this week so far with last week up to the same moment', () => {
    const workouts = [
      wk('a', new Date(2026, 11, 7, 18)), // Mon this week: 600
      wk('b', new Date(2026, 10, 30, 18)), // Mon last week: 600
      wk('c', new Date(2026, 11, 3, 18), 'bench', [set(100, 10)]), // Thu last week: later, excluded
      wk('d', new Date(2026, 10, 24, 18)), // two weeks ago: excluded
    ]
    expect(weekToDateVolume(workouts, now, 1)).toEqual({ current: 600, previous: 600 })
  })
})

describe('exerciseTrends', () => {
  it('tracks e1RM per session, and falls back to reps or time', () => {
    const w = (
      day: number,
      exerciseId: string,
      weightKg: number,
      reps: number | null,
      durationSec?: number,
    ) => ({
      id: `w${day}`,
      startedAt: `2026-01-${String(day).padStart(2, '0')}T10:00:00Z`,
      exercises: [
        { exerciseId, sets: [{ type: 'working' as const, weightKg, reps, durationSec }] },
      ],
    })
    const t = exerciseTrends([
      w(1, 'bench', 100, 1),
      w(8, 'bench', 110, 1),
      w(2, 'plank', 0, null, 40),
      w(9, 'plank', 0, null, 60),
    ])
    expect(t.get('bench')?.changePct).toBeCloseTo(10)
    expect(t.get('plank')?.points).toEqual([40, 60])
  })
})

describe('exerciseTrends with high-rep sets', () => {
  it('keeps one measure when reps go past 12, so the trend does not collapse', () => {
    const w = (day: number, reps: number) => ({
      id: `h${day}`,
      startedAt: `2026-02-${String(day).padStart(2, '0')}T10:00:00Z`,
      exercises: [
        { exerciseId: 'press', sets: [{ type: 'working' as const, weightKg: 140, reps }] },
      ],
    })
    const t = exerciseTrends([w(1, 11), w(8, 14)]).get('press')!
    expect(t.changePct).toBeGreaterThan(0)
  })
})
