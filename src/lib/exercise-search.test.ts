import { describe, expect, it } from 'vitest'
import { searchExercises } from './exercise-search'

const items = [
  { name: 'Bench Press (Barbell)', primaryMuscle: 'chest', equipment: 'barbell' },
  { name: 'Incline Bench Press (Dumbbell)', primaryMuscle: 'chest', equipment: 'dumbbell' },
  { name: 'Lat Pulldown (Cable)', primaryMuscle: 'lats', equipment: 'cable' },
  { name: 'Back Squat (Barbell)', primaryMuscle: 'quadriceps', equipment: 'barbell' },
]

describe('searchExercises', () => {
  it('returns everything alphabetically for an empty query', () => {
    expect(searchExercises(items, ' ').map((i) => i.name)[0]).toBe('Back Squat (Barbell)')
  })

  it('matches all words across name, muscle and equipment', () => {
    expect(searchExercises(items, 'bench db').map((i) => i.name)).toEqual([])
    expect(searchExercises(items, 'bench dumbbell').map((i) => i.name)).toEqual([
      'Incline Bench Press (Dumbbell)',
    ])
    expect(searchExercises(items, 'back').map((i) => i.name)).toEqual([
      'Back Squat (Barbell)',
      'Lat Pulldown (Cable)',
    ])
  })

  it('ranks name-prefix matches first', () => {
    expect(searchExercises(items, 'bench').map((i) => i.name)).toEqual([
      'Bench Press (Barbell)',
      'Incline Bench Press (Dumbbell)',
    ])
  })
})
