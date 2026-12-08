import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { createTemplate } from './templates'
import {
  addExercisesToWorkout,
  addSet,
  discardWorkout,
  finishWorkout,
  getActiveWorkout,
  previousPerformance,
  removeWorkoutExercise,
  startWorkout,
  toggleSetComplete,
  updateSet,
} from './workouts'

const BENCH = 'seed-bench-press-barbell'
const ROW = 'seed-bent-over-row-barbell'

async function setsOf(workoutId: string) {
  const wes = await db.workoutExercises.where('workoutId').equals(workoutId).sortBy('order')
  return Promise.all(
    wes.map(async (we) => ({
      we,
      sets: await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order'),
    })),
  )
}

/** Logs a full session of `exerciseId` with the given [kg, reps] working sets and finishes it. */
async function logSession(exerciseId: string, sets: [number, number][]) {
  const id = await startWorkout()
  await addExercisesToWorkout(id, [exerciseId])
  const { we, sets: rows } = (await setsOf(id))[0]!
  for (const r of rows.slice(sets.length)) await db.sets.delete(r.id)
  while ((await db.sets.where('workoutExerciseId').equals(we.id).count()) < sets.length)
    await addSet(we.id)
  const fresh = await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')
  for (const [i, [kg, reps]] of sets.entries()) {
    await updateSet(fresh[i]!.id, { weightKg: kg, reps })
    await toggleSetComplete(fresh[i]!.id)
  }
  await finishWorkout(id)
  return id
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('workout lifecycle', () => {
  it('allows only one active workout', async () => {
    const a = await startWorkout()
    const b = await startWorkout()
    expect(b).toBe(a)
    expect((await getActiveWorkout())?.id).toBe(a)
  })

  it('starts from a template with target sets and rep ranges', async () => {
    const templateId = await createTemplate({
      name: 'Push',
      colour: '#c6f432',
      exercises: [{ exerciseId: BENCH, order: 0, targetSets: 4, repRangeMin: 8, repRangeMax: 12 }],
    })
    const id = await startWorkout({ templateId })
    const [first] = await setsOf(id)
    expect((await db.workouts.get(id))?.name).toBe('Push')
    expect(first!.sets).toHaveLength(4)
    expect(first!.we.repRangeMax).toBe(12)
    // first ever session: nothing to pre-fill
    expect(first!.sets.every((s) => s.weightKg === null && !s.prefilled)).toBe(true)
  })

  it('pre-fills from last time so a set is one tap', async () => {
    await logSession(BENCH, [
      [60, 10],
      [60, 9],
    ])
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH])
    const { sets } = (await setsOf(id))[0]!
    expect(sets.map((s) => [s.weightKg, s.reps, s.prefilled])).toEqual([
      [60, 10, true],
      [60, 9, true],
    ])
    expect(await toggleSetComplete(sets[0]!.id)).toBe(true)
    const ticked = await db.sets.get(sets[0]!.id)
    expect(ticked).toMatchObject({ completed: true, weightKg: 60, reps: 10, prefilled: false })
  })

  it('finds the most recent previous session, skipping the current one', async () => {
    await logSession(BENCH, [[50, 10]])
    await logSession(BENCH, [[55, 8]])
    const prev = await previousPerformance(BENCH)
    expect(prev?.sets.map((s) => s.weightKg)).toEqual([55])
  })

  it('finishing drops unticked sets and empty exercises', async () => {
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH, ROW])
    const [bench] = await setsOf(id)
    await updateSet(bench!.sets[0]!.id, { weightKg: 60, reps: 8 })
    await toggleSetComplete(bench!.sets[0]!.id)
    const res = await finishWorkout(id)
    expect(res).toEqual({ ok: true, droppedSets: 5 })
    const after = await setsOf(id)
    expect(after).toHaveLength(1)
    expect(after[0]!.sets).toHaveLength(1)
    expect((await db.workouts.get(id))?.status).toBe('done')
  })

  it('refuses to finish a workout with nothing ticked', async () => {
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH])
    expect((await finishWorkout(id)).ok).toBe(false)
    expect((await db.workouts.get(id))?.status).toBe('active')
  })

  it('discarding removes everything and leaves tombstones', async () => {
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH])
    await discardWorkout(id)
    expect(await db.workouts.count()).toBe(0)
    expect(await db.sets.count()).toBe(0)
    expect(await db.deletions.where('table').equals('workouts').count()).toBe(1)
  })

  it('adds warm-ups before working sets and removes exercises cleanly', async () => {
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH, ROW])
    const [bench, row] = await setsOf(id)
    await addSet(bench!.we.id, 'warmup')
    const sets = await db.sets.where('workoutExerciseId').equals(bench!.we.id).sortBy('order')
    expect(sets.map((s) => s.type)).toEqual(['warmup', 'working', 'working', 'working'])
    await removeWorkoutExercise(bench!.we.id)
    const left = await setsOf(id)
    expect(left.map((x) => x.we.id)).toEqual([row!.we.id])
    expect(left[0]!.we.order).toBe(0)
  })
})
