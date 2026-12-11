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
  swapWorkoutExercise,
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

describe('swap exercise', () => {
  it('swaps in place with the new exercise’s last session', async () => {
    await logSession(ROW, [
      [70, 8],
      [70, 8],
    ])
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH])
    const [bench] = await setsOf(id)
    expect(await swapWorkoutExercise(bench!.we.id, ROW)).toBe(true)
    const [swapped] = await setsOf(id)
    expect(swapped!.we.id).toBe(bench!.we.id)
    expect(swapped!.we.exerciseId).toBe(ROW)
    expect(swapped!.sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [70, 8],
      [70, 8],
      [70, 8],
    ])
  })

  it('refuses once a set is ticked', async () => {
    const id = await startWorkout()
    await addExercisesToWorkout(id, [BENCH])
    const [bench] = await setsOf(id)
    await updateSet(bench!.sets[0]!.id, { weightKg: 60, reps: 5 })
    await toggleSetComplete(bench!.sets[0]!.id)
    expect(await swapWorkoutExercise(bench!.we.id, ROW)).toBe(false)
  })
})

describe('supersets', () => {
  it('links, joins and dissolves supersets', async () => {
    const { supersetWithNext, leaveSuperset } = await import('./workouts')
    const id = await startWorkout()
    await addExercisesToWorkout(id, [
      'seed-bench-press-barbell',
      'seed-pull-up',
      'seed-lateral-raise-dumbbell',
    ])
    const wes = await db.workoutExercises.where('workoutId').equals(id).sortBy('order')
    const ss = async () =>
      (await db.workoutExercises.where('workoutId').equals(id).sortBy('order')).map(
        (w) => w.supersetId ?? null,
      )
    expect(await supersetWithNext(wes[0]!.id)).toBe(true)
    let s = await ss()
    expect(s[0]).not.toBeNull()
    expect(s[1]).toBe(s[0])
    expect(s[2]).toBeNull()
    // Linking the second with the third joins the same superset.
    await supersetWithNext(wes[1]!.id)
    s = await ss()
    expect(new Set(s).size).toBe(1)
    expect(await supersetWithNext(wes[2]!.id)).toBe(false)
    await leaveSuperset(wes[2]!.id)
    await leaveSuperset(wes[1]!.id)
    // Only one left: the superset dissolves.
    expect(await ss()).toEqual([null, null, null])
  })
})

describe('warm-up generator', () => {
  it('puts generated warm-ups before the working sets, replacing unticked ones', async () => {
    const { setWarmups } = await import('./workouts')
    const id = await startWorkout()
    await addExercisesToWorkout(id, ['seed-back-squat-barbell'])
    const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
    await setWarmups(we.id, [
      { weightKg: 20, reps: 10 },
      { weightKg: 50, reps: 5 },
    ])
    await setWarmups(we.id, [
      { weightKg: 20, reps: 10 },
      { weightKg: 60, reps: 3 },
    ])
    const sets = await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')
    expect(sets.map((s) => [s.type, s.weightKg])).toEqual([
      ['warmup', 20],
      ['warmup', 60],
      ['working', null],
      ['working', null],
      ['working', null],
    ])
    expect(sets.map((s) => s.order)).toEqual([0, 1, 2, 3, 4])
  })
})

describe('repeat / copy a workout', () => {
  it('copies exercises, supersets and set values as pre-filled, unticked sets', async () => {
    const { startFromWorkout, supersetWithNext } = await import('./workouts')
    const id = await startWorkout({ name: 'Upper' })
    await addExercisesToWorkout(id, ['seed-bench-press-barbell', 'seed-pull-up'])
    const wes = await db.workoutExercises.where('workoutId').equals(id).sortBy('order')
    await supersetWithNext(wes[0]!.id)
    const benchSets = await db.sets.where('workoutExerciseId').equals(wes[0]!.id).sortBy('order')
    await updateSet(benchSets[0]!.id, { weightKg: 70, reps: 6 })
    await toggleSetComplete(benchSets[0]!.id)
    const pull = (await db.sets.where('workoutExerciseId').equals(wes[1]!.id).first())!
    await updateSet(pull.id, { weightKg: 0, reps: 8 })
    await toggleSetComplete(pull.id)
    await finishWorkout(id)

    const copy = await startFromWorkout(id)
    expect(copy).not.toBe(id)
    const w = (await db.workouts.get(copy))!
    expect([w.name, w.status]).toEqual(['Upper', 'active'])
    const cwes = await db.workoutExercises.where('workoutId').equals(copy).sortBy('order')
    expect(cwes.map((x) => x.exerciseId)).toEqual(['seed-bench-press-barbell', 'seed-pull-up'])
    expect(cwes[0]!.supersetId).toBeDefined()
    expect(cwes[1]!.supersetId).toBe(cwes[0]!.supersetId)
    const csets = await db.sets.where('workoutExerciseId').equals(cwes[0]!.id).toArray()
    expect(csets.map((x) => [x.weightKg, x.reps, x.completed, x.prefilled])).toEqual([
      [70, 6, false, true],
    ])
    // Only one active workout at a time.
    expect(await startFromWorkout(id)).toBe(copy)
  })
})
