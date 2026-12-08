import { describe, expect, it } from 'vitest'
import { formatPRValue, formatVolume, signedPct } from './format'

describe('format', () => {
  it('formats volume with grouping', () => {
    expect(formatVolume(12450, 'kg')).toBe('12,450 kg')
  })
  it('formats PR values', () => {
    expect(formatPRValue({ type: 'weight', value: 100 }, 'kg')).toBe('100 kg')
    expect(formatPRValue({ type: 'e1rm', value: 116.6667 }, 'kg')).toBe('116.7 kg')
    expect(formatPRValue({ type: 'reps-at-weight', value: 12, weightKg: 60 }, 'kg')).toBe(
      '12 reps @ 60 kg',
    )
  })
  it('formats signed percentages', () => {
    expect(signedPct(4.166)).toBe('▲ 4.2%')
    expect(signedPct(-3)).toBe('▼ 3%')
    expect(signedPct(0)).toBe('0%')
  })
})
