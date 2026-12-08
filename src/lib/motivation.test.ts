import { describe, expect, it } from 'vitest'
import { daySeed, LINES, motivationLine, situationFor, type MotivationContext } from './motivation'

const base: MotivationContext = {
  totalWorkouts: 20,
  thisWeek: 1,
  weeklyGoal: 3,
  streak: 0,
  daysSinceLast: 2,
  hour: 14,
}

describe('situationFor', () => {
  it('picks the most specific situation first', () => {
    expect(situationFor({ ...base, totalWorkouts: 0, daysSinceLast: null })).toBe('first')
    expect(situationFor({ ...base, daysSinceLast: 0, thisWeek: 3 })).toBe('today')
    expect(situationFor({ ...base, daysSinceLast: 14, thisWeek: 0 })).toBe('comeback')
    expect(situationFor({ ...base, thisWeek: 3 })).toBe('goal-hit')
    expect(situationFor({ ...base, thisWeek: 2 })).toBe('one-to-go')
    expect(situationFor({ ...base, streak: 4 })).toBe('streak')
    expect(situationFor({ ...base, hour: 7 })).toBe('morning')
    expect(situationFor({ ...base, hour: 20 })).toBe('evening')
    expect(situationFor(base)).toBe('general')
  })
})

describe('motivationLine', () => {
  it('is stable for a seed and varies across seeds', () => {
    expect(motivationLine(base, 5)).toBe(motivationLine(base, 5))
    const seen = new Set(Array.from({ length: 8 }, (_, i) => motivationLine(base, i)))
    expect(seen.size).toBe(LINES.general.length)
  })

  it('has around 40 unique, short lines', () => {
    const all = Object.values(LINES).flat()
    expect(all.length).toBeGreaterThanOrEqual(38)
    expect(new Set(all).size).toBe(all.length)
    for (const l of all) expect(l.length).toBeLessThanOrEqual(80)
  })

  it('daySeed changes once per local day', () => {
    expect(daySeed(new Date(2026, 0, 1, 1))).toBe(daySeed(new Date(2026, 0, 1, 23)))
    expect(daySeed(new Date(2026, 0, 2, 1))).toBe(daySeed(new Date(2026, 0, 1, 1)) + 1)
  })
})
