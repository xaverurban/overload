import { describe, expect, it } from 'vitest'
import { daysSinceLast, weeklyStreak, workoutsThisWeek } from './streaks'

const d = (y: number, m: number, day: number, h = 18) => new Date(y, m - 1, day, h).toISOString()
// Weeks (Mon start): Nov 16, Nov 23, Nov 30, Dec 7 2026. "now" = Tue Dec 8.
const now = new Date(2026, 11, 8, 12)
const hist = [
  d(2026, 11, 16),
  d(2026, 11, 18),
  d(2026, 11, 20), // 3
  d(2026, 11, 23),
  d(2026, 11, 25),
  d(2026, 11, 27), // 3
  d(2026, 11, 30),
  d(2026, 12, 2),
  d(2026, 12, 4), // 3
  d(2026, 12, 7), // 1 so far this week
]

describe('weekly stats', () => {
  it('counts this week', () => {
    expect(workoutsThisWeek(hist, now, 1)).toBe(1)
  })

  it('does not break the streak for an in-progress week', () => {
    expect(weeklyStreak(hist, 3, now, 1)).toBe(3)
  })

  it('counts the current week once the goal is met', () => {
    const more = [...hist, d(2026, 12, 8, 7), d(2026, 12, 8, 9)]
    expect(weeklyStreak(more, 3, now, 1)).toBe(4)
  })

  it('breaks on a missed week', () => {
    const gap = hist.filter((x) => !x.startsWith('2026-11-2'))
    expect(weeklyStreak(gap, 3, now, 1)).toBe(1)
  })

  it('is zero with no history', () => {
    expect(weeklyStreak([], 3, now, 1)).toBe(0)
    expect(daysSinceLast([], now)).toBeNull()
  })

  it('reports days since the last session by local date', () => {
    expect(daysSinceLast(hist, now)).toBe(1)
  })
})
