import { MUSCLES, type Muscle } from './muscles'

/** Muscle ids understood by the body-map component (front and back views). */
export const BODY_MAP_MUSCLES = [
  'trapezius',
  'upper-back',
  'lower-back',
  'chest',
  'biceps',
  'triceps',
  'forearm',
  'back-deltoids',
  'front-deltoids',
  'abs',
  'obliques',
  'adductor',
  'abductors',
  'hamstring',
  'quadriceps',
  'calves',
  'gluteal',
  'neck',
  'left-soleus',
  'right-soleus',
] as const
export type BodyMapMuscle = (typeof BODY_MAP_MUSCLES)[number]

/** free-exercise-db muscle names → body-map regions. */
const MAP: Record<Muscle, readonly BodyMapMuscle[]> = {
  abdominals: ['abs', 'obliques'],
  abductors: ['abductors'],
  adductors: ['adductor'],
  biceps: ['biceps'],
  calves: ['calves', 'left-soleus', 'right-soleus'],
  chest: ['chest'],
  forearms: ['forearm'],
  glutes: ['gluteal'],
  hamstrings: ['hamstring'],
  lats: ['upper-back'],
  'lower back': ['lower-back'],
  'middle back': ['upper-back'],
  neck: ['neck'],
  quadriceps: ['quadriceps'],
  shoulders: ['front-deltoids', 'back-deltoids'],
  traps: ['trapezius'],
  triceps: ['triceps'],
}

/** Which part of the shoulder an exercise mostly works, when we know. */
export type ShoulderFocus = 'front' | 'rear'

export function regionsFor(muscle: string, shoulderFocus?: ShoulderFocus): BodyMapMuscle[] {
  if (muscle === 'shoulders' && shoulderFocus)
    return [shoulderFocus === 'front' ? 'front-deltoids' : 'back-deltoids']
  return [...((MAP as Record<string, readonly BodyMapMuscle[]>)[muscle] ?? [])]
}

/**
 * Body-map regions for an exercise: primary muscles drawn strongly, secondary lightly.
 * A region that is primary is never also listed as secondary.
 */
export function bodyMapRegions(
  primary: readonly string[],
  secondary: readonly string[],
  shoulderFocus?: ShoulderFocus,
): { primary: BodyMapMuscle[]; secondary: BodyMapMuscle[] } {
  const p = new Set(primary.flatMap((m) => regionsFor(m, shoulderFocus)))
  const s = new Set(secondary.flatMap((m) => regionsFor(m, shoulderFocus)).filter((r) => !p.has(r)))
  return { primary: [...p], secondary: [...s] }
}

/** Every free-exercise-db muscle the app knows about maps to at least one region. */
export function unmappedMuscles(): Muscle[] {
  return MUSCLES.filter((m) => MAP[m].length === 0)
}
