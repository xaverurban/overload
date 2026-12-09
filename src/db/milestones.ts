import { db } from './db'
import { getMeta, setMeta } from './meta'
import { getSettings } from './settings'
import { emaTrend, goalFromSettings } from '@/lib/body'
import { isWorkingSet } from '@/lib/calc'
import { listWorkoutStats } from './history'
import {
  newMilestones,
  reachedMilestones,
  type Milestone,
  type MilestoneStats,
} from '@/lib/milestones'

/** All-time stats that milestones are measured on. */
export async function milestoneStats(): Promise<MilestoneStats> {
  const done = await db.workouts.where('status').equals('done').primaryKeys()
  const wes = await db.workoutExercises.where('workoutId').anyOf(done).primaryKeys()
  const sets = (await db.sets.where('workoutExerciseId').anyOf(wes).toArray()).filter(
    (s) => s.completed && isWorkingSet(s),
  )
  let maxLiftKg = 0
  for (const s of sets) if ((s.reps ?? 0) > 0) maxLiftKg = Math.max(maxLiftKg, s.weightKg ?? 0)
  // Same total as History and Progress (bodyweight exercises count bodyweight).
  const totalVolumeKg = (await listWorkoutStats()).reduce((sum, w) => sum + w.volume, 0)

  const [weights, settings] = await Promise.all([
    db.bodyWeights.orderBy('date').toArray(),
    getSettings(),
  ])
  let lostKg: number | null = null
  const trend = emaTrend(weights)
  if (trend.length > 0) {
    const goal = goalFromSettings(settings)
    const start =
      goal && goal.goalWeightKg < goal.startWeightKg ? goal.startWeightKg : trend[0]!.trendKg
    const lost = start - trend.at(-1)!.trendKg
    lostKg = lost > 0 ? lost : null
  }
  return { workouts: done.length, maxLiftKg, totalVolumeKg, lostKg }
}

/** Milestones reached since the last check; they are recorded so each is celebrated once. */
export async function checkMilestones(): Promise<Milestone[]> {
  const settings = await getSettings()
  const reached = reachedMilestones(await milestoneStats(), settings.unit)
  const awarded = (await getMeta<string[]>('milestones')) ?? []
  const fresh = newMilestones(reached, awarded)
  if (fresh.length > 0) await setMeta('milestones', [...awarded, ...fresh.map((m) => m.id)])
  return fresh
}

/** Marks everything already reached as celebrated (after loading demo data or a backup). */
export async function markMilestonesSeen(): Promise<void> {
  const settings = await getSettings()
  const reached = reachedMilestones(await milestoneStats(), settings.unit)
  await setMeta(
    'milestones',
    reached.map((m) => m.id),
  )
}
