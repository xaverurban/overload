import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { restoreSnapshot, snapshotSet, snapshotWorkout, snapshotWorkoutExercise } from './undo'
import {
  addExercisesToWorkout,
  addSet,
  deleteWorkout,
  finishWorkout,
  removeSet,
  removeWorkoutExercise,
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

async function workoutWithTwoExercises() {
  const id = await startWorkout()
  await addExercisesToWorkout(id, ['seed-bench-press-barbell', 'seed-pull-up'])
  const wes = await db.workoutExercises.where('workoutId').equals(id).sortBy('order')
  return { id, wes }
}

describe('undo', () => {
  it('restores a deleted set in its original position', async () => {
    const { wes } = await workoutWithTwoExercises()
    await addSet(wes[0]!.id)
    const before = await db.sets.where('workoutExerciseId').equals(wes[0]!.id).sortBy('order')
    const target = before[0]!
    const snap = (await snapshotSet(target.id))!
    await removeSet(target.id)
    expect(await db.deletions.get(target.id)).toBeDefined()
    await restoreSnapshot(snap)
    const after = await db.sets.where('workoutExerciseId').equals(wes[0]!.id).sortBy('order')
    expect(after.map((s) => s.id)).toEqual(before.map((s) => s.id))
    expect(await db.deletions.get(target.id)).toBeUndefined()
  })

  it('restores a removed exercise with its sets and order', async () => {
    const { id, wes } = await workoutWithTwoExercises()
    const snap = (await snapshotWorkoutExercise(wes[0]!.id))!
    await removeWorkoutExercise(wes[0]!.id)
    await restoreSnapshot(snap)
    const after = await db.workoutExercises.where('workoutId').equals(id).sortBy('order')
    expect(after.map((w) => w.id)).toEqual(wes.map((w) => w.id))
    expect(await db.sets.where('workoutExerciseId').equals(wes[0]!.id).count()).toBeGreaterThan(0)
  })

  it('restores a deleted finished workout and rebuilds its PRs', async () => {
    const logBench = async (kg: number) => {
      const id = await startWorkout()
      await addExercisesToWorkout(id, ['seed-bench-press-barbell'])
      const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
      const set = (await db.sets.where('workoutExerciseId').equals(we.id).first())!
      await updateSet(set.id, { weightKg: kg, reps: 5 })
      await toggleSetComplete(set.id)
      await finishWorkout(id)
      return id
    }
    await logBench(60)
    const id = await logBench(65) // a PR over the first session
    const prs = await db.personalRecords.where('workoutId').equals(id).count()
    expect(prs).toBeGreaterThan(0)
    const snap = (await snapshotWorkout(id))!
    await deleteWorkout(id)
    expect(await db.personalRecords.where('workoutId').equals(id).count()).toBe(0)
    await restoreSnapshot(snap)
    expect((await db.workouts.get(id))?.status).toBe('done')
    expect(await db.personalRecords.where('workoutId').equals(id).count()).toBe(prs)
  })
})
