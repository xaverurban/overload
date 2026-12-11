export type Unit = 'kg' | 'lb'

export const LB_PER_KG = 2.2046226218

export function kgToUnit(kg: number, unit: Unit): number {
  return unit === 'kg' ? kg : kg * LB_PER_KG
}

/** Converts a value typed in the display unit to kg. Kept at full precision on purpose. */
export function unitToKg(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value / LB_PER_KG
}

/** Rounds for display: two decimals max (1.25 kg plates), trailing zeros dropped. */
export function roundForDisplay(value: number, decimals = 2): number {
  const f = 10 ** decimals
  return Math.round(value * f) / f
}

/** Weight as a short string in the display unit, e.g. "62.5" or "135". */
export function formatWeight(kg: number, unit: Unit, decimals?: number): string {
  const v = roundForDisplay(kgToUnit(kg, unit), decimals ?? (unit === 'kg' ? 2 : 1))
  return String(v)
}

export function formatWeightWithUnit(kg: number, unit: Unit, decimals?: number): string {
  return `${formatWeight(kg, unit, decimals)} ${unit}`
}

export const KG_INCREMENTS = [2.5, 1.25, 1] as const
export type KgIncrement = (typeof KG_INCREMENTS)[number]

/**
 * Stepper size in the display unit. A 2.5 kg step shown in lb would be 5.51 lb, which nobody
 * loads on a bar, so lb mode uses the matching plate-friendly lb step instead.
 */
export function stepperIncrement(kgIncrement: KgIncrement, unit: Unit): number {
  if (unit === 'kg') return kgIncrement
  return kgIncrement === 2.5 ? 5 : kgIncrement === 1.25 ? 2.5 : 1
}

/** Step choices offered per exercise, in each unit. */
export const STEP_CHOICES: Record<Unit, number[]> = {
  kg: [0.5, 1, 1.25, 2, 2.5, 5],
  lb: [1, 2.5, 5, 10],
}

/**
 * Weight step for one exercise, in the display unit: the user's own choice when it was made in
 * this unit, else dumbbells and kettlebells use the usual rack spacing (2 kg / 5 lb and
 * 4 kg / 5 lb) and everything else the general increment from Settings.
 */
export function exerciseStep(
  equipment: string | undefined,
  kgIncrement: KgIncrement,
  unit: Unit,
  custom?: { value: number; unit: Unit },
): number {
  if (custom && custom.unit === unit && custom.value > 0) return custom.value
  if (equipment === 'dumbbell') return unit === 'kg' ? 2 : 5
  if (equipment === 'kettlebell') return unit === 'kg' ? 4 : 5
  return stepperIncrement(kgIncrement, unit)
}

/** Steps a value (in display unit) up or down, snapping to the step grid and never below 0. */
export function stepValue(value: number, step: number, direction: 1 | -1): number {
  const snapped = Math.round(value / step) * step
  const onGrid = Math.abs(snapped - value) < 1e-9
  let next: number
  if (onGrid) next = value + step * direction
  else next = direction === 1 ? Math.ceil(value / step) * step : Math.floor(value / step) * step
  return Math.max(0, roundForDisplay(next, 3))
}

/** Parses a user-typed number, accepting a comma as the decimal separator. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalIn = cm / 2.54
  let feet = Math.floor(totalIn / 12)
  let inches = Math.round(totalIn - feet * 12)
  if (inches === 12) {
    feet += 1
    inches = 0
  }
  return { feet, inches }
}

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * 2.54
}
