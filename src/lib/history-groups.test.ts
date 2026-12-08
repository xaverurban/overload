import { describe, expect, it } from 'vitest'
import { groupByWeek } from './history-groups'

describe('groupByWeek', () => {
  const now = new Date(2026, 11, 8, 12) // Tue Dec 8
  const items = [
    new Date(2026, 11, 7, 18),
    new Date(2026, 11, 3, 18),
    new Date(2026, 10, 18, 18),
    new Date(2026, 10, 30, 7),
  ]
    .map((d) => d.toISOString())
    .sort()
    .reverse()

  it('labels this week, last week and older ranges', () => {
    const groups = groupByWeek(items, (x) => x, now, 1)
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      ['This week', 1],
      ['Last week', 2],
      ['Nov 16 – 22', 1],
    ])
  })
})
