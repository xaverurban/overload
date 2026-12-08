import { describe, expect, it } from 'vitest'
import { bestE1rm, bestSet, e1rm, topWeight, totalReps, volume, type CalcSet } from './calc'

const s = (
  weightKg: number | null,
  reps: number | null,
  type: CalcSet['type'] = 'working',
): CalcSet => ({
  type,
  weightKg,
  reps,
})

describe('e1rm (Epley)', () => {
  it('computes w × (1 + reps/30)', () => {
    expect(e1rm(100, 5)).toBeCloseTo(116.667, 2)
    expect(e1rm(60, 10)).toBeCloseTo(80)
  })
  it('a single is its own 1RM', () => {
    expect(e1rm(140, 1)).toBe(140)
  })
  it('ignores high-rep and empty sets', () => {
    expect(e1rm(50, 13)).toBeNull()
    expect(e1rm(0, 10)).toBeNull()
    expect(e1rm(50, 0)).toBeNull()
  })
})

describe('volume and friends', () => {
  const sets = [s(20, 10, 'warmup'), s(60, 10), s(60, 8), s(40, 12, 'drop')]
  it('excludes warm-ups', () => {
    expect(volume(sets)).toBe(600 + 480 + 480)
    expect(totalReps(sets)).toBe(30)
    expect(topWeight(sets)).toBe(60)
  })
  it('treats missing weight as bodyweight (0)', () => {
    expect(volume([s(null, 10)])).toBe(0)
  })
  it('finds the best set and best e1rm', () => {
    expect(bestSet(sets)).toEqual(s(60, 10))
    expect(bestE1rm(sets)).toBeCloseTo(80)
    expect(bestSet([])).toBeNull()
  })
})
