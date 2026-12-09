import { describe, expect, it } from 'vitest'
import { editDistance, searchExercises } from './exercise-search'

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
    expect(searchExercises(items, 'bench cable').map((i) => i.name)).toEqual([])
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

  it('expands gym shorthand like DB, BB and KB', () => {
    expect(searchExercises(items, 'bench db').map((i) => i.name)).toEqual([
      'Incline Bench Press (Dumbbell)',
    ])
    expect(searchExercises(items, 'bb squat').map((i) => i.name)).toEqual(['Back Squat (Barbell)'])
  })

  it('matches aliases and ranks alias matches first', () => {
    const withIds = [
      {
        id: 'rdl',
        name: 'Romanian Deadlift (Barbell)',
        primaryMuscle: 'hamstrings',
        equipment: 'barbell',
      },
      {
        id: 'ohp',
        name: 'Overhead Press (Barbell)',
        primaryMuscle: 'shoulders',
        equipment: 'barbell',
      },
      { id: 'dl', name: 'Deadlift (Barbell)', primaryMuscle: 'lower back', equipment: 'barbell' },
    ]
    const aliases = { rdl: ['RDL'], ohp: ['OHP', 'military press'] }
    expect(searchExercises(withIds, 'rdl', aliases).map((i) => i.id)).toEqual(['rdl'])
    expect(searchExercises(withIds, 'military', aliases).map((i) => i.id)).toEqual(['ohp'])
    expect(searchExercises(withIds, 'OHP', aliases).map((i) => i.id)).toEqual(['ohp'])
  })

  it('tolerates small typos, ranked after exact matches', () => {
    expect(searchExercises(items, 'benhc').map((i) => i.name)).toEqual([
      'Bench Press (Barbell)',
      'Incline Bench Press (Dumbbell)',
    ])
    expect(searchExercises(items, 'pulldwon').map((i) => i.name)).toEqual(['Lat Pulldown (Cable)'])
    // Short words must match exactly.
    expect(searchExercises(items, 'lag')).toEqual([])
  })

  it('measures edit distance with swaps', () => {
    expect(editDistance('bench', 'benhc')).toBe(1)
    expect(editDistance('squat', 'sqat')).toBe(1)
    expect(editDistance('row', 'curl', 1)).toBe(2)
  })
})
