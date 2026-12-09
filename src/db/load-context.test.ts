import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { logWeight } from './body'
import { workoutStats } from './history'
import { withEffectiveLoad } from './load-context'
import {
  addExercisesToWorkout,
  finishWorkout,
  startWorkout,
  toggleSetComplete,
  updateSet,
} from './workouts'

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('bodyweight volume', () => {
  it('counts bodyweight plus added weight for pull-ups', async () => {
    expect((await db.exercises.get('seed-pull-up'))?.loadType).toBe('bodyweight')
    await logWeight('2020-01-01', 80)
    const id = await startWorkout()
    await addExercisesToWorkout(id, ['seed-pull-up'])
    const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
    const [a, b] = await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')
    await updateSet(a!.id, { weightKg: 0, reps: 10 })
    await updateSet(b!.id, { weightKg: 10, reps: 5 })
    await toggleSetComplete(a!.id)
    await toggleSetComplete(b!.id)
    await finishWorkout(id)
    // 80 × 10 + 90 × 5
    expect((await workoutStats(id))?.volume).toBe(1250)
  })

  it('leaves weighted exercises and missing bodyweight alone', () => {
    const sets = [{ weightKg: 20 }]
    expect(withEffectiveLoad(sets, 'weighted', 80)).toBe(sets)
    expect(withEffectiveLoad(sets, 'bodyweight', null)).toBe(sets)
    expect(withEffectiveLoad([{ weightKg: 20 }], 'assisted', 80)).toEqual([{ weightKg: 60 }])
  })
})
