/**
 * Ready-made starter plans: common, generic training splits built from the built-in exercise
 * list. Each becomes ordinary templates the user can edit or delete.
 */

export type TrainingGoal = 'muscle' | 'strength' | 'fat-loss' | 'general'
export type TrainingPlace = 'gym' | 'home'

export interface StarterExercise {
  /** Built-in exercise id without the `seed-` prefix. */
  id: string
  sets: number
  reps: [number, number]
}

export interface StarterTemplate {
  name: string
  emoji: string
  colour: string
  exercises: StarterExercise[]
}

export interface StarterPlan {
  id: string
  name: string
  /** One line: who it's for and how often. */
  summary: string
  days: string
  templates: StarterTemplate[]
}

const e = (id: string, sets: number, min: number, max = min): StarterExercise => ({
  id,
  sets,
  reps: [min, max],
})

export const STARTER_PLANS: StarterPlan[] = [
  {
    id: 'full-body',
    name: 'Full body',
    summary: 'Every muscle twice a week. Alternate A and B.',
    days: '2–3 days a week',
    templates: [
      {
        name: 'Full body A',
        emoji: '💪',
        colour: '#c6f432',
        exercises: [
          e('back-squat-barbell', 3, 6, 10),
          e('bench-press-barbell', 3, 6, 10),
          e('seated-cable-row', 3, 8, 12),
          e('shoulder-press-dumbbell', 2, 8, 12),
          e('lying-leg-curl-machine', 2, 10, 15),
          e('cable-crunch', 2, 10, 15),
        ],
      },
      {
        name: 'Full body B',
        emoji: '🔥',
        colour: '#f97316',
        exercises: [
          e('romanian-deadlift-barbell', 3, 6, 10),
          e('lat-pulldown-cable', 3, 8, 12),
          e('incline-bench-press-dumbbell', 3, 8, 12),
          e('leg-press-machine', 2, 10, 15),
          e('lateral-raise-dumbbell', 2, 12, 15),
          e('hammer-curl-dumbbell', 2, 10, 12),
        ],
      },
    ],
  },
  {
    id: 'strength',
    name: 'Strength A/B',
    summary: 'Big barbell lifts, low reps, add weight steadily.',
    days: '3 days a week',
    templates: [
      {
        name: 'Strength A',
        emoji: '🏋️',
        colour: '#38bdf8',
        exercises: [
          e('back-squat-barbell', 3, 5),
          e('bench-press-barbell', 3, 5),
          e('bent-over-row-barbell', 3, 5),
          e('chin-up', 3, 5, 8),
        ],
      },
      {
        name: 'Strength B',
        emoji: '🧱',
        colour: '#a78bfa',
        exercises: [
          e('back-squat-barbell', 3, 5),
          e('overhead-press-barbell', 3, 5),
          e('deadlift-barbell', 1, 5),
          e('lat-pulldown-cable', 3, 8, 12),
        ],
      },
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    summary: 'Upper body and legs on separate days. Alternate them.',
    days: '4 days a week',
    templates: [
      {
        name: 'Upper',
        emoji: '💪',
        colour: '#38bdf8',
        exercises: [
          e('bench-press-barbell', 3, 6, 10),
          e('bent-over-row-barbell', 3, 6, 10),
          e('shoulder-press-dumbbell', 3, 8, 12),
          e('lat-pulldown-cable', 3, 8, 12),
          e('bicep-curl-dumbbell', 2, 10, 12),
          e('triceps-pushdown-rope', 2, 10, 15),
        ],
      },
      {
        name: 'Lower',
        emoji: '🦵',
        colour: '#c6f432',
        exercises: [
          e('back-squat-barbell', 3, 6, 10),
          e('romanian-deadlift-barbell', 3, 8, 10),
          e('leg-press-machine', 2, 10, 15),
          e('seated-leg-curl-machine', 2, 10, 15),
          e('standing-calf-raise-machine', 3, 10, 15),
          e('hanging-leg-raise', 2, 10, 15),
        ],
      },
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    summary: 'Three focused days. Run it once or twice a week.',
    days: '3 or 6 days a week',
    templates: [
      {
        name: 'Push',
        emoji: '🔥',
        colour: '#f97316',
        exercises: [
          e('bench-press-barbell', 3, 6, 10),
          e('overhead-press-barbell', 3, 6, 10),
          e('incline-bench-press-dumbbell', 3, 8, 12),
          e('triceps-pushdown-rope', 3, 10, 15),
          e('lateral-raise-dumbbell', 3, 12, 15),
        ],
      },
      {
        name: 'Pull',
        emoji: '🦍',
        colour: '#38bdf8',
        exercises: [
          e('lat-pulldown-cable', 3, 8, 12),
          e('bent-over-row-barbell', 3, 6, 10),
          e('seated-cable-row', 2, 10, 12),
          e('face-pull-cable', 3, 12, 15),
          e('bicep-curl-ez-bar', 3, 8, 12),
          e('hammer-curl-dumbbell', 2, 10, 12),
        ],
      },
      {
        name: 'Legs',
        emoji: '🦵',
        colour: '#c6f432',
        exercises: [
          e('back-squat-barbell', 3, 6, 10),
          e('romanian-deadlift-barbell', 3, 8, 10),
          e('leg-press-machine', 3, 10, 15),
          e('lying-leg-curl-machine', 3, 10, 15),
          e('standing-calf-raise-machine', 3, 10, 15),
        ],
      },
    ],
  },
  {
    id: 'dumbbells',
    name: 'Dumbbells at home',
    summary: 'A pair of dumbbells and the floor. Alternate A and B.',
    days: '2–4 days a week',
    templates: [
      {
        name: 'Home A',
        emoji: '⚡',
        colour: '#facc15',
        exercises: [
          e('goblet-squat', 3, 8, 15),
          e('bench-press-dumbbell', 3, 8, 12),
          e('single-arm-row-dumbbell', 3, 8, 12),
          e('standing-shoulder-press-dumbbell', 2, 8, 12),
          e('bicep-curl-dumbbell', 2, 10, 15),
          e('dead-bug', 2, 8, 12),
        ],
      },
      {
        name: 'Home B',
        emoji: '🎯',
        colour: '#34d399',
        exercises: [
          e('reverse-lunge-dumbbell', 3, 8, 12),
          e('romanian-deadlift-dumbbell', 3, 8, 12),
          e('push-up', 3, 8, 15),
          e('bent-over-row-dumbbell', 3, 8, 12),
          e('lateral-raise-dumbbell', 2, 12, 15),
          e('overhead-triceps-extension-dumbbell', 2, 10, 15),
        ],
      },
    ],
  },
]

/** The plan that fits how often and where someone trains (and a strength goal). */
export function recommendPlan(
  daysPerWeek: number,
  goal: TrainingGoal,
  place: TrainingPlace,
): StarterPlan {
  const byId = (id: string) => STARTER_PLANS.find((p) => p.id === id)!
  if (place === 'home') return byId('dumbbells')
  if (daysPerWeek <= 3) return byId(goal === 'strength' ? 'strength' : 'full-body')
  if (daysPerWeek === 4) return byId('upper-lower')
  return byId('ppl')
}

/** Template input for each of a plan's sessions (exercise ids get their `seed-` prefix). */
export function planTemplates(plan: StarterPlan) {
  return plan.templates.map((t) => ({
    name: t.name,
    emoji: t.emoji,
    colour: t.colour,
    exercises: t.exercises.map((x, order) => ({
      exerciseId: `seed-${x.id}`,
      order,
      targetSets: x.sets,
      repRangeMin: x.reps[0],
      repRangeMax: x.reps[1],
    })),
  }))
}
