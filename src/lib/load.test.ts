import { describe, expect, it } from 'vitest'
import { bodyweightOn, effectiveLoadKg, loadColumnLabel } from './load'

describe('bodyweight and assisted loads', () => {
  it('adds or subtracts bodyweight', () => {
    expect(effectiveLoadKg(20, 'weighted', 80)).toBe(20)
    expect(effectiveLoadKg(10, 'bodyweight', 80)).toBe(90)
    expect(effectiveLoadKg(null, 'bodyweight', 80)).toBe(80)
    expect(effectiveLoadKg(25, 'assisted', 80)).toBe(55)
    expect(effectiveLoadKg(100, 'assisted', 80)).toBe(0)
  })

  it('falls back to the typed weight without a weigh-in', () => {
    expect(effectiveLoadKg(10, 'bodyweight', null)).toBe(10)
  })

  it('uses the latest weigh-in on or before the date, else the first after', () => {
    const w = [
      { date: '2026-01-05', weightKg: 82 },
      { date: '2026-01-10', weightKg: 81 },
    ]
    expect(bodyweightOn(w, '2026-01-07')).toBe(82)
    expect(bodyweightOn(w, '2026-01-10')).toBe(81)
    expect(bodyweightOn(w, '2026-01-01')).toBe(82)
    expect(bodyweightOn([], '2026-01-01')).toBeNull()
  })

  it('labels the weight column', () => {
    expect(loadColumnLabel('bodyweight', 'kg')).toBe('+kg')
    expect(loadColumnLabel('assisted', 'lb')).toBe('−lb')
    expect(loadColumnLabel(undefined, 'kg')).toBe('kg')
  })
})
