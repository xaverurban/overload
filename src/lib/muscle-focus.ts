import { regionsFor, type BodyMapMuscle } from './muscle-map'

/**
 * The "muscle focus" tile for a template: which side of the body map to show (front or back)
 * and which regions to light up, from the muscles its exercises work. The tile then zooms
 * into the lit regions, so Push shows chest and shoulders, Legs the thighs.
 */

const FRONT = new Set<BodyMapMuscle>([
  'chest',
  'obliques',
  'abs',
  'biceps',
  'triceps',
  'neck',
  'front-deltoids',
  'abductors',
  'quadriceps',
  'calves',
  'forearm',
])
const BACK = new Set<BodyMapMuscle>([
  'trapezius',
  'back-deltoids',
  'upper-back',
  'triceps',
  'lower-back',
  'forearm',
  'gluteal',
  'adductor',
  'hamstring',
  'calves',
  'left-soleus',
  'right-soleus',
])

export interface MuscleFocus {
  view: 'anterior' | 'posterior'
  /** Worked as a main muscle somewhere in the template. */
  primary: BodyMapMuscle[]
  /** Only ever a secondary muscle. */
  secondary: BodyMapMuscle[]
}

const SECONDARY_WEIGHT = 0.4

export function muscleFocus(
  exercises: { primaryMuscle: string; secondaryMuscles: string[] }[],
): MuscleFocus | null {
  const weight = new Map<BodyMapMuscle, number>()
  const primary = new Set<BodyMapMuscle>()
  for (const e of exercises) {
    for (const r of regionsFor(e.primaryMuscle)) {
      weight.set(r, (weight.get(r) ?? 0) + 1)
      primary.add(r)
    }
    for (const m of e.secondaryMuscles)
      for (const r of regionsFor(m)) weight.set(r, (weight.get(r) ?? 0) + SECONDARY_WEIGHT)
  }
  if (weight.size === 0) return null
  const score = (side: Set<BodyMapMuscle>) =>
    [...weight].reduce((s, [r, w]) => s + (side.has(r) ? w : 0), 0)
  const view = score(BACK) > score(FRONT) ? 'posterior' : 'anterior'
  const side = view === 'anterior' ? FRONT : BACK
  const shown = [...weight.keys()].filter((r) => side.has(r))
  return {
    view,
    primary: shown.filter((r) => primary.has(r)),
    secondary: shown.filter((r) => !primary.has(r)),
  }
}
