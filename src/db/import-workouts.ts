import { db } from './db'
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from './types'
import { recomputeAllPRs } from './prs'
import { markMilestonesSeen } from './milestones'
import { newId, nowIso } from '@/lib/ids'
import type { WorkoutCsvRow } from '@/lib/csv'
import aliases from '@/data/exercise-aliases.json'
import {
  guessEquipment,
  guessMuscle,
  inferTrack,
  matchExercises,
  type ImportedWorkout,
} from '@/lib/workout-import'

export interface ImportPlan {
  /** Workouts not already in the log (same start time and name). */
  workouts: ImportedWorkout[]
  duplicates: number
  sets: number
  /** Imported name → existing exercise id, or null for a new custom exercise. */
  exercises: Map<string, string | null>
  firstAt: string | null
  lastAt: string | null
}

/** What an import would add, without writing anything. */
export async function planImport(parsed: ImportedWorkout[]): Promise<ImportPlan> {
  const existing = new Set(
    (await db.workouts.toArray()).map((w) => `${Date.parse(w.startedAt)}|${w.name}`),
  )
  const workouts = parsed.filter((w) => !existing.has(`${Date.parse(w.startedAt)}|${w.name}`))
  const names = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name)))]
  const library = (await db.exercises.toArray()).filter((e) => !e.archivedAt)
  return {
    workouts,
    duplicates: parsed.length - workouts.length,
    sets: workouts.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.length, 0), 0),
    exercises: matchExercises(names, library, aliases),
    firstAt: workouts[0]?.startedAt ?? null,
    lastAt: workouts.at(-1)?.startedAt ?? null,
  }
}

/**
 * Writes the planned workouts as finished workouts in one transaction, creating custom
 * exercises for unmatched names, then rebuilds PRs. Milestones reached by the old history
 * are marked as seen, so importing doesn't set off a burst of celebrations.
 */
export async function runImport(plan: ImportPlan): Promise<{ workouts: number; created: number }> {
  const ids = new Map(plan.exercises)
  let created = 0
  await db.transaction(
    'rw',
    [db.exercises, db.workouts, db.workoutExercises, db.sets],
    async () => {
      const now = nowIso()
      for (const [name, id] of ids) {
        if (id) continue
        const sets = plan.workouts.flatMap((w) =>
          w.exercises.filter((e) => e.name === name).flatMap((e) => e.sets),
        )
        const track = inferTrack(sets)
        const ex: Exercise = {
          id: newId(),
          name,
          primaryMuscle: guessMuscle(name),
          secondaryMuscles: [],
          equipment: guessEquipment(name),
          isCustom: true,
          notes: '',
          ...(track !== 'reps' ? { trackType: track } : {}),
          createdAt: now,
          updatedAt: now,
        }
        await db.exercises.add(ex)
        ids.set(name, ex.id)
        created++
      }

      const workouts: Workout[] = []
      const wes: WorkoutExercise[] = []
      const sets: WorkoutSet[] = []
      for (const w of plan.workouts) {
        const workoutId = newId()
        workouts.push({
          id: workoutId,
          name: w.name,
          startedAt: w.startedAt,
          finishedAt: w.finishedAt,
          notes: w.notes,
          status: 'done',
          createdAt: now,
          updatedAt: now,
        })
        const supersetIds = new Map<string, string>()
        w.exercises.forEach((e, order) => {
          const weId = newId()
          const supersetId = e.supersetKey
            ? (supersetIds.get(e.supersetKey) ??
              supersetIds.set(e.supersetKey, newId()).get(e.supersetKey))
            : undefined
          wes.push({
            id: weId,
            workoutId,
            exerciseId: ids.get(e.name)!,
            order,
            notes: e.notes,
            ...(supersetId ? { supersetId } : {}),
            createdAt: now,
            updatedAt: now,
          })
          e.sets.forEach((s, i) => {
            sets.push({
              id: newId(),
              workoutExerciseId: weId,
              order: i,
              type: s.type,
              weightKg: s.weightKg,
              reps: s.reps,
              ...(s.rir !== null ? { rir: s.rir } : {}),
              ...(s.durationSec !== null ? { durationSec: s.durationSec } : {}),
              ...(s.distanceM !== null ? { distanceM: s.distanceM } : {}),
              completed: true,
              completedAt: w.startedAt,
              createdAt: now,
              updatedAt: now,
            })
          })
        })
      }
      // A superset needs two members; a lone one (the rest weren't logged) is dropped.
      const counts = new Map<string, number>()
      for (const we of wes)
        if (we.supersetId) counts.set(we.supersetId, (counts.get(we.supersetId) ?? 0) + 1)
      for (const we of wes)
        if (we.supersetId && counts.get(we.supersetId)! < 2) delete we.supersetId
      await db.workouts.bulkAdd(workouts)
      await db.workoutExercises.bulkAdd(wes)
      await db.sets.bulkAdd(sets)
    },
  )
  await recomputeAllPRs()
  await markMilestonesSeen()
  return { workouts: plan.workouts.length, created }
}

/** Every completed set of every finished workout, oldest first, for the CSV export. */
export async function workoutCsvRows(): Promise<WorkoutCsvRow[]> {
  const [workouts, wes, sets, exercises] = await Promise.all([
    db.workouts.where('status').equals('done').sortBy('startedAt'),
    db.workoutExercises.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
  ])
  const names = new Map(exercises.map((e) => [e.id, e.name]))
  const wesBy = groupBy(wes, (we) => we.workoutId)
  const setsBy = groupBy(sets, (s) => s.workoutExerciseId)
  const rows: WorkoutCsvRow[] = []
  for (const w of workouts)
    for (const we of (wesBy.get(w.id) ?? []).sort((a, b) => a.order - b.order))
      for (const s of (setsBy.get(we.id) ?? [])
        .filter((x) => x.completed)
        .sort((a, b) => a.order - b.order))
        rows.push({
          startedAt: w.startedAt,
          workout: w.name,
          exercise: names.get(we.exerciseId) ?? 'Exercise',
          setIndex: s.order + 1,
          type: s.type,
          weightKg: s.weightKg,
          reps: s.reps,
          rir: s.rir,
          durationSec: s.durationSec,
          distanceM: s.distanceM,
          notes: we.notes,
        })
  return rows
}

// Map.groupBy isn't in older Android WebViews.
function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const t of items) {
    const k = key(t)
    const list = m.get(k)
    if (list) list.push(t)
    else m.set(k, [t])
  }
  return m
}
