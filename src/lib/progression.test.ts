import { describe, expect, it } from 'vitest'
import { progressionHint } from './progression'

const w = (weightKg: number, reps: number, type: 'working' | 'warmup' = 'working') => ({
  type,
  weightKg,
  reps,
})

describe('progressionHint', () => {
  it('suggests a step up when every working set hit the top of the range', () => {
    expect(progressionHint([w(20, 5, 'warmup'), w(60, 12), w(60, 12), w(60, 13)], 12, 2.5)).toEqual(
      {
        reps: 12,
        suggestKg: 62.5,
      },
    )
  })
  it('suggests the next weight on the step grid', () => {
    expect(progressionHint([w(22, 12), w(22, 12)], 12, 2)?.suggestKg).toBe(24)
    expect(progressionHint([w(22, 12), w(22, 12)], 12, 2.5)?.suggestKg).toBe(22.5)
  })

  it('stays quiet if any set fell short', () => {
    expect(progressionHint([w(60, 12), w(60, 11)], 12, 2.5)).toBeNull()
  })
  it('needs a rep range and some history', () => {
    expect(progressionHint([w(60, 12)], undefined, 2.5)).toBeNull()
    expect(progressionHint([], 12, 2.5)).toBeNull()
  })
  it('skips bodyweight-only work', () => {
    expect(progressionHint([w(0, 12)], 12, 2.5)).toBeNull()
  })
})
