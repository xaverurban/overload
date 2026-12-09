import { describe, expect, it } from 'vitest'
import { DEFAULT_PLATES, groupPlates, platesFor } from './plates'

const kg = DEFAULT_PLATES.kg

describe('platesFor', () => {
  it('loads standard weights exactly, largest plates first', () => {
    expect(platesFor(100, kg)).toEqual({ perSide: [25, 15], loaded: 100, short: 0 })
    expect(platesFor(142.5, kg)).toEqual({ perSide: [25, 25, 10, 1.25], loaded: 142.5, short: 0 })
    expect(platesFor(61.25, kg).perSide).toEqual(
      [20, 0.625].slice(0, 1).concat([]).length ? [20] : [],
    )
  })

  it('reports what it can’t make', () => {
    const r = platesFor(61.25, kg) // needs 20.625 per side
    expect(r.loaded).toBe(60)
    expect(r.short).toBe(1.25)
  })

  it('returns no plates at or below the bar', () => {
    expect(platesFor(20, kg)).toEqual({ perSide: [], loaded: 20, short: 0 })
    expect(platesFor(15, kg).perSide).toEqual([])
  })

  it('works in pounds with a custom set', () => {
    expect(platesFor(225, DEFAULT_PLATES.lb).perSide).toEqual([45, 45])
    expect(platesFor(70, { bar: 35, plates: [10, 5, 2.5] }).perSide).toEqual([10, 5, 2.5])
  })

  it('groups plates for display', () => {
    expect(groupPlates([25, 25, 10, 1.25])).toEqual([
      [25, 2],
      [10, 1],
      [1.25, 1],
    ])
  })
})

describe('defaultBar', () => {
  it('picks a bar weight from the equipment', async () => {
    const { defaultBar, PLATE_EQUIPMENT } = await import('./plates')
    expect(defaultBar('barbell', 'kg', 20)).toBe(20)
    expect(defaultBar('ez bar', 'kg', 20)).toBe(10)
    expect(defaultBar('trap bar', 'lb', 45)).toBe(55)
    expect(defaultBar('smith machine', 'kg', 20)).toBe(0)
    expect(PLATE_EQUIPMENT.has('dumbbell')).toBe(false)
  })
})
