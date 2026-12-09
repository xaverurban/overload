import { describe, expect, it } from 'vitest'
import { DEFAULT_WARMUP, formatWarmup, parseWarmup, warmupSets } from './warmups'

describe('warmupSets', () => {
  it('builds bar, 50%, 70% and 85% steps rounded to 2.5 kg', () => {
    expect(warmupSets(100, DEFAULT_WARMUP, { barKg: 20, stepKg: 2.5 })).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 50, reps: 5 },
      { weightKg: 70, reps: 3 },
      { weightKg: 85, reps: 1 },
    ])
  })

  it('drops steps that fall at or under the bar for light weights', () => {
    expect(warmupSets(30, DEFAULT_WARMUP, { barKg: 20, stepKg: 2.5 })).toEqual([
      { weightKg: 20, reps: 10 },
      { weightKg: 25, reps: 1 },
    ])
  })

  it('skips the bar step for dumbbells and machines', () => {
    expect(warmupSets(40, DEFAULT_WARMUP, { barKg: 0, stepKg: 2 })).toEqual([
      { weightKg: 20, reps: 5 },
      { weightKg: 28, reps: 3 },
      { weightKg: 34, reps: 1 },
    ])
  })

  it('returns nothing without a working weight', () => {
    expect(warmupSets(0, DEFAULT_WARMUP, { barKg: 20, stepKg: 2.5 })).toEqual([])
  })
})

describe('warm-up settings text', () => {
  it('round-trips', () => {
    expect(formatWarmup(DEFAULT_WARMUP)).toBe('bar × 10, 50% × 5, 70% × 3, 85% × 1')
    expect(parseWarmup('bar x 10, 50% x 5, 70 × 3, 85%*1')).toEqual(DEFAULT_WARMUP)
  })

  it('rejects nonsense and accepts empty', () => {
    expect(parseWarmup('50% x 5, oops')).toBeNull()
    expect(parseWarmup('120% x 1')).toBeNull()
    expect(parseWarmup('   ')).toEqual([])
  })
})
