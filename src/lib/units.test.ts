import { describe, expect, it } from 'vitest'
import {
  exerciseStep,
  cmToFeetInches,
  feetInchesToCm,
  formatWeight,
  kgToUnit,
  parseDecimal,
  stepValue,
  stepperIncrement,
  unitToKg,
} from './units'

describe('unit conversion', () => {
  it('round-trips a typed lb value without drift', () => {
    const kg = unitToKg(135, 'lb')
    expect(formatWeight(kg, 'lb')).toBe('135')
    expect(kgToUnit(kg, 'lb')).toBeCloseTo(135, 9)
  })

  it('formats kg with up to two decimals', () => {
    expect(formatWeight(61.25, 'kg')).toBe('61.25')
    expect(formatWeight(60, 'kg')).toBe('60')
    expect(formatWeight(100, 'lb')).toBe('220.5')
  })
})

describe('stepper', () => {
  it('uses plate-friendly lb steps', () => {
    expect(stepperIncrement(2.5, 'kg')).toBe(2.5)
    expect(stepperIncrement(2.5, 'lb')).toBe(5)
    expect(stepperIncrement(1.25, 'lb')).toBe(2.5)
    expect(stepperIncrement(1, 'lb')).toBe(1)
  })

  it('steps on the grid', () => {
    expect(stepValue(60, 2.5, 1)).toBe(62.5)
    expect(stepValue(60, 2.5, -1)).toBe(57.5)
  })

  it('snaps off-grid values to the next grid line', () => {
    expect(stepValue(61, 2.5, 1)).toBe(62.5)
    expect(stepValue(61, 2.5, -1)).toBe(60)
  })

  it('never goes below zero', () => {
    expect(stepValue(1, 2.5, -1)).toBe(0)
    expect(stepValue(0, 2.5, -1)).toBe(0)
  })
})

describe('parseDecimal', () => {
  it('accepts comma decimals', () => {
    expect(parseDecimal('62,5')).toBe(62.5)
    expect(parseDecimal(' 80 ')).toBe(80)
  })
  it('rejects junk and negatives', () => {
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('abc')).toBeNull()
    expect(parseDecimal('-5')).toBeNull()
  })
})

describe('height', () => {
  it('converts feet/inches both ways', () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 })
    expect(feetInchesToCm(6, 0)).toBeCloseTo(182.88)
    expect(cmToFeetInches(182.6)).toEqual({ feet: 6, inches: 0 })
  })
})

describe('exerciseStep', () => {
  it('uses rack spacing for dumbbells and kettlebells', () => {
    expect(exerciseStep('dumbbell', 2.5, 'kg')).toBe(2)
    expect(exerciseStep('dumbbell', 2.5, 'lb')).toBe(5)
    expect(exerciseStep('kettlebell', 2.5, 'kg')).toBe(4)
    expect(exerciseStep('barbell', 1.25, 'kg')).toBe(1.25)
  })

  it('prefers the user’s choice made in the same unit', () => {
    expect(exerciseStep('dumbbell', 2.5, 'kg', { value: 2.5, unit: 'kg' })).toBe(2.5)
    expect(exerciseStep('dumbbell', 2.5, 'lb', { value: 2.5, unit: 'kg' })).toBe(5)
  })
})
