import { describe, expect, it } from 'vitest'
import { hasStandards, strengthLevel } from './strength-levels'

const BENCH = 'seed-bench-press-barbell'

describe('strengthLevel', () => {
  it('places a lift by its multiple of bodyweight', () => {
    // 100 kg e1RM at 80 kg bodyweight = 1.25× → past Intermediate (1.0), short of Advanced (1.5).
    const s = strengthLevel(BENCH, 100, 80, 'men')!
    expect(s.level).toBe('Intermediate')
    expect(s.next).toEqual({ level: 'Advanced', kgNeeded: 20 })
    expect(s.progress).toBeCloseTo(0.5)
  })

  it('uses the chosen standards set', () => {
    expect(strengthLevel(BENCH, 60, 60, 'women')!.level).toBe('Advanced')
    expect(strengthLevel(BENCH, 60, 60, 'men')!.level).toBe('Intermediate')
  })

  it('handles the ends of the scale', () => {
    expect(strengthLevel(BENCH, 30, 80, 'men')).toMatchObject({
      level: null,
      next: { level: 'Beginner' },
    })
    expect(strengthLevel(BENCH, 170, 80, 'men')).toMatchObject({
      level: 'Elite',
      next: null,
      progress: 1,
    })
    expect(strengthLevel('seed-lat-pulldown-cable', 100, 80, 'men')).toBeNull()
    expect(hasStandards('seed-deadlift-barbell')).toBe(true)
  })
})
