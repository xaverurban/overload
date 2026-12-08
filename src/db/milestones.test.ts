import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { logWeight } from './body'
import { checkMilestones, markMilestonesSeen, milestoneStats } from './milestones'
import {
  addExercisesToWorkout,
  finishWorkout,
  startWorkout,
  toggleSetComplete,
  updateSet,
} from './workouts'

const SQUAT = 'seed-back-squat-barbell'

async function logSession(sets: [number, number][]) {
  const id = await startWorkout()
  await addExercisesToWorkout(id, [SQUAT])
  const we = (await db.workoutExercises.where('workoutId').equals(id).first())!
  const rows = await db.sets.where('workoutExerciseId').equals(we.id).sortBy('order')
  for (const [i, [kg, reps]] of sets.entries()) {
    await updateSet(rows[i]!.id, { weightKg: kg, reps })
    await toggleSetComplete(rows[i]!.id)
  }
  await finishWorkout(id)
}

beforeEach(async () => {
  db.close()
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('milestones', () => {
  it('measures finished workouts, the heaviest lift and total volume', async () => {
    await logSession([
      [100, 5],
      [80, 8],
    ])
    expect(await milestoneStats()).toEqual({
      workouts: 1,
      maxLiftKg: 100,
      totalVolumeKg: 1140,
      lostKg: null,
    })
  })

  it('celebrates each milestone once', async () => {
    await logSession([[100, 10]])
    expect((await checkMilestones()).map((m) => m.id)).toEqual(['lift-100kg', 'volume-1000'])
    expect(await checkMilestones()).toEqual([])
  })

  it('counts weight lost on the trend', async () => {
    for (let d = 1; d <= 28; d++)
      await logWeight(`2026-01-${String(d).padStart(2, '0')}`, d === 1 ? 90 : 84)
    const s = await milestoneStats()
    expect(s.lostKg).toBeGreaterThan(5)
    expect((await checkMilestones()).map((m) => m.id)).toEqual(['lost-5'])
  })

  it('can mark everything reached as already seen', async () => {
    await logSession([[100, 10]])
    await markMilestonesSeen()
    expect(await checkMilestones()).toEqual([])
  })
})
