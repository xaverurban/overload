import { describe, expect, it } from 'vitest'
import { formatDistance, formatSeconds, targetLabel, trackFields } from './track'
import { canComplete, formatSetShort } from './sets'

describe('track types', () => {
  it('picks the input columns', () => {
    expect(trackFields(undefined, 'kg').map((f) => f.key)).toEqual(['reps'])
    expect(trackFields('time', 'kg').map((f) => f.header)).toEqual(['Sec'])
    expect(trackFields('distance', 'lb').map((f) => f.header)).toEqual(['yd'])
    expect(trackFields('cardio', 'kg').map((f) => f.header)).toEqual(['km', 'Min'])
  })

  it('converts typed values to stored ones and back', () => {
    const [km, min] = trackFields('cardio', 'kg')
    expect(km!.toStored(5.2)).toBe(5200)
    expect(min!.toStored(25.5)).toBe(1530)
    expect(min!.fromStored(1530)).toBe(25.5)
    const [yd] = trackFields('distance', 'lb')
    expect(Math.round(yd!.fromStored(yd!.toStored(40)))).toBe(40)
  })

  it('formats times and distances', () => {
    expect(formatSeconds(45)).toBe('45 s')
    expect(formatSeconds(90)).toBe('1:30')
    expect(formatSeconds(3725)).toBe('1:02:05')
    expect(formatDistance(40, 'kg')).toBe('40 m')
    expect(formatDistance(5200, 'kg', true)).toBe('5.2 km')
    expect(formatDistance(1609.344, 'lb', true)).toBe('1 mi')
  })

  it('formats and validates sets of each type', () => {
    const fmt = (kg: number) => String(kg)
    expect(formatSetShort({ weightKg: null, reps: null, durationSec: 45 }, fmt)).toBe('45 s')
    expect(formatSetShort({ weightKg: 24, reps: null, distanceM: 30 }, fmt, 'kg')).toBe(
      '24 kg · 30 m',
    )
    expect(
      formatSetShort({ weightKg: null, reps: null, distanceM: 5000, durationSec: 1500 }, fmt),
    ).toBe('5 km · 25:00')
    expect(formatSetShort({ weightKg: 20, reps: null }, fmt)).toBe('—')
    expect(canComplete({ reps: null, durationSec: 30 }, 'time')).toBe(true)
    expect(canComplete({ reps: 10, durationSec: null }, 'time')).toBe(false)
    expect(canComplete({ reps: null, durationSec: 600 }, 'cardio')).toBe(true)
  })

  it('labels targets', () => {
    expect(targetLabel('time', 30, 60)).toBe('30–60 s')
    expect(targetLabel(undefined, 8, 12)).toBe('8–12 reps')
    expect(targetLabel('cardio', 1, 2)).toBeUndefined()
  })
})
