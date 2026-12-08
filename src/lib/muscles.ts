/** Muscle names as used by free-exercise-db. */
export const MUSCLES = [
  'abdominals',
  'abductors',
  'adductors',
  'biceps',
  'calves',
  'chest',
  'forearms',
  'glutes',
  'hamstrings',
  'lats',
  'lower back',
  'middle back',
  'neck',
  'quadriceps',
  'shoulders',
  'traps',
  'triceps',
] as const
export type Muscle = (typeof MUSCLES)[number]

/** Coarser groups used for filters and the "sets per muscle group" chart. */
export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

const GROUP_OF: Record<Muscle, MuscleGroup> = {
  abdominals: 'Core',
  abductors: 'Glutes',
  adductors: 'Quads',
  biceps: 'Biceps',
  calves: 'Calves',
  chest: 'Chest',
  forearms: 'Forearms',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
  lats: 'Back',
  'lower back': 'Back',
  'middle back': 'Back',
  neck: 'Shoulders',
  quadriceps: 'Quads',
  shoulders: 'Shoulders',
  traps: 'Back',
  triceps: 'Triceps',
}

export function muscleGroup(muscle: string): MuscleGroup | null {
  return (GROUP_OF as Record<string, MuscleGroup>)[muscle] ?? null
}

export function muscleLabel(muscle: string): string {
  if (muscle === 'abdominals') return 'Abs'
  if (muscle === 'quadriceps') return 'Quads'
  return muscle.replace(/\b\w/g, (c) => c.toUpperCase())
}

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'smith machine',
  'bodyweight',
  'kettlebell',
  'ez bar',
  'trap bar',
  'band',
  'plate',
  'other',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

export function equipmentLabel(e: string): string {
  if (e === 'ez bar') return 'EZ bar'
  return e.charAt(0).toUpperCase() + e.slice(1)
}
