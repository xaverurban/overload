import { describe, expect, it } from 'vitest'
import { monthGrid, weekdayInitials } from './calendar'

describe('monthGrid', () => {
  it('pads to whole weeks starting Monday', () => {
    const g = monthGrid(new Date(2026, 11, 15), 1) // December 2026 starts on a Tuesday
    expect(g[0]![0]).toEqual({ date: '2026-11-30', day: 30, inMonth: false })
    expect(g[0]![1]).toEqual({ date: '2026-12-01', day: 1, inMonth: true })
    expect(g.at(-1)!.at(-1)!.date).toBe('2027-01-03')
    expect(g.every((w) => w.length === 7)).toBe(true)
    expect(g.flat().filter((d) => d.inMonth)).toHaveLength(31)
  })

  it('can start weeks on Sunday', () => {
    expect(monthGrid(new Date(2026, 11, 1), 0)[0]![0]!.date).toBe('2026-11-29')
    expect(weekdayInitials(0).join('')).toBe('SMTWTFS')
    expect(weekdayInitials(1).join('')).toBe('MTWTFSS')
  })
})
