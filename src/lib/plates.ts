import type { Unit } from './units'

export interface PlateSetup {
  /** Bar weight, in the display unit. */
  bar: number
  /** Plate sizes available (any number of each), in the display unit, largest first. */
  plates: number[]
}

export const DEFAULT_PLATES: Record<Unit, PlateSetup> = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
}

export interface PlateResult {
  /** Plates to load on each side, largest first. */
  perSide: number[]
  /** What the bar weighs with those plates. */
  loaded: number
  /** Target minus loaded (0 when exact; positive when the plates can't make it). */
  short: number
}

const EPS = 1e-6

/**
 * Plates per side for a target weight. Greedy, largest first, which is exact for standard
 * plate sets. Targets at or below the bar return no plates.
 */
export function platesFor(target: number, setup: PlateSetup): PlateResult {
  const sorted = [...setup.plates].filter((p) => p > 0).sort((a, b) => b - a)
  let side = Math.max(0, (target - setup.bar) / 2)
  const perSide: number[] = []
  for (const p of sorted) {
    while (side + EPS >= p) {
      perSide.push(p)
      side -= p
    }
  }
  const loaded = setup.bar + 2 * perSide.reduce((a, b) => a + b, 0)
  return { perSide, loaded: round(loaded), short: round(Math.max(0, target - loaded)) }
}

/** Groups a plate list for display: [20, 20, 5] → [[20, 2], [5, 1]]. */
export function groupPlates(perSide: number[]): [plate: number, count: number][] {
  const out: [number, number][] = []
  for (const p of perSide) {
    const last = out.at(-1)
    if (last && last[0] === p) last[1]++
    else out.push([p, 1])
  }
  return out
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000
}

/** Default bar weight (display unit) for an exercise's equipment. */
export function defaultBar(equipment: string | undefined, unit: Unit, barbell: number): number {
  const lb = unit === 'lb'
  switch (equipment) {
    case 'ez bar':
      return lb ? 25 : 10
    case 'trap bar':
      return lb ? 55 : 25
    case 'smith machine':
      return 0
    default:
      return barbell
  }
}

export const PLATE_EQUIPMENT = new Set(['barbell', 'ez bar', 'trap bar', 'smith machine'])
