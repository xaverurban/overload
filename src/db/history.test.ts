import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { comparisonFor, listWorkoutStats, workoutStats } from './history'
import {
  addExercisesToWorkout,
  deleteWorkout,
  finishWorkout,
  startWorkout,
  toggleSetComplete,
  updateSet,
} from './workouts'

const BENCH = 'seed-bench-press-barbell'

async function logSession(sets: [number, number][]) {
  const id = await startWorkout()
  await addExercisesToWorkout(id, [BENCH])
  const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
  const rows = await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')
  for (const [i, [kg, reps]] of sets.entries()) {
    await updateSet(rows[i]!.id, { weightKg: kg, reps })
    await toggleSetComplete(rows[i]!.id)
  }
  await finishWorkout(id)
  return id
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('PR cache', () => {
  it('records PRs on finish (not for the first session)', async () => {
    const a = await logSession([
      [60, 10],
      [60, 10],
    ])
    expect(await db.personalRecords.count()).toBe(0)
    const b = await logSession([
      [62.5, 10],
      [62.5, 10],
    ])
    const prs = await db.personalRecords.where('workoutId').equals(b).toArray()
    expect(prs.map((p) => p.type).sort()).toEqual(['e1rm', 'volume', 'weight'])
    expect((await workoutStats(b))?.prs).toHaveLength(3)
    expect(a).not.toBe(b)
  })

  it('repairs PRs when a workout is deleted', async () => {
    const a = await logSession([[60, 10]])
    const b = await logSession([[70, 10]])
    const c = await logSession([[65, 10]])
    expect(await db.personalRecords.where('workoutId').equals(c).count()).toBe(0)
    await deleteWorkout(b)
    // with b gone, c becomes the PR session
    expect(await db.personalRecords.where('workoutId').equals(c).count()).toBeGreaterThan(0)
    expect(a).toBeTruthy()
  })
})

describe('stats and comparison', () => {
  it('summarises working sets, volume and duration', async () => {
    const id = await logSession([
      [60, 10],
      [60, 8],
    ])
    const s = (await workoutStats(id))!
    expect(s.workingSets).toBe(2)
    expect(s.volume).toBe(1080)
    expect(s.exerciseCount).toBe(1)
    expect((await listWorkoutStats()).map((x) => x.workout.id)).toEqual([id])
  })

  it('compares against the previous similar workout', async () => {
    await logSession([
      [60, 10],
      [60, 10],
    ])
    const b = await logSession([
      [62.5, 10],
      [62.5, 10],
    ])
    const res = (await comparisonFor(b))!
    expect(res.comparison.volumeChangePct).toBeCloseTo(4.1667, 3)
    expect(res.comparison.weightIncreases).toHaveLength(1)
  })
})
