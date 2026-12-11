import { describe, expect, it } from 'vitest'
import { compareSet, compareWorkouts, pickComparisonWorkout } from './compare'

describe('compareSet', () => {
  it('reports weight changes first', () => {
    expect(compareSet({ weightKg: 62.5, reps: 8 }, { weightKg: 60, reps: 10 }, 'kg')).toEqual({
      trend: 'up',
      label: '+2.5 kg',
    })
    expect(compareSet({ weightKg: 55, reps: 10 }, { weightKg: 60, reps: 10 }, 'kg')?.trend).toBe(
      'down',
    )
  })
  it('then rep changes', () => {
    expect(compareSet({ weightKg: 60, reps: 11 }, { weightKg: 60, reps: 10 }, 'kg')?.label).toBe(
      '+1 rep',
    )
    expect(compareSet({ weightKg: 60, reps: 8 }, { weightKg: 60, reps: 10 }, 'kg')?.label).toBe(
      '−2 reps',
    )
  })
  it('says same', () => {
    expect(compareSet({ weightKg: 60, reps: 10 }, { weightKg: 60, reps: 10 }, 'kg')?.label).toBe(
      '= same',
    )
  })
  it('converts to lb', () => {
    expect(compareSet({ weightKg: 62.5, reps: 8 }, { weightKg: 60, reps: 8 }, 'lb')?.label).toBe(
      '+5.5 lb',
    )
  })
  it('returns null without a previous set', () => {
    expect(compareSet({ weightKg: 60, reps: 10 }, null, 'kg')).toBeNull()
  })
})

const w = (weightKg: number, reps: number) => ({ type: 'working' as const, weightKg, reps })

describe('compareWorkouts', () => {
  it('compares shared exercises', () => {
    const res = compareWorkouts(
      [
        { exerciseId: 'a', sets: [w(62.5, 10), w(62.5, 10)] },
        { exerciseId: 'new', sets: [w(10, 10)] },
      ],
      [
        { exerciseId: 'a', sets: [w(60, 10), w(60, 9)] },
        { exerciseId: 'gone', sets: [w(100, 5)] },
      ],
    )
    expect(res.sharedExercises).toBe(1)
    expect(res.repsGained).toBe(1)
    expect(res.volumeChangePct).toBeCloseTo(((1250 - 1140) / 1140) * 100)
    expect(res.weightIncreases).toEqual([{ exerciseId: 'a', fromKg: 60, toKg: 62.5 }])
  })

  it('compares set for set when fewer sets were done than last time', () => {
    const res = compareWorkouts(
      [{ exerciseId: 'a', sets: [{ type: 'warmup', weightKg: 20, reps: 8 }, w(65, 9)] }],
      [{ exerciseId: 'a', sets: [w(65, 9), w(65, 9), w(65, 8)] }],
    )
    expect(res.setForSet).toBe(true)
    expect(res.volumeChangePct).toBe(0)
    expect(res.repsGained).toBe(0)
  })

  it('counts extra sets in full', () => {
    const res = compareWorkouts(
      [{ exerciseId: 'a', sets: [w(60, 10), w(60, 10), w(60, 10)] }],
      [{ exerciseId: 'a', sets: [w(60, 10), w(60, 10)] }],
    )
    expect(res.setForSet).toBe(false)
    expect(res.volumeChangePct).toBeCloseTo(50)
  })

  it('has no baseline with nothing shared', () => {
    expect(compareWorkouts([{ exerciseId: 'a', sets: [w(1, 1)] }], []).volumeChangePct).toBeNull()
  })
})

describe('pickComparisonWorkout', () => {
  const cands = [
    { id: '3', exerciseIds: ['x', 'y'] },
    { id: '2', templateId: 't', exerciseIds: ['a'] },
    { id: '1', exerciseIds: ['a', 'b', 'c'] },
  ]
  it('prefers the same template', () => {
    expect(pickComparisonWorkout({ templateId: 't', exerciseIds: ['z'] }, cands)?.id).toBe('2')
  })
  it('else needs half the exercises in common', () => {
    expect(pickComparisonWorkout({ exerciseIds: ['a', 'q'] }, cands)?.id).toBe('2')
    expect(pickComparisonWorkout({ exerciseIds: ['b', 'c', 'q'] }, cands)?.id).toBe('1')
    expect(pickComparisonWorkout({ exerciseIds: ['q'] }, cands)).toBeNull()
  })
})

describe('compareSet for timed sets', () => {
  it('compares time and distance', () => {
    const t = (durationSec: number) => ({ weightKg: null, reps: null, durationSec })
    expect(compareSet(t(50), t(45), 'kg')?.label).toBe('+5 s')
    const d = (distanceM: number) => ({ weightKg: 24, reps: null, distanceM })
    expect(compareSet(d(40), d(30), 'kg')?.label).toBe('+10 m')
  })
})
