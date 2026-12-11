import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureSeed } from './seed'
import { planImport, runImport } from './import-workouts'
import { parseWorkoutExport } from '@/lib/workout-import'

const HEVY = `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Upper","26 Nov 2023, 18:32","26 Nov 2023, 19:40","","Bench Press (Barbell)","","","0","normal","60","10","","",""
"Upper","30 Nov 2023, 18:32","30 Nov 2023, 19:40","","Bench Press (Barbell)","","","0","normal","65","10","","",""
"Upper","30 Nov 2023, 18:32","30 Nov 2023, 19:40","","Landmine Twist","","","0","normal","20","12","","",""
`

beforeEach(async () => {
  await db.delete()
  await db.open()
  await ensureSeed()
})

describe('importing workouts', () => {
  it('adds finished workouts, creates unknown exercises, rebuilds PRs, skips repeats', async () => {
    const parsed = parseWorkoutExport(HEVY, 'kg')
    if (!parsed.ok) throw new Error(parsed.error)
    const plan = await planImport(parsed.workouts)
    expect(plan.workouts).toHaveLength(2)
    expect(plan.exercises.get('Bench Press (Barbell)')).toBe('seed-bench-press-barbell')
    expect(plan.exercises.get('Landmine Twist')).toBeNull()

    const res = await runImport(plan)
    expect(res).toEqual({ workouts: 2, created: 1 })
    expect(await db.workouts.where('status').equals('done').count()).toBe(2)
    const custom = await db.exercises.filter((e) => e.name === 'Landmine Twist').first()
    expect(custom?.isCustom).toBe(true)
    expect(custom?.primaryMuscle).toBe('abdominals')
    const prs = await db.personalRecords
      .where('exerciseId')
      .equals('seed-bench-press-barbell')
      .toArray()
    expect(prs.some((p) => p.type === 'weight' && p.value === 65)).toBe(true)

    const again = await planImport(parsed.workouts)
    expect(again.workouts).toHaveLength(0)
    expect(again.duplicates).toBe(2)
  })
})
