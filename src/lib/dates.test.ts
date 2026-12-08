import { describe, expect, it } from 'vitest'
import {
  formatDuration,
  formatDurationShort,
  localDateKey,
  parseLocalDate,
  relativeDay,
  weekKey,
  weeksBetween,
} from './dates'

describe('dates', () => {
  it('keys by local date', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(parseLocalDate('2026-01-05').getDate()).toBe(5)
  })

  it('computes week keys for Monday and Sunday starts', () => {
    // 2026-12-08 is a Tuesday
    const tue = new Date(2026, 11, 8, 10)
    expect(weekKey(tue, 1)).toBe('2026-12-07')
    expect(weekKey(tue, 0)).toBe('2026-12-06')
  })

  it('lists weeks inclusively', () => {
    const weeks = weeksBetween(new Date(2026, 11, 1), new Date(2026, 11, 20), 1)
    expect(weeks.map((w) => localDateKey(w))).toEqual(['2026-11-30', '2026-12-07', '2026-12-14'])
  })

  it('describes recent days', () => {
    const now = new Date(2026, 11, 8, 12)
    expect(relativeDay(new Date(2026, 11, 8, 6).toISOString(), now)).toBe('today')
    expect(relativeDay(new Date(2026, 11, 7, 23).toISOString(), now)).toBe('yesterday')
    expect(relativeDay(new Date(2026, 11, 4).toISOString(), now)).toBe('4 days ago')
  })

  it('formats durations', () => {
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(3725)).toBe('1:02:05')
    expect(formatDurationShort(4320)).toBe('1h 12m')
    expect(formatDurationShort(600)).toBe('10m')
  })
})
